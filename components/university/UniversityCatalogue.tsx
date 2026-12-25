"use client";

import { useEffect, useState } from "react";
import { collection, getDocs, query, where } from "firebase/firestore";
import { ArrowRight, BookOpen } from "lucide-react";
import { db } from "@/lib/firebase/config";
import { UNIVERSITY } from "@/lib/university/link";
import { UniversityLink } from "@/components/university/UniversityLink";

/** The part of a University course (uniCourses/{id}, owned by the University app) shown here. */
export interface UniCourse {
  id: string;
  title: string;
  subtitle?: string;
  coverImage?: string | null;
  authorName?: string;
  authorPhoto?: string;
  category?: string;
  format?: "course" | "series";
  level?: "100" | "200" | "300" | "community";
  official?: boolean;
  order?: number;
  featured?: boolean;
  lessonCount?: number;
  /** USD cents. null = members only (code), 0 = free. */
  priceCents?: number | null;
  createdAt?: { toMillis(): number } | null;
  publishedAt?: { toMillis(): number } | null;
}

// One read of the published catalogue per page load, shared by every strip and the search page.
let cache: Promise<UniCourse[]> | null = null;

/** Published University courses (readable by anyone per firestore.rules). */
export function loadUniversityCourses(): Promise<UniCourse[]> {
  cache ??= getDocs(query(collection(db, "uniCourses"), where("status", "==", "published")))
    .then((s) => s.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<UniCourse, "id">) })))
    .catch((e) => {
      cache = null; // try again next time
      throw e;
    });
  return cache;
}

export function useUniversityCourses() {
  const [list, setList] = useState<UniCourse[] | null>(null);
  useEffect(() => {
    let live = true;
    loadUniversityCourses()
      .then((l) => live && setList(l))
      .catch(() => live && setList([]));
    return () => {
      live = false;
    };
  }, []);
  return list;
}

// ── Display helpers (mirror university/lib/types.ts) ──────────────────────────

