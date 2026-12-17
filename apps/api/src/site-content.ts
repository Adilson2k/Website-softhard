import { Router, type Request, type Response } from "express";
import { FieldValue, getFirebaseServices, Timestamp } from "./firebase.js";
import { requireCmsRole } from "./auth.js";
import { reportApiFailure } from "./observability.js";
import type { QueryDocumentSnapshot } from "firebase-admin/firestore";

type JsonRecord = Record<string, unknown>;
type Resource = "services" | "clients" | "team" | "portfolio" | "talent-areas";
type Status = "draft" | "published";

const collections: Record<Resource, string> = {
  services: "site_services",
  clients: "site_clients",
  team: "site_team",
  portfolio: "site_portfolio",
  "talent-areas": "site_talent_areas",
};
const portfolioFormats = [
  "projects-campaigns",
  "event-coverage",
  "audiovisual-production",
  "digital-communication",
] as const;
const cacheControl = "public, max-age=0, s-maxage=60, stale-while-revalidate=300";
const defaultSettings = {
  email: "softhard@dcinvestimentos.com",
  phone: "+244 932 799 790",
  address: "",
  city: "Luanda, Angola",
  footerDescription: "Estratégia digital corporativa, comunicação e produção audiovisual para organizações em Angola.",
  instagram: "",
};

function isRecord(value: unknown): value is JsonRecord {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function text(value: unknown, field: string, maxLength: number, required = false): string {
  if (value === undefined || value === null) {
    if (required) throw Object.assign(new Error(`${field} is required.`), { status: 400 });
    return "";
  }
  if (typeof value !== "string") {
    throw Object.assign(new Error(`${field} must be text.`), { status: 400 });
  }
  const normalized = value.trim();
  if (required && !normalized) throw Object.assign(new Error(`${field} is required.`), { status: 400 });
  if (normalized.length > maxLength) {
    throw Object.assign(new Error(`${field} exceeds ${maxLength} characters.`), { status: 400 });
  }
  return normalized;
}

function list(value: unknown, field: string, maxItems: number, maxLength: number): string[] {
  if (value === undefined) return [];
  if (!Array.isArray(value) || value.length > maxItems || value.some((item) => typeof item !== "string")) {
    throw Object.assign(new Error(`${field} must be a list of up to ${maxItems} text values.`), { status: 400 });
  }
  const result = value.map((item) => String(item).trim()).filter(Boolean);
  if (result.some((item) => item.length > maxLength)) {
    throw Object.assign(new Error(`${field} entries must be ${maxLength} characters or fewer.`), { status: 400 });
  }
  return result;
}

function slugify(value: string): string {
  return value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase()
    .replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 120);
}

function imageUrl(value: unknown, field = "image", required = false): string {
  const image = text(value, field, 2048, required);
  if (!image || (image.startsWith("/") && !image.startsWith("//"))) return image;
  let url: URL;
  try { url = new URL(image); } catch {
    throw Object.assign(new Error(`${field} must be a site path or an absolute HTTPS URL.`), { status: 400 });
  }
  if (url.protocol !== "https:") {
    throw Object.assign(new Error(`${field} must use HTTPS.`), { status: 400 });
  }
  return image;
}

function optionalHttpsUrl(value: unknown, field: string): string {
  const result = text(value, field, 2048);
  if (!result) return "";
  let url: URL;
  try { url = new URL(result); } catch {
    throw Object.assign(new Error(`${field} must be an absolute HTTPS URL.`), { status: 400 });
  }
  if (url.protocol !== "https:") {
    throw Object.assign(new Error(`${field} must use HTTPS.`), { status: 400 });
  }
  return result;
}

function serializeSettings(value: unknown) {
  if (!isRecord(value)) throw new Error("Stored site settings are invalid.");
  const fields = ["email", "phone", "address", "city", "footerDescription", "instagram"] as const;
  for (const field of fields) {
    if (typeof value[field] !== "string") throw new Error(`Stored site setting ${field} is invalid.`);
  }
  return Object.fromEntries(fields.map((field) => [field, value[field]]));
}

