"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useAuth } from "@/contexts/AuthContext";

export default function NavBar() {
  const pathname = usePathname();
  const { user, signOut } = useAuth();

  const links = [
    { href: "/", label: "Today" },
    { href: "/tasks", label: "Tasks" },
    { href: "/capture", label: "Capture" },
    { href: "/settings", label: "Settings" },
  ];

  // Don't show navbar on login page
  if (pathname === "/login") return null;

  const photoURL = user?.photoURL;
  const displayName = user?.displayName ?? user?.email ?? "";

  return (
    <nav className="border-b border-white/6 bg-[#0a0a0a] sticky top-0 z-40">
      <div className="max-w-3xl mx-auto px-4 flex items-center justify-between h-12">
        <span className="text-xs font-mono text-white/30 tracking-widest uppercase">
          LifeOS
        </span>

        <div className="flex items-center gap-2">
          <div className="flex gap-1">
            {links.map((l) => (
              <Link
                key={l.href}
                href={l.href}
                className={`px-3 py-1.5 text-sm rounded transition-colors ${
                  pathname === l.href
                    ? "text-white bg-white/8"
                    : "text-white/40 hover:text-white/70 hover:bg-white/4"
                }`}
              >
                {l.label}
              </Link>
            ))}
          </div>

          {user && (
            <button
              onClick={signOut}
              title={`Signed in as ${displayName} — click to sign out`}
              className="ml-1 shrink-0"
            >
              {photoURL ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={photoURL}
                  alt={displayName}
                  className="w-7 h-7 rounded-full ring-1 ring-white/10 hover:ring-white/25 hover:opacity-70 transition-all"
                />
              ) : (
                <div className="w-7 h-7 rounded-full bg-white/10 hover:bg-white/15 ring-1 ring-white/10 flex items-center justify-center text-xs text-white/50 transition-all">
                  {displayName[0]?.toUpperCase() ?? "?"}
                </div>
              )}
            </button>
          )}
        </div>
      </div>
    </nav>
  );
}
