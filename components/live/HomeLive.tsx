"use client";
import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Play, ChevronRight } from "lucide-react";
import { FREETOWN_ARCHIVE } from "@/lib/live/youtube";

type Yt = { live: boolean; videoId: string | null; title: string | null };

/**
 * Top of the home feed. Live on youtube.com/@PastorLan takes the spot first;
 * otherwise a platform live event (shown by the caller via `platformLive`);
 * otherwise the latest broadcast waits here.
 */
export function HomeLive({ platformLive }: { platformLive: React.ReactNode | null }) {
  const [yt, setYt] = useState<Yt>({ live: false, videoId: null, title: null });
  const [play, setPlay] = useState(false);
  useEffect(() => {
    let stop = false;
    const check = () => fetch("/api/youtube-live").then((r) => r.json()).then((d) => { if (!stop) setYt(d); }).catch(() => {});
    check();
    const t = setInterval(check, 60_000);
    return () => { stop = true; clearInterval(t); };
  }, []);

  if (yt.live && yt.videoId) {
    return (
      <section className="rounded-2xl bg-white border border-slate-200/80 overflow-hidden shadow-sm">
        <div className="relative w-full" style={{ paddingTop: "56.25%" }}>
          <iframe
            className="absolute inset-0 h-full w-full"
            src={`https://www.youtube.com/embed/${yt.videoId}?autoplay=1&mute=1&rel=0`}
            title={yt.title ?? "Live broadcast"}
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
            allowFullScreen
          />
        </div>
        <div className="p-4 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <span className="inline-flex items-center gap-1.5 text-[10px] font-black uppercase tracking-widest text-red-600">
              <span className="relative flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-400 opacity-75" />
                <span className="relative inline-flex rounded-full h-2 w-2 bg-red-500" />
              </span>
              Live now on YouTube
            </span>
            <p className="font-bold text-slate-900 text-sm truncate mt-0.5">{yt.title ?? "Dr. Gregory Lan Ijiwola is live"}</p>
          </div>
          <Link href="/live" className="text-sm font-semibold text-red-600 whitespace-nowrap">Open Live</Link>
        </div>
      </section>
    );
  }

  if (platformLive) return <>{platformLive}</>;

  const a = FREETOWN_ARCHIVE;
  const v = a.videos[a.videos.length - 1];
  return (
    <section className="rounded-2xl bg-white border border-slate-200/80 overflow-hidden shadow-sm">
      <div className="relative w-full bg-black" style={{ paddingTop: "56.25%" }}>
        {play ? (
          <iframe
            className="absolute inset-0 h-full w-full"
            src={`https://www.youtube.com/embed/${v.id}?autoplay=1&rel=0`}
            title={v.title}
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
            allowFullScreen
          />
        ) : (
          <button onClick={() => setPlay(true)} className="absolute inset-0 group" aria-label={`Play ${v.title}`}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={`https://i.ytimg.com/vi/${v.id}/hqdefault.jpg`} alt="" className="h-full w-full object-cover" />
            <span className="absolute inset-0 flex items-center justify-center">
              <span className="w-16 h-16 rounded-full bg-black/60 group-hover:bg-red-600 transition-colors flex items-center justify-center">
                <Play className="w-7 h-7 text-white fill-white ml-1" />
              </span>
            </span>
            <span className="absolute bottom-2 right-2 rounded bg-black/75 px-1.5 py-0.5 text-[11px] font-semibold text-white">{v.length}</span>
          </button>
        )}
      </div>
      <div className="p-4 flex items-center justify-between gap-3">
        <div className="min-w-0">
          <span className="eyebrow">Latest broadcast</span>
          <p className="font-bold text-slate-900 text-sm truncate mt-0.5">{a.title} · {v.title}</p>
          <p className="text-xs text-slate-500">{a.place} · Live broadcasts take this spot when they start.</p>
        </div>
        <Link href="/live" className="flex items-center gap-0.5 text-sm font-semibold text-slate-700 hover:text-slate-900 whitespace-nowrap">
          All broadcasts <ChevronRight className="w-4 h-4" />
        </Link>
      </div>
    </section>
  );
}
