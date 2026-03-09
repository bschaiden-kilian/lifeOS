"use client";

import {
  createContext,
  useContext,
  useEffect,
  useState,
  useCallback,
} from "react";
import {
  User,
  GoogleAuthProvider,
  signInWithPopup,
  signOut as firebaseSignOut,
  onAuthStateChanged,
} from "firebase/auth";
import { useRouter, usePathname } from "next/navigation";
import { auth } from "@/lib/firebase";
import { db } from "@/lib/firebase";
import { doc, setDoc, getDoc } from "firebase/firestore";

interface AuthContextValue {
  user: User | null;
  loading: boolean;
  signInWithGoogle: () => Promise<void>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue>({
  user: null,
  loading: true,
  signInWithGoogle: async () => {},
  signOut: async () => {},
});

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (firebaseUser) => {
      setUser(firebaseUser);
      setLoading(false);
      if (!firebaseUser && pathname !== "/login") {
        router.push("/login");
      }
    });
    return unsub;
  }, [router, pathname]);

  const signInWithGoogle = useCallback(async () => {
    const provider = new GoogleAuthProvider();
    // Request Google Calendar scopes alongside authentication
    provider.addScope(
      "https://www.googleapis.com/auth/calendar.readonly"
    );
    provider.addScope(
      "https://www.googleapis.com/auth/calendar.events"
    );
    // Force consent screen so calendar scopes are always granted
    provider.setCustomParameters({ prompt: "consent" });

    const result = await signInWithPopup(auth, provider);
    const credential = GoogleAuthProvider.credentialFromResult(result);
    const googleAccessToken = credential?.accessToken;

    // Store the Google OAuth access token in Firestore so the app can use
    // the Calendar API without requiring a separate OAuth flow.
    if (googleAccessToken && result.user) {
      const settingsRef = doc(
        db,
        "users",
        result.user.uid,
        "data",
        "settings"
      );
      const existing = (await getDoc(settingsRef)).data() ?? {};
      await setDoc(
        settingsRef,
        {
          ...existing,
          googleAccessToken,
          googleTokenExpiry: Date.now() + 3_600_000, // 1 hour
        },
        { merge: true }
      );
    }

    router.push("/");
  }, [router]);

  const signOut = useCallback(async () => {
    await firebaseSignOut(auth);
    router.push("/login");
  }, [router]);

  // Show loading spinner while Firebase resolves auth state
  if (loading) {
    return (
      <div className="min-h-screen bg-[#0a0a0a] flex items-center justify-center">
        <div className="w-5 h-5 rounded-full border border-white/10 border-t-white/40 animate-spin" />
      </div>
    );
  }

  // Don't render protected pages until authenticated
  if (!user && pathname !== "/login") {
    return null;
  }

  return (
    <AuthContext.Provider value={{ user, loading, signInWithGoogle, signOut }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
