import type { Metadata } from "next";
import { Breadcrumbs } from "@/components/ui";
import { PLANS } from "@/content/manifesto";
import { requireStaff } from "@/lib/auth/staff";
import { promiseProjectOptions } from "@/lib/promises.server";
import { PromiseForm } from "../promise-form";

export const metadata: Metadata = { title: "Add a promise" };

export default async function NewPromisePage() {
  await requireStaff("promises");
  const projects = await promiseProjectOptions();
  return (
    <main className="flex flex-col gap-6">
      <Breadcrumbs items={[{ href: "/admin/promises", label: "Promises" }, { label: "Add" }]} />
      <h1 className="text-3xl font-bold">Add a promise</h1>
      <PromiseForm
        initial={{
          title: "",
          detail: null,
          planSlug: null,
          villages: [],
          syndicate: false,
          projectId: null,
          status: "not_started",
          reason: null,
          position: 1000,
        }}
        plans={PLANS.map((p) => ({ slug: p.slug, title: p.title }))}
        projects={projects}
      />
    </main>
  );
}
