import { dateKey, daysBetween, formatLong } from './date';
import { dayLabel } from './days';
import { euro, listInfo } from './ideas';
import { kindInfo } from './kinds';
import { isVideo, type AppData, type BookConfig, type BookCover, type BookFormat, type Idea, type Memory, type Person } from './types';

// The book is plain HTML/CSS (one <section> per page). The app shows it as a preview and prints it to PDF.

export const FORMATS: Record<BookFormat, { label: string; w: number; h: number; hint: string }> = {
  square: { label: 'Quadratisch 21 × 21 cm', w: 210, h: 210, hint: 'Klassisches Fotobuch-Format' },
  a4: { label: 'A4 hoch · 21 × 29,7 cm', w: 210, h: 297, hint: 'Groß, viel Platz für Text' },
  a5: { label: 'A5 hoch · 14,8 × 21 cm', w: 148, h: 210, hint: 'Handlich wie ein Roman' },
};

export const COVERS: { value: BookCover; label: string; hint: string }[] = [
  { value: 'leinen', label: 'Leinen', hint: 'Edler Einband in eurer Farbe, Titel in Gold, Foto im Fenster' },
  { value: 'foto', label: 'Foto', hint: 'Euer Foto über die ganze Seite' },
  { value: 'polaroid', label: 'Polaroid', hint: 'Cremeweiß mit schräg eingeklebtem Polaroid' },
  { value: 'minimal', label: 'Minimal', hint: 'Ganz ruhig: große 2512, feine Linie' },
];

export const DEFAULT_BOOK: BookConfig = { cover: 'leinen', format: 'square', trips: true, questions: true, days: true, bucket: false };

const BLEED = 3;
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
const nl = (s: string) => esc(s).replace(/\n/g, '<br>');
const dmy = (key: string) => key.split('-').reverse().join('.');

/** turns a stored photo into something an <img> can show (data URL or file URI) at about `width` px */
export type ImageSource = (name: string, width: number) => Promise<string>;

export interface BookInput {
  data: AppData;
  cfg: BookConfig;
  names: Record<Person, string>;
  accent: string;
  img: ImageSource;
  /** @font-face rules (embedded fonts); empty = system fonts */
  fontCss?: string;
  /** small images for the in-app preview */
  preview?: boolean;
  /** only the cover (fast preview of the design) */
  coverOnly?: boolean;
  onProgress?: (done: number, total: number) => void;
}

const coverOf = (m: Memory) => {
  const c = m.photos[m.cover];
  return c && !isVideo(c) ? c : m.photos.find((p) => !isVideo(p));
};

/** memories that go into the book, oldest first */
export function bookMemories(data: AppData, cfg: BookConfig): Memory[] {
  const today = dateKey();
  const out = new Set(cfg.excluded ?? []);
  return data.memories.filter((m) => m.date <= today && !m.draft && !out.has(m.id)).sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : a.createdAt - b.createdAt));
}

/** trips that were planned in the travel planner */
export const bookTrips = (data: AppData) => data.ideas.filter((i) => i.list === 'reisen' && i.trip && (i.done || (i.trip.bookings?.length ?? 0) > 0 || (i.trip.days?.length ?? 0) > 0)).sort((a, b) => ((a.trip?.date ?? '9') < (b.trip?.date ?? '9') ? -1 : 1));

export const DEFAULT_TITLE = 'Unsere Geschichte';

