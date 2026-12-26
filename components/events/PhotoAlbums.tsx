"use client";
import { ArrowUpRight, Images } from "lucide-react";
import type { Album } from "./useWeekends";

/** Album cards from the website's Photos page. Each opens the full album on theleadinglights.org. */
export function PhotoAlbums({ albums, photosPage, limit }: { albums: Album[]; photosPage: string; limit?: number }) {
  if (!albums.length) return null;
  const shown = limit ? albums.slice(0, limit) : albums;
  return (
    <section className="bg-white rounded-2xl border border-slate-100 shadow-sm p-4">
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          <Images className="w-4 h-4 text-indigo-600" />
          <h2 className="text-sm font-bold text-slate-900">Photos from our weekends</h2>
        </div>
        <a href={photosPage} target="_blank" rel="noopener noreferrer" className="text-xs font-semibold text-indigo-600 hover:text-indigo-700 inline-flex items-center gap-1">
          All photos <ArrowUpRight className="w-3 h-3" />
        </a>
      </div>
      <div className="grid grid-cols-2 gap-3">
        {shown.map((a) => (
          <a key={a.key} href={a.url} target="_blank" rel="noopener noreferrer" className="group block rounded-xl overflow-hidden bg-slate-50 border border-slate-100">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={a.cover} alt={a.title} loading="lazy" className="w-full aspect-[3/2] object-cover group-hover:scale-[1.02] transition-transform duration-200" />
            <div className="px-3 py-2">
              <p className="text-[11px] font-semibold text-indigo-600">{a.when}</p>
              <p className="text-sm font-semibold text-slate-900 leading-tight">{a.title}</p>
              <p className="text-[11px] text-slate-400">{a.count} photos</p>
            </div>
          </a>
        ))}
      </div>
    </section>
  );
}
