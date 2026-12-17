import type { SitePagesContent } from "../../../shared/site-defaults";

const configuredApiUrl = (import.meta.env.VITE_API_URL ?? "").replace(/\/+$/, "");
const API_BASE_URL = /\/api$/i.test(configuredApiUrl) ? configuredApiUrl : `${configuredApiUrl}/api`;

export type PublicPost = {
  id: string;
  title: string;
  slug: string;
  content: string;
  excerpt: string;
  coverImage: string;
  mediaUrl?: string;
  author: string;
  category: string;
  tags: string[];
  publishedAt: string | null;
  seo?: {
    metaTitle: string;
    metaDescription: string;
  };
};

export type PublicService = {
  id: string;
  slug: string;
  title: string;
  category: string;
  description: string;
  detail: string;
  image: string;
  supportItems: string[];
};

export type PublicClient = { id: string; name: string; image: string };

export type PublicTeamMember = {
  id: string;
  slug: string;
  name: string;
  role: string;
  image: string;
  instagram: string;
  bio?: string;
};

export type PublicPortfolioProject = {
  id: string;
  slug: string;
  title: string;
  category: string;
  format: "projects-campaigns" | "event-coverage" | "audiovisual-production" | "digital-communication";
  image: string;
  alt: string;
  summary: string;
  story: string;
  focusItems: string[];
  videoUrl: string;
  client: string;
  objective: string;
  concept: string;
  execution: string;
  results: string;
  eventDate: string;
  location: string;
};

export type PublicTalentArea = { id: string; slug: string; title: string; text: string };

export type PublicSiteContent = {
  managed: {
    services: boolean;
    clients: boolean;
    team: boolean;
    portfolio: boolean;
    talentAreas: boolean;
    pages: boolean;
  };
  pages: SitePagesContent | null;
  settings: {
    email: string;
    phone: string;
    address: string;
    city: string;
    footerDescription: string;
    instagram: string;
  } | null;
  services: PublicService[];
  clients: PublicClient[];
  teamMembers: PublicTeamMember[];
  portfolioProjects: PublicPortfolioProject[];
  talentAreas: PublicTalentArea[];
};

export type LeadSubmission = {
  name: string;
  email: string;
  organization?: string;
  phone?: string;
  interest: string;
  message: string;
  sourcePage: string;
  website?: string;
};

export type ApplicationSubmission = {
  name: string;
  email: string;
  phone?: string;
  interest: string;
  portfolio?: string;
  message: string;
  website?: string;
  resume?: {
    filename: string;
    base64: string;
  };
};

async function responseError(response: Response, fallback: string): Promise<Error> {
  try {
    const data: unknown = await response.json();
    if (typeof data === "object" && data !== null && "message" in data && typeof data.message === "string") {
      return new Error(data.message);
    }
  } catch {
    // Use a generic error when the API response isn't JSON.
  }
  return new Error(fallback);
}

export async function getApiHealth(signal?: AbortSignal) {
  const response = await fetch(`${API_BASE_URL}/health`, { signal });

  if (!response.ok) {
    throw new Error(`API health check failed: ${response.status}`);
  }

  const data: unknown = await response.json();
  if (
    typeof data !== "object" ||
    data === null ||
    !("status" in data) ||
    typeof data.status !== "string"
  ) {
    throw new Error("API returned an invalid health response");
  }

  return { status: data.status };
}

export async function getPublicPosts(signal?: AbortSignal): Promise<PublicPost[]> {
  const response = await fetch(`${API_BASE_URL}/posts`, { signal });
  if (!response.ok) throw await responseError(response, "Could not load the news.");
  const data: unknown = await response.json();
  if (typeof data !== "object" || data === null || !("items" in data) || !Array.isArray(data.items)) {
    throw new Error("The API returned an invalid posts response.");
  }
  return data.items.filter((item): item is PublicPost =>
    typeof item === "object" && item !== null &&
    "id" in item && typeof item.id === "string" &&
    "title" in item && typeof item.title === "string" &&
    "slug" in item && typeof item.slug === "string" &&
    "content" in item && typeof item.content === "string" &&
    "category" in item && typeof item.category === "string",
  );
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function hasStrings(value: unknown, fields: string[]): value is Record<string, unknown> {
  return isRecord(value) && fields.every((field) => typeof value[field] === "string");
}

function isStringArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((item) => typeof item === "string");
}

function isPageIntro(value: unknown): boolean {
  return hasStrings(value, ["eyebrow", "title", "highlight", "description"]);
}

