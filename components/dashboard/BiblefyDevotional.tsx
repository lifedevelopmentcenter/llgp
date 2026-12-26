"use client";
import React, { useEffect, useState } from "react";
import { BookOpenText, ChevronDown, ChevronUp } from "lucide-react";

/**
 * Today's devotional from BiblefyMe (biblefy.me/embed/d/MM-DD.json, open to
 * any site). Picks the reader's own date, so it turns over at their midnight.
 * BiblefyMe asks for the "From BiblefyMe" credit; it stays.
 */
type Devo = {
  date: string; title: string; scripture: string; quote: string; content: string;
  reflection?: string; application?: string; declaration?: string; prayer?: string; additional_reading?: string[];
};

export function BiblefyDevotional() {
  const [d, setD] = useState<Devo | null>(null);
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const t = new Date();
    const key = `${String(t.getMonth() + 1).padStart(2, "0")}-${String(t.getDate()).padStart(2, "0")}`;
    fetch(`https://biblefy.me/embed/d/${key}.json`).then((r) => (r.ok ? r.json() : null)).then((j) => j && setD(j)).catch(() => {});
  }, []);
  if (!d) return null;

  const paras = d.content.split(/\n+/).filter(Boolean);
  const parts: [string, string | undefined][] = [
    ["Reflection", d.reflection], ["Application", d.application], ["Declaration", d.declaration], ["Prayer", d.prayer],
  ];
  return (
    <section className="card overflow-hidden">
      <div className="bg-gradient-to-br from-[#0b5f69] to-[#0097A7] px-5 py-5 text-white">
        <div className="flex items-center gap-2 text-[11px] font-black uppercase tracking-[0.16em] text-white/80">
          <BookOpenText className="w-4 h-4" /> Today&apos;s devotional · {d.date}
        </div>
        <h2 className="mt-2 text-xl font-bold leading-snug">{d.title}</h2>
        <p className="mt-3 font-serif italic text-[15px] leading-relaxed text-white/90">{d.quote}</p>
        <p className="mt-1 text-xs font-semibold text-white/70">{d.scripture}</p>
      </div>
      <div className="px-5 py-4">
        <div className={`space-y-3 text-[15px] leading-relaxed text-slate-700 ${open ? "" : "line-clamp-4"}`}>
          {(open ? paras : paras.slice(0, 1)).map((p, i) => <p key={i}>{p}</p>)}
        </div>
        {open && (
          <div className="mt-5 space-y-4">
            {parts.filter(([, v]) => v).map(([h, v]) => (
              <div key={h}>
                <p className="text-[11px] font-black uppercase tracking-[0.14em] text-[#0b6b76]">{h}</p>
                <p className={`mt-1 text-[15px] leading-relaxed text-slate-700 ${h === "Declaration" ? "font-semibold" : ""}`}>{v}</p>
              </div>
            ))}
            {d.additional_reading?.length ? (
              <div>
                <p className="text-[11px] font-black uppercase tracking-[0.14em] text-[#0b6b76]">Further reading</p>
                <p className="mt-1 text-sm text-slate-600">{d.additional_reading.join(" · ")}</p>
              </div>
            ) : null}
          </div>
        )}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          <button onClick={() => setOpen(!open)} className="inline-flex items-center gap-1.5 rounded-full bg-[#0097A7] px-4 py-2 text-sm font-semibold text-white hover:bg-[#0b6b76] transition-colors">
            {open ? <>Show less <ChevronUp className="w-4 h-4" /></> : <>Read today&apos;s devotional <ChevronDown className="w-4 h-4" /></>}
          </button>
          <a href="https://biblefy.me/" target="_blank" rel="noopener noreferrer" className="text-xs text-slate-500 hover:text-slate-800">
            From <span className="font-semibold text-[#0b6b76]">BiblefyMe</span>, the Bible that speaks to your life →
          </a>
        </div>
      </div>
    </section>
  );
}