export async function buildBookHtml(o: BookInput): Promise<{ html: string; pages: number }> {
  const { data, cfg, names } = o;
  const f = FORMATS[cfg.format];
  const b = cfg.bleed ? BLEED : 0;
  const W = f.w + 2 * b;
  const H = f.h + 2 * b;
  const small = cfg.format === 'a5';
  const pad = (small ? 13 : 17) + b;
  const px = (mm: number) => Math.round((mm / 25.4) * (o.preview ? 110 : 300)); // image width for print / preview
  const memories = bookMemories(data, cfg);
  const couple = `${names.a} & ${names.b}`;
  const title = cfg.title?.trim() || DEFAULT_TITLE;
  const subtitle = cfg.subtitle?.trim() || couple;
  const together = data.settings.togetherSince;
  const pages: string[] = [];
  const total = memories.length + 4;
  let done = 0;
  const tick = () => o.onProgress?.(++done, total);

  // ---------- cover
  const coverName = cfg.coverPhoto ?? memories.filter((m) => m.favorite).map(coverOf).find(Boolean) ?? memories.map(coverOf).find(Boolean);
  const coverSrc = coverName ? await o.img(coverName, px(W)) : '';
  pages.push(coverPage(cfg.cover, { title, subtitle, coverSrc, accent: o.accent, years: yearsSpan(memories), count: memories.length }));
  tick();
  if (o.coverOnly) return { html: wrap(pages, o, W, H, pad, small), pages: 1 };

  // ---------- first inner page: dedication
  pages.push(`<section class="page center"><div class="kicker">${esc(couple)}</div><h1 class="t">${esc(title)}</h1>
    ${together ? `<div class="meta">zusammen seit ${esc(formatLong(together))}</div>` : ''}
    ${cfg.dedication?.trim() ? `<p class="dedication">${nl(cfg.dedication.trim())}</p>` : ''}
    <div class="ornament">♥</div></section>`);

  // ---------- chapters per year
  const byYear = new Map<string, Memory[]>();
  for (const m of memories) byYear.set(m.date.slice(0, 4), [...(byYear.get(m.date.slice(0, 4)) ?? []), m]);
  for (const [year, list] of byYear) {
    const strip = await Promise.all(list.map(coverOf).filter(Boolean).slice(0, 3).map((n) => o.img(n!, px(W / 3))));
    pages.push(`<section class="page chapter"><div class="year">${year}</div>
      <h2 class="t">${esc(cfg.chapters?.[year]?.trim() || chapterDefault(year, together))}</h2>
      <div class="meta">${list.length} ${list.length === 1 ? 'Erinnerung' : 'Erinnerungen'}</div>
      ${strip.filter(Boolean).length ? `<div class="strip">${strip.filter(Boolean).map((s) => `<img src="${s}">`).join('')}</div>` : ''}</section>`);
    for (const m of list) {
      pages.push(await memoryPage(m, o, px(W - 2 * pad), px((W - 2 * pad) / 2)));
      tick();
    }
  }

  // ---------- trips
  const trips = cfg.trips !== false ? bookTrips(data) : [];
  if (trips.length) {
    pages.push(`<section class="page chapter"><div class="year small">✈</div><h2 class="t">Unsere Reisen</h2><div class="meta">${trips.length} ${trips.length === 1 ? 'Reise' : 'Reisen'}</div></section>`);
    for (const t of trips) pages.push(tripPage(t, names));
  }
  tick();

  // ---------- questions
  const qa = cfg.questions !== false ? data.answers.filter((a) => a.a && a.b).sort((x, y) => (x.date < y.date ? -1 : 1)) : [];
  if (qa.length) {
    const per = small ? 3 : cfg.format === 'a4' ? 6 : 4;
    for (let i = 0; i < qa.length; i += per) {
      pages.push(`<section class="page">${i === 0 ? '<h2 class="t">Gefragt &amp; geantwortet</h2>' : ''}
        ${qa.slice(i, i + per).map((a) => `<div class="qa"><div class="meta">${dmy(a.date)}</div><div class="q">${esc(a.question)}</div>
          <div class="ans"><div><span>${esc(names.a)}</span>${nl(a.a!)}</div><div><span>${esc(names.b)}</span>${nl(a.b!)}</div></div></div>`).join('')}</section>`);
    }
  }
  tick();

  // ---------- important days
  if (cfg.days !== false && (data.days.length || together)) {
    const all = [...data.days, ...(together ? [{ id: 't', title: 'Unser Jahrestag', date: together, kind: 'jahrestag' as const, createdAt: 0 }] : [])].sort((a, b) => (a.date.slice(5) < b.date.slice(5) ? -1 : 1));
    pages.push(`<section class="page"><h2 class="t">Unsere wichtigen Tage</h2><div class="days">${all
      .map((d) => {
        const [, m, dd] = d.date.split('-').map(Number);
        const label = dayLabel(d, null);
        return `<div class="day"><div class="dnum">${dd}.${m}.</div><div><div class="dt">${esc(d.title)}</div>${label && label !== d.title ? `<div class="meta">${esc(label)}${d.date.startsWith('0000') ? '' : ` · seit ${d.date.slice(0, 4)}`}</div>` : ''}</div></div>`;
      })
      .join('')}</div></section>`);
  }

  // ---------- still to come
  const open = cfg.bucket ? data.ideas.filter((i) => !i.done) : [];
  if (open.length) {
    pages.push(`<section class="page"><h2 class="t">Was noch kommt</h2><ul class="bucket">${open.slice(0, small ? 16 : 26).map((i) => `<li><span>${esc(listInfo(i.list).label)}</span>${esc(i.text)}</li>`).join('')}</ul></section>`);
  }

  // ---------- back cover
  const days = together ? daysBetween(together, dateKey()) : 0;
  pages.push(`<section class="page back ${cfg.cover}"><div class="back-in"><div class="mark">2512</div>
    <div class="meta">${[days > 0 ? `${days.toLocaleString('de-DE')} Tage` : '', `${memories.length} Erinnerungen`, trips.length ? `${trips.length} Reisen` : ''].filter(Boolean).join(' · ')}</div>
    <div class="meta">${esc(couple)}</div></div></section>`);
  tick();

  return { html: wrap(pages, o, W, H, pad, small), pages: pages.length };
}

