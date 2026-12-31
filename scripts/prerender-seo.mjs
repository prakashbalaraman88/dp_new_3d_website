import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const distPath = path.join(projectRoot, 'dist');
const indexPath = path.join(distPath, 'index.html');

const escapeHtml = (value) => value
  .toString()
  .replaceAll('&', '&amp;')
  .replaceAll('<', '&lt;')
  .replaceAll('>', '&gt;')
  .replaceAll('"', '&quot;');

const escapeRegExp = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const replaceMeta = (html, attribute, key, content) => {
  const pattern = new RegExp(`<meta(?=[^>]*\\b${attribute}="${escapeRegExp(key)}")[^>]*>`, 'i');
  if (!pattern.test(html)) throw new Error(`Missing ${attribute}="${key}" in dist/index.html`);
  return html.replace(pattern, `<meta data-rh="true" ${attribute}="${key}" content="${escapeHtml(content)}">`);
};

const replaceCanonical = (html, canonical) => {
  const pattern = /<link(?=[^>]*\brel="canonical")[^>]*>/i;
  if (!pattern.test(html)) throw new Error('Missing canonical link in dist/index.html');
  return html.replace(pattern, `<link data-rh="true" rel="canonical" href="${escapeHtml(canonical)}">`);
};

const replacePageSchema = (html, schema) => {
  const pattern = /<script(?=[^>]*\bid="route-page-schema")[^>]*>[\s\S]*?<\/script>/i;
  if (!pattern.test(html)) throw new Error('Missing route-page-schema in dist/index.html');
  const json = JSON.stringify(schema).replaceAll('<', '\\u003c');
  return html.replace(pattern, `<script data-rh="true" id="route-page-schema" type="application/ld+json">${json}</script>`);
};

const appendHeadTags = (html, tags) => tags.length === 0
  ? html
  : html.replace('</head>', `    ${tags.join('\n    ')}\n  </head>`);

const replaceRoot = (html, content) => {
  const pattern = /<div id="root"><\/div>/i;
  if (!pattern.test(html)) throw new Error('Missing empty root element in dist/index.html');
  // The function form keeps "$" in page copy literal.
  return html.replace(pattern, () => `<div id="root"><div data-prerender>${content}</div></div>`);
};

// React's markup, reduced to what a crawler reads: text, headings, lists and
// links. Photos become their alt text, because browsers fetch even hidden
// images. Works on our own renderer's output only, not arbitrary HTML.
const readableMarkup = (markup) => markup
  .replace(/<(form|svg|style|script|video|canvas|iframe|select)\b[\s\S]*?<\/\1>/g, ' ')
  .replace(/<input\b[^>]*>|<\/?button\b[^>]*>/g, ' ')
  .replace(/ (?:class|style|tabindex|data-[\w-]+)="[^"]*"/g, '')
  .replace(/<img\b[^>]* alt="([^"]+)"[^>]*>/g, '<span>Photo: $1.</span>')
  .replace(/<img\b[^>]*>/g, ' ')
  .replace(/></g, '> <');

const wordCount = (markup) => markup.replace(/<[^>]*>/g, ' ').split(/\s+/).filter(Boolean).length;

const sitemapXml = (routes) => `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${routes.map((route) => `  <url>
    <loc>${escapeHtml(route.canonical)}</loc>${route.modifiedAt || route.publishedAt ? `
    <lastmod>${escapeHtml(route.modifiedAt ?? route.publishedAt)}</lastmod>` : ''}
  </url>`).join('\n')}
</urlset>
`;

const rssXml = (posts, blogPostPath, siteUrl, canonicalUrl) => `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0">
  <channel>
    <title>The Bangalore Edit by DezignPool</title>
    <link>${canonicalUrl('/blog')}</link>
    <description>Research-led stories on Bangalore interiors, climate, materials and residential design.</description>
    <language>en-IN</language>
${posts.map((post) => `    <item>
      <title>${escapeHtml(post.title)}</title>
      <link>${escapeHtml(canonicalUrl(blogPostPath(post)))}</link>
      <guid isPermaLink="true">${siteUrl}${escapeHtml(blogPostPath(post))}</guid>
      <pubDate>${new Date(`${post.publishedAt}T06:00:00+05:30`).toUTCString()}</pubDate>
      <description>${escapeHtml(post.description)}</description>
    </item>`).join('\n')}
  </channel>
</rss>
`;

const outputName = (routePath) => routePath === '/'
  ? 'index.html'
  : `${routePath.slice(1).replaceAll('/', '-')}.html`;

