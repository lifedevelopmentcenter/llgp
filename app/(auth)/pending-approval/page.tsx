"use client";
import React, { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Clock, CheckCircle2, LogOut, Mail } from "lucide-react";
import { sendEmailVerification } from "firebase/auth";
import { doc, updateDoc, serverTimestamp } from "firebase/firestore";
import toast from "react-hot-toast";
import { auth, db } from "@/lib/firebase/config";
import { COLLECTIONS } from "@/lib/firebase/firestore";
import { Logo } from "@/components/ui/Logo";
import { useAuth } from "@/lib/hooks/useAuth";

export default function PendingApprovalPage() {
  const { profile, refreshProfile, logOut } = useAuth();
  const router = useRouter();
  const [checking, setChecking] = useState(false);
  const [sending, setSending] = useState(false);
  const needsEmail = profile?.emailVerified === false;

  // Once Firebase says the email link was clicked, record it so the account reaches the approval list.
  const syncEmail = useCallback(async () => {
    const u = auth.currentUser;
    if (!u || !profile || profile.emailVerified !== false) return false;
    await u.reload();
    if (!auth.currentUser?.emailVerified) return false;
    await auth.currentUser.getIdToken(true);
    await updateDoc(doc(db, COLLECTIONS.USERS, profile.id), { emailVerified: true, updatedAt: serverTimestamp() });
    await refreshProfile();
    return true;
  }, [profile, refreshProfile]);

  useEffect(() => { syncEmail().catch(() => {}); }, [syncEmail]);

  const confirmed = async () => {
    setChecking(true);
    try {
      if (await syncEmail()) toast.success("Email confirmed. Your account is now waiting for approval.");
      else toast("We haven't seen the confirmation yet. Click the link in the email, then try again.");
    } catch { toast.error("Couldn't check right now. Please try again."); }
    finally { setChecking(false); }
  };

  const resend = async () => {
    if (!auth.currentUser) return;
    setSending(true);
    try {
      await sendEmailVerification(auth.currentUser, { url: `${window.location.origin}/pending-approval` });
      toast.success("Sent. Check your inbox (and spam folder).");
    } catch { toast.error("Please wait a few minutes before asking for another email."); }
    finally { setSending(false); }
  };

  const checkStatus = async () => {
    setChecking(true);
    try {
      await refreshProfile();
      // If now active, AuthGuard will let them through
      if (profile?.isActive) router.replace("/dashboard");
    } finally {
      setChecking(false);
    }
  };

  return (
    <div className="min-h-screen bg-cream flex items-center justify-center p-4">
      <div className="w-full max-w-sm text-center space-y-6">
        <Logo variant="dark" size="lg" className="mx-auto" />

        {needsEmail ? (
        <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-8 space-y-5">
          <div className="w-16 h-16 bg-indigo-100 rounded-full flex items-center justify-center mx-auto">
            <Mail className="w-8 h-8 text-indigo-600" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-slate-900">Confirm your email</h1>
            <p className="text-sm text-slate-500 mt-2 leading-relaxed">
              We sent a link to <b className="text-slate-700">{profile?.email}</b>. Click it to confirm your address, then come back here. Your account goes to the team for approval once it&apos;s confirmed.
            </p>
          </div>
          <button onClick={confirmed} disabled={checking}
            className="w-full py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-bold transition-colors disabled:opacity-50">
            {checking ? "Checking…" : "I've confirmed my email"}
          </button>
          <button onClick={resend} disabled={sending}
            className="w-full py-2 rounded-xl border border-slate-200 text-sm font-semibold text-slate-600 hover:bg-slate-50 disabled:opacity-50">
            {sending ? "Sending…" : "Send the email again"}
          </button>
          <button onClick={logOut} className="w-full flex items-center justify-center gap-2 text-sm text-slate-400 hover:text-slate-600 transition-colors">
            <LogOut className="w-4 h-4" />Sign out
          </button>
        </div>
        ) : (
        <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-8 space-y-5">
          <div className="w-16 h-16 bg-amber-100 rounded-full flex items-center justify-center mx-auto">
            <Clock className="w-8 h-8 text-amber-500" />
          </div>

          <div>
            <h1 className="text-xl font-bold text-slate-900">Account Pending Approval</h1>
            <p className="text-sm text-slate-500 mt-2 leading-relaxed">
              Hi {profile?.displayName?.split(" ")[0] ?? "there"}, your account has been submitted and is awaiting approval from an admin. You'll be able to access the platform once approved.
            </p>
          </div>

          <div className="bg-indigo-50 rounded-xl p-4 text-left space-y-2">
            <p className="text-xs font-bold text-indigo-700 uppercase tracking-wider">What happens next</p>
            {[
              "An admin will review your account",
              "You'll receive access once approved",
              "Use the button below to check your status",
            ].map(s => (
              <div key={s} className="flex items-start gap-2">
                <CheckCircle2 className="w-3.5 h-3.5 text-indigo-400 mt-0.5 flex-shrink-0" />
                <p className="text-xs text-indigo-700">{s}</p>
              </div>
            ))}
          </div>

          <button
            onClick={checkStatus}
            disabled={checking}
            className="w-full py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-bold transition-colors disabled:opacity-50"
          >
            {checking ? "Checking…" : "Check Approval Status"}
          </button>

          <button
            onClick={logOut}
            className="w-full flex items-center justify-center gap-2 text-sm text-slate-400 hover:text-slate-600 transition-colors"
          >
            <LogOut className="w-4 h-4" />Sign out
          </button>
        </div>
        )}
      </div>
    </div>
  );
}
