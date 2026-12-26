"use client";
import { ArrowUpRight, Calendar, MapPin } from "lucide-react";
import type { Weekend } from "./useWeekends";

/** One Purpose Experience Weekend from the website: Register while open, See photos once it has passed. */
export function WeekendCard({ w, open }: { w: Weekend; open: boolean }) {
  const href = open ? w.register_url : w.photos_url;
  return (
    <div className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden">
      <div className="px-5 py-4 bg-gradient-to-br from-[#8b2635] to-[#3a1018] text-white">
        <p className="text-[11px] font-semibold text-white/70 uppercase tracking-wide">{w.label}</p>
        <p className="text-lg font-bold text-[#e2c274] leading-tight mt-0.5">{w.date}</p>
      </div>
      <div className="p-5 space-y-2">
        <h3 className="font-bold text-slate-900">{w.city}</h3>
        <p className="text-sm text-slate-500">{w.blurb}</p>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-400">
          <span className="inline-flex items-center gap-1"><MapPin className="w-3.5 h-3.5" />{w.location}</span>
          <span className="inline-flex items-center gap-1"><Calendar className="w-3.5 h-3.5" />{open ? "Registration open" : "Registration closed"}</span>
        </div>
        {href && (
          <a href={href} target="_blank" rel="noopener noreferrer"
            className={`inline-flex items-center gap-1.5 mt-1 text-sm font-semibold rounded-xl px-4 py-2 ${open ? "bg-indigo-600 text-white hover:bg-indigo-700" : "bg-slate-100 text-slate-700 hover:bg-slate-200"}`}>
            {open ? "Register" : "See photos"} <ArrowUpRight className="w-3.5 h-3.5" />
          </a>
        )}
      </div>
    </div>
  );
}
