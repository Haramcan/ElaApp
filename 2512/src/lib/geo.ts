import * as Location from 'expo-location';
import { useEffect } from 'react';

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

/** place search via OpenStreetMap (Photon) – free, no key */
export async function searchPlaces(query: string, near?: GeoPoint): Promise<Place[]> {
  const q = query.trim();
  if (q.length < 2) return [];
  const bias = near ? `&lat=${near.lat}&lon=${near.lng}` : '';
  const res = await fetch(`https://photon.komoot.io/api/?q=${encodeURIComponent(q)}&lang=de&limit=8${bias}`);
  if (!res.ok) throw new Error('Ortssuche gerade nicht erreichbar.');
  const j = (await res.json()) as { features: PhotonFeature[] };
  const seen = new Set<string>();
  return j.features.map(toPlace).filter((p) => (seen.has(p.label) ? false : (seen.add(p.label), true)));
}

/** best guess for a free text place (used for the bucket list) */
export async function geocode(query: string): Promise<GeoPoint | undefined> {
  try {
    return (await searchPlaces(query))[0]?.geo;
  } catch {
    return undefined;
  }
}

export async function reverseGeocode(geo: GeoPoint): Promise<string | undefined> {
  try {
    const res = await fetch(`https://photon.komoot.io/reverse?lat=${geo.lat}&lon=${geo.lng}&lang=de&limit=1`);
    const j = (await res.json()) as { features: PhotonFeature[] };
    return j.features[0] ? toPlace(j.features[0]).label : undefined;
  } catch {
    return undefined;
  }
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