const vite = await createServer({
  root: projectRoot,
  configFile: false,
  logLevel: 'silent',
  appType: 'custom',
  optimizeDeps: { noDiscovery: true },
  // gsap ships ES modules without declaring them; older Node versions need Vite to load it.
  ssr: { noExternal: ['gsap'] },
  server: { middlewareMode: true },
});

try {
  const {
    SITE_URL,
    canonicalUrl,
    getIndexableRouteMeta,
    imageForMeta,
    pageSchemaForMeta,
    robotsForMeta,
  } = await vite.ssrLoadModule('/src/config/seo.ts');
  const {
    allBlogPosts,
    blogPostPath,
  } = await vite.ssrLoadModule('/src/content/blog/index.ts');
  const { renderPage } = await vite.ssrLoadModule('/src/prerender.tsx');
  const routes = getIndexableRouteMeta();
  const paths = new Set(routes.map((route) => route.path));
  const canonicals = new Set(routes.map((route) => route.canonical));

  const requiredPaths = ['/', '/about', '/services', '/projects', '/calculator', '/interior-calculator', '/privacy', '/blog'];
  if (routes.length < 13 || paths.size !== routes.length || canonicals.size !== routes.length || requiredPaths.some((routePath) => !paths.has(routePath))) {
    throw new Error(`Expected at least 13 unique SEO routes including the journal, received ${routes.length}`);
  }

  const template = await readFile(indexPath, 'utf8');
  await mkdir(distPath, { recursive: true });

  for (const route of routes) {
    const image = imageForMeta(route);
    let html = template.replace(/<title>[\s\S]*?<\/title>/i, `<title>${escapeHtml(route.title)}</title>`);
    html = replaceMeta(html, 'name', 'description', route.description);
    html = replaceMeta(html, 'name', 'robots', robotsForMeta(route));
    html = replaceMeta(html, 'property', 'og:type', route.type ?? 'website');
    html = replaceMeta(html, 'property', 'og:url', route.canonical);
    html = replaceMeta(html, 'property', 'og:title', route.title);
    html = replaceMeta(html, 'property', 'og:description', route.description);
    html = replaceMeta(html, 'property', 'og:image', image);
    html = replaceMeta(html, 'property', 'og:image:secure_url', image);
    html = replaceMeta(html, 'property', 'og:image:type', image.endsWith('.png') ? 'image/png' : 'image/webp');
    html = replaceMeta(html, 'name', 'twitter:title', route.title);
    html = replaceMeta(html, 'name', 'twitter:description', route.description);
    html = replaceMeta(html, 'name', 'twitter:image', image);
    html = replaceCanonical(html, route.canonical);
    html = replacePageSchema(html, pageSchemaForMeta(route));
    html = appendHeadTags(html, [
      route.publishedAt ? `<meta property="article:published_time" content="${escapeHtml(route.publishedAt)}">` : '',
      route.modifiedAt ? `<meta property="article:modified_time" content="${escapeHtml(route.modifiedAt)}">` : '',
      route.author ? `<meta property="article:author" content="${escapeHtml(route.author)}">` : '',
    ].filter(Boolean));

    const content = readableMarkup(renderPage(route.path))
      .replace(/href="(\/[^"#?]+)"/g, (link, target) => paths.has(target) ? `href="${target}/"` : link);
    const words = wordCount(content);
    if (!/<h[12]\b/.test(content) || words < 100) {
      throw new Error(`Readable text missing for ${route.path}: ${words} words`);
    }
    html = replaceRoot(html, content);

    const expectedTitle = `<title>${escapeHtml(route.title)}</title>`;
    const expectedDescription = `<meta data-rh="true" name="description" content="${escapeHtml(route.description)}">`;
    const expectedCanonical = `<link data-rh="true" rel="canonical" href="${route.canonical}">`;
    if (!html.includes(expectedTitle) || !html.includes(expectedDescription) || !html.includes(expectedCanonical)) {
      throw new Error(`Route metadata validation failed for ${route.path}`);
    }

    await writeFile(path.join(distPath, outputName(route.path)), html, 'utf8');
    if (route.path !== '/') {
      // Render serves this at the canonical trailing-slash address, e.g. /about/.
      const folder = path.join(distPath, route.path);
      await mkdir(folder, { recursive: true });
      await writeFile(path.join(folder, 'index.html'), html, 'utf8');
    }
    console.log(`${String(words).padStart(5)} words  ${route.path}`);
  }

  await writeFile(path.join(distPath, 'sitemap.xml'), sitemapXml(routes), 'utf8');
  await writeFile(path.join(distPath, 'feed.xml'), rssXml(allBlogPosts, blogPostPath, SITE_URL, canonicalUrl), 'utf8');

  console.log(`SEO prerender: wrote and validated ${routes.length} route documents.`);
} finally {
  await vite.close();
}
