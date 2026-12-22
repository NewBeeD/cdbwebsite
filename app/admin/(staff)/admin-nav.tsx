"use client";

import { usePathname } from "next/navigation";
import { Tabs, type TabItem } from "@/components/ui";

/** The admin menu. Only the sections this person's roles allow are passed in. */
export function AdminNav({ items }: { items: readonly Omit<TabItem, "current">[] }) {
  const pathname = usePathname();
  const current = (href: string) =>
    href === "/admin"
      ? pathname === "/admin"
      : pathname === href || pathname.startsWith(`${href}/`);
  return (
    <Tabs
      label="Admin sections"
      items={items.map((item) => ({ ...item, current: current(item.href) }))}
    />
  );
}
