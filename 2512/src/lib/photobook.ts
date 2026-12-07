import { Asset } from 'expo-asset';
import { File, Paths } from 'expo-file-system';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';

import { formatLong } from './date';
import { kindInfo } from './kinds';
import { photoUri, WEB } from './storage';
import { isVideo, type Memory, type Person } from './types';

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

async function fontData(mod: number): Promise<string> {
  try {
    const a = await Asset.fromModule(mod).downloadAsync();
    return a.localUri ? new File(a.localUri).base64() : '';
  } catch {
    return '';
  }
}

async function img(name: string, width: number): Promise<string> {
  try {
    const ctx = ImageManipulator.manipulate(photoUri(name));
    ctx.resize({ width });
    const r = await (await ctx.renderAsync()).saveAsync({ format: SaveFormat.JPEG, compress: 0.78, base64: true });
    return r.base64 ? `data:image/jpeg;base64,${r.base64}` : '';
  } catch {
    return '';
  }
}

export interface PhotobookOptions {
  title: string;
  subtitle: string;
  names: Record<Person, string>;
  accent: string;
  onProgress?: (done: number, total: number) => void;
}

/** lays out the memories as an A4 photo book and opens the share sheet with the PDF */
export async function makePhotobook(list: Memory[], o: PhotobookOptions): Promise<void> {
  if (WEB) throw new Error('Das Fotobuch geht nur in der App auf dem Handy.');
  const [serif, serifItalic, sans] = await Promise.all([
    fontData(require('@expo-google-fonts/fraunces/400Regular/Fraunces_400Regular.ttf')),
    fontData(require('@expo-google-fonts/fraunces/400Regular_Italic/Fraunces_400Regular_Italic.ttf')),
    fontData(require('@expo-google-fonts/inter/400Regular/Inter_400Regular.ttf')),
  ]);
  const face = (name: string, data: string, style = 'normal') => (data ? `@font-face{font-family:'${name}';src:url(data:font/ttf;base64,${data}) format('truetype');font-style:${style}}` : '');

  const pages: string[] = [];
  const coverPhoto = list.find((m) => m.photos.some((p) => !isVideo(p)));
  const coverSrc = coverPhoto ? await img(coverPhoto.photos.find((p) => !isVideo(p))!, 1400) : '';
  pages.push(`<section class="page cover">
    ${coverSrc ? `<img class="cover-img" src="${coverSrc}">` : ''}
    <div class="cover-text"><div class="kicker">${esc(o.subtitle)}</div><h1>${esc(o.title)}</h1><div class="small">${list.length} Erinnerungen</div></div>
  </section>`);

  for (const [n, m] of list.entries()) {
    o.onProgress?.(n, list.length);
    const pics = m.photos.filter((p) => !isVideo(p));
    const main = pics[m.cover] && !isVideo(m.photos[m.cover]) ? m.photos[m.cover] : pics[0];
    const rest = pics.filter((p) => p !== main).slice(0, 4);
    const mainSrc = main ? await img(main, 1400) : '';
    const restSrc = (await Promise.all(rest.map((p) => img(p, 700)))).filter(Boolean);
    const quotes = (['a', 'b'] as Person[])
      .map((w) => (m.perspectives?.[w]?.text ? `<blockquote><span>${esc(o.names[w])}</span>„${esc(m.perspectives[w]!.text!)}“</blockquote>` : ''))
      .join('');
    const meta = [formatLong(m.date), kindInfo(m.kind).label, m.place].filter(Boolean).map((x) => esc(x!)).join(' · ');
    pages.push(`<section class="page">
      ${mainSrc ? `<img class="main ${restSrc.length ? '' : 'tall'}" src="${mainSrc}">` : ''}
      <div class="meta">${meta}</div>
      <h2>${esc(m.title)}</h2>
      ${m.rating ? `<div class="hearts">${'♥'.repeat(m.rating)}</div>` : ''}
      ${m.note ? `<p>${esc(m.note)}</p>` : ''}
      ${quotes}
      ${m.song?.title ? `<div class="small">♪ ${esc(m.song.title)}</div>` : ''}
      ${restSrc.length ? `<div class="grid g${restSrc.length}">${restSrc.map((s) => `<img src="${s}">`).join('')}</div>` : ''}
    </section>`);
  }
  o.onProgress?.(list.length, list.length);

  const html = `<!DOCTYPE html><html><head><meta charset="utf-8"><style>
${face('Serif', serif)}${face('Serif', serifItalic, 'italic')}${face('Sans', sans)}
@page{size:A4;margin:0}
*{box-sizing:border-box}
body{margin:0;font-family:'Sans',Helvetica,sans-serif;color:#1F1B1C;background:#FBF8F3}
.page{width:210mm;height:297mm;padding:18mm 18mm 16mm;page-break-after:always;overflow:hidden;position:relative;background:#FBF8F3}
.cover{padding:0;display:flex;flex-direction:column}
.cover-img{width:100%;height:62%;object-fit:cover}
.cover-text{padding:18mm}
h1{font-family:'Serif',Georgia,serif;font-weight:normal;font-size:44pt;line-height:1.05;margin:4mm 0 3mm;letter-spacing:-1px}
h2{font-family:'Serif',Georgia,serif;font-weight:normal;font-size:24pt;line-height:1.15;margin:2mm 0 3mm}
.kicker,.meta{font-size:8.5pt;letter-spacing:1.6px;text-transform:uppercase;color:#8C837D}
.meta{margin-top:6mm}
.small{font-size:10pt;color:#8C837D;margin-top:3mm}
.main{width:100%;height:120mm;object-fit:cover;border-radius:2mm}
.main.tall{height:150mm}
p{font-size:11pt;line-height:1.6;margin:2mm 0 3mm}
blockquote{margin:3mm 0;padding-left:4mm;border-left:0.6mm solid ${o.accent};font-family:'Serif',Georgia,serif;font-style:italic;font-size:12pt;line-height:1.5}
blockquote span{display:block;font-family:'Sans',sans-serif;font-style:normal;font-size:8pt;letter-spacing:1.4px;text-transform:uppercase;color:#8C837D;margin-bottom:1mm}
.hearts{color:${o.accent};font-size:10pt;letter-spacing:2px}
.grid{display:grid;gap:2mm;margin-top:4mm;grid-template-columns:repeat(2,1fr)}
.grid.g1{grid-template-columns:1fr}.grid.g3{grid-template-columns:repeat(3,1fr)}.grid.g4{grid-template-columns:repeat(4,1fr)}
.grid img{width:100%;height:38mm;object-fit:cover;border-radius:1.5mm}
</style></head><body>${pages.join('')}</body></html>`;

  const { uri } = await Print.printToFileAsync({ html, width: 595, height: 842 });
  const safe = o.title.replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '').slice(0, 40) || 'Fotobuch';
  const out = new File(Paths.cache, `2512-${safe}.pdf`);
  if (out.exists) out.delete();
  new File(uri).move(out);
  await Sharing.shareAsync(out.uri, { mimeType: 'application/pdf', dialogTitle: o.title, UTI: 'com.adobe.pdf' });
}
