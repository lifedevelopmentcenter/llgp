/** youtube.com/@PastorLan: when it is live, the Live page shows it automatically. */
export const PASTOR_LAN_CHANNEL_ID = "UC-NRWAppCAkUIBKe9oQ8M3Q";

export interface ArchiveVideo {
  id: string;
  title: string;
  when: string;
  length: string;
}

/** Leading Lights Experience West Africa, Freetown (broadcast live 16–17 Oct 2026 on @PastorLan). */
export const FREETOWN_ARCHIVE: { title: string; place: string; videos: ArchiveVideo[] } = {
  title: "Leading Lights Experience West Africa",
  place: "Freetown, Sierra Leone · October 2026",
  videos: [
    { id: "4ofBEy8LGCA", title: "Day 1 · Afternoon (part 1)", when: "Day 1", length: "1:40:54" },
    { id: "ydvA7C0qIZI", title: "Day 1 · Afternoon (part 2)", when: "Day 1", length: "44:21" },
    { id: "zTYwmoJu4fs", title: "Day 2 · Morning", when: "Day 2", length: "3:22:34" },
    { id: "wjLuiJBj3kU", title: "Day 2 · Afternoon", when: "Day 2", length: "1:23:15" },
    { id: "zyfBBB9t5XY", title: "Day 3 · Morning", when: "Day 3", length: "3:38:10" },
    { id: "WM2Dj8AmH-0", title: "Day 3 · Afternoon", when: "Day 3", length: "3:59:22" },
  ],
};