function contentLink(value: unknown, field: string): string {
  const result = text(value, field, 300, true);
  if (!result.startsWith("/") || result.startsWith("//")) {
    throw Object.assign(new Error(`${field} must be a site path beginning with a single slash.`), { status: 400 });
  }
  return result;
}

function parsePageContent(value: unknown): JsonRecord {
  if (!isRecord(value) || !isRecord(value.homepage) || !isRecord(value.about) || !isRecord(value.products)) {
    throw Object.assign(new Error("homepage, about, and products page content are required."), { status: 400 });
  }
  const homepage = value.homepage;
  const about = value.about;
  const products = value.products;
  if (!isRecord(homepage.about) || !isRecord(homepage.product) || !isRecord(about.intro) || !isRecord(products.intro)) {
    throw Object.assign(new Error("Page content sections are invalid."), { status: 400 });
  }
  const heroSlides = listRecords(homepage.heroSlides, "homepage.heroSlides", 8).map((slide, index) => ({
    image: imageUrl(slide.image, `homepage.heroSlides[${index}].image`, true),
    eyebrow: text(slide.eyebrow, "hero eyebrow", 120, true),
    title: text(slide.title, "hero title", 120, true),
    highlight: text(slide.highlight, "hero highlight", 120, true),
    description: text(slide.description, "hero description", 500, true),
    action: text(slide.action, "hero action", 80, true),
    href: contentLink(slide.href, "hero href"),
  }));
  if (heroSlides.length === 0) throw Object.assign(new Error("At least one homepage hero slide is required."), { status: 400 });
  const highlights = listRecords(homepage.highlights, "homepage.highlights", 8).map((item, index) => ({
    number: text(item.number, `highlight ${index + 1} number`, 8, true),
    title: text(item.title, `highlight ${index + 1} title`, 80, true),
    description: text(item.description, `highlight ${index + 1} description`, 300, true),
    href: contentLink(item.href, `highlight ${index + 1} href`),
  }));
  const aboutSection = homepage.about;
  const homeProduct = homepage.product;
  const homepageContent = {
    heroSlides,
    highlights,
    about: {
      kicker: text(aboutSection.kicker, "homepage.about.kicker", 80, true),
      title: text(aboutSection.title, "homepage.about.title", 180, true),
      highlight: text(aboutSection.highlight, "homepage.about.highlight", 120, true),
      description: text(aboutSection.description, "homepage.about.description", 1200, true),
      linkLabel: text(aboutSection.linkLabel, "homepage.about.linkLabel", 100, true),
      showcaseImage: imageUrl(aboutSection.showcaseImage, "homepage.about.showcaseImage", true),
      showcaseAlt: text(aboutSection.showcaseAlt, "homepage.about.showcaseAlt", 300, true),
      showcaseEyebrow: text(aboutSection.showcaseEyebrow, "homepage.about.showcaseEyebrow", 100, true),
      showcaseTitle: text(aboutSection.showcaseTitle, "homepage.about.showcaseTitle", 180, true),
      showcaseDescription: text(aboutSection.showcaseDescription, "homepage.about.showcaseDescription", 1000, true),
      showcaseLinkLabel: text(aboutSection.showcaseLinkLabel, "homepage.about.showcaseLinkLabel", 100, true),
      ribbonItems: list(aboutSection.ribbonItems, "homepage.about.ribbonItems", 8, 80),
    },
    product: {
      sectionNumber: text(homeProduct.sectionNumber, "homepage.product.sectionNumber", 4, true),
      eyebrow: text(homeProduct.eyebrow, "homepage.product.eyebrow", 80, true),
      title: text(homeProduct.title, "homepage.product.title", 120, true),
      highlight: text(homeProduct.highlight, "homepage.product.highlight", 120, true),
      description: text(homeProduct.description, "homepage.product.description", 500, true),
      spotlightTitle: text(homeProduct.spotlightTitle, "homepage.product.spotlightTitle", 80, true),
      headline: text(homeProduct.headline, "homepage.product.headline", 300, true),
      summary: text(homeProduct.summary, "homepage.product.summary", 1000, true),
      details: list(homeProduct.details, "homepage.product.details", 5, 1500),
      closing: text(homeProduct.closing, "homepage.product.closing", 500, true),
      actionLabel: text(homeProduct.actionLabel, "homepage.product.actionLabel", 100, true),
      href: contentLink(homeProduct.href, "homepage.product.href"),
    },
  };
  const aboutContent = {
    intro: parsePageIntro(about.intro, "about.intro"),
    storyKicker: text(about.storyKicker, "about.storyKicker", 100, true),
    storyTitle: text(about.storyTitle, "about.storyTitle", 160, true),
    storyHighlight: text(about.storyHighlight, "about.storyHighlight", 160, true),
    storyDescription: text(about.storyDescription, "about.storyDescription", 2000, true),
    storyImage: imageUrl(about.storyImage, "about.storyImage", true),
    storyImageAlt: text(about.storyImageAlt, "about.storyImageAlt", 300, true),
    storyCaption: text(about.storyCaption, "about.storyCaption", 200, true),
    ceoImage: imageUrl(about.ceoImage, "about.ceoImage", true),
    ceoImageAlt: text(about.ceoImageAlt, "about.ceoImageAlt", 300, true),
    ceoEyebrow: text(about.ceoEyebrow, "about.ceoEyebrow", 100, true),
    ceoHeading: text(about.ceoHeading, "about.ceoHeading", 180, true),
    ceoQuote: text(about.ceoQuote, "about.ceoQuote", 1000, true),
    ceoName: text(about.ceoName, "about.ceoName", 120, true),
    valuesKicker: text(about.valuesKicker, "about.valuesKicker", 100, true),
    valuesTitle: text(about.valuesTitle, "about.valuesTitle", 120, true),
    valuesHighlight: text(about.valuesHighlight, "about.valuesHighlight", 120, true),
    values: listRecords(about.values, "about.values", 8).map((item, index) => ({
      title: text(item.title, `about.values[${index}].title`, 100, true),
      text: text(item.text, `about.values[${index}].text`, 500, true),
    })),
    ctaTitle: text(about.ctaTitle, "about.ctaTitle", 180, true),
    ctaLabel: text(about.ctaLabel, "about.ctaLabel", 100, true),
  };
  const productsContent = {
    intro: parsePageIntro(products.intro, "products.intro"),
    sectionKicker: text(products.sectionKicker, "products.sectionKicker", 100, true),
    sectionTitle: text(products.sectionTitle, "products.sectionTitle", 120, true),
    sectionHighlight: text(products.sectionHighlight, "products.sectionHighlight", 120, true),
    sectionDescription: text(products.sectionDescription, "products.sectionDescription", 1000, true),
    productAction: text(products.productAction, "products.productAction", 100, true),
    relatedKicker: text(products.relatedKicker, "products.relatedKicker", 100, true),
    relatedTitle: text(products.relatedTitle, "products.relatedTitle", 160, true),
    relatedDescription: text(products.relatedDescription, "products.relatedDescription", 500, true),
    relatedAction: text(products.relatedAction, "products.relatedAction", 100, true),
  };
  return { homepage: homepageContent, about: aboutContent, products: productsContent };
}

