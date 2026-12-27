"use client";

import React, { createContext, useContext, useEffect, useState } from "react";
import {
  onAuthStateChanged,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signOut,
  sendPasswordResetEmail,
  sendEmailVerification,
  updateProfile,
  GoogleAuthProvider,
  signInWithPopup,
  User,
} from "firebase/auth";
import {
  doc,
  getDoc,
  setDoc,
  updateDoc,
  serverTimestamp,
} from "firebase/firestore";
import { auth, db } from "@/lib/firebase/config";
import { COLLECTIONS } from "@/lib/firebase/firestore";
import type { UserProfile, UserRole } from "@/lib/types";

interface AuthContextType {
  user: User | null;
  profile: UserProfile | null;
  loading: boolean;
  signIn: (email: string, password: string) => Promise<void>;
  signUp: (
    email: string,
    password: string,
    displayName: string
  ) => Promise<string>; // returns UID
  logOut: () => Promise<void>;
  resetPassword: (email: string) => Promise<void>;
  refreshProfile: () => Promise<void>;
  signInWithGoogle: () => Promise<void>;
}

export const AuthContext = createContext<AuthContextType | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);

  const fetchProfile = async (uid: string): Promise<UserProfile | null> => {
    const snap = await getDoc(doc(db, COLLECTIONS.USERS, uid));
    if (snap.exists()) return { id: snap.id, ...snap.data() } as UserProfile;
    return null;
  };

  const refreshProfile = async () => {
    if (!user) return;
    const p = await fetchProfile(user.uid);
    setProfile(p);
  };

  useEffect(() => {
    // Local design preview only (never in production builds): fake a signed-in member so
    // the signed-in pages can be reviewed without an account. NEXT_PUBLIC_DESIGN_PREVIEW=member|admin
    const preview = process.env.NODE_ENV === "development" ? process.env.NEXT_PUBLIC_DESIGN_PREVIEW : undefined;
    if (preview) {
      setUser({ uid: "preview", email: "preview@example.com", displayName: "Grace Mensah" } as unknown as User);
      setProfile({
        id: "preview",
        email: "preview@example.com",
        displayName: "Grace Mensah",
        firstName: "Grace",
        role: (preview === "admin" ? "global_admin" : "participant") as UserRole,
        isActive: true,
        hasOnboarded: true,
        nationName: "Ghana",
        cityName: "Accra",
        bio: "Teacher and youth mentor, building leaders in my city.",
      } as unknown as UserProfile);
      setLoading(false);
      return;
    }
    const unsub = onAuthStateChanged(auth, async (firebaseUser) => {
      setUser(firebaseUser);
      if (firebaseUser) {
        const p = await fetchProfile(firebaseUser.uid);
        setProfile(p);
      } else {
        setProfile(null);
      }
      setLoading(false);
    });
    return unsub;
  }, []);

  // Approved members carry a "member" mark on their sign-in token (set by the onUserWritten
  // function); photo storage checks it. Fetch a fresh token if the mark hasn't arrived yet,
  // e.g. right after approval. Retries briefly because the function runs a moment later.
  useEffect(() => {
    if (!user || !profile?.isActive || typeof user.getIdTokenResult !== "function") return;
    let stop = false;
    (async () => {
      for (let i = 0; i < 5 && !stop; i++) {
        if ((await user.getIdTokenResult(i > 0)).claims.member === true) return;
        await new Promise((r) => setTimeout(r, 3000));
      }
    })().catch(() => {});
    return () => { stop = true; };
  }, [user, profile?.isActive]);

  const signIn = async (email: string, password: string) => {
    await signInWithEmailAndPassword(auth, email, password);
  };

  const signUp = async (email: string, password: string, displayName: string) => {
    const cred = await createUserWithEmailAndPassword(auth, email, password);
    await updateProfile(cred.user, { displayName });
    // Create user document in Firestore — pending admin approval by default
    const newProfile: Omit<UserProfile, "id"> = {
      email,
      displayName,
      role: "participant",
      isActive: false,
      emailVerified: false,
      createdAt: serverTimestamp() as any,
      updatedAt: serverTimestamp() as any,
    };
    await setDoc(doc(db, COLLECTIONS.USERS, cred.user.uid), newProfile);
    // Confirm the address is real before the account reaches the approval list.
    try {
      await sendEmailVerification(cred.user, { url: `${window.location.origin}/pending-approval` });
    } catch (e) { console.error("verification email", e); }
    return cred.user.uid;
  };

  const logOut = async () => {
    await signOut(auth);
  };

  const resetPassword = async (email: string) => {
    await sendPasswordResetEmail(auth, email);
  };

  const signInWithGoogle = async () => {
    const provider = new GoogleAuthProvider();
    const cred = await signInWithPopup(auth, provider);
    // Create/update Firestore profile
    const existing = await fetchProfile(cred.user.uid);
    if (!existing) {
      await setDoc(doc(db, COLLECTIONS.USERS, cred.user.uid), {
        email: cred.user.email ?? "",
        displayName: cred.user.displayName ?? "Member",
        photoURL: cred.user.photoURL ?? undefined,
        role: "participant" as const,
        isActive: false, // pending admin approval
        emailVerified: cred.user.emailVerified, // Google has already confirmed the address
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  };

  return (
    <AuthContext.Provider
      value={{ user, profile, loading, signIn, signUp, logOut, resetPassword, refreshProfile, signInWithGoogle }}
    >
      {children}
    </AuthContext.Provider>
  );
}