/** University asset paths are relative to its basePath (/university); full URLs pass through. */
export function universityAsset(p?: string | null) {
  if (!p) return "";
  if (/^https?:\/\//.test(p)) return p;
  if (p.startsWith("/university/")) return new URL(UNIVERSITY).origin + p;
  return UNIVERSITY + (p.startsWith("/") ? p : `/${p}`);
}

export function coursePrice(c: Pick<UniCourse, "priceCents">) {
  if (c.priceCents === 0) return "Free";
  if (c.priceCents == null) return "Members";
  const d = c.priceCents / 100;
  return `$${c.priceCents % 100 ? d.toFixed(2) : d}`;
}

export function courseKind(c: Pick<UniCourse, "level" | "official" | "format">) {
  if (c.level === "100" || c.level === "200" || c.level === "300") return "Venture Pathway";
  if (c.level === "community" || c.official === false) return "Community course";
  return c.format === "series" ? "Talk series" : "Course";
}

const when = (c: UniCourse) => c.publishedAt?.toMillis?.() ?? c.createdAt?.toMillis?.() ?? 0;

/** Featured first, then the University's own order. */
export function byFeatured(a: UniCourse, b: UniCourse) {
  return Number(!!b.featured) - Number(!!a.featured) || (a.order ?? 1e9) - (b.order ?? 1e9) || a.title.localeCompare(b.title);
}

export const byNewest = (a: UniCourse, b: UniCourse) => when(b) - when(a);

/** Case-insensitive match on title, subtitle, teacher and topic. */
export function matchCourse(c: UniCourse, q: string) {
  const s = q.trim().toLowerCase();
  return !!s && [c.title, c.subtitle, c.authorName, c.category].some((f) => f?.toLowerCase().includes(s));
}

// ── Card ──────────────────────────────────────────────────────────────────────

export function UniCourseCard({ course, compact }: { course: UniCourse; compact?: boolean }) {
  const cover = universityAsset(course.coverImage);
  const photo = universityAsset(course.authorPhoto);
  const tag = coursePrice(course);
  return (
    <UniversityLink
      path={`/courses/${course.id}`}
      className="group flex h-full flex-col overflow-hidden rounded-2xl border border-slate-100 bg-white shadow-sm transition-all duration-150 hover:-translate-y-0.5 hover:shadow-md"
    >
      <div className="relative aspect-video overflow-hidden bg-[#1f1a17]">
        {cover ? (
          <>
            {/* The whole picture shows (covers carry words); a blurred copy fills the box. */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={cover} alt="" aria-hidden loading="lazy" className="absolute inset-0 h-full w-full scale-110 object-cover opacity-60 blur-xl" />
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={cover} alt="" loading="lazy" className="relative h-full w-full object-contain transition duration-500 group-hover:scale-[1.03]" />
          </>
        ) : (
          <div className="flex h-full w-full items-end bg-gradient-to-br from-[#5c1622] via-[#8b2635] to-[#a6303f] p-4">
            <span className="line-clamp-3 font-serif text-lg font-semibold leading-tight text-white">{course.title}</span>
          </div>
        )}
        <span
          className={`absolute right-2.5 top-2.5 rounded-full px-2 py-0.5 text-[10px] font-bold shadow-sm ${
            course.priceCents === 0 ? "bg-emerald-600 text-white" : "bg-white/90 text-slate-900"
          }`}
        >
          {tag}
        </span>
      </div>
      <div className={`flex flex-1 flex-col ${compact ? "p-3" : "p-4"}`}>
        <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#a07f2f]">
          {courseKind(course)}
          {course.category && !compact ? ` · ${course.category}` : ""}
        </p>
        <h3 className={`mt-1 font-semibold leading-snug text-slate-900 group-hover:text-[#8b2635] ${compact ? "line-clamp-2 text-sm" : "line-clamp-2 text-[15px]"}`}>
          {course.title}
        </h3>
        {!compact && course.subtitle && <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-slate-500">{course.subtitle}</p>}
        <div className="mt-auto flex items-center gap-2 pt-3 text-xs text-slate-500">
          {photo ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={photo} alt="" loading="lazy" className="h-5 w-5 shrink-0 rounded-full object-cover" />
          ) : (
            <span className="grid h-5 w-5 shrink-0 place-items-center rounded-full bg-[#8b2635] text-[9px] font-bold text-white">
              {course.authorName?.[0] ?? "L"}
            </span>
          )}
          <span className="min-w-0 flex-1 truncate">{course.authorName}</span>
          {!compact && !!course.lessonCount && (
            <span className="flex shrink-0 items-center gap-1">
              <BookOpen className="h-3 w-3" /> {course.lessonCount}
            </span>
          )}
        </div>
      </div>
    </UniversityLink>
  );
}

// ── Catalogue ─────────────────────────────────────────────────────────────────

const FEATURED_COUNT = 8;
const NEW_COUNT = 6;

/**
 * Leading Lights University courses, read live from the University's catalogue.
 * "featured": a grid of 8 (featured first, then the University's order) with "See all courses".
 * "new": a scrolling strip of the 6 newest; `skipFeatured` leaves out the ones the featured grid shows.
 */
export function UniversityCatalogue({
  variant,
  title,
  skipFeatured,
  card,
}: {
  variant: "featured" | "new";
  title?: string;
  skipFeatured?: boolean;
  /** Wrap the section in a card (for the dashboard column). */
  card?: boolean;
}) {
  const all = useUniversityCourses();
  if (!all?.length) return null;

  const featured = [...all].sort(byFeatured).slice(0, FEATURED_COUNT);
  let list: UniCourse[];
  if (variant === "featured") list = featured;
  else {
    const skip = new Set(skipFeatured ? featured.map((c) => c.id) : []);
    list = all.filter((c) => !skip.has(c.id)).sort(byNewest).slice(0, NEW_COUNT);
  }
  if (!list.length) return null;

  const heading = title ?? (variant === "featured" ? "Courses at the University" : "New at the University");
  const seeAll = (
    <UniversityLink path="/courses" className="flex shrink-0 items-center gap-1 text-xs font-semibold text-[#8b2635] hover:text-[#a6303f]">
      See all courses <ArrowRight className="h-3.5 w-3.5" />
    </UniversityLink>
  );

  return (
    <section className={card ? "card p-5" : "space-y-3"}>
      <div className={`flex items-end justify-between gap-3 ${card ? "mb-3" : ""}`}>
        {card ? (
          <p className="eyebrow">{heading}</p>
        ) : (
          <div>
            <p className="eyebrow mb-1">Leading Lights University</p>
            <h2 className="text-lg font-bold text-slate-900">{heading}</h2>
          </div>
        )}
        {seeAll}
      </div>
      {variant === "featured" ? (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {list.map((c) => (
            <UniCourseCard key={c.id} course={c} />
          ))}
        </div>
      ) : (
        <div className="-mx-1 flex snap-x gap-3 overflow-x-auto px-1 pb-1">
          {list.map((c) => (
            <div key={c.id} className="w-48 shrink-0 snap-start sm:w-52">
              <UniCourseCard course={c} compact />
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
