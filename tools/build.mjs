#!/usr/bin/env node
/* =====================================================================
   build.mjs — turns links and files into the site's content.

     films:   content.js YouTube links → images/films/<id>.jpg
                                       → assets/js/films-meta.js (title, channel)
     photos:  originals/photos/*.jpg   → images/photos/<id>-{m,l}.jpg
                                       → assets/js/photos.js

   Run:   node tools/build.mjs            do what is missing / changed
          node tools/build.mjs --force    fetch and rebuild everything
          node tools/build.mjs --prune    also delete files no longer used

   Needs only Node 18+ and macOS `sips`. No npm packages.
   The image code is lifted from the Junias Wölk build (tools/import.mjs).
   ===================================================================== */

import { execFileSync } from 'node:child_process';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const CONTENT = path.join(ROOT, 'assets/js/content.js');
const META = path.join(ROOT, 'assets/js/films-meta.js');
const PHOTOS_JS = path.join(ROOT, 'assets/js/photos.js');
const FILMS_OUT = path.join(ROOT, 'images/films');
const PHOTOS_SRC = path.join(ROOT, 'originals/photos');
const PHOTOS_OUT = path.join(ROOT, 'images/photos');
const SIPS = '/usr/bin/sips';
const SRGB = '/System/Library/ColorSync/Profiles/sRGB Profile.icc';
const EXT = new Set(['.jpg', '.jpeg', '.png', '.tif', '.tiff', '.heic']);
const FORCE = process.argv.includes('--force');
const PRUNE = process.argv.includes('--prune');

/* ---------- YouTube link → id (the same rule lives in app.js) ---------- */

export function youtubeId(url) {
  const m = String(url).match(/(?:youtu\.be\/|[?&]v=|\/(?:shorts|embed|live|v)\/)([\w-]{11})/);
  return m ? m[1] : null;
}
assert.equal(youtubeId('https://www.youtube.com/watch?v=aqz-KE-bpKQ'), 'aqz-KE-bpKQ');
assert.equal(youtubeId('https://youtu.be/_cMxraX_5RE?si=abc'), '_cMxraX_5RE');
assert.equal(youtubeId('https://www.youtube.com/watch?list=PL1&v=WhWc3b3KhnY&t=3s'), 'WhWc3b3KhnY');
assert.equal(youtubeId('https://youtube.com/shorts/UXqq0ZvbOnk?feature=share'), 'UXqq0ZvbOnk');
assert.equal(youtubeId('https://www.youtube-nocookie.com/embed/R6MlUcmOul8'), 'R6MlUcmOul8');
assert.equal(youtubeId('https://vimeo.com/12345'), null);

/* ---------- helpers ---------- */

const natural = (a, b) => a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' });
const sips = (args) => execFileSync(SIPS, args, { stdio: ['ignore', 'pipe', 'pipe'] }).toString();
const slug = (t) => t.toLowerCase().replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss')
  .normalize('NFKD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');

function pixelSize(file) {
  const out = sips(['-g', 'pixelWidth', '-g', 'pixelHeight', file]);
  const w = Number((out.match(/pixelWidth:\s*(\d+)/) || [])[1]);
  const h = Number((out.match(/pixelHeight:\s*(\d+)/) || [])[1]);
  if (!w || !h) throw new Error(`could not read dimensions of ${file}`);
  return { w, h };
}

function loadWindowFile(file) {
  const win = {};
  if (fs.existsSync(file)) new Function('window', fs.readFileSync(file, 'utf8'))(win);
  return win;
}

/* Published files carry no EXIF / XMP / IPTC (no GPS, no serial numbers). The colour profile stays. */
function stripMetadata(file) {
  const b = fs.readFileSync(file);
  if (b.readUInt16BE(0) !== 0xffd8) return;
  const keep = [b.subarray(0, 2)];
  let p = 2;
  while (p + 4 <= b.length && b[p] === 0xff) {
    const marker = b[p + 1];
    if (marker === 0xda) break;
    const len = b.readUInt16BE(p + 2);
    if (!(marker === 0xe1 || marker === 0xed || marker === 0xfe)) keep.push(b.subarray(p, p + 2 + len));
    p += 2 + len;
  }
  keep.push(b.subarray(p));
  fs.writeFileSync(file, Buffer.concat(keep));
}

