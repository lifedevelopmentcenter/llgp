"use client";
import React, { useEffect, useMemo, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { collection, getDocs, query, orderBy, doc, updateDoc, addDoc, serverTimestamp } from "firebase/firestore";
import {
  ArrowLeft, ArrowRight, Check, Loader2, User, Compass, MapPin, Sparkles,
  Palette, Briefcase, Church, Radio, GraduationCap, Home, Landmark,
  UserCircle, Calendar, Users, BookOpen,
} from "lucide-react";
import { Logo } from "@/components/ui/Logo";
import { db } from "@/lib/firebase/config";
import { COLLECTIONS } from "@/lib/firebase/firestore";
import { useAuth } from "@/lib/hooks/useAuth";
import { PageLoader } from "@/components/ui/Spinner";
import { ImageUpload } from "@/components/ui/ImageUpload";
import toast from "react-hot-toast";
import type { Nation, City } from "@/lib/types";

/* The seven spheres of influence, each with an icon for its tile. */
const SPHERES: { label: string; short: string; icon: ReactNode }[] = [
  { label: "Arts, Entertainment & Sports", short: "the arts", icon: <Palette size={20} /> },
  { label: "Business & Finance", short: "business", icon: <Briefcase size={20} /> },
  { label: "Church & Religion", short: "the church", icon: <Church size={20} /> },
  { label: "Distribution & Media", short: "media", icon: <Radio size={20} /> },
  { label: "Education, Science & Technology", short: "education", icon: <GraduationCap size={20} /> },
  { label: "Family & Home", short: "the family", icon: <Home size={20} /> },
  { label: "Government & Law", short: "government", icon: <Landmark size={20} /> },
];

const QUESTIONS = 4;
const UNIVERSITY = "https://theleadinglights.org/university";

const cls = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(" ");

function listPhrase(items: string[]) {
  if (items.length <= 1) return items[0] ?? "";
  if (items.length === 2) return `${items[0]} and ${items[1]}`;
  return `${items[0]}, ${items[1]} and ${items.length - 2} more`;
}

/** A chosen word in the live sentence. */
function Pick({ children }: { children: ReactNode }) {
  return <span className="text-[#f0d896] underline decoration-[#e2c274]/50 decoration-2 underline-offset-4">{children}</span>;
}

function Question({ title, hint, aside }: { title: string; hint?: string; aside?: string }) {
  return (
    <div className="mb-5 flex items-start justify-between gap-4">
      <div>
        <h2 className="text-[1.35rem] sm:text-2xl font-semibold tracking-tight text-slate-900">{title}</h2>
        {hint && <p className="text-[15px] text-slate-500 mt-1">{hint}</p>}
      </div>
      {aside && <span className="shrink-0 pt-1.5 text-sm text-slate-500">{aside}</span>}
    </div>
  );
}

/** A big tick-tile that fills when chosen. */
function Tile({ title, body, icon, checked, onChange, type = "checkbox" }: {
  title: string; body?: string; icon?: ReactNode; checked: boolean; onChange: () => void; type?: "checkbox" | "radio";
}) {
  return (
    <label className="group block h-full cursor-pointer">
      <input type={type} className="peer sr-only" checked={checked} onChange={onChange} />
      <span className={cls(
        "flex h-full items-start gap-3 rounded-2xl border-[1.5px] px-4 py-3.5 transition-all",
        "peer-focus-visible:ring-2 peer-focus-visible:ring-indigo-400 peer-focus-visible:ring-offset-2",
        checked ? "border-indigo-500 bg-indigo-50/70 shadow-[0_8px_24px_-16px_#741f2c]" : "border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50",
      )}>
        {icon && <span className={cls("mt-0.5 shrink-0", checked ? "text-indigo-700" : "text-slate-400")}>{icon}</span>}
        <span className="min-w-0 flex-1">
          <span className="block text-[15px] font-semibold leading-snug text-slate-900">{title}</span>
          {body && <span className="mt-1 block text-sm leading-snug text-slate-500">{body}</span>}
        </span>
        <span aria-hidden="true" className={cls(
          "mt-0.5 flex h-[22px] w-[22px] shrink-0 items-center justify-center border-[1.5px] transition-colors",
          type === "radio" ? "rounded-full" : "rounded-md",
          checked ? "border-indigo-600 bg-indigo-600 text-white" : "border-slate-300 bg-white",
        )}>
          {checked && (type === "radio" ? <span className="h-2 w-2 rounded-full bg-white" /> : <Check size={14} strokeWidth={3} />)}
        </span>
      </span>
    </label>
  );
}

/* Rings that fill one by one as each question is answered; finishing lights the centre. */
function StepRings({ filled, done, size = 120 }: { filled: number; done: boolean; size?: number }) {
  const radii = Array.from({ length: QUESTIONS }, (_, i) => 46 - i * (38 / QUESTIONS));
  const colors = ["#e2c274", "#d9a441", "#cf5c6b", "#8b2635"];
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" aria-hidden="true">
      {radii.map((r, i) => (
        <circle key={i} cx={50} cy={50} r={r} fill="none"
          stroke={i < filled ? colors[i] : "#e7e2d8"} strokeWidth={i < filled ? 5.5 : 2.5}
          className={i === filled && !done ? "ll-breathe" : undefined}
          style={{ transition: "stroke 400ms ease, stroke-width 400ms ease" }} />
      ))}
      {done && [0, 1, 2].map((i) => (
        <circle key={`r${i}`} cx={50} cy={50} r={48} fill="none" stroke="#e2c274" strokeWidth={1.4} className="ll-ripple" style={{ animationDelay: `${-1.6 * i}s` }} />
      ))}
      <circle cx={50} cy={50} r={done ? 7 : 4} fill={done ? "#d9a441" : "#d6d0c4"} className={done ? "ll-breathe" : undefined} />
    </svg>
  );
}

