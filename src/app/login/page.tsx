"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/contexts/AuthContext";

export default function LoginPage() {
  const { user, signInWithGoogle } = useAuth();
  const router = useRouter();

  // Already logged in → go to app
  useEffect(() => {
    if (user) router.push("/");
  }, [user, router]);

  return (
    <div className="min-h-screen bg-[#0a0a0a] flex flex-col items-center justify-center px-4">
      {/* Logo */}
      <div className="mb-10 text-center">
        <p className="text-xs font-mono tracking-[0.3em] uppercase text-white/20 mb-3">
          Personal OS
        </p>
        <h1 className="text-4xl font-light text-white/90 tracking-tight">
          LifeOS
        </h1>
        <p className="mt-3 text-sm text-white/30 max-w-xs leading-relaxed">
          Your daily operating system — habits, tasks, calendar, and AI in one
          quiet place.
        </p>
      </div>

      {/* Sign-in card */}
      <div className="w-full max-w-sm">
        <div className="border border-white/8 rounded-2xl bg-white/[0.02] p-8">
          <p className="text-xs text-white/25 text-center mb-6 font-mono uppercase tracking-widest">
            Sign in to continue
          </p>

          <button
            onClick={signInWithGoogle}
            className="w-full flex items-center justify-center gap-3 px-5 py-3 rounded-xl bg-white/5 hover:bg-white/9 border border-white/10 hover:border-white/18 text-sm text-white/75 hover:text-white/95 transition-all font-medium"
          >
            <GoogleLogo />
            Continue with Google
          </button>

          <p className="mt-5 text-[11px] text-white/20 text-center leading-relaxed">
            Sign-in also grants calendar access so LifeOS can read and create
            Google Calendar events on your behalf.
          </p>
        </div>

        <p className="mt-6 text-[11px] text-white/15 text-center leading-relaxed">
          Your data is stored privately in Firestore — only you can access it.
        </p>
      </div>
    </div>
  );
}

function GoogleLogo() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
      <path
        d="M15.2 8.16c0-.56-.05-.98-.15-1.41H8v2.56h4.12c-.08.64-.51 1.61-1.47 2.26l-.01.1 2.13 1.65.15.01C14.45 12.04 15.2 10.27 15.2 8.16z"
        fill="#4285F4"
      />
      <path
        d="M8 15.5c1.95 0 3.59-.64 4.79-1.75l-2.28-1.77c-.61.43-1.43.73-2.51.73-1.91 0-3.53-1.25-4.11-2.99l-.08.01-2.21 1.71-.03.07C2.94 13.45 5.27 15.5 8 15.5z"
        fill="#34A853"
      />
      <path
        d="M3.89 9.72A4.42 4.42 0 0 1 3.64 8c0-.6.1-1.17.24-1.72l-.004-.09L1.6 4.43l-.07.03A7.52 7.52 0 0 0 .5 8c0 1.2.29 2.34.8 3.35l2.59-1.63z"
        fill="#FBBC05"
      />
      <path
        d="M8 3.55c1.36 0 2.28.59 2.8 1.08l2.04-1.99C11.45 1.49 9.94.5 8 .5 5.27.5 2.94 2.55 1.73 5.22L4.25 6.9C4.84 5.14 6.44 3.55 8 3.55z"
        fill="#EA4335"
      />
    </svg>
  );
}