function listRecords(value: unknown, field: string, maxItems: number): JsonRecord[] {
  if (!Array.isArray(value) || value.length > maxItems || value.some((item) => !isRecord(item))) {
    throw Object.assign(new Error(`${field} must be a list of up to ${maxItems} objects.`), { status: 400 });
  }
  return value;
}

function parsePageIntro(value: unknown, field: string) {
  if (!isRecord(value)) throw Object.assign(new Error(`${field} is invalid.`), { status: 400 });
  return {
    eyebrow: text(value.eyebrow, `${field}.eyebrow`, 120, true),
    title: text(value.title, `${field}.title`, 120, true),
    highlight: text(value.highlight, `${field}.highlight`, 120, true),
    description: text(value.description, `${field}.description`, 1000, true),
  };
}

function parseResource(resource: Resource, body: unknown, current?: JsonRecord): JsonRecord {
  if (!isRecord(body)) throw Object.assign(new Error("A JSON object is required."), { status: 400 });
  const values = { ...(current ?? {}), ...body };
  const statusValue = values.status ?? (current ? undefined : "draft");
  if (statusValue !== undefined && statusValue !== "draft" && statusValue !== "published") {
    throw Object.assign(new Error("status must be draft or published."), { status: 400 });
  }
  const sortOrder = values.sortOrder === undefined ? 0 : Number(values.sortOrder);
  if (!Number.isInteger(sortOrder) || sortOrder < 0 || sortOrder > 10000) {
    throw Object.assign(new Error("sortOrder must be an integer between 0 and 10000."), { status: 400 });
  }

  const data: JsonRecord = {
    status: statusValue as Status,
    sortOrder,
  };

  if (resource === "services") {
    data.title = text(values.title, "title", 120, true);
    data.slug = slugify(text(values.slug || values.title, "slug", 120, true));
    data.category = text(values.category, "category", 80, true);
    data.description = text(values.description, "description", 500, true);
    data.detail = text(values.detail, "detail", 3000, true);
    data.image = imageUrl(values.image, "image", true);
    data.supportItems = list(values.supportItems, "supportItems", 12, 180);
  } else if (resource === "clients") {
    data.name = text(values.name, "name", 120, true);
    data.slug = slugify(text(values.slug || values.name, "slug", 120, true));
    data.image = imageUrl(values.image);
  } else if (resource === "team") {
    data.name = text(values.name, "name", 120, true);
    data.slug = slugify(text(values.slug || values.name, "slug", 120, true));
    data.role = text(values.role, "role", 160, true);
    data.image = imageUrl(values.image, "image", true);
    data.bio = text(values.bio, "bio", 3000);
    data.instagram = optionalHttpsUrl(values.instagram, "instagram");
  } else if (resource === "portfolio") {
    data.title = text(values.title, "title", 180, true);
    data.slug = slugify(text(values.slug || values.title, "slug", 120, true));
    if (!portfolioFormats.includes(values.format as (typeof portfolioFormats)[number])) {
      throw Object.assign(new Error("format is invalid."), { status: 400 });
    }
    data.format = values.format;
    data.category = text(values.category, "category", 100, true);
    data.image = imageUrl(values.image, "image", true);
    data.alt = text(values.alt, "alt", 300, true);
    data.summary = text(values.summary, "summary", 500, true);
    data.story = text(values.story, "story", 5000, true);
    data.focusItems = list(values.focusItems, "focusItems", 20, 180);
    for (const field of ["videoUrl", "client", "objective", "concept", "execution", "results", "eventDate", "location"] as const) {
      data[field] = text(values[field], field, field === "videoUrl" ? 2048 : 500);
    }
  } else {
    data.title = text(values.title, "title", 120, true);
    data.slug = slugify(text(values.slug || values.title, "slug", 120, true));
    data.text = text(values.text, "text", 1000, true);
  }

  if (!data.slug) throw Object.assign(new Error("A valid slug is required."), { status: 400 });
  return data;
}

