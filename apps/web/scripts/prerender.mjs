import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import React from "react";
import { renderToString } from "react-dom/server";
import { createServer } from "vite";

const projectRoot = process.cwd();
const configuredSiteUrl = new URL(
  process.env.VITE_SITE_URL || "https://website-softhard.vercel.app",
);
if (
  configuredSiteUrl.protocol !== "https:" ||
  configuredSiteUrl.pathname !== "/" ||
  configuredSiteUrl.search ||
  configuredSiteUrl.hash
) {
  throw new Error("VITE_SITE_URL must be an HTTPS origin without a path.");
}
const siteOrigin = configuredSiteUrl.origin;
const vite = await createServer({
  mode: "production",
  appType: "custom",
  server: { middlewareMode: true },
});

try {
  const { default: App } = await vite.ssrLoadModule("/src/App.tsx");
  const { notFoundRoute, pageMetadata, pageRoutes, getPageMetadata } =
    await vite.ssrLoadModule("/src/routes.ts");
  const templatePath = resolve(projectRoot, "dist/index.html");
  const template = await readFile(templatePath, "utf8");
  const rootPlaceholder = '<div id="root"></div>';

  if (!template.includes(rootPlaceholder)) {
    throw new Error("Could not find the #root element in dist/index.html");
  }

  async function prerenderPage(
    route,
    outputPath,
    metadata,
    robotsContent,
    { omitCanonical = false } = {},
  ) {
    const canonicalUrl = `${siteOrigin}${route === "/" ? "/" : `${route}/`}`;
    const renderedApp = renderToString(
      React.createElement(App, { initialPath: route }),
    );
    let html = template
      .replace(rootPlaceholder, `<div id="root">${renderedApp}</div>`)
      .replace(/<title>.*?<\/title>/, `<title>${metadata.title}</title>`)
      .replace(
        /<meta\s+name="description"\s+content="[^"]*"\s*\/>/,
        `<meta name="description" content="${metadata.description}" />`,
      )
      .replace(
        /<meta\s+property="og:title"\s+content="[^"]*"\s*\/>/,
        `<meta property="og:title" content="${metadata.title}" />`,
      )
      .replace(
        /<meta\s+property="og:description"\s+content="[^"]*"\s*\/>/,
        `<meta property="og:description" content="${metadata.description}" />`,
      )
      .replace(
        /<link\s+rel="canonical"\s+href="[^"]*"\s*\/>/,
        `<link rel="canonical" href="${canonicalUrl}" />`,
      )
      .replace(
        /<meta\s+property="og:url"\s+content="[^"]*"\s*\/>/,
        `<meta property="og:url" content="${canonicalUrl}" />`,
      )
      .replace(
        /<meta\s+name="twitter:title"\s+content="[^"]*"\s*\/>/,
        `<meta name="twitter:title" content="${metadata.title}" />`,
      )
      .replace(
        /<meta\s+name="twitter:description"\s+content="[^"]*"\s*\/>/,
        `<meta name="twitter:description" content="${metadata.description}" />`,
      )
      .replace(
        /<meta\s+name="robots"\s+content="[^"]*"\s*\/>/,
        `<meta name="robots" content="${robotsContent}" />`,
      );

    if (omitCanonical) {
      html = html
        .replace(/<link\s+rel="canonical"\s+href="[^"]*"\s*\/>/, "")
        .replace(/<meta\s+property="og:url"\s+content="[^"]*"\s*\/>/, "");
    }

    await mkdir(dirname(outputPath), { recursive: true });
    await writeFile(outputPath, html);
  }

  for (const route of pageRoutes) {
    const outputPath =
      route === "/"
        ? templatePath
        : resolve(projectRoot, "dist", route.slice(1), "index.html");
    await prerenderPage(
      route,
      outputPath,
      pageMetadata[route],
      "index, follow, max-image-preview:large",
    );
  }

  await prerenderPage(
    notFoundRoute,
    resolve(projectRoot, "dist", "404.html"),
    pageMetadata[notFoundRoute],
    "noindex, follow",
  );

  const dynamicArticleRoute = "/noticias/artigo-dinamico";
  await prerenderPage(
    dynamicArticleRoute,
    resolve(projectRoot, "dist", "blog-article.html"),
    getPageMetadata(dynamicArticleRoute),
    "index, follow, max-image-preview:large",
    { omitCanonical: true },
  );

  const sitemapUrls = pageRoutes
    .map((route) => `${siteOrigin}${route === "/" ? "/" : `${route}/`}`)
    .map((url) => `  <url><loc>${url}</loc></url>`)
    .join("\n");
  await writeFile(
    resolve(projectRoot, "dist", "sitemap.xml"),
    `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${sitemapUrls}\n</urlset>\n`,
  );

  const robotsPath = resolve(projectRoot, "dist", "robots.txt");
  const robots = await readFile(robotsPath, "utf8");
  const sitemapDirectives = [
    `Sitemap: ${siteOrigin}/sitemap.xml`,
    `Sitemap: ${siteOrigin}/api/posts/sitemap.xml`,
  ].join("\n");
  const robotsBody = robots
    .split(/\r?\n/)
    .filter((line) => !/^Sitemap:\s*\S+/i.test(line))
    .join("\n")
    .trimEnd();
  await writeFile(
    robotsPath,
    `${robotsBody}\n\n${sitemapDirectives}\n`,
  );
} finally {
  await vite.close();
}