function yearsSpan(list: Memory[]): string {
  if (!list.length) return '';
  const a = list[0].date.slice(0, 4);
  const z = list[list.length - 1].date.slice(0, 4);
  return a === z ? a : `${a} – ${z}`;
}

function chapterDefault(year: string, together?: string): string {
  if (together) {
    const n = Number(year) - Number(together.slice(0, 4)) + 1;
    if (n === 1) return 'Unser erstes Jahr';
    if (n > 1 && n < 30) return `Unser ${n}. Jahr`;
  }
  return `Unser ${year}`;
}

function coverPage(kind: BookCover, c: { title: string; subtitle: string; coverSrc: string; accent: string; years: string; count: number }): string {
  const img = c.coverSrc ? `<img src="${c.coverSrc}">` : '<div class="noimg"></div>';
  if (kind === 'foto')
    return `<section class="page cover c-foto">${img}<div class="shade"></div><div class="c-text"><div class="kicker">${esc(c.subtitle)}</div><h1>${esc(c.title)}</h1><div class="kicker">${esc(c.years)}</div></div></section>`;
  if (kind === 'polaroid')
    return `<section class="page cover c-pola"><div class="pola"><div class="pimg">${img}</div><div class="pcap">${esc(c.subtitle)}</div><div class="tape"></div></div><h1>${esc(c.title)}</h1><div class="kicker">${esc(c.years)}</div></section>`;
  if (kind === 'minimal')
    return `<section class="page cover c-min"><div class="big">2512</div><div class="line"></div><h1>${esc(c.title)}</h1><div class="kicker">${esc(c.subtitle)}${c.years ? ` · ${esc(c.years)}` : ''}</div></section>`;
  return `<section class="page cover c-lein"><div class="frame"><div class="win">${img}</div><h1>${esc(c.title)}</h1><div class="rule"></div><div class="kicker">${esc(c.subtitle)}</div></div></section>`;
}