function serializeTimestamp(value: unknown): string | null {
  if (value instanceof Timestamp) return value.toDate().toISOString();
  if (value instanceof Date) return value.toISOString();
  return typeof value === "string" ? value : null;
}

type SerializedItem = JsonRecord & { id: string; createdAt: string | null; updatedAt: string | null };

function serializeItem(id: string, data: JsonRecord): SerializedItem {
  return {
    id,
    ...data,
    createdAt: serializeTimestamp(data.createdAt),
    updatedAt: serializeTimestamp(data.updatedAt),
  };
}

async function assertUniqueSlug(resource: Resource, slug: string, exceptId?: string) {
  const { db } = getFirebaseServices();
  const snapshot = await db.collection(collections[resource]).where("slug", "==", slug).limit(2).get();
  if (snapshot.docs.some((doc: QueryDocumentSnapshot) => doc.id !== exceptId)) {
    throw Object.assign(new Error("A content item with this slug already exists."), { status: 409 });
  }
}

async function routeError(response: Response, error: unknown) {
  const candidate = error as { status?: number; message?: string };
  const status = candidate.status && candidate.status >= 400 && candidate.status < 600 ? candidate.status : 500;
  if (status >= 500) {
    console.error("Site content API request failed", error instanceof Error ? error.name : "unknown error");
    await reportApiFailure("Site content API request failed", status, response);
  }
  response.status(status).json({
    error: status === 500 ? "INTERNAL_ERROR" : "REQUEST_FAILED",
    message: status === 500 ? "The request could not be completed." : candidate.message,
  });
}

