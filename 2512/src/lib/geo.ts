import * as Location from 'expo-location';
import { useEffect } from 'react';
import { Platform } from 'react-native';

import { useStore } from './store';

import type { GeoPoint } from './types';

export interface Place {
  label: string;
  sub?: string;
  geo: GeoPoint;
}

interface PhotonFeature {
  properties: { name?: string; street?: string; housenumber?: string; city?: string; district?: string; state?: string; country?: string };
  geometry: { coordinates: [number, number] };
}

function toPlace(f: PhotonFeature): Place {
  const p = f.properties;
  const street = p.street ? `${p.street}${p.housenumber ? ` ${p.housenumber}` : ''}` : undefined;
  const name = p.name ?? street ?? p.city ?? p.country ?? 'Ort';
  const city = p.city && p.city !== name ? p.city : p.district;
  const label = city ? `${name}, ${city}` : name;
  const sub = [name !== street ? street : undefined, p.state, p.country].filter(Boolean).join(' · ');
  return { label, sub: sub || undefined, geo: { lat: f.geometry.coordinates[1], lng: f.geometry.coordinates[0] } };
}

/** fetch that gives up after `ms` – a hanging map service must not block the app */
async function getJson<T>(url: string, ms = 6000): Promise<T> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), ms);
  try {
    const res = await fetch(url, { signal: ctrl.signal, headers: Platform.OS === 'web' ? undefined : { 'User-Agent': 'app2512 (private couple app)' } });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return (await res.json()) as T;
  } finally {
    clearTimeout(timer);
  }
}

interface NominatimPlace {
  lat: string;
  lon: string;
  name?: string;
  display_name?: string;
  address?: { road?: string; house_number?: string; city?: string; town?: string; village?: string; suburb?: string; state?: string; country?: string };
}

function fromNominatim(n: NominatimPlace): Place {
  const a = n.address ?? {};
  const street = a.road ? `${a.road}${a.house_number ? ` ${a.house_number}` : ''}` : undefined;
  const town = a.city ?? a.town ?? a.village;
  const name = n.name || street || town || n.display_name?.split(',')[0] || 'Ort';
  const city = town && town !== name ? town : a.suburb && a.suburb !== name ? a.suburb : undefined;
  const label = city ? `${name}, ${city}` : name;
  const sub = [name !== street ? street : undefined, a.state, a.country].filter(Boolean).join(' · ');
  return { label, sub: sub || undefined, geo: { lat: Number(n.lat), lng: Number(n.lon) } };
}

const dedupe = (list: Place[]) => {
  const seen = new Set<string>();
  return list.filter((p) => (seen.has(p.label) ? false : (seen.add(p.label), true)));
};

/** place search via OpenStreetMap (Photon, falls back to Nominatim) – free, no key */
export async function searchPlaces(query: string, near?: GeoPoint): Promise<Place[]> {
  const q = query.trim();
  if (q.length < 2) return [];
  const bias = near ? `&lat=${near.lat}&lon=${near.lng}` : '';
  try {
    const j = await getJson<{ features: PhotonFeature[] }>(`https://photon.komoot.io/api/?q=${encodeURIComponent(q)}&lang=de&limit=8${bias}`, 3500);
    return dedupe(j.features.map(toPlace));
  } catch {
    try {
      const j = await getJson<NominatimPlace[]>(`https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(q)}&format=jsonv2&addressdetails=1&accept-language=de&limit=8`);
      return dedupe(j.map(fromNominatim));
    } catch {
      throw new Error('Ortssuche gerade nicht erreichbar.');
    }
  }
}

/** best guess for a free text place (used for the bucket list) */
export async function geocode(query: string): Promise<GeoPoint | undefined> {
  try {
    return (await searchPlaces(query))[0]?.geo;
  } catch {
    return undefined;
  }
}

/** a readable name for a point on the map */
export async function reverseGeocode(geo: GeoPoint): Promise<string | undefined> {
  try {
    const j = await getJson<{ features: PhotonFeature[] }>(`https://photon.komoot.io/reverse?lat=${geo.lat}&lon=${geo.lng}&lang=de&limit=1`, 5000);
    if (j.features[0]) return toPlace(j.features[0]).label;
  } catch {
    // try the next service
  }
  try {
    const n = await getJson<NominatimPlace>(`https://nominatim.openstreetmap.org/reverse?lat=${geo.lat}&lon=${geo.lng}&format=jsonv2&accept-language=de&zoom=14`);
    if (n?.lat) return fromNominatim(n).label;
  } catch {
    // try the phone itself
  }
  if (Platform.OS === 'web') return undefined;
  try {
    const [r] = await Location.reverseGeocodeAsync({ latitude: geo.lat, longitude: geo.lng });
    if (r) return [r.name ?? r.street, r.city ?? r.region].filter(Boolean).join(', ') || undefined;
  } catch {
    // no name – the user can type one
  }
  return undefined;
}

/** current position + a readable name */
export async function currentPlace(): Promise<Place> {
  const perm = await Location.requestForegroundPermissionsAsync();
  if (!perm.granted) throw new Error('Kein Zugriff auf den Standort. Bitte in den Handy-Einstellungen erlauben.');
  const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
  const geo = { lat: pos.coords.latitude, lng: pos.coords.longitude };
  return { label: (await reverseGeocode(geo)) ?? 'Aktueller Standort', geo };
}

const tried = new Set<string>();

/** gives open travel goals / wish places a map position in the background */
export function useGeocodeIdeas() {
  const { data, updateIdea } = useStore();
  useEffect(() => {
    const missing = data.ideas.filter((i) => !i.done && !i.geo && (i.list === 'reisen' || i.list === 'orte') && !tried.has(`${i.id}|${i.text}`));
    if (!missing.length) return;
    let alive = true;
    (async () => {
      for (const i of missing) {
        if (!alive) return;
        tried.add(`${i.id}|${i.text}`);
        const geo = await geocode(i.text);
        if (geo) updateIdea(i.id, { geo });
        await new Promise((r) => setTimeout(r, 400));
      }
    })();
    return () => {
      alive = false;
    };
  }, [data.ideas, updateIdea]);
}