function isSitePagesContent(value: unknown): value is SitePagesContent {
  if (!isRecord(value) || !isRecord(value.homepage) || !isRecord(value.about) || !isRecord(value.products)) return false;
  const { homepage, about, products } = value;
  if (!isRecord(homepage.about) || !isRecord(homepage.product) || !isPageIntro(about.intro) || !isPageIntro(products.intro)) return false;
  const heroSlides = homepage.heroSlides;
  const highlights = homepage.highlights;
  const values = about.values;
  return Array.isArray(heroSlides) && heroSlides.length > 0 && heroSlides.every((slide) =>
    hasStrings(slide, ["image", "eyebrow", "title", "highlight", "description", "action", "href"]),
  ) && Array.isArray(highlights) && highlights.every((item) =>
    hasStrings(item, ["number", "title", "description", "href"]),
  ) && hasStrings(homepage.about, [
    "kicker", "title", "highlight", "description", "linkLabel", "showcaseImage", "showcaseAlt",
    "showcaseEyebrow", "showcaseTitle", "showcaseDescription", "showcaseLinkLabel",
  ]) && isStringArray(homepage.about.ribbonItems) && hasStrings(homepage.product, [
    "sectionNumber", "eyebrow", "title", "highlight", "description", "spotlightTitle",
    "headline", "summary", "closing", "actionLabel", "href",
  ]) && isStringArray(homepage.product.details) && hasStrings(about, [
    "storyKicker", "storyTitle", "storyHighlight", "storyDescription", "storyImage", "storyImageAlt",
    "storyCaption", "ceoImage", "ceoImageAlt", "ceoEyebrow", "ceoHeading", "ceoQuote", "ceoName",
    "valuesKicker", "valuesTitle", "valuesHighlight", "ctaTitle", "ctaLabel",
  ]) && Array.isArray(values) && values.every((item) => hasStrings(item, ["title", "text"])) &&
  hasStrings(products, [
    "sectionKicker", "sectionTitle", "sectionHighlight", "sectionDescription", "productAction",
    "relatedKicker", "relatedTitle", "relatedDescription", "relatedAction",
  ]);
}

export async function getPublicSiteContent(signal?: AbortSignal): Promise<PublicSiteContent> {
  const response = await fetch(`${API_BASE_URL}/content`, { signal });
  if (!response.ok) throw await responseError(response, "Could not load website content.");
  const payload: unknown = await response.json();
  if (!isRecord(payload) || !isRecord(payload.managed)) {
    throw new Error("The API returned an invalid site content response.");
  }
  const managed = payload.managed;
  const managedFields = ["services", "clients", "team", "portfolio", "talentAreas", "pages"];
  if (!managedFields.every((field) => typeof managed[field] === "boolean")) {
    throw new Error("The API returned invalid content management metadata.");
  }

  const settings = payload.settings;
  if (settings !== null && settings !== undefined && !hasStrings(settings, ["email", "phone", "address", "city", "footerDescription", "instagram"])) {
    throw new Error("The API returned invalid site settings.");
  }
  const pages = payload.pages;
  if (pages !== null && pages !== undefined && !isSitePagesContent(pages)) {
    throw new Error("The API returned invalid institutional page content.");
  }
  const services = Array.isArray(payload.services) ? payload.services.filter((item): item is PublicService =>
    hasStrings(item, ["id", "slug", "title", "category", "description", "detail", "image"]) && isStringArray(item.supportItems),
  ) : [];
  const clients = Array.isArray(payload.clients) ? payload.clients.filter((item): item is PublicClient =>
    hasStrings(item, ["id", "name", "image"]),
  ) : [];
  const teamMembers = Array.isArray(payload.teamMembers) ? payload.teamMembers.filter((item): item is PublicTeamMember =>
    hasStrings(item, ["id", "slug", "name", "role", "image", "instagram"]) &&
    (!("bio" in item) || typeof item.bio === "string"),
  ) : [];
  const portfolioProjects = Array.isArray(payload.portfolioProjects) ? payload.portfolioProjects.filter((item): item is PublicPortfolioProject =>
    hasStrings(item, ["id", "slug", "title", "category", "format", "image", "alt", "summary", "story", "videoUrl", "client", "objective", "concept", "execution", "results", "eventDate", "location"]) &&
    isStringArray(item.focusItems) &&
    ["projects-campaigns", "event-coverage", "audiovisual-production", "digital-communication"].includes(String(item.format)),
  ) : [];
  const talentAreas = Array.isArray(payload.talentAreas) ? payload.talentAreas.filter((item): item is PublicTalentArea =>
    hasStrings(item, ["id", "slug", "title", "text"]),
  ) : [];

  return {
    managed: {
      services: managed.services as boolean,
      clients: managed.clients as boolean,
      team: managed.team as boolean,
      portfolio: managed.portfolio as boolean,
      talentAreas: managed.talentAreas as boolean,
      pages: managed.pages as boolean,
    },
    pages: pages && isSitePagesContent(pages) ? pages : null,
    settings: settings && hasStrings(settings, ["email", "phone", "address", "city", "footerDescription", "instagram"])
      ? {
          email: settings.email as string,
          phone: settings.phone as string,
          address: settings.address as string,
          city: settings.city as string,
          footerDescription: settings.footerDescription as string,
          instagram: settings.instagram as string,
        }
      : null,
    services,
    clients,
    teamMembers,
    portfolioProjects,
    talentAreas,
  };
}

export async function getPublicPost(slug: string, signal?: AbortSignal): Promise<PublicPost> {
  const response = await fetch(`${API_BASE_URL}/posts/${encodeURIComponent(slug)}`, { signal });
  if (!response.ok) throw await responseError(response, "Could not load this article.");
  const data: unknown = await response.json();
  if (typeof data !== "object" || data === null || !("id" in data) || typeof data.id !== "string" || !("slug" in data) || typeof data.slug !== "string" || !("title" in data) || typeof data.title !== "string" || !("content" in data) || typeof data.content !== "string") {
    throw new Error("The API returned an invalid article response.");
  }
  return data as PublicPost;
}

export async function submitLead(payload: LeadSubmission): Promise<boolean> {
  const response = await fetch(`${API_BASE_URL}/leads`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!response.ok) throw await responseError(response, "Could not send your message.");
  return response.status === 201;
}

export async function submitApplication(payload: ApplicationSubmission): Promise<boolean> {
  const response = await fetch(`${API_BASE_URL}/applications`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!response.ok) throw await responseError(response, "Não foi possível enviar a candidatura.");
  return response.status === 201;
}