async function memoryPage(m: Memory, o: BookInput, wMain: number, wSmall: number): Promise<string> {
  const pics = m.photos.filter((p) => !isVideo(p));
  const main = coverOf(m);
  const rest = pics.filter((p) => p !== main).slice(0, 4);
  const mainSrc = main ? await o.img(main, wMain) : '';
  const restSrc = (await Promise.all(rest.map((p) => o.img(p, wSmall)))).filter(Boolean);
  const quotes = (['a', 'b'] as Person[]).map((w) => (m.perspectives?.[w]?.text ? `<blockquote><span>${esc(o.names[w])}</span>„${nl(m.perspectives[w]!.text!)}“</blockquote>` : '')).join('');
  const meta = [formatLong(m.date), kindInfo(m.kind).label, m.place].filter(Boolean).map((x) => esc(x!)).join(' · ');
  const note = m.note ? (m.note.length > 900 ? `${m.note.slice(0, 900)} …` : m.note) : '';
  return `<section class="page mem${restSrc.length ? '' : ' solo'}">
    ${mainSrc ? `<img class="main" src="${mainSrc}">` : ''}
    <div class="meta">${meta}</div>
    <h3>${esc(m.title)}</h3>
    ${m.rating ? `<div class="hearts">${'♥'.repeat(m.rating)}</div>` : ''}
    ${note ? `<p>${nl(note)}</p>` : ''}
    ${quotes}
    ${m.song?.title ? `<div class="meta">♪ ${esc(m.song.title)}${m.song.artist ? ` – ${esc(m.song.artist)}` : ''}</div>` : ''}
    ${restSrc.length ? `<div class="grid g${restSrc.length}">${restSrc.map((s) => `<img src="${s}">`).join('')}</div>` : ''}
  </section>`;
}

function tripPage(i: Idea, names: Record<Person, string>): string {
  const t = i.trip!;
  const n = t.date && t.endDate && t.endDate >= t.date ? daysBetween(t.date, t.endDate) + 1 : 0;
  const bookings = [...(t.bookings ?? [])].sort((a, b) => `${a.date ?? '9'}${a.time ?? ''}` < `${b.date ?? '9'}${b.time ?? ''}` ? -1 : 1);
  const costs = [...t.expenses.map((e) => e.amount), ...bookings.map((b) => b.price ?? 0)].reduce((s, x) => s + x, 0);
  const days = (t.days ?? []).filter((d) => d.stops.length);
  return `<section class="page trip"><div class="meta">${t.date ? dmy(t.date) : ''}${t.endDate && t.endDate !== t.date ? ` – ${dmy(t.endDate)}` : ''}${n ? ` · ${n} Tage` : ''}</div>
    <h3>${esc(i.text)}</h3>
    ${bookings.length ? `<div class="sub">Unterwegs</div><ul class="tl">${bookings.map((b) => `<li><span>${b.date ? dmy(b.date).slice(0, 6) : ''}${b.time ? ` ${b.time}` : ''}</span>${esc(b.title || b.kind)}${b.from || b.to ? ` <em>${esc([b.from, b.to].filter(Boolean).join(' → '))}</em>` : ''}</li>`).join('')}</ul>` : ''}
    ${days.length && t.date ? `<div class="sub">Tag für Tag</div><ul class="tl">${days.map((d) => `<li><span>Tag ${daysBetween(t.date!, d.date) + 1}</span>${esc(d.stops.map((s) => s.text).join(', '))}</li>`).join('')}</ul>` : ''}
    ${costs ? `<div class="meta">Reisekosten ${esc(euro(costs))}</div>` : ''}
    ${t.notes ? `<p>${nl(t.notes.slice(0, 600))}</p>` : ''}
  </section>`;
}

