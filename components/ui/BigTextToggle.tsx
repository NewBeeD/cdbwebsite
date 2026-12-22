"use client";

import { useSyncExternalStore } from "react";
import { cx } from "@/lib/cx";
import { BIG_TEXT_KEY } from "@/lib/design/big-text";
import { TextSizeIcon } from "./icons";

function subscribe(onChange: () => void) {
  const observer = new MutationObserver(onChange);
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ["data-text"] });
  return () => observer.disconnect();
}

const isBig = () => document.documentElement.dataset.text === "big";

export function BigTextToggle({
  className,
  onHull = false,
}: {
  className?: string;
  onHull?: boolean;
}) {
  const big = useSyncExternalStore(subscribe, isBig, () => false);

  function toggle() {
    const next = !isBig();
    if (next) document.documentElement.dataset.text = "big";
    else delete document.documentElement.dataset.text;
    try {
      localStorage.setItem(BIG_TEXT_KEY, next ? "1" : "0");
    } catch {
      // Storage blocked: the choice lasts for this visit only.
    }
  }

  return (
    <button
      type="button"
      onClick={toggle}
      aria-pressed={big}
      className={cx(
        "inline-flex min-h-11 min-w-11 items-center justify-center gap-1.5 rounded-md border-2 px-2.5 text-sm font-semibold",
        "transition-colors duration-[var(--dur-fast)] ease-out",
        onHull
          ? big
            ? "border-on-hull bg-on-hull text-hull"
            : "border-on-hull/70 text-on-hull hover:border-on-hull"
          : big
            ? "border-action bg-action text-on-action"
            : "border-rule text-ink hover:border-action hover:text-action",
        className,
      )}
    >
      <TextSizeIcon size={20} />
      <span>Big text</span>
    </button>
  );
}
