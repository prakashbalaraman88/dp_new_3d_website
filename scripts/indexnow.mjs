// Tells Bing and other IndexNow search engines which pages exist.
// Run after a deploy that adds or changes pages: node scripts/indexnow.mjs
import { readdir } from 'node:fs/promises';

const host = 'www.dezignpool.com';
const keyFile = (await readdir(new URL('../public/', import.meta.url))).find((name) => /^[0-9a-f]{32}\.txt$/.test(name));
if (!keyFile) throw new Error('IndexNow key file missing from public/');
const key = keyFile.slice(0, -4);

const live = await fetch(`https://${host}/${keyFile}`).then((response) => response.text());
if (live.trim() !== key) throw new Error('IndexNow key file is not live yet');

const sitemap = await fetch(`https://${host}/sitemap.xml`).then((response) => response.text());
const urlList = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((match) => match[1]);
if (urlList.length === 0) throw new Error('Live sitemap lists no pages');

const response = await fetch('https://www.bing.com/indexnow', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json; charset=utf-8' },
  body: JSON.stringify({ host, key, urlList }),
});
console.log(`IndexNow: ${urlList.length} pages sent, HTTP ${response.status} ${await response.text()}`);
if (!response.ok) process.exitCode = 1;
