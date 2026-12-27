"use client";
import React, { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { doc, getDoc, updateDoc, serverTimestamp } from "firebase/firestore";
import { useAuth } from "@/lib/hooks/useAuth";
import { auth, db } from "@/lib/firebase/config";
import { COLLECTIONS } from "@/lib/firebase/firestore";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Logo } from "@/components/ui/Logo";
import { AuthAside, AUTH_MAIN } from "@/components/layout/AuthAside";
import toast from "react-hot-toast";

export default function RegisterPage() {
  return (
    <Suspense>
      <RegisterForm />
    </Suspense>
  );
}

function RegisterForm() {
  const { signUp, signInWithGoogle, refreshProfile } = useAuth();
  const router = useRouter();
  const searchParams = useSearchParams();
  const inviteToken = searchParams.get("token") ?? "";
  const inviteEmail = searchParams.get("email") ?? "";

  const [form, setForm] = useState({ name: "", email: inviteEmail, password: "", confirm: "" });
  // Bot traps: a field people never see, and a minimum time to fill the form in.
  const [website, setWebsite] = useState("");
  const [openedAt] = useState(() => Date.now());
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  // Keep email in sync if param changes after mount
  useEffect(() => {
    if (inviteEmail) setForm((f) => ({ ...f, email: inviteEmail }));
  }, [inviteEmail]);

  const set = (key: string) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setForm((f) => ({ ...f, [key]: e.target.value }));

  const processInvite = async (uid: string) => {
    if (!inviteToken) return;
    try {
      const snap = await getDoc(doc(db, COLLECTIONS.INVITATIONS, inviteToken));
      if (!snap.exists()) return;
      const inv = snap.data();
      // Mark invite as used
      await updateDoc(doc(db, COLLECTIONS.INVITATIONS, inviteToken), { status: "used", usedAt: serverTimestamp() });
      // Admin invite → auto-activate account
      if (inv.adminInvite) {
        const updates: Record<string, unknown> = { isActive: true, inviteToken, updatedAt: serverTimestamp() };
        if (inv.preAssignedRole) updates.role = inv.preAssignedRole;
        if (inv.preAssignedNationId) { updates.nationId = inv.preAssignedNationId; updates.nationName = inv.preAssignedNationName ?? null; }
        if (inv.preAssignedCityId) { updates.cityId = inv.preAssignedCityId; updates.cityName = inv.preAssignedCityName ?? null; }
        await updateDoc(doc(db, COLLECTIONS.USERS, uid), updates);
        await refreshProfile();
      }
    } catch (e) {
      console.error("Failed to process invite", e);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    if (website.trim() || Date.now() - openedAt < 3000) {
      // Almost certainly a bot: look like it worked, create nothing.
      setLoading(true);
      setTimeout(() => router.replace("/login"), 1200);
      return;
    }
    if (form.password !== form.confirm) { setError("Passwords do not match."); return; }
    if (form.password.length < 6) { setError("Password must be at least 6 characters."); return; }
    setLoading(true);
    try {
      const uid = await signUp(form.email, form.password, form.name);
      await processInvite(uid as any);
      toast.success("Account created! Welcome to Leading Lights.");
      router.replace("/onboarding");
    } catch (err: any) {
      const msg = err.code === "auth/email-already-in-use"
        ? "An account with this email already exists."
        : "Something went wrong. Please try again.";
      setError(msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className={AUTH_MAIN}>
      <AuthAside faces={["/brand/faces/annette-sierraleone.jpg", "/brand/faces/erica-cameroon.jpg", "/brand/faces/karim-tajikistan.jpg", "/brand/faces/sudan.jpg", "/brand/faces/alpha-cyprus.jpg", "/brand/faces/esther-sierraleone.jpg"]} eyebrow="Join the network" title={<>Your calling<br />is global.</>} line="Leaders in more than 25 nations, growing together." />
      <div className="w-full max-w-sm">
        <div className="mb-8">
          <Logo variant="dark" size="md" className="mb-8 lg:hidden" />
          <h2 className="text-3xl font-bold tracking-tight text-slate-900 mb-1">Create your account</h2>
          <p className="text-sm text-slate-500">
            {inviteToken ? "You've been invited to join the community." : "Join the Leading Lights community."}
          </p>
        </div>

        <div className="card p-6">
          <form onSubmit={handleSubmit} className="space-y-4">
            <Input label="Full name" placeholder="Your full name" value={form.name} onChange={set("name")} required />
            <Input
              label="Email address"
              type="email"
              placeholder="you@example.com"
              value={form.email}
              onChange={set("email")}
              required
              readOnly={!!inviteEmail}
              className={inviteEmail ? "bg-slate-50" : ""}
            />
            <div aria-hidden="true" style={{ position: "absolute", left: "-10000px", width: 1, height: 1, overflow: "hidden" }}>
              <label>Website<input type="text" name="website" tabIndex={-1} autoComplete="off" value={website} onChange={(e) => setWebsite(e.target.value)} /></label>
            </div>
            <Input label="Password" type="password" placeholder="At least 6 characters" value={form.password} onChange={set("password")} required />
            <Input label="Confirm password" type="password" placeholder="Repeat your password" value={form.confirm} onChange={set("confirm")} required />

            {error && (
              <p className="text-sm text-red-600 bg-red-50 rounded-lg px-3 py-2">{error}</p>
            )}

            <Button type="submit" className="w-full" loading={loading}>
              Create account
            </Button>

            {!inviteToken && (
              <>
                <div className="relative my-2">
                  <div className="absolute inset-0 flex items-center"><div className="w-full border-t border-slate-200" /></div>
                  <div className="relative flex justify-center text-xs text-slate-400 font-medium"><span className="bg-white px-2">or</span></div>
                </div>
                <button type="button"
                  onClick={async () => {
                    setLoading(true);
                    try {
                      await signInWithGoogle();
                      // Apply the invite (role, nation, auto-activation) for Google sign-ups too
                      if (auth.currentUser) await processInvite(auth.currentUser.uid);
                      router.replace("/onboarding");
                    } catch (err: any) {
                      console.error("Google sign-in error:", err);
                      const code = err?.code ?? "";
                      if (code === "auth/popup-closed-by-user" || code === "auth/cancelled-popup-request") {
                        setError("");
                      } else if (code === "auth/popup-blocked") {
                        setError("Your browser blocked the Google popup. Allow popups for this site and try again.");
                      } else if (code === "auth/unauthorized-domain") {
                        setError("This domain isn't authorized in Firebase. Add it under Authentication → Settings → Authorized domains.");
                      } else if (code === "auth/operation-not-allowed") {
                        setError("Google sign-in isn't enabled in Firebase. Enable it under Authentication → Sign-in method.");
                      } else if (code === "auth/account-exists-with-different-credential") {
                        setError("An account already exists with this email using a different sign-in method. Sign in with email and password instead.");
                      } else if (code === "auth/network-request-failed") {
                        setError("Network error. Check your connection and try again.");
                      } else {
                        setError(`Google sign-in failed${code ? ` (${code})` : ""}.`);
                      }
                    } finally { setLoading(false); }
                  }}
                  disabled={loading}
                  className="w-full flex items-center justify-center gap-3 px-4 py-2.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-sm font-semibold text-slate-700 transition-colors disabled:opacity-50">
                  <svg className="w-4 h-4" viewBox="0 0 24 24">
                    <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
                    <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
                    <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l3.66-2.84z"/>
                    <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/>
                  </svg>
                  Continue with Google
                </button>
              </>
            )}
          </form>
        </div>

        <p className="text-center text-sm text-slate-500 mt-6">
          Already have an account?{" "}
          <Link href="/login" className="text-indigo-600 font-medium hover:text-indigo-700">
            Sign in
          </Link>
        </p>
      </div>
    </div>
  );
}