function wrap(pages: string[], o: BookInput, W: number, H: number, pad: number, small: boolean): string {
  const a = o.accent;
  const s = small ? 0.78 : 1;
  const pt = (n: number) => `${(n * s).toFixed(1)}pt`;
  return `<!DOCTYPE html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>
${o.fontCss ?? ''}
@page{size:${W}mm ${H}mm;margin:0}
*{box-sizing:border-box}
html,body{margin:0;padding:0}
body{font-family:'Sans',Helvetica,Arial,sans-serif;color:#221D1E;background:${o.preview ? '#d9d4cd' : '#FBF8F3'}}
.page{width:${W}mm;height:${H}mm;padding:${pad}mm;page-break-after:always;break-after:page;overflow:hidden;position:relative;background:#FBF8F3;display:flex;flex-direction:column}
${o.preview ? '.page{margin:0 auto 6mm;box-shadow:0 2mm 6mm rgba(0,0,0,.18)}body{padding:6mm 0}' : ''}
h1,h2,h3{font-family:'Serif',Georgia,serif;font-weight:normal;margin:0}
.t{font-size:${pt(30)};line-height:1.1;margin:2mm 0 3mm}
.kicker,.meta{font-size:${pt(8)};letter-spacing:1.5px;text-transform:uppercase;color:#8C837D}
.meta{margin:1.5mm 0}
p{font-size:${pt(10.5)};line-height:1.6;margin:2mm 0}
.center{justify-content:center;align-items:center;text-align:center}
.dedication{font-family:'Serif',Georgia,serif;font-style:italic;font-size:${pt(13)};max-width:75%;margin-top:8mm}
.ornament{color:${a};margin-top:10mm;font-size:${pt(14)}}
/* covers */
.cover{padding:0}
.noimg{width:100%;height:100%;background:linear-gradient(160deg,#F3C9B5,#C9A0B4 55%,#8C8DA6)}
.c-foto img,.c-foto .noimg{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}
.c-foto .shade{position:absolute;inset:0;background:linear-gradient(180deg,rgba(0,0,0,0) 45%,rgba(20,12,14,.62))}
.c-foto .c-text{position:absolute;left:${pad}mm;right:${pad}mm;bottom:${pad}mm;color:#fff}
.c-foto h1{font-size:${pt(42)};line-height:1.02;margin:2mm 0 3mm;color:#fff}.c-foto .kicker{color:rgba(255,255,255,.85)}
.c-lein{background:${a};background-image:repeating-linear-gradient(0deg,rgba(255,255,255,.035) 0 1px,transparent 1px 3px),repeating-linear-gradient(90deg,rgba(0,0,0,.04) 0 1px,transparent 1px 3px),linear-gradient(160deg,rgba(255,255,255,.08),rgba(0,0,0,.25));justify-content:center;align-items:center}
.c-lein .frame{position:absolute;inset:${pad * 0.7}mm;border:0.5mm solid rgba(238,211,158,.8);outline:0.25mm solid rgba(238,211,158,.5);outline-offset:-2.2mm;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:4mm;padding:8mm;text-align:center}
.c-lein .win{width:52%;aspect-ratio:4/5;border:0.8mm solid rgba(238,211,158,.85);box-shadow:inset 0 0 3mm rgba(0,0,0,.4);overflow:hidden}
.c-lein .win img,.c-lein .win .noimg{width:100%;height:100%;object-fit:cover;display:block}
.c-lein h1{color:#EED39E;font-style:italic;font-size:${pt(32)};line-height:1.05;text-shadow:0 0.3mm 0 rgba(0,0,0,.35)}
.c-lein .rule{width:16mm;height:0.3mm;background:rgba(238,211,158,.8)}
.c-lein .kicker{color:rgba(238,211,158,.9)}
.c-pola{background:#F6F0E6;justify-content:center;align-items:center;text-align:center;gap:5mm}
.c-pola .pola{background:#FFFDFA;padding:4mm 4mm 14mm;width:62%;transform:rotate(-3deg);box-shadow:0 2mm 5mm rgba(60,40,30,.25);position:relative}
.c-pola .pimg{aspect-ratio:1/1;overflow:hidden}.c-pola .pimg img,.c-pola .pimg .noimg{width:100%;height:100%;object-fit:cover;display:block}
.c-pola .pcap{position:absolute;left:0;right:0;bottom:4mm;font-family:'Serif',Georgia,serif;font-style:italic;font-size:${pt(13)};color:#4A3F3C}
.c-pola .tape{position:absolute;left:38%;top:-3mm;width:24%;height:6mm;background:rgba(226,212,192,.85);transform:rotate(4deg)}
.c-pola h1{font-size:${pt(30)};margin-top:6mm}
.c-min{background:#F7F3ED;justify-content:center;padding:${pad + 6}mm}
.c-min .big{font-family:'Serif',Georgia,serif;font-style:italic;font-size:${pt(92)};line-height:.9;color:${a}}
.c-min .line{width:22mm;height:0.35mm;background:#221D1E;margin:7mm 0 5mm}
.c-min h1{font-size:${pt(26)};margin-bottom:2mm}
/* chapters */
.chapter{justify-content:center}
.year{font-family:'Serif',Georgia,serif;font-size:${pt(78)};line-height:1;color:${a}}
.year.small{font-size:${pt(40)}}
.strip{display:flex;gap:2mm;margin-top:8mm}.strip img{flex:1;min-width:0;height:${(W - 2 * pad) / 3 * 1.2}mm;object-fit:cover;border-radius:1mm}
/* memory pages */
.mem .main{width:100%;height:${Math.round((H - 2 * pad) * (cfgSquare(W, H) ? 0.5 : 0.46))}mm;object-fit:cover;border-radius:1.5mm;margin-bottom:3mm;flex-shrink:0}
.mem.solo .main{height:${Math.round((H - 2 * pad) * (cfgSquare(W, H) ? 0.62 : 0.58))}mm}
h3{font-size:${pt(21)};line-height:1.15;margin:0.5mm 0 1.5mm}
blockquote{margin:2mm 0;padding-left:3.5mm;border-left:0.5mm solid ${a};font-family:'Serif',Georgia,serif;font-style:italic;font-size:${pt(11)};line-height:1.5}
blockquote span{display:block;font-family:'Sans',sans-serif;font-style:normal;font-size:${pt(7)};letter-spacing:1.4px;text-transform:uppercase;color:#8C837D;margin-bottom:.5mm}
.hearts{color:${a};font-size:${pt(9)};letter-spacing:2px}
.grid{display:grid;gap:2mm;margin-top:auto;padding-top:3mm;grid-template-columns:repeat(2,1fr)}
.grid.g1{grid-template-columns:1fr}.grid.g3{grid-template-columns:repeat(3,1fr)}.grid.g4{grid-template-columns:repeat(4,1fr)}
.grid img{width:100%;height:${cfgSquare(W, H) ? 26 : 34}mm;object-fit:cover;border-radius:1mm}
/* trips, questions, days */
.sub{font-family:'Serif',Georgia,serif;font-style:italic;font-size:${pt(12)};margin:4mm 0 1mm;color:${a}}
.tl{list-style:none;padding:0;margin:0}.tl li{font-size:${pt(10)};line-height:1.5;padding:1mm 0;border-bottom:0.2mm solid #E6DED4}
.tl span{display:inline-block;min-width:20mm;color:#8C837D}.tl em{color:#8C837D}
.qa{margin:2mm 0 3mm;page-break-inside:avoid}.q{font-family:'Serif',Georgia,serif;font-size:${pt(14)};margin:.5mm 0 1.5mm}
.ans{display:grid;grid-template-columns:1fr 1fr;gap:3mm;font-size:${pt(9.5)};line-height:1.45}
.ans span{display:block;font-size:${pt(7)};letter-spacing:1.3px;text-transform:uppercase;color:${a};margin-bottom:.5mm}
.days{margin-top:3mm}.day{display:flex;gap:5mm;align-items:baseline;padding:2mm 0;border-bottom:0.2mm solid #E6DED4}
.dnum{font-family:'Serif',Georgia,serif;font-size:${pt(16)};min-width:16mm;color:${a}}.dt{font-size:${pt(11)}}
.bucket{list-style:none;padding:0;margin:3mm 0 0;columns:2;column-gap:6mm}.bucket li{font-size:${pt(10)};padding:1mm 0;break-inside:avoid}
.bucket span{display:block;font-size:${pt(6.5)};letter-spacing:1.2px;text-transform:uppercase;color:#8C837D}
/* back */
.back{justify-content:flex-end;align-items:center;text-align:center}
.back.leinen{background:${a};background-image:repeating-linear-gradient(0deg,rgba(255,255,255,.035) 0 1px,transparent 1px 3px),linear-gradient(160deg,rgba(255,255,255,.08),rgba(0,0,0,.25))}
.back.leinen .mark,.back.leinen .meta{color:rgba(238,211,158,.9)}
.back .mark{font-family:'Serif',Georgia,serif;font-style:italic;font-size:${pt(26)};color:${a}}
</style></head><body>${pages.join('\n')}</body></html>`;
}

const cfgSquare = (W: number, H: number) => Math.abs(W - H) < 1;
