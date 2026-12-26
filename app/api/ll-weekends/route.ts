import { NextResponse } from "next/server";

/**
 * The Purpose Experience Weekends and photo albums, read from the Leading Lights
 * website (theleadinglights.org), so the dates are kept in one place: the website's
 * editor. events.json is rebuilt on every website deploy; each weekend carries its
 * end_date, so the page also closes it on the day itself. Cached at the edge for 10 min.
 */
const SITE = "https://theleadinglights.org";

export type Weekend = {
  label: string; date: string; city: string; blurb: string; location: string;
  end_date: string | null; closed: boolean; register_url: string | null; photos_url: string | null;
};
export type Album = { key: string; title: string; when: string; count: number; url: string; cover: string };

async function get<T>(path: string): Promise<T | null> {
  try {
    const res = await fetch(SITE + path, { cache: "no-store", signal: AbortSignal.timeout(8000) });
    return res.ok ? ((await res.json()) as T) : null;
  } catch {
    return null;
  }
}

export async function GET() {
  const [ev, ph] = await Promise.all([
    get<{ events: Weekend[] }>("/events.json"),
    get<{ page: string; albums: Album[] }>("/photos/albums.json"),
  ]);
  return NextResponse.json(
    { weekends: ev?.events ?? [], albums: ph?.albums ?? [], photosPage: ph?.page ?? `${SITE}/photos.html` },
    { headers: { "Cache-Control": "public, s-maxage=600, stale-while-revalidate=300" } },
  );
}
