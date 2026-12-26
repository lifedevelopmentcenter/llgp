import Image from "next/image";
import { ArrowRight, BookOpen, Compass } from "lucide-react";
import { UniversityLink } from "@/components/university/UniversityLink";
import { WordForToday } from "@/components/dashboard/HomePulse";

function greeting() {
  const h = new Date().getHours();
  return h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening";
}

/** Home page welcome: team photo, greeting, and the two next steps (University + LAMP). */
export function WelcomeBand({ firstName }: { firstName: string }) {
  return (
    <section className="relative overflow-hidden rounded-2xl bg-charcoal text-white">
      <Image
        src="/brand/team-life.jpg"
        alt=""
        fill
        priority
        sizes="(min-width: 1024px) 640px, 100vw"
        className="object-cover object-[50%_30%] opacity-45"
      />
      <div className="absolute inset-0 bg-gradient-to-r from-charcoal via-charcoal/85 to-charcoal/20" />
      <div className="relative px-6 py-7 sm:px-8 sm:py-9 max-w-xl">
        <p className="eyebrow !text-gold-400">{greeting()}, {firstName}</p>
        <h1 className="mt-2 text-[26px] sm:text-3xl font-bold tracking-tight leading-[1.15]">
          Discover. Develop. Deploy.
        </h1>
        <p className="mt-2 font-serif italic text-[17px] text-white/80">
          You were created on purpose, for a purpose.
        </p>
        <div className="mt-5 flex flex-wrap gap-2.5">
          <UniversityLink
            path="/my"
            className="inline-flex items-center gap-2 rounded-full bg-[#8b2635] hover:bg-[#a6303f] px-4 py-2 text-sm font-semibold transition-colors"
          >
            <BookOpen className="w-4 h-4" /> Continue learning
          </UniversityLink>
          <a
            href="https://lamp.thelifedevelopmentcenter.org"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 rounded-full border border-white/30 hover:bg-white/10 px-4 py-2 text-sm font-semibold transition-colors"
          >
            <Compass className="w-4 h-4" /> My LAMP plan
          </a>
        </div>
        <WordForToday />
      </div>
    </section>
  );
}

const STAGES = [
  { code: "Venture 100", name: "Purpose Experience Weekend" },
  { code: "Venture 200", name: "Leadership & Spheres" },
  { code: "Venture 300", name: "Execution" },
  { code: "Ongoing", name: "Global Network" },
];

/** The Venture Pathway at a glance (right column on desktop). */
export function JourneyCard() {
  return (
    <div className="card p-4">
      <p className="eyebrow">The Venture Pathway</p>
      <p className="mt-1 text-sm font-bold text-slate-900">One journey. Four stages.</p>
      <ol className="mt-3 space-y-0">
        {STAGES.map((s, i) => (
          <li key={s.code} className="flex gap-3">
            <div className="flex flex-col items-center">
              <span className="w-6 h-6 rounded-full bg-cream border border-gold-500/60 text-[11px] font-bold text-[#8b2635] flex items-center justify-center">
                {i + 1}
              </span>
              {i < STAGES.length - 1 && <span className="w-px flex-1 bg-slate-200 my-1" />}
            </div>
            <div className="pb-3">
              <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-gold-600">{s.code}</p>
              <p className="text-sm text-slate-800 font-medium leading-snug">{s.name}</p>
            </div>
          </li>
        ))}
      </ol>
      <UniversityLink path="/" className="mt-1 inline-flex items-center gap-1.5 text-sm font-semibold text-[#8b2635] hover:text-[#a6303f]">
        Open the University <ArrowRight className="w-3.5 h-3.5" />
      </UniversityLink>
    </div>
  );
}
