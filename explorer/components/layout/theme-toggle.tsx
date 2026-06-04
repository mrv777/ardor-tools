"use client";

import { useEffect, useState } from "react";
import { Moon, Sun } from "lucide-react";

/**
 * iOS-style dark/light toggle. Dark is the canonical theme (set on <html> by
 * default + a pre-paint script in the layout); this flips the `dark` class and
 * persists the choice. Both themes are fully supported.
 */
export function ThemeToggle() {
  const [dark, setDark] = useState(true);

  useEffect(() => {
    // Reflect the theme the pre-paint script applied from localStorage. This is
    // a one-time DOM→state sync on mount, not derived render state.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setDark(document.documentElement.classList.contains("dark"));
  }, []);

  function toggle() {
    const next = !dark;
    setDark(next);
    document.documentElement.classList.toggle("dark", next);
    try {
      localStorage.setItem("theme", next ? "dark" : "light");
    } catch {
      /* ignore */
    }
  }

  return (
    <button
      type="button"
      onClick={toggle}
      aria-label="Toggle theme"
      aria-pressed={dark}
      className="relative h-7 w-[50px] shrink-0 cursor-pointer rounded-full border border-line-strong bg-header transition-colors"
    >
      <span
        className="absolute top-[2px] grid size-[22px] place-items-center rounded-full text-white shadow transition-all"
        style={{
          left: dark ? 2 : 24,
          background: "var(--brand-accent)",
        }}
      >
        {dark ? <Moon size={12} /> : <Sun size={12} />}
      </span>
    </button>
  );
}
