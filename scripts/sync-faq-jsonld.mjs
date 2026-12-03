// Rewrites the FAQPage block of the JSON-LD in index.html from the FAQ markup
// in the same file (.pff-src), so the two cannot drift.
//   node scripts/sync-faq-jsonld.mjs          write
//   node scripts/sync-faq-jsonld.mjs --check  exit 1 if out of date
import { readFileSync, writeFileSync } from 'node:fs';

const file = new URL('../index.html', import.meta.url);
const html = readFileSync(file, 'utf8');

const text = (s) => s.replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/\s+/g, ' ').trim();
const qa = [...html.matchAll(/<div class="pff-src-qa"><h3>([\s\S]*?)<\/h3><p>([\s\S]*?)<\/p><\/div>/g)]
  .map((m) => ({ q: text(m[1]), a: text(m[2]) }));
if (!qa.length) throw new Error('No FAQ markup found in index.html');

const re = /(<script type="application\/ld\+json">\n)([\s\S]*?)(\n<\/script>)/;
const m = html.match(re);
if (!m) throw new Error('No JSON-LD block found in index.html');
const data = JSON.parse(m[2]);
const faq = data['@graph'].find((n) => n['@type'] === 'FAQPage');
faq.mainEntity = qa.map(({ q, a }) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } }));

const next = html.replace(re, (_, a, __, c) => a + JSON.stringify(data, null, 2) + c);
if (process.argv.includes('--check')) {
  if (next !== html) { console.error('FAQ JSON-LD is out of date. Run: node scripts/sync-faq-jsonld.mjs'); process.exit(1); }
  console.log(`FAQ JSON-LD matches the page (${qa.length} questions).`);
} else {
  writeFileSync(file, next);
  console.log(`Wrote ${qa.length} questions to the FAQ JSON-LD.`);
}
