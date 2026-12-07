import Image from "next/image";
import { Logo } from "@/components/ui/Logo";

/**
 * Photo panel for the sign-in pages (desktop only). Fixed to the left 46% of the screen;
 * the page's own content sits in the remaining space (give it lg:pl-[46%]).
 */
export function AuthAside({
  photo,
  faces,
  position = "50% 35%",
  eyebrow,
  title,
  line,
}: {
  photo?: string;
  /** Instead of one photo: a 3×2 grid of member portraits (paths) */
  faces?: string[];
  position?: string;
  eyebrow: string;
  title: React.ReactNode;
  line?: string;
}) {
  return (
    <aside className="hidden lg:flex fixed inset-y-0 left-0 w-[46%] flex-col justify-between overflow-hidden bg-charcoal text-white p-12">
      {photo && <Image src={photo} alt="" fill priority sizes="46vw" className="object-cover opacity-60" style={{ objectPosition: position }} />}
      {faces && (
        <div className="absolute inset-0 grid grid-cols-3 grid-rows-2 gap-1 opacity-75">
          {faces.map((f) => (
            <div key={f} className="relative">
              <Image src={f} alt="" fill priority sizes="16vw" className="object-cover object-top" />
            </div>
          ))}
        </div>
      )}
      <div className={faces ? "absolute inset-0 bg-gradient-to-t from-charcoal via-charcoal/40 to-charcoal/10" : "absolute inset-0 bg-gradient-to-t from-charcoal via-charcoal/55 to-charcoal/30"} />
      <div className="absolute inset-x-0 top-0 h-44 bg-gradient-to-b from-charcoal/80 to-transparent" />
      <div className="relative">
        <Logo variant="light" size="md" />
      </div>
      <div className="relative max-w-md">
        <p className="eyebrow !text-gold-400">{eyebrow}</p>
        <h1 className="mt-3 text-4xl xl:text-[44px] font-bold tracking-tight leading-[1.08]">{title}</h1>
        {line && <p className="mt-4 font-serif italic text-xl text-white/80">{line}</p>}
      </div>
    </aside>
  );
}

/** Outer wrapper class for a sign-in page that uses AuthAside. */
export const AUTH_MAIN = "min-h-screen bg-cream lg:pl-[46%] flex items-center justify-center p-5 sm:p-8";
