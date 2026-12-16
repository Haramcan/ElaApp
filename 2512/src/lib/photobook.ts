import { Asset } from 'expo-asset';
import { File, Paths } from 'expo-file-system';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';

import { buildBookHtml, FORMATS, type BookInput } from './book';
import { photoUri, WEB } from './storage';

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

const cache = new Map<string, string>();

/** photo → JPEG data URL at about `width` px (cached; on the web the stored data URL is used as is) */
export async function bookImage(name: string, width: number): Promise<string> {
  if (WEB) return photoUri(name);
  const key = `${name}@${width}`;
  if (cache.has(key)) return cache.get(key)!;
  const src = await img(name, width);
  if (cache.size > 80) cache.clear();
  cache.set(key, src);
  return src;
}

/** the embedded fonts as @font-face rules */
export async function bookFonts(): Promise<string> {
  if (WEB) return '';
  const [serif, serifItalic, sans] = await Promise.all([
    fontData(require('@expo-google-fonts/fraunces/400Regular/Fraunces_400Regular.ttf')),
    fontData(require('@expo-google-fonts/fraunces/400Regular_Italic/Fraunces_400Regular_Italic.ttf')),
    fontData(require('@expo-google-fonts/inter/400Regular/Inter_400Regular.ttf')),
  ]);
  const face = (n: string, data: string, style = 'normal') => (data ? `@font-face{font-family:'${n}';src:url(data:font/ttf;base64,${data}) format('truetype');font-style:${style}}` : '');
  return face('Serif', serif) + face('Serif', serifItalic, 'italic') + face('Sans', sans);
}

/** prints the whole book as a print-ready PDF and opens the share sheet */
export async function exportBook(input: Omit<BookInput, 'img' | 'fontCss' | 'preview' | 'coverOnly'>): Promise<{ pages: number }> {
  if (WEB) throw new Error('Das PDF geht nur in der App auf dem Handy.');
  const fontCss = await bookFonts();
  const { html, pages } = await buildBookHtml({ ...input, img: (n, w) => img(n, Math.min(w, 2400)), fontCss });
  const f = FORMATS[input.cfg.format];
  const b = input.cfg.bleed ? 6 : 0;
  const pt = (mm: number) => Math.round((mm / 25.4) * 72);
  const { uri } = await Print.printToFileAsync({ html, width: pt(f.w + b), height: pt(f.h + b) });
  const name = (input.cfg.title?.trim() || 'Fotobuch').replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '').slice(0, 40) || 'Fotobuch';
  const out = new File(Paths.cache, `2512-${name}-${input.cfg.format}${input.cfg.bleed ? '-Beschnitt' : ''}.pdf`);
  if (out.exists) out.delete();
  await new File(uri).move(out);
  await Sharing.shareAsync(out.uri, { mimeType: 'application/pdf', dialogTitle: input.cfg.title || 'Fotobuch', UTI: 'com.adobe.pdf' });
  return { pages };
}
