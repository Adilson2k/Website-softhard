import "dotenv/config";
import { clientLogos, defaultSitePages, defaultSiteSettings, defaultTalentAreas, defaultTeam, portfolioItems, serviceItems } from "../../shared/site-defaults.js";
import { FieldValue, getFirebaseServices, Timestamp } from "../src/firebase.js";

type SeedItem = { slug?: string; title?: string; name?: string };

function slugify(value: string) {
  return value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase()
    .replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 120);
}

async function seedCollection(collectionName: string, items: SeedItem[]) {
  const { db } = getFirebaseServices();
  const collection = db.collection(collectionName);
  const existing = await collection.limit(1).get();
  if (!existing.empty) {
    console.log(`${collectionName}: skipped (already contains content)`);
    return 0;
  }

  const batch = db.batch();
  const now = Timestamp.now();
  for (const [index, item] of items.entries()) {
    const slug = item.slug || slugify(item.title || item.name || "");
    if (!slug) throw new Error(`Cannot create a slug for an item in ${collectionName}.`);
    batch.set(collection.doc(slug), {
      ...item,
      slug,
      status: "published",
      sortOrder: index * 10,
      publishedAt: now,
      createdAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
    });
  }
  await batch.commit();
  console.log(`${collectionName}: imported ${items.length} items`);
  return items.length;
}

async function main() {
  const { db } = getFirebaseServices();
  const imported = await Promise.all([
    seedCollection("site_services", serviceItems),
    seedCollection("site_clients", clientLogos),
    seedCollection("site_team", defaultTeam),
    seedCollection("site_portfolio", portfolioItems),
    seedCollection("site_talent_areas", defaultTalentAreas),
  ]);
  const settings = db.collection("site_settings").doc("public");
  const existingSettings = await settings.get();
  if (existingSettings.exists) {
    console.log("site_settings/public: skipped (already configured)");
  } else {
    await settings.set({ ...defaultSiteSettings, updatedAt: FieldValue.serverTimestamp() });
    console.log("site_settings/public: imported default contact details");
  }
  const pages = db.collection("site_pages").doc("public");
  const existingPages = await pages.get();
  if (existingPages.exists) {
    console.log("site_pages/public: skipped (already configured)");
  } else {
    await pages.set({ ...defaultSitePages, updatedAt: FieldValue.serverTimestamp() });
    console.log("site_pages/public: imported default homepage and institutional pages");
  }
  console.log(`Initial website content import completed (${imported.reduce((sum, count) => sum + count, 0)} records).`);
}

await main();
