// Menarik berita dari RSS beberapa media tepercaya lalu menggabungkannya ke news.json.
// Dijalankan otomatis tiap hari oleh GitHub Actions (.github/workflows/news.yml).
import { readFile, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';

// type "game" = semua item diterima, "tech" = semua item teknologi, "filter" = hanya yang cocok kata kunci
// Jika ada URL yang salah atau berubah, ganti di sini. Feed yang gagal dilewati dan dicatat di log Actions.
export const FEEDS = [
  { source: 'Liputan6.com',  url: 'https://feed.liputan6.com/rss/tekno',           type: 'filter' },
  { source: 'detikInet',     url: 'https://rss.detik.com/index.php/inet',          type: 'filter' },
  { source: 'Kompas.com',    url: 'https://tekno.kompas.com/rss',                  type: 'filter' },
  { source: 'CNN Indonesia', url: 'https://www.cnnindonesia.com/teknologi/rss',    type: 'filter' },
  { source: 'Antara',        url: 'https://www.antaranews.com/rss/tekno.xml',      type: 'filter' },
  { source: 'Tempo',         url: 'https://rss.tempo.co/tekno',                    type: 'filter' },
  { source: 'PC Gamer',      url: 'https://www.pcgamer.com/rss/',                  type: 'game' },
  { source: 'IGN',           url: 'https://feeds.feedburner.com/ign/all',          type: 'game' },
  { source: 'Game Developer',url: 'https://www.gamedeveloper.com/rss.xml',         type: 'game' },
  { source: 'Esports Insider',url: 'https://esportsinsider.com/feed',              type: 'game' },
  { source: 'The Verge',     url: 'https://www.theverge.com/rss/index.xml',        type: 'tech' },
  { source: 'TechCrunch',    url: 'https://techcrunch.com/feed/',                  type: 'tech' },
];

const PER_FEED = 12;
const KEEP = /\b(game|gim|gamer|esports?|e-sports?|mobile legends|mlbb|mpl|dota|valorant|league of legends|honor of kings|wild rift|free fire|pubg|roblox|steam|nintendo|playstation|ps5|xbox|gpu|nvidia|rtx|konsol|console)\b/i;
const MOBA = /mobile legends|mlbb|\bmpl\b|dota|league of legends|honor of kings|wild rift|arena of valor|\bmoba\b|\bm[5-9]\b world/i;
const PC = /\bsteam\b|\bpc\b|geforce|\brtx\b|windows|valve/i;
const TECH = /\bai\b|chip|gpu|semikonduktor|semiconductor|smartphone|nvidia|openai|anthropic|google|apple|microsoft|teknologi/i;

const decode = s => s
  .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
  .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#0?39;|&apos;/g, "'")
  .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(+n)).replace(/&amp;/g, '&')
  .replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();

const tag = (block, name) => {
  const m = block.match(new RegExp('<' + name + '(?:\\s[^>]*)?>([\\s\\S]*?)</' + name + '>', 'i'));
  return m ? decode(m[1]) : '';
};

export function parseFeed(xml) {
  const out = [];
  const blocks = xml.match(/<item[\s>][\s\S]*?<\/item>|<entry[\s>][\s\S]*?<\/entry>/gi) || [];
  for (const b of blocks) {
    const title = tag(b, 'title');
    let link = tag(b, 'link');
    if (!link) { const m = b.match(/<link[^>]*href=["']([^"']+)["']/i); link = m ? m[1] : ''; }
    const when = tag(b, 'pubDate') || tag(b, 'published') || tag(b, 'updated') || tag(b, 'dc:date');
    const ts = Date.parse(when);
    if (title && /^https:\/\//.test(link) && !isNaN(ts)) out.push({ title, url: link, ts });
  }
  return out;
}

const wibDate = ts => new Date(ts).toLocaleDateString('sv-SE', { timeZone: 'Asia/Jakarta' });
const norm = s => s.toLowerCase().replace(/[^a-z0-9]+/g, '');
const idOf = url => 'rss-' + createHash('sha1').update(url).digest('hex').slice(0, 12);

export function toItem(f, e) {
  const text = e.title;
  let category = f.type === 'tech' ? 'Tech' : 'Industri Game';
  if (MOBA.test(text)) category = 'MOBA';
  else if (f.type !== 'tech' && PC.test(text)) category = 'PC';
  else if (f.type === 'filter' && !KEEP.test(text) && TECH.test(text)) category = 'Tech';
  return { id: idOf(e.url), title: e.title.slice(0, 200), summary: '', category, source: f.source, url: e.url, date: wibDate(e.ts), ts: e.ts };
}

export function merge(existing, fresh, now = new Date()) {
  const month = wibDate(now.getTime()).slice(0, 7);
  const seenUrl = new Set(), seenTitle = new Set(), out = [];
  for (const n of [...fresh, ...existing]) {          // berita baru diutamakan
    if (!n || !n.url || !n.date || n.date.slice(0, 7) !== month) continue;   // buang bulan lalu
    const k = norm(n.title || '');
    if (seenUrl.has(n.url) || (k && seenTitle.has(k))) continue;
    seenUrl.add(n.url); if (k) seenTitle.add(k); out.push(n);
  }
  return out.sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : (b.ts || 0) - (a.ts || 0)));
}

async function pull(f) {
  const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), 15000);
  try {
    const r = await fetch(f.url, { signal: ctl.signal, headers: { 'User-Agent': 'Mozilla/5.0 (news-bot; +github-actions)', Accept: 'application/rss+xml, application/xml, text/xml, */*' } });
    if (!r.ok) throw new Error('HTTP ' + r.status);
    const items = parseFeed(await r.text());
    const wanted = items.filter(e => f.type !== 'filter' || KEEP.test(e.title) || TECH.test(e.title)).sort((a, b) => b.ts - a.ts).slice(0, PER_FEED);
    console.log(`OK    ${f.source}: ${items.length} item, ${wanted.length} dipakai`);
    return wanted.map(e => toItem(f, e));
  } catch (err) {
    console.log(`GAGAL ${f.source}: ${err.message}`);
    return [];
  } finally { clearTimeout(t); }
}

async function main() {
  let existing = [];
  try { existing = JSON.parse(await readFile('news.json', 'utf8')); } catch {}
  const fresh = (await Promise.all(FEEDS.map(pull))).flat();
  const merged = merge(existing, fresh);
  await writeFile('news.json', JSON.stringify(merged, null, 1) + '\n');
  console.log(`news.json: ${existing.length} lama + ${fresh.length} baru => ${merged.length} berita bulan ini`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) main();