/* EXIF orientation only — camera files stored sideways get their pixels turned once. */
function orientation(file) {
  const b = fs.readFileSync(file).subarray(0, 256 * 1024);
  if (b.length < 4 || b.readUInt16BE(0) !== 0xffd8) return 1;
  let p = 2;
  while (p + 4 <= b.length && b[p] === 0xff) {
    const marker = b[p + 1], len = b.readUInt16BE(p + 2);
    if (marker === 0xe1 && b.toString('latin1', p + 4, p + 10) === 'Exif\0\0') {
      const t = p + 10, le = b.toString('latin1', t, t + 2) === 'II';
      const u16 = (o) => (le ? b.readUInt16LE(o) : b.readUInt16BE(o));
      const u32 = (o) => (le ? b.readUInt32LE(o) : b.readUInt32BE(o));
      try {
        const ifd = t + u32(t + 4);
        for (let i = 0, n = u16(ifd); i < n; i++) if (u16(ifd + 2 + i * 12) === 0x0112) return u16(ifd + 10 + i * 12);
      } catch { /* damaged EXIF is not worth failing over */ }
      return 1;
    }
    if (marker === 0xda) break;
    p += 2 + len;
  }
  return 1;
}
const ROTATE = { 3: 180, 6: 90, 8: 270, 5: 90, 7: 270 };

/* Average colour via an 8×8 bmp — shown behind the photo while it loads. */
function averageTone(file, tmp) {
  const bmp = path.join(tmp, 'tone.bmp');
  sips(['-s', 'format', 'bmp', '-z', '8', '8', file, '--out', bmp]);
  const b = fs.readFileSync(bmp);
  const start = b.readUInt32LE(10), bpp = b.readUInt16LE(28) / 8;
  const w = Math.abs(b.readInt32LE(18)), h = Math.abs(b.readInt32LE(22));
  const stride = Math.ceil((w * bpp) / 4) * 4;
  let r = 0, g = 0, bl = 0, n = 0;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const o = start + y * stride + x * bpp;
    bl += b[o]; g += b[o + 1]; r += b[o + 2]; n++;
  }
  const hex = (v) => Math.round(v / n).toString(16).padStart(2, '0');
  return `#${hex(r)}${hex(g)}${hex(bl)}`;
}

/* ---------- films ---------- */

