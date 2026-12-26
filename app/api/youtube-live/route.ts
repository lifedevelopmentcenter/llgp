import { NextResponse } from "next/server";
import { PASTOR_LAN_CHANNEL_ID } from "@/lib/live/youtube";

/**
 * Is youtube.com/@PastorLan live right now? Reads the channel's public /live
 * page: while a broadcast is on it points at that video and says "isLive":true;
 * otherwise it points back at the channel (or at an upcoming stream, which we
 * don't count). No API key needed. Cached at the edge for a minute.
 */
export async function GET() {
  let body: { live: boolean; videoId: string | null; title: string | null } = { live: false, videoId: null, title: null };
  try {
    const res = await fetch(`https://www.youtube.com/channel/${PASTOR_LAN_CHANNEL_ID}/live`, {
      headers: { "User-Agent": "Mozilla/5.0", "Accept-Language": "en-US,en;q=0.9" },
      cache: "no-store",
      signal: AbortSignal.timeout(8000),
    });
    const html = await res.text();
    const videoId = /<link rel="canonical" href="https:\/\/www\.youtube\.com\/watch\?v=([\w-]{11})"/.exec(html)?.[1] ?? null;
    const live = !!videoId && html.includes('"isLive":true') && !html.includes('"isUpcoming":true');
    const title = /<meta name="title" content="([^"]*)"/.exec(html)?.[1] ?? null;
    if (live) body = { live, videoId, title: title?.replace(/&amp;/g, "&").replace(/&#39;/g, "'").replace(/&quot;/g, '"') ?? null };
  } catch {
    // YouTube unreachable: say not live rather than fail the page.
  }
  return NextResponse.json(body, { headers: { "Cache-Control": "public, s-maxage=60, stale-while-revalidate=30" } });
}
