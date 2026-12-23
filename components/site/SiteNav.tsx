import { connection } from "next/server";
import { getSiteSettings } from "@/lib/site-settings";
import { CurrentNavLinks } from "./MainNav";

/** Is emergency mode on? A database problem reads as "off", so the menu never breaks. */
async function emergencyModeOn(): Promise<boolean> {
  await connection();
  try {
    return (await getSiteSettings())?.emergencyMode ?? false;
  } catch (error) {
    console.error("Menu: could not read site settings", error);
    return false;
  }
}

/**
 * The menu with the current page marked and, in emergency mode, the emergency page first.
 * Streams in (render it in Suspense, with the static NavLinks as the fallback).
 */
export async function SiteNav({ layout }: { layout: "panel" | "tabs" }) {
  return <CurrentNavLinks layout={layout} emergency={await emergencyModeOn()} />;
}
