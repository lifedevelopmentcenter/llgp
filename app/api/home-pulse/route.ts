import { PASTOR_LAN_CHANNEL_ID } from "@/lib/live/youtube";

/**
 * Everything automatic on the home page, in one cached call:
 * the University pulse (counts, newest, trending, live class) and the
 * newest uploads on youtube.com/@PastorLan (from its public feed).
 */
export const revalidate = 900;

type Video = { id: string; title: string; published: number; short: boolean };

async function uploads(): Promise<Video[]> {
  try {
    const r = await fetch(`https://www.youtube.com/feeds/videos.xml?channel_id=${PASTOR_LAN_CHANNEL_ID}`, { next: { revalidate: 900 } });
    const xml = await r.text();
    const dec = (s: string) => s.replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">");
    return [...xml.matchAll(/<entry>([\s\S]*?)<\/entry>/g)].map((m) => {
      const e = m[1];
      const title = dec(e.match(/<title>([^<]*)<\/title>/)?.[1] ?? "");
      return {
        id: e.match(/<yt:videoId>([^<]+)<\/yt:videoId>/)?.[1] ?? "",
        title,
        published: Date.parse(e.match(/<published>([^<]+)<\/published>/)?.[1] ?? "") || 0,
        short: /#shorts/i.test(title) || /\/shorts\//.test(e),
      };
    }).filter((v) => v.id).slice(0, 12);
  } catch {
    return [];
  }
}

async function university() {
  try {
    const r = await fetch("https://theleadinglights.org/university/api/pulse", { next: { revalidate: 600 } });
    return await r.json();
  } catch {
    return { stats: null, newest: [], trending: [], liveNow: [] };
  }
}

export async function GET() {
  const [videos, uni] = await Promise.all([uploads(), university()]);
  return Response.json({ now: Date.now(), videos, uni }, { headers: { "Cache-Control": "public, s-maxage=900, stale-while-revalidate=600" } });
}