async function films(tmp) {
  const site = loadWindowFile(CONTENT).OLJEV;
  if (!site) throw new Error('assets/js/content.js does not define window.OLJEV');
  const meta = FORCE ? {} : (loadWindowFile(META).OLJEV_META || {});
  const used = new Set();
  const notes = [];

  for (const film of site.films || []) {
    const id = youtubeId(film.url);
    if (!id) { if (!/instagram\.com\//.test(film.url)) notes.push(`not a YouTube link, skipped: ${film.url}`); continue; } // Instagram: still is set by hand in content.js
    used.add(id);

    if (!meta[id]) {
      const r = await fetch(`https://www.youtube.com/oembed?format=json&url=${encodeURIComponent(`https://www.youtube.com/watch?v=${id}`)}`);
      if (r.ok) { const d = await r.json(); meta[id] = { title: d.title, channel: d.author_name }; }
      else notes.push(`${id}: YouTube returned ${r.status} for the title — private, deleted or embedding disabled?`);
    }

    const target = path.join(FILMS_OUT, `${id}.jpg`);
    if (fs.existsSync(target) && !FORCE) continue;
    let got = null;
    for (const name of ['maxresdefault', 'sddefault', 'hqdefault']) {
      const r = await fetch(`https://i.ytimg.com/vi/${id}/${name}.jpg`);
      if (r.ok) { got = { name, buf: Buffer.from(await r.arrayBuffer()) }; break; }
    }
    if (!got) { notes.push(`${id}: no still found on YouTube`); continue; }
    const raw = path.join(tmp, `${id}.jpg`);
    fs.writeFileSync(raw, got.buf);
    const { w, h } = pixelSize(raw);
    const args = ['-s', 'format', 'jpeg', '-s', 'formatOptions', '82'];
    if (h * 16 > w * 9 + 16) args.push('-c', String(Math.round((w * 9) / 16)), String(w)); // sd/hq are 4:3 letterboxed → centre 16:9
    if (w > 1280) args.push('--resampleWidth', '1280');
    sips([...args, raw, '--out', target]);
    stripMetadata(target);
    if (got.name !== 'maxresdefault') notes.push(`${id}: only a ${got.name} still exists (${w}px) — add a custom still: "images/films/…" for a sharper tile`);
  }

  const keep = Object.fromEntries(Object.entries(meta).filter(([k]) => used.has(k)));
  fs.writeFileSync(META, `/* Written by tools/build.mjs from YouTube — do not edit; type titles in content.js instead. */\nwindow.OLJEV_META = ${JSON.stringify(keep, null, 2)};\n`);

  const stale = fs.readdirSync(FILMS_OUT).filter((f) => f.endsWith('.jpg') && !used.has(f.slice(0, -4)) && /^[\w-]{11}\.jpg$/.test(f));
  if (PRUNE) stale.forEach((f) => fs.rmSync(path.join(FILMS_OUT, f)));
  return { count: used.size, notes, stale };
}

/* ---------- photos ---------- */

function photos(tmp) {
  const before = new Map((loadWindowFile(PHOTOS_JS).OLJEV_PHOTOS || []).map((p) => [p.id, p]));
  const files = fs.existsSync(PHOTOS_SRC)
    ? fs.readdirSync(PHOTOS_SRC).filter((f) => !f.startsWith('.') && EXT.has(path.extname(f).toLowerCase())).sort(natural)
    : [];
  const list = [], used = new Set(), notes = [];

  for (const file of files) {
    const id = slug(path.basename(file, path.extname(file))) || 'photo';
    if (used.has(id)) { notes.push(`${file}: same name as another file — skipped`); continue; }
    used.add(id);
    let source = path.join(PHOTOS_SRC, file);
    const turn = /\.jpe?g$/i.test(file) ? ROTATE[orientation(source)] : 0;
    if (turn) {
      const turned = path.join(tmp, `${id}.tif`);
      sips(['-s', 'format', 'tiff', '-r', String(turn), source, '--out', turned]);
      fs.utimesSync(turned, fs.statSync(source).atime, fs.statSync(source).mtime);
      source = turned;
    }
    const size = pixelSize(source);
    for (const spec of [{ key: 'm', width: 900, q: 78 }, { key: 'l', long: 2200, q: 84 }]) {
      const target = path.join(PHOTOS_OUT, `${id}-${spec.key}.jpg`);
      if (!FORCE && fs.existsSync(target) && fs.statSync(target).mtimeMs >= fs.statSync(source).mtimeMs) continue;
      const args = ['-s', 'format', 'jpeg', '-s', 'formatOptions', String(spec.q)];
      if (fs.existsSync(SRGB)) args.push('--matchTo', SRGB);
      if (spec.width && size.w > spec.width) args.push('--resampleWidth', String(spec.width));
      if (spec.long && Math.max(size.w, size.h) > spec.long) args.push('-Z', String(spec.long));
      sips([...args, source, '--out', target]);
      stripMetadata(target);
    }
    if (Math.max(size.w, size.h) < 1800) notes.push(`${file}: only ${size.w}×${size.h}px — will look soft full-screen`);
    const prev = before.get(id) || {};
    list.push({ id, w: size.w, h: size.h, tone: averageTone(path.join(PHOTOS_OUT, `${id}-m.jpg`), tmp), alt: prev.alt || '' });
    if (!prev.alt) notes.push(`${id}: no alt text yet — describe it in one sentence in assets/js/photos.js`);
  }

  const rows = list.map((p) => `  { id: ${JSON.stringify(p.id)}, w: ${p.w}, h: ${p.h}, tone: "${p.tone}", alt: ${JSON.stringify(p.alt)} }`);
  fs.writeFileSync(PHOTOS_JS, `/* Written by tools/build.mjs from originals/photos/ (sorted by file name).
   Only edit the alt text — it is kept on the next run. */
window.OLJEV_PHOTOS = [
${rows.join(',\n')}
];
`);
  const stale = fs.readdirSync(PHOTOS_OUT).filter((f) => /-(m|l)\.jpg$/.test(f) && !used.has(f.replace(/-(m|l)\.jpg$/, '')));
  if (PRUNE) stale.forEach((f) => fs.rmSync(path.join(PHOTOS_OUT, f)));
  return { count: list.length, notes, stale };
}

/* ---------- run ---------- */

if (!fs.existsSync(SIPS)) { console.error('Needs macOS `sips` at /usr/bin/sips.'); process.exit(1); }
fs.mkdirSync(FILMS_OUT, { recursive: true });
fs.mkdirSync(PHOTOS_OUT, { recursive: true });
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'oljev-build-'));
try {
  const f = await films(tmp);
  const p = photos(tmp);
  console.log(`\n  ${f.count} films · ${p.count} photos\n`);
  const stale = [...f.stale, ...p.stale];
  if (stale.length) console.log(`  ${stale.length} unused image file(s)${PRUNE ? ' deleted' : ' — run with --prune to delete'}\n`);
  const notes = [...f.notes, ...p.notes];
  if (notes.length) { console.log(`  ${notes.length} note(s):`); notes.forEach((n) => console.log(`   · ${n}`)); console.log(''); }
} finally {
  fs.rmSync(tmp, { recursive: true, force: true });
}
