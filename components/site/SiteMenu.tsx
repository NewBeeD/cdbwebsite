"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { MenuIcon } from "@/components/ui/icons";

/**
 * The phone menu: a native <details>, so it opens even before (or without) JavaScript.
 * With JavaScript it also closes on a link tap, on Escape, and on a tap outside.
 * The panel drops below the band's pinstripe and is the only thing here that lifts.
 */
export function SiteMenu({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLDetailsElement>(null);

  useEffect(() => {
    const details = ref.current;
    if (!details) return;
    const close = () => {
      details.open = false;
    };
    const onClick = (e: MouseEvent) => {
      if ((e.target as HTMLElement).closest("a")) close();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && details.open) {
        close();
        details.querySelector("summary")?.focus();
      }
    };
    const onPointer = (e: PointerEvent) => {
      if (details.open && !details.contains(e.target as Node)) close();
    };
    details.addEventListener("click", onClick);
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onPointer);
    return () => {
      details.removeEventListener("click", onClick);
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onPointer);
    };
  }, []);

  return (
    <details ref={ref}>
      <summary className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-md border-2 border-on-hull px-3 font-semibold text-on-hull select-none hover:bg-on-hull/10">
        <MenuIcon size={22} />
        <span>Menu</span>
      </summary>
      <div className="absolute inset-x-0 top-[calc(100%+8px)] z-30 border-b-2 border-hull bg-ground pb-2 text-ink shadow-lift [&_:focus-visible]:outline-action">
        {children}
      </div>
    </details>
  );
}
