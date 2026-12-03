// Check that the migration preserves the complete resource collection and its media.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const read = file => fs.readFileSync(path.join(root, file), 'utf8');
const pages = JSON.parse(read('content/pages.json')).filter(p => p.resource_content);
const originals = JSON.parse(read('content/constellation/pages.json')).filter(p => /^(?:translated-)?north-star-resources\//.test(p.slug));
const landing = read('resources.html');
assert.equal(pages.length, originals.length + 2, 'English and Spanish landing pages and every original guide');
const text = html => html.replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
// North Star en español keeps the original translated landing page wording.
const spanishLanding = read('resources/es/index.html');
assert.equal(text(read('content/resources/es/index.html')), text(read('content/constellation/pages/translated-north-star-resources.html')), 'Spanish landing wording retained');
for (const guide of pages.filter(p => p.path.startsWith('resources/es/') && p.resource_original)) {
  assert(spanishLanding.includes(`href="/${guide.path}"`), `${guide.path}: linked from North Star en español`);
  assert(read(guide.path).includes('href="/resources/es/index.html"'), `${guide.path}: Spanish parent link`);
}
assert(landing.includes('class="nav-sub" href="/resources/es/index.html"'), 'North Star en español is nested in the menu');
let embeds = 0;
for (const original of originals) {
  const page = pages.find(p => p.resource_original === original.slug);
  assert(page, `Transferred ${original.slug}`);
  const source = read(`content/constellation/pages/${original.slug}.html`);
  const copied = read(page.resource_content);
  const built = read(page.path);
  assert.equal(text(copied), text(source), `${page.path}: all guide wording retained`);
  const parent = page.path.startsWith('resources/es/') ? spanishLanding : landing;
  assert(parent.includes(`href="/${page.path}"`), `${page.path}: directly linked from its landing page`);
  assert(built.includes('class="site-header"') && built.includes('class="site-footer"'), `${page.path}: Curiosity layout`);
  assert(built.includes('href="/resources.html"'), `${page.path}: Resources parent link`);
  assert(!built.includes('href="/constellation/'), `${page.path}: no Constellation navigation`);
  for (const [, media] of source.matchAll(/(?:src|href)="([^\"]+)"/g)) {
    if (media.startsWith('/constellation/')) continue;
    assert(copied.includes(media), `${page.path}: retained image, embed, or external link ${media}`);
  }
  embeds += (source.match(/<iframe\b/g) || []).length;
}
for (const [slug, built] of [['north-star-resources', landing], ['translated-north-star-resources', spanishLanding]]) {
  const source = read(`content/constellation/pages/${slug}.html`);
  for (const [, media] of source.matchAll(/src="([^\"]+)"/g)) {
    assert(built.includes(media), `${slug} landing page retains ${media}`);
  }
  assert(!built.includes('href="/constellation/'), `${slug} landing links stay within Curiosity`);
}
assert(!landing.includes('lang="es" class="resource-spanish"'), 'Spanish resources live only on North Star en español');
assert(read('portfolio-support.html').includes('/resources/portfolio-examples.html'), 'Portfolio Support uses internal resources');
console.log(`PASS: ${originals.length} complete guides, ${embeds} embeds, landing images, direct hierarchy, and Curiosity navigation.`);