export default function OnboardingPage() {
  const { profile, refreshProfile } = useAuth();
  const router = useRouter();

  const [step, setStep] = useState(0);
  const [nations, setNations] = useState<Nation[]>([]);
  const [cities, setCities] = useState<City[]>([]);
  const [saving, setSaving] = useState(false);
  const [loadingData, setLoadingData] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [customCity, setCustomCity] = useState("");
  const [photo, setPhoto] = useState<string | null>(null);
  const [prefilled, setPrefilled] = useState(false);

  const [form, setForm] = useState({
    firstName: "",
    lastName: "",
    profession: "",
    sphereOfInfluence: [] as string[],
    training: "" as "" | "yes" | "no",
    nationId: "",
    cityId: "",
  });

  useEffect(() => {
    const load = async () => {
      try {
        const [nSnap, cSnap] = await Promise.all([
          getDocs(query(collection(db, COLLECTIONS.NATIONS), orderBy("name"))),
          getDocs(query(collection(db, COLLECTIONS.CITIES), orderBy("name"))),
        ]);
        setNations(nSnap.docs.map((d) => ({ id: d.id, ...d.data() } as Nation)));
        setCities(cSnap.docs.map((d) => ({ id: d.id, ...d.data() } as City)));
      } catch (e) { console.error(e); }
      finally { setLoadingData(false); }
    };
    load();
  }, []);

  // Pre-fill once from what's already on file, so a long-time member mostly taps Continue.
  useEffect(() => {
    if (!profile || prefilled) return;
    setPrefilled(true);
    setPhoto(profile.photoURL || null);
    setForm((f) => ({
      ...f,
      firstName: profile.firstName || profile.displayName?.split(" ")[0] || "",
      lastName: profile.lastName || profile.displayName?.split(" ").slice(1).join(" ") || "",
      profession: profile.profession || "",
      sphereOfInfluence: profile.sphereOfInfluence
        ? (Array.isArray(profile.sphereOfInfluence) ? profile.sphereOfInfluence : [profile.sphereOfInfluence])
        : [],
      training: profile.participatingInTraining === true ? "yes" : "",
      nationId: profile.nationId || "",
      cityId: profile.cityId || "",
    }));
  }, [profile, prefilled]);

  const filteredCities = useMemo(() => cities.filter((c) => !form.nationId || c.nationId === form.nationId), [cities, form.nationId]);
  const nation = nations.find((n) => n.id === form.nationId);
  const cityName = form.cityId === "other" ? customCity.trim() : cities.find((c) => c.id === form.cityId)?.name || "";
  const done = step > QUESTIONS;
  const name = form.firstName.trim() || profile?.displayName?.split(" ")[0] || "friend";

  const save = async (data: Record<string, unknown>) => {
    if (!profile) return;
    await updateDoc(doc(db, COLLECTIONS.USERS, profile.id), { ...data, updatedAt: serverTimestamp() });
  };

  const advance = () => { setError(null); setStep((s) => s + 1); window.scrollTo({ top: 0, behavior: "smooth" }); };

  const next = async () => {
    if (!profile) return;
    if (step === 0) return advance();
    if (step === 1 && !form.firstName.trim()) return setError("Add your first name.");
    if (step === 3 && !form.nationId) return setError("Choose your nation.");
    if (step === 3 && form.cityId === "other" && !customCity.trim()) return setError("Type the name of your city.");
    if (step === 4 && !form.training) return setError("Pick the one that fits.");
    setSaving(true);
    try {
      if (step === 1) {
        await save({ firstName: form.firstName.trim(), lastName: form.lastName.trim() || null, displayName: `${form.firstName.trim()} ${form.lastName.trim()}`.trim() });
      } else if (step === 2) {
        await save({ profession: form.profession.trim() || null, sphereOfInfluence: form.sphereOfInfluence.length ? form.sphereOfInfluence : null });
      } else if (step === 3) {
        let cityId: string | null = form.cityId && form.cityId !== "other" ? form.cityId : null;
        let city: string | null = cityName || null;
        if (form.cityId === "other" && customCity.trim()) {
          const ref = await addDoc(collection(db, COLLECTIONS.CITIES), {
            name: customCity.trim(), nationId: form.nationId, nationName: nation?.name || null,
            needsReview: true, submittedBy: profile.id, createdAt: serverTimestamp(), updatedAt: serverTimestamp(),
          });
          cityId = ref.id; city = customCity.trim();
        }
        await save({ nationId: form.nationId, nationName: nation?.name || null, cityId, cityName: city });
      } else if (step === 4) {
        await save({ participatingInTraining: form.training === "yes", hasOnboarded: true });
        await refreshProfile();
      }
      advance();
    } catch (e) {
      console.error(e);
      toast.error("That didn't save. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  const later = async () => {
    if (!profile) return;
    setSaving(true);
    try {
      await save({ hasOnboarded: true });
      await refreshProfile();
      router.replace(profile.isActive ? "/dashboard" : "/pending-approval");
    } catch { toast.error("Please try again."); setSaving(false); }
  };

  if (loadingData || !profile) return <PageLoader />;

  const spheres = SPHERES.filter((s) => form.sphereOfInfluence.includes(s.label)).map((s) => s.short);
  const place = [cityName, nation?.name].filter(Boolean).join(", ");
  const summary = step === 0 ? (
    <>Leaders in more than 25 nations, growing together. <Pick>Four quick questions</Pick> and you&apos;re in.</>
  ) : (
    <>
      I&apos;m <Pick>{name}</Pick>
      {form.profession.trim() && <>, <Pick>{/^[aeiou]/i.test(form.profession.trim()) ? "an" : "a"} {form.profession.trim().toLowerCase()}</Pick></>}
      {spheres.length > 0 && <> leading in <Pick>{listPhrase(spheres)}</Pick></>}
      {place && <>, based in <Pick>{place}</Pick></>}
      {form.training === "yes" && <>, and a <Pick>Leading Lights Experience</Pick> graduate</>}
      .
    </>
  );

  const input = "w-full h-12 px-4 rounded-xl border border-slate-300 bg-white text-[16px] text-slate-900 focus:outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100";
  const label = "block text-[15px] font-semibold text-slate-900 mb-2";

  return (
    <div className="min-h-screen bg-cream px-3 py-6 sm:p-8 lg:flex lg:items-center lg:justify-center">
      <div className="ll-step w-full max-w-5xl mx-auto overflow-hidden rounded-[28px] border border-slate-200 bg-white shadow-[0_30px_80px_-40px_rgba(43,12,17,0.55)] lg:grid lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:min-h-[640px]">
        {/* The deep panel: greets the person and rewrites one sentence as they answer. */}
        <aside className="relative overflow-hidden px-6 py-7 sm:px-9 sm:py-9 lg:py-12 text-white flex flex-col justify-center"
          style={{ background: "linear-gradient(160deg, #8b2635, #5f1a24 55%, #2b0c11)" }}>
          <span aria-hidden="true" className="pointer-events-none absolute -right-24 -bottom-24 h-80 w-80 rounded-full border-[28px] border-white/5" />
          <span aria-hidden="true" className="pointer-events-none absolute -right-16 -top-20 h-60 w-60 rounded-full bg-[#e2c274]/20 blur-3xl" />
          <div className="relative lg:text-center">
            <div className="mb-6 lg:mb-10 flex lg:justify-center"><Logo variant="light" size="md" /></div>
            <h1 className="text-[2rem] sm:text-[2.5rem] lg:text-[2.9rem] font-extrabold leading-[1.05] tracking-tight">
              {done ? `You're in, ${name}!` : `Welcome, ${name}!`}
            </h1>
            <p aria-live="polite" className="mt-3 lg:mt-5 text-[17px] sm:text-xl lg:text-[1.35rem] font-semibold leading-snug text-white/95 max-w-md lg:mx-auto">
              {summary}
            </p>
            <div className="mt-6 lg:mt-10 flex gap-1.5 lg:justify-center" aria-label={`Step ${Math.min(Math.max(step, 0), QUESTIONS)} of ${QUESTIONS}`}>
              {Array.from({ length: QUESTIONS }, (_, i) => (
                <span key={i} className={cls("h-1.5 rounded-full transition-all duration-500", i < Math.min(step, QUESTIONS) || done ? "w-8 bg-[#e2c274]" : "w-4 bg-white/25")} />
              ))}
            </div>
          </div>
        </aside>

        {/* The bright panel: one question at a time. */}
        <section className="flex flex-col px-5 py-7 sm:px-10 sm:py-10">
          <div key={step} className="ll-step flex-1">
            {step === 0 && (
              <div>
                <Question title="Four quick questions" hint="Your answers fill in your profile, so leaders near you can find you." />
                <ul className="space-y-3">
                  {[
                    { icon: <User size={20} />, t: "Who you are", b: "Your name and a photo, so people can put a face to it." },
                    { icon: <Compass size={20} />, t: "Where you lead", b: "Your work and the spheres you influence." },
                    { icon: <MapPin size={20} />, t: "Where you're based", b: "So we can connect you with your nation and city." },
                    { icon: <Sparkles size={20} />, t: "Your journey", b: "Whether you've been through the Leading Lights Experience." },
                  ].map((x) => (
                    <li key={x.t} className="flex items-start gap-3 rounded-2xl border border-slate-200 px-4 py-3.5">
                      <span className="mt-0.5 text-[#b8862e]">{x.icon}</span>
                      <span>
                        <span className="block text-[16px] font-semibold text-slate-900">{x.t}</span>
                        <span className="block text-sm text-slate-500 mt-0.5">{x.b}</span>
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {step === 1 && (
              <section className="space-y-6">
                <Question title="What should we call you?" hint="The name the network will see." />
                <div className="grid grid-cols-2 gap-3">
                  <label className="block"><span className={label}>First name</span>
                    <input className={input} value={form.firstName} autoComplete="given-name" onChange={(e) => setForm((f) => ({ ...f, firstName: e.target.value }))} /></label>
                  <label className="block"><span className={label}>Last name</span>
                    <input className={input} value={form.lastName} autoComplete="family-name" onChange={(e) => setForm((f) => ({ ...f, lastName: e.target.value }))} /></label>
                </div>
                <div className="rounded-2xl border border-slate-200 p-4 flex items-center gap-4">
                  <ImageUpload
                    currentUrl={photo}
                    storagePath={`avatars/${profile.id}`}
                    shape="circle"
                    size="md"
                    cropAspect={1}
                    onUploadComplete={async (url) => {
                      setPhoto(url);
                      await updateDoc(doc(db, COLLECTIONS.USERS, profile.id), { photoURL: url, updatedAt: serverTimestamp() });
                    }}
                  />
                  <div>
                    <p className="text-[15px] font-semibold text-slate-900">Add a photo <span className="font-normal text-slate-400">(optional)</span></p>
                    <p className="text-sm text-slate-500 mt-0.5">Tap the circle. A clear face photo helps people recognise you.</p>
                  </div>
                </div>
              </section>
            )}

            {step === 2 && (
              <section className="space-y-5">
                <Question title={`Where do you lead, ${name}?`} hint="Your work, and the spheres of society you influence." aside="Pick any" />
                <label className="block"><span className={label}>What do you do? <span className="font-normal text-slate-400">(optional)</span></span>
                  <input className={input} value={form.profession} placeholder="Teacher, engineer, pastor, nurse…" onChange={(e) => setForm((f) => ({ ...f, profession: e.target.value }))} /></label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {SPHERES.map((s) => {
                    const on = form.sphereOfInfluence.includes(s.label);
                    return <Tile key={s.label} title={s.label} icon={s.icon} checked={on}
                      onChange={() => setForm((f) => ({ ...f, sphereOfInfluence: on ? f.sphereOfInfluence.filter((x) => x !== s.label) : [...f.sphereOfInfluence, s.label] }))} />;
                  })}
                </div>
              </section>
            )}

            {step === 3 && (
              <section className="space-y-5">
                <Question title="Where are you based?" hint="We'll connect you with leaders in your nation and city." />
                <label className="block"><span className={label}>Nation</span>
                  <select className={input} value={form.nationId} onChange={(e) => { setForm((f) => ({ ...f, nationId: e.target.value, cityId: "" })); setError(null); }}>
                    <option value="">Choose your nation…</option>
                    {nations.map((n) => <option key={n.id} value={n.id}>{n.name}</option>)}
                  </select></label>
                {form.nationId && (
                  <label className="block"><span className={label}>City <span className="font-normal text-slate-400">(optional)</span></span>
                    <select className={input} value={form.cityId} onChange={(e) => setForm((f) => ({ ...f, cityId: e.target.value }))}>
                      <option value="">Choose your city…</option>
                      {filteredCities.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                      <option value="other">My city isn&apos;t listed…</option>
                    </select></label>
                )}
                {form.cityId === "other" && (
                  <input className={input} value={customCity} placeholder="Type your city" onChange={(e) => setCustomCity(e.target.value)} />
                )}
              </section>
            )}

            {step === 4 && (
              <section>
                <Question title="Have you been through the Leading Lights Experience?" hint="The weekend where leaders discover and activate their purpose." />
                <div role="radiogroup" aria-label="Leading Lights Experience" className="grid grid-cols-1 gap-3">
                  <Tile type="radio" title="Yes, I have" body="You're part of the family. Welcome back." icon={<Sparkles size={20} />} checked={form.training === "yes"} onChange={() => { setForm((f) => ({ ...f, training: "yes" })); setError(null); }} />
                  <Tile type="radio" title="Not yet" body="We'll let you know when the next weekend is near you." icon={<Compass size={20} />} checked={form.training === "no"} onChange={() => { setForm((f) => ({ ...f, training: "no" })); setError(null); }} />
                </div>
              </section>
            )}

            {done && (
              <section>
                <div className="flex justify-center mb-2"><StepRings filled={QUESTIONS} done size={130} /></div>
                <Question title="Here's where to start" hint={profile.isActive ? "Your profile is set up." : "Your profile is set up. The team will approve your account shortly."} />
                {profile.isActive && (
                  <ul className="space-y-2.5">
                    {[
                      { href: `/profile/${profile.id}`, icon: <UserCircle size={20} />, t: "Finish your profile", b: "Add a headline, your story and links." },
                      { href: "/community/directory", icon: <Users size={20} />, t: "Meet leaders near you", b: place ? `Leaders in ${nation?.name}.` : "Leaders around the world." },
                      { href: "/events", icon: <Calendar size={20} />, t: "See what's coming up", b: "Weekends, live broadcasts and gatherings." },
                      { href: UNIVERSITY, icon: <BookOpen size={20} />, t: "Start a free course", b: "Leading Lights University." },
                    ].map((o) => (
                      <li key={o.t}>
                        <Link href={o.href} className="flex items-center gap-3 rounded-2xl border-[1.5px] border-slate-200 px-4 py-3.5 hover:border-indigo-300 hover:bg-indigo-50/50 transition-colors">
                          <span className="text-[#b8862e]">{o.icon}</span>
                          <span className="flex-1"><span className="block text-[15px] font-semibold text-slate-900">{o.t}</span><span className="block text-sm text-slate-500">{o.b}</span></span>
                          <ArrowRight size={16} className="text-slate-400" aria-hidden="true" />
                        </Link>
                      </li>
                    ))}
                  </ul>
                )}
                <button type="button" onClick={() => router.replace(profile.isActive ? "/dashboard" : "/pending-approval")}
                  className="mt-7 flex w-full items-center justify-center gap-2 h-12 rounded-xl bg-indigo-600 text-white text-[15px] font-bold hover:bg-indigo-700 transition-colors">
                  {profile.isActive ? "Go to my home" : "Continue"} <ArrowRight size={17} aria-hidden="true" />
                </button>
              </section>
            )}
          </div>

          {!done && (
            <div className="mt-8">
              {error && <p role="alert" className="text-sm text-red-700 mb-3">{error}</p>}
              <div className="flex items-center gap-3">
                {step > 1 && (
                  <button type="button" onClick={() => { setError(null); setStep((s) => s - 1); }} disabled={saving} aria-label="Back"
                    className="h-12 w-12 shrink-0 rounded-full border border-slate-300 bg-white text-slate-700 flex items-center justify-center hover:bg-slate-50">
                    <ArrowLeft size={18} />
                  </button>
                )}
                <span className="flex-1" />
                <button type="button" onClick={later} disabled={saving} className="px-3 h-12 whitespace-nowrap text-[15px] font-semibold text-indigo-700 hover:text-indigo-900">
                  {step === 0 ? "Maybe later" : "Skip for now"}
                </button>
                <button type="button" onClick={next} disabled={saving}
                  className="h-12 min-w-[8.5rem] px-6 whitespace-nowrap rounded-xl bg-indigo-600 text-white text-[15px] font-bold inline-flex items-center justify-center gap-2 hover:bg-indigo-700 transition-colors disabled:opacity-60">
                  {saving && <Loader2 size={18} className="animate-spin" aria-hidden="true" />}
                  {step === 0 ? "Let's go" : step === QUESTIONS ? "Finish" : "Continue"}
                  {!saving && <ArrowRight size={17} aria-hidden="true" />}
                </button>
              </div>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
