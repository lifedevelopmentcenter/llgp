"use client";
import React, { createContext, useContext, useEffect, useState } from "react";
import Link from "next/link";
import { Play, Sparkles, TrendingUp, Radio, BookOpen, Rocket, ChevronRight, Users, GraduationCap, Globe2, Flame } from "lucide-react";
import { UNIVERSITY } from "@/lib/university/link";
import { UniversityLink } from "@/components/university/UniversityLink";
import type { Spotlight } from "@/lib/types";

/* ── Data: one cached call (/api/home-pulse), shared by every section ── */

type Course = { id: string; title: string; authorName: string | null; coverImage: string | null; format: string | null; createdAt: number; joined?: number };
type Video = { id: string; title: string; published: number; short: boolean };
type Pulse = {
  now: number;
  videos: Video[];
  uni: {
    stats: { courses: number; teachers: number; enrolments: number; learnersThisWeek: number } | null;
    newest: Course[]; trending: Course[]; liveNow: { courseId: string; title: string; by: string | null }[];
  };
};

const PulseCtx = createContext<Pulse | null>(null);

export function PulseProvider({ children }: { children: React.ReactNode }) {
  const [pulse, setPulse] = useState<Pulse | null>(null);
  useEffect(() => {
    let stop = false;
    const load = () => fetch("/api/home-pulse").then((r) => r.json()).then((d) => { if (!stop) setPulse(d); }).catch(() => {});
    load();
    const t = setInterval(load, 15 * 60_000);
    return () => { stop = true; clearInterval(t); };
  }, []);
  return <PulseCtx.Provider value={pulse}>{children}</PulseCtx.Provider>;
}
const usePulse = () => useContext(PulseCtx);

