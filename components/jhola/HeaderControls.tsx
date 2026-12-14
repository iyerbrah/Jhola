"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { COPY } from "@/lib/copy";

// ---------- Theme: system by default, or the shopper's pick (html[data-theme], set before paint in app/layout.tsx) ----------

const THEME_KEY = "jhola:theme";
type Theme = "light" | "dark";

function currentTheme(): Theme {
  const set = document.documentElement.dataset.theme;
  if (set === "dark" || set === "light") return set;
  return window.matchMedia?.("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

/** Sun or moon on the sign: flips the theme and remembers it. */
export function ThemeToggle() {
  const [theme, setTheme] = useState<Theme | null>(null);
  useEffect(() => setTheme(currentTheme()), []);
  const next: Theme = theme === "dark" ? "light" : "dark";
  return (
    <button
      type="button"
      onClick={() => {
        document.documentElement.dataset.theme = next;
        try {
          localStorage.setItem(THEME_KEY, next);
        } catch {}
        setTheme(next);
      }}
      aria-label={next === "dark" ? "Dark mode" : "Light mode"}
      title={next === "dark" ? "Dark mode" : "Light mode"}
      className="on-sign-focus grid h-11 w-11 shrink-0 place-items-center rounded-full text-on-sign-soft hover:bg-sign-deep hover:text-on-sign"
    >
      <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        {theme === "dark" ? (
          <>
            <circle cx="12" cy="12" r="4" />
            <path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
          </>
        ) : (
          <path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z" />
        )}
      </svg>
    </button>
  );
}

// ---------- Under the hood: steps, cost, model and "checked by code" badges, off by default ----------

const HOOD_KEY = "jhola:hood";
const HOOD_EVENT = "jhola:hood";

const readHood = () => {
  try {
    return localStorage.getItem(HOOD_KEY) === "on";
  } catch {
    return false;
  }
};

/** Whether the engineer's view is on. Shared by every component on the page, remembered in localStorage. */
export function useUnderTheHood(): [boolean, (on: boolean) => void] {
  const [on, setOn] = useState(false);
  useEffect(() => {
    setOn(readHood());
    const sync = () => setOn(readHood());
    window.addEventListener(HOOD_EVENT, sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener(HOOD_EVENT, sync);
      window.removeEventListener("storage", sync);
    };
  }, []);
  const set = useCallback((v: boolean) => {
    try {
      if (v) localStorage.setItem(HOOD_KEY, "on");
      else localStorage.removeItem(HOOD_KEY);
    } catch {}
    setOn(v);
    window.dispatchEvent(new Event(HOOD_EVENT));
  }, []);
  return [on, set];
}

/** The switch itself: a small labelled toggle on the sign. */
export function HoodSwitch() {
  const [on, setOn] = useUnderTheHood();
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      onClick={() => setOn(!on)}
      title={COPY.underTheHood}
      className="on-sign-focus flex h-11 shrink-0 items-center gap-2 rounded-full px-1.5 text-sm font-semibold text-on-sign-soft hover:text-on-sign"
    >
      <span className="sr-only sm:not-sr-only">{COPY.underTheHood}</span>
      <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden className="sm:hidden">
        <path d="M14.7 6.3a4 4 0 0 0-5.4 5.4L3 18l3 3 6.3-6.3a4 4 0 0 0 5.4-5.4l-2.6 2.6-2.4-.6-.6-2.4z" />
      </svg>
      <span aria-hidden className={`relative h-6 w-10 rounded-full border-2 transition-colors ${on ? "border-turmeric bg-turmeric" : "border-on-sign-soft bg-transparent"}`}>
        <span className={`absolute left-0 top-0.5 h-4 w-4 rounded-full transition-transform ${on ? "translate-x-[18px] bg-sign-deep" : "translate-x-0.5 bg-on-sign-soft"}`} />
      </span>
    </button>
  );
}

/** History and Results: engineer pages, in the nav only while the hood is up. */
export function HoodLinks({ current, active, idle }: { current?: string; active: string; idle: string }) {
  const [on] = useUnderTheHood();
  if (!on) return null;
  return (
    <>
      {[
        { page: "history", href: "/history", label: COPY.nav.history },
        { page: "results", href: "/results", label: COPY.nav.results },
      ].map((n) => (
        <Link key={n.page} href={n.href} aria-current={current === n.page ? "page" : undefined} className={current === n.page ? active : idle}>
          {n.label}
        </Link>
      ))}
    </>
  );
}