function validResource(value: string): value is Resource {
  return Object.prototype.hasOwnProperty.call(collections, value);
}

export const publicSiteContentRouter = Router();
publicSiteContentRouter.get("/", async (_request: Request, response: Response) => {
  try {
    const { db } = getFirebaseServices();
    const resources = Object.keys(collections) as Resource[];
    const snapshots = await Promise.all(resources.map((resource) => db.collection(collections[resource]).limit(500).get()));
    const content: Record<Resource, SerializedItem[]> = {
      services: [],
      clients: [],
      team: [],
      portfolio: [],
      "talent-areas": [],
    };

    resources.forEach((resource, index) => {
      content[resource] = (snapshots[index].docs as QueryDocumentSnapshot[])
        .map((doc) => serializeItem(doc.id, doc.data() as JsonRecord))
        .filter((item) => item.status === "published")
        .sort((left, right) => Number(left.sortOrder ?? 0) - Number(right.sortOrder ?? 0));
    });

    const settings = await db.collection("site_settings").doc("public").get();
    const pages = await db.collection("site_pages").doc("public").get();
    response.set("Cache-Control", cacheControl).json({
      settings: settings.exists ? serializeSettings(settings.data()) : null,
      pages: pages.exists ? parsePageContent(pages.data()) : null,
      managed: {
        services: snapshots[resources.indexOf("services")].size > 0,
        clients: snapshots[resources.indexOf("clients")].size > 0,
        team: snapshots[resources.indexOf("team")].size > 0,
        portfolio: snapshots[resources.indexOf("portfolio")].size > 0,
        talentAreas: snapshots[resources.indexOf("talent-areas")].size > 0,
        pages: pages.exists,
      },
      services: content.services,
      clients: content.clients,
      teamMembers: content.team,
      portfolioProjects: content.portfolio,
      talentAreas: content["talent-areas"],
    });
  } catch (error) {
    await routeError(response, error);
  }
});

export const adminSiteContentRouter = Router();
adminSiteContentRouter.use(requireCmsRole("admin", "editor"));

adminSiteContentRouter.get("/settings", requireCmsRole("admin"), async (_request, response) => {
  try {
    const { db } = getFirebaseServices();
    const snapshot = await db.collection("site_settings").doc("public").get();
    response.json({ settings: snapshot.exists ? serializeSettings(snapshot.data()) : defaultSettings });
  } catch (error) { await routeError(response, error); }
});

adminSiteContentRouter.put("/settings", requireCmsRole("admin"), async (request, response) => {
  try {
    if (!isRecord(request.body)) {
      response.status(400).json({ error: "INVALID_BODY", message: "A JSON object is required." });
      return;
    }
    const email = text(request.body.email, "email", 254, true).toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      response.status(400).json({ error: "INVALID_EMAIL", message: "Enter a valid contact email." });
      return;
    }
    const settings = {
      email,
      phone: text(request.body.phone, "phone", 40, true),
      address: text(request.body.address, "address", 300),
      city: text(request.body.city, "city", 100),
      footerDescription: text(request.body.footerDescription, "footerDescription", 500),
      instagram: optionalHttpsUrl(request.body.instagram, "instagram"),
      updatedAt: FieldValue.serverTimestamp(),
    };
    const reference = getFirebaseServices().db.collection("site_settings").doc("public");
    await reference.set(settings, { merge: true });
    const updated = await reference.get();
    response.json({ settings: serializeSettings(updated.data()) });
  } catch (error) { await routeError(response, error); }
});

adminSiteContentRouter.get("/pages", async (_request, response) => {
  try {
    const snapshot = await getFirebaseServices().db.collection("site_pages").doc("public").get();
    response.json({ pages: snapshot.exists ? parsePageContent(snapshot.data()) : null });
  } catch (error) { await routeError(response, error); }
});