const DAY = 864e5;
function ago(t: number, now: number) {
  const d = Math.floor((now - t) / DAY);
  if (d <= 0) return "Today";
  if (d === 1) return "Yesterday";
  if (d < 7) return `${d} days ago`;
  if (d < 14) return "Last week";
  return `${Math.floor(d / 7)} weeks ago`;
}
const cleanTitle = (t: string) => t.replace(/\s*#shorts\b/gi, "").trim();

/* ── Word for today: a new verse every day (King James Version, public domain) ── */

const VERSES: [string, string][] = [
  ["For I know the thoughts that I think toward you, saith the LORD, thoughts of peace, and not of evil, to give you an expected end.", "Jeremiah 29:11"],
  ["Trust in the LORD with all thine heart; and lean not unto thine own understanding.", "Proverbs 3:5"],
  ["I can do all things through Christ which strengtheneth me.", "Philippians 4:13"],
  ["Let your light so shine before men, that they may see your good works, and glorify your Father which is in heaven.", "Matthew 5:16"],
  ["For we are his workmanship, created in Christ Jesus unto good works.", "Ephesians 2:10"],
  ["Commit thy works unto the LORD, and thy thoughts shall be established.", "Proverbs 16:3"],
  ["Be strong and of a good courage; be not afraid, neither be thou dismayed: for the LORD thy God is with thee whithersoever thou goest.", "Joshua 1:9"],
  ["Thy word is a lamp unto my feet, and a light unto my path.", "Psalm 119:105"],
  ["But they that wait upon the LORD shall renew their strength; they shall mount up with wings as eagles.", "Isaiah 40:31"],
  ["And we know that all things work together for good to them that love God.", "Romans 8:28"],
  ["Where there is no vision, the people perish.", "Proverbs 29:18"],
  ["Ye are the light of the world. A city that is set on an hill cannot be hid.", "Matthew 5:14"],
  ["Whatsoever thy hand findeth to do, do it with thy might.", "Ecclesiastes 9:10"],
  ["Iron sharpeneth iron; so a man sharpeneth the countenance of his friend.", "Proverbs 27:17"],
  ["Being confident of this very thing, that he which hath begun a good work in you will perform it.", "Philippians 1:6"],
  ["Write the vision, and make it plain upon tables, that he may run that readeth it.", "Habakkuk 2:2"],
  ["Seest thou a man diligent in his business? he shall stand before kings.", "Proverbs 22:29"],
  ["Not slothful in business; fervent in spirit; serving the Lord.", "Romans 12:11"],
  ["Arise, shine; for thy light is come, and the glory of the LORD is risen upon thee.", "Isaiah 60:1"],
  ["Every good gift and every perfect gift is from above.", "James 1:17"],
  ["The steps of a good man are ordered by the LORD: and he delighteth in his way.", "Psalm 37:23"],
  ["Let us not be weary in well doing: for in due season we shall reap, if we faint not.", "Galatians 6:9"],
  ["As every man hath received the gift, even so minister the same one to another.", "1 Peter 4:10"],
  ["Delight thyself also in the LORD; and he shall give thee the desires of thine heart.", "Psalm 37:4"],
  ["Be ye transformed by the renewing of your mind.", "Romans 12:2"],
  ["Two are better than one; because they have a good reward for their labour.", "Ecclesiastes 4:9"],
  ["Behold, I will do a new thing; now it shall spring forth; shall ye not know it?", "Isaiah 43:19"],
  ["And whatsoever ye do, do it heartily, as to the Lord, and not unto men.", "Colossians 3:23"],
  ["A man's gift maketh room for him, and bringeth him before great men.", "Proverbs 18:16"],
  ["This is the day which the LORD hath made; we will rejoice and be glad in it.", "Psalm 118:24"],
  ["For God hath not given us the spirit of fear; but of power, and of love, and of a sound mind.", "2 Timothy 1:7"],
];

export function WordForToday() {
  const pulse = usePulse();
  if (!pulse?.now) return null;
  const v = VERSES[Math.floor(pulse.now / DAY) % VERSES.length];
  return (
    <div className="mt-5 max-w-lg border-l-2 border-gold-400/80 pl-3">
      <p className="text-[10px] font-black uppercase tracking-[0.18em] text-gold-400">Word for today</p>
      <p className="mt-1 text-[13px] leading-relaxed text-white/85">&ldquo;{v[0]}&rdquo; <span className="whitespace-nowrap text-white/55">{v[1]}</span></p>
    </div>
  );
}

/* ── What's new: everything fresh, gathered automatically ── */

type Item = { key: string; when: number; icon: React.ReactNode; tint: string; label: string; title: string; sub?: string | null; href: string; external?: boolean };

export function WhatsNew({ spotlights }: { spotlights: Spotlight[] }) {
  const pulse = usePulse();
  if (!pulse) return null;
  const now = pulse.now;
  const items: Item[] = [];
  for (const l of pulse.uni.liveNow) items.push({ key: `live-${l.courseId}`, when: now + 1, icon: <Radio className="w-4 h-4" />, tint: "bg-red-50 text-red-600", label: "Live class now", title: l.title, sub: l.by, href: `${UNIVERSITY}/courses/${l.courseId}`, external: true });
  for (const c of pulse.uni.newest.filter((c) => now - c.createdAt < 21 * DAY).slice(0, 4)) items.push({ key: `c-${c.id}`, when: c.createdAt, icon: <BookOpen className="w-4 h-4" />, tint: "bg-amber-50 text-amber-700", label: "New course", title: c.title, sub: c.authorName, href: `${UNIVERSITY}/courses/${c.id}`, external: true });
  for (const c of pulse.uni.trending.slice(0, 2)) items.push({ key: `t-${c.id}`, when: now - DAY / 2, icon: <TrendingUp className="w-4 h-4" />, tint: "bg-emerald-50 text-emerald-700", label: `${c.joined} joined this fortnight`, title: c.title, sub: c.authorName, href: `${UNIVERSITY}/courses/${c.id}`, external: true });
  for (const v of pulse.videos.filter((v) => now - v.published < 21 * DAY).slice(0, 3)) items.push({ key: `v-${v.id}`, when: v.published, icon: <Play className="w-4 h-4" />, tint: "bg-rose-50 text-rose-600", label: v.short ? "New Parable" : "New video", title: cleanTitle(v.title), sub: "Pastor Lan", href: `https://www.youtube.com/watch?v=${v.id}`, external: true });
  for (const s of spotlights) {
    const t = (s.createdAt as { toMillis?: () => number } | undefined)?.toMillis?.() ?? 0;
    if (now - t < 30 * DAY) items.push({ key: `s-${s.id}`, when: t, icon: <Rocket className="w-4 h-4" />, tint: "bg-indigo-50 text-indigo-600", label: "Featured project", title: s.title, sub: null, href: s.url, external: true });
  }
  const list = items.sort((a, b) => b.when - a.when).slice(0, 6);
  if (list.length === 0) return null;
  return (
    <section className="card p-4 sm:p-5">
      <div className="flex items-center gap-2">
        <Sparkles className="w-4 h-4 text-gold-600" />
        <p className="eyebrow">What&apos;s new</p>
        <span className="ml-auto text-[11px] text-slate-400">Updates on its own</span>
      </div>
      <ul className="mt-3 divide-y divide-slate-100">
        {list.map((i) => (
          <li key={i.key}>
            <a href={i.href} target={i.external ? "_blank" : undefined} rel="noopener noreferrer" className="group flex items-center gap-3 py-2.5">
              <span className={`w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0 ${i.tint}`}>{i.icon}</span>
              <span className="min-w-0 flex-1">
                <span className="block text-[10px] font-bold uppercase tracking-[0.12em] text-slate-400">{i.label}{i.when <= now ? ` · ${ago(i.when, now)}` : ""}</span>
                <span className="block truncate text-sm font-semibold text-slate-900 group-hover:text-[#8b2635]">{i.title}</span>
                {i.sub && <span className="block truncate text-xs text-slate-500">{i.sub}</span>}
              </span>
              <ChevronRight className="w-4 h-4 text-slate-300 group-hover:text-slate-500 flex-shrink-0" />
            </a>
          </li>
        ))}
      </ul>
    </section>
  );
}

/* ── New from Pastor Lan: newest uploads on youtube.com/@PastorLan ── */

export function NewFromPastorLan() {
  const pulse = usePulse();
  const [playing, setPlaying] = useState<string | null>(null);
  const vids = (pulse?.videos ?? []).slice(0, 8);
  const now = pulse?.now ?? 0;
  if (vids.length === 0) return null;
  return (
    <section className="card p-4 sm:p-5">
      <div className="flex items-center justify-between">
        <div>
          <p className="eyebrow">New from Pastor Lan</p>
          <p className="text-xs text-slate-500 mt-0.5">Parables and messages, as they come out</p>
        </div>
        <a href="https://www.youtube.com/@PastorLan" target="_blank" rel="noopener noreferrer" className="text-xs font-semibold text-[#8b2635] hover:underline whitespace-nowrap">Subscribe →</a>
      </div>
      {playing && (
        <div className="mt-3 overflow-hidden rounded-xl bg-black">
          <div className="relative w-full" style={{ paddingTop: "56.25%" }}>
            <iframe className="absolute inset-0 h-full w-full" src={`https://www.youtube.com/embed/${playing}?autoplay=1&rel=0`} title="Video" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowFullScreen />
          </div>
        </div>
      )}
      <div className="mt-3 -mx-1 overflow-x-auto no-scrollbar">
        <div className="flex gap-3 px-1 pb-1">
          {vids.map((v) => (
            <button key={v.id} onClick={() => setPlaying(v.id)} className="group w-44 flex-shrink-0 text-left">
              <div className={`relative overflow-hidden rounded-xl bg-slate-900 aspect-video ${playing === v.id ? "ring-2 ring-[#8b2635]" : ""}`}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={`https://i.ytimg.com/vi/${v.id}/mqdefault.jpg`} alt="" loading="lazy" className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105" />
                <span className="absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                  <span className="w-10 h-10 rounded-full bg-black/60 flex items-center justify-center"><Play className="w-4 h-4 text-white fill-white ml-0.5" /></span>
                </span>
                {now - v.published < 7 * DAY && <span className="absolute top-1.5 left-1.5 rounded-full bg-[#8b2635] px-2 py-0.5 text-[10px] font-bold text-white">NEW</span>}
              </div>
              <p className="mt-1.5 line-clamp-2 text-[13px] font-semibold leading-snug text-slate-800">{cleanTitle(v.title)}</p>
              <p className="text-[11px] text-slate-400">{v.short ? "Parable" : "Video"} · {ago(v.published, now)}</p>
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}

/* ── Network pulse (right column): live counts ── */

export function NetworkPulse({ members, online }: { members: number | null; online: number }) {
  const pulse = usePulse();
  const s = pulse?.uni.stats;
  const tiles = [
    { icon: <Users className="w-4 h-4" />, n: members, label: "Members" },
    { icon: <BookOpen className="w-4 h-4" />, n: s?.courses ?? null, label: "Courses" },
    { icon: <GraduationCap className="w-4 h-4" />, n: s?.teachers ?? null, label: "Teachers" },
    { icon: <Flame className="w-4 h-4" />, n: s?.learnersThisWeek ?? null, label: "Learning this week" },
  ];
  return (
    <div className="card p-4">
      <div className="flex items-center justify-between">
        <p className="eyebrow">Network pulse</p>
        {online > 0 && (
          <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-emerald-600">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />{online} online
          </span>
        )}
      </div>
      <div className="mt-3 grid grid-cols-2 gap-2">
        {tiles.map((t) => (
          <div key={t.label} className="rounded-xl bg-cream px-3 py-2.5">
            <span className="text-[#8b2635]">{t.icon}</span>
            <p className="mt-1 text-xl font-black tracking-tight text-slate-900 tabular-nums">{t.n ?? "—"}</p>
            <p className="text-[11px] font-medium text-slate-500 leading-tight">{t.label}</p>
          </div>
        ))}
      </div>
      {pulse?.uni.liveNow?.[0] && (
        <UniversityLink path={`/courses/${pulse.uni.liveNow[0].courseId}`} className="mt-3 flex items-center gap-2 rounded-xl bg-red-50 px-3 py-2 text-xs font-semibold text-red-700">
          <Radio className="w-3.5 h-3.5" /> Live class now: {pulse.uni.liveNow[0].title}
        </UniversityLink>
      )}
      <Link href="/community/directory" className="mt-3 flex items-center gap-1 text-xs font-semibold text-slate-600 hover:text-slate-900">
        <Globe2 className="w-3.5 h-3.5" /> Meet the members <ChevronRight className="w-3.5 h-3.5" />
      </Link>
    </div>
  );
}
