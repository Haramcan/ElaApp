import { File, Paths } from 'expo-file-system';
import { Platform } from 'react-native';

/** currencies with daily ECB rates (via frankfurter.dev, free, no key) */
export const CURRENCIES: { code: string; label: string; symbol: string }[] = [
  { code: 'USD', label: 'US-Dollar', symbol: '$' },
  { code: 'GBP', label: 'Pfund', symbol: '£' },
  { code: 'CHF', label: 'Franken', symbol: 'CHF' },
  { code: 'JPY', label: 'Yen', symbol: '¥' },
  { code: 'TRY', label: 'Lira', symbol: '₺' },
  { code: 'THB', label: 'Baht', symbol: '฿' },
  { code: 'KRW', label: 'Won', symbol: '₩' },
  { code: 'CNY', label: 'Yuan', symbol: 'CN¥' },
  { code: 'IDR', label: 'Rupiah', symbol: 'Rp' },
  { code: 'INR', label: 'Rupie', symbol: '₹' },
  { code: 'CZK', label: 'Krone (CZ)', symbol: 'Kč' },
  { code: 'PLN', label: 'Złoty', symbol: 'zł' },
  { code: 'HUF', label: 'Forint', symbol: 'Ft' },
  { code: 'DKK', label: 'Krone (DK)', symbol: 'kr' },
  { code: 'SEK', label: 'Krone (SE)', symbol: 'kr' },
  { code: 'NOK', label: 'Krone (NO)', symbol: 'kr' },
  { code: 'ISK', label: 'Krone (IS)', symbol: 'kr' },
  { code: 'AUD', label: 'Austr. Dollar', symbol: 'A$' },
  { code: 'CAD', label: 'Kan. Dollar', symbol: 'C$' },
  { code: 'MXN', label: 'Peso (MX)', symbol: 'MX$' },
  { code: 'BRL', label: 'Real', symbol: 'R$' },
  { code: 'ZAR', label: 'Rand', symbol: 'R' },
  { code: 'SGD', label: 'Singapur-Dollar', symbol: 'S$' },
  { code: 'HKD', label: 'HK-Dollar', symbol: 'HK$' },
  { code: 'MYR', label: 'Ringgit', symbol: 'RM' },
  { code: 'PHP', label: 'Peso (PH)', symbol: '₱' },
  { code: 'NZD', label: 'NZ-Dollar', symbol: 'NZ$' },
  { code: 'ILS', label: 'Schekel', symbol: '₪' },
  { code: 'RON', label: 'Leu', symbol: 'lei' },
  { code: 'BGN', label: 'Lew', symbol: 'лв' },
];
export const currencyInfo = (code?: string) => CURRENCIES.find((c) => c.code === code);

interface Rates {
  /** YYYY-MM-DD of the ECB rates */
  date: string;
  /** 1 € = rates[code] */
  rates: Record<string, number>;
  fetchedAt: number;
}

let memory: Rates | null = null;
const KEY = 'app2512-rates';
const file = () => new File(Paths.document, 'rates.json');

function readCache(): Rates | null {
  try {
    if (Platform.OS === 'web') return JSON.parse((globalThis as any).localStorage?.getItem(KEY) ?? 'null');
    const f = file();
    return f.exists ? (JSON.parse(f.textSync()) as Rates) : null;
  } catch {
    return null;
  }
}

function writeCache(r: Rates) {
  try {
    if (Platform.OS === 'web') (globalThis as any).localStorage?.setItem(KEY, JSON.stringify(r));
    else {
      const f = file();
      if (!f.exists) f.create();
      f.writeSync(JSON.stringify(r));
    }
  } catch {
    // cache is optional
  }
}

/** today's rates (cached for 12 h; the last known rates work offline) */
export async function getRates(): Promise<Rates | null> {
  memory ??= readCache();
  if (memory && Date.now() - memory.fetchedAt < 12 * 3600 * 1000) return memory;
  try {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 8000);
    const res = await fetch('https://api.frankfurter.dev/v1/latest?base=EUR', { signal: ctrl.signal });
    clearTimeout(timer);
    const j = (await res.json()) as { date: string; rates: Record<string, number> };
    if (j?.rates) {
      memory = { date: j.date, rates: j.rates, fetchedAt: Date.now() };
      writeCache(memory);
    }
  } catch {
    // offline: keep the last known rates
  }
  return memory;
}

/** amount in a foreign currency → euro */
export const toEuro = (amount: number, code: string, r: Rates) => (r.rates[code] ? Math.round((amount / r.rates[code]) * 100) / 100 : undefined);
export const fromEuro = (euro: number, code: string, r: Rates) => (r.rates[code] ? euro * r.rates[code] : undefined);

export function money(n: number, code: string): string {
  const info = currencyInfo(code);
  const digits = n >= 1000 || ['JPY', 'KRW', 'IDR', 'HUF', 'ISK'].includes(code) ? 0 : 2;
  return `${n.toLocaleString('de-DE', { minimumFractionDigits: 0, maximumFractionDigits: digits })} ${info?.symbol ?? code}`;
}