adminSiteContentRouter.put("/pages", async (request, response) => {
  try {
    const pages = parsePageContent(request.body);
    const reference = getFirebaseServices().db.collection("site_pages").doc("public");
    await reference.set({ ...pages, updatedAt: FieldValue.serverTimestamp() });
    const updated = await reference.get();
    response.json({ pages: parsePageContent(updated.data()) });
  } catch (error) { await routeError(response, error); }
});

adminSiteContentRouter.get("/:resource", async (request, response) => {
  try {
    const resource = String(request.params.resource);
    if (!validResource(resource)) {
      response.status(404).json({ error: "CONTENT_TYPE_NOT_FOUND", message: "Unknown content type." });
      return;
    }
    const status = request.query.status;
    if (status !== undefined && status !== "all" && status !== "draft" && status !== "published") {
      response.status(400).json({ error: "INVALID_STATUS", message: "Unknown publication status." });
      return;
    }
    const { db } = getFirebaseServices();
    const snapshot = await db.collection(collections[resource]).limit(500).get();
    const items: SerializedItem[] = (snapshot.docs as QueryDocumentSnapshot[])
      .map((doc) => serializeItem(doc.id, doc.data() as JsonRecord))
      .filter((item) => !status || status === "all" || item.status === status)
      .sort((left, right) => Number(left.sortOrder ?? 0) - Number(right.sortOrder ?? 0));
    response.json({ items });
  } catch (error) { await routeError(response, error); }
});

adminSiteContentRouter.post("/:resource", async (request, response) => {
  try {
    const resource = String(request.params.resource);
    if (!validResource(resource)) {
      response.status(404).json({ error: "CONTENT_TYPE_NOT_FOUND", message: "Unknown content type." });
      return;
    }
    const payload = parseResource(resource, request.body);
    await assertUniqueSlug(resource, String(payload.slug));
    const now = Timestamp.now();
    const record = {
      ...payload,
      publishedAt: payload.status === "published" ? now : null,
      createdAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
    };
    const reference = await getFirebaseServices().db.collection(collections[resource]).add(record);
    response.status(201).json({ item: serializeItem(reference.id, { ...record, createdAt: now, updatedAt: now }) });
  } catch (error) { await routeError(response, error); }
});

adminSiteContentRouter.patch("/:resource/:id", async (request, response) => {
  try {
    const resource = String(request.params.resource);
    if (!validResource(resource)) {
      response.status(404).json({ error: "CONTENT_TYPE_NOT_FOUND", message: "Unknown content type." });
      return;
    }
    const { db } = getFirebaseServices();
    const reference = db.collection(collections[resource]).doc(String(request.params.id));
    const snapshot = await reference.get();
    if (!snapshot.exists) {
      response.status(404).json({ error: "CONTENT_NOT_FOUND", message: "Content item not found." });
      return;
    }
    const current = snapshot.data() as JsonRecord;
    const payload = parseResource(resource, request.body, current);
    await assertUniqueSlug(resource, String(payload.slug), snapshot.id);
    if (payload.status === "published" && current.status !== "published") payload.publishedAt = Timestamp.now();
    if (payload.status === "draft") payload.publishedAt = null;
    payload.updatedAt = FieldValue.serverTimestamp();
    await reference.update(payload);
    const updated = await reference.get();
    response.json({ item: serializeItem(updated.id, updated.data() as JsonRecord) });
  } catch (error) { await routeError(response, error); }
});

adminSiteContentRouter.delete("/:resource/:id", requireCmsRole("admin"), async (request, response) => {
  try {
    const resource = String(request.params.resource);
    if (!validResource(resource)) {
      response.status(404).json({ error: "CONTENT_TYPE_NOT_FOUND", message: "Unknown content type." });
      return;
    }
    const reference = getFirebaseServices().db.collection(collections[resource]).doc(String(request.params.id));
    const snapshot = await reference.get();
    if (!snapshot.exists) {
      response.status(404).json({ error: "CONTENT_NOT_FOUND", message: "Content item not found." });
      return;
    }
    await reference.delete();
    response.status(204).end();
  } catch (error) { await routeError(response, error); }
});
