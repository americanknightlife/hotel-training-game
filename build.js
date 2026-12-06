#!/usr/bin/env node
/**
 * build.js — inlines src/ into a single distributable index.html
 *
 * Usage:  node build.js
 * Output: ./index.html  (self-contained, works offline, phone-friendly)
 *
 * To add a brand pack, edit src/brand-pack.json (see README).
 */
const fs = require('fs');
const path = require('path');

const SRC = path.join(__dirname, 'src');
const OUT = path.join(__dirname, 'index.html');

function read(file) {
  return fs.readFileSync(file, 'utf8');
}

function readJSON(file, label) {
  try {
    return JSON.parse(read(file));
  } catch (err) {
    console.error(`✖ Failed to parse ${label}: ${file}\n  ${err.message}`);
    process.exit(1);
  }
}

function embedJSON(value, label) {
  // Prevent </script> inside strings from breaking the page
  return JSON.stringify(value).replace(/<\//g, '<\\/');
}

// --- Load content ---------------------------------------------------------
const template = read(path.join(SRC, 'index.template.html'));
const engine = read(path.join(SRC, 'engine.js'));
const glossary = readJSON(path.join(SRC, 'content', 'glossary.json'), 'glossary');
const brandPack = fs.existsSync(path.join(SRC, 'brand-pack.json'))
  ? readJSON(path.join(SRC, 'brand-pack.json'), 'brand-pack')
  : { brandName: 'Your Hotel', standards: {} };

const chapterDir = path.join(SRC, 'chapters');
const chapterFiles = fs
  .readdirSync(chapterDir)
  .filter((f) => f.endsWith('.json'))
  .sort();

const chapters = chapterFiles.map((f) => {
  const data = readJSON(path.join(chapterDir, f), `chapter ${f}`);
  if (!data.id || !Array.isArray(data.scenes)) {
    console.error(`✖ Chapter file ${f} must have "id" and a "scenes" array.`);
    process.exit(1);
  }
  console.log(`  • loaded ${data.id} — ${data.title} (${data.scenes.length} scenes)`);
  return data;
});

// --- Assemble -------------------------------------------------------------
const html = template
  .replace('/*__ENGINE__*/', () => engine)
  .replace('__GLOSSARY_DATA__', () => embedJSON(glossary, 'glossary'))
  .replace('__CHAPTER_DATA__', () => embedJSON(chapters, 'chapters'))
  .replace('__BRAND_DATA__', () => embedJSON(brandPack, 'brand-pack'));

fs.writeFileSync(OUT, html, 'utf8');

const kb = (fs.statSync(OUT).size / 1024).toFixed(1);
console.log(`\n✔ Built index.html (${kb} KB) — ${chapters.length} chapter(s) inlined.`);
console.log('  Open it directly in a browser or publish it to GitHub Pages.');
