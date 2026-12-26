"use client";
import { useEffect, useState } from "react";
import type { Album, Weekend } from "@/app/api/ll-weekends/route";

export type { Album, Weekend };

/** Today's date as YYYY-MM-DD in the reader's own time zone. */
export function localToday() {
  const t = new Date();
  return `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, "0")}-${String(t.getDate()).padStart(2, "0")}`;
}

/** A weekend is open until the day after its end_date (or until the website marks it closed). */
export function isOpen(w: Weekend, today = localToday()) {
  return !w.closed && !!w.register_url && (!w.end_date || w.end_date >= today);
}

/** The Purpose Experience Weekends and photo albums published by theleadinglights.org. */
export function useWeekends() {
  const [data, setData] = useState<{ weekends: Weekend[]; albums: Album[]; photosPage: string } | null>(null);
  useEffect(() => {
    let alive = true;
    fetch("/api/ll-weekends")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => { if (alive && d) setData(d); })
      .catch(() => {});
    return () => { alive = false; };
  }, []);
  return data;
}
