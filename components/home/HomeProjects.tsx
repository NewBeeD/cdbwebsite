import { connection } from "next/server";
import { Suspense } from "react";
import { Kweyol } from "@/components/site";
import { ProjectCard } from "@/components/projects/ProjectCard";
import { EmptyState, Link } from "@/components/ui";
import { getHomeProjects } from "@/lib/home.server";
import { KWEYOL } from "@/lib/kweyol";
import { HomeSection, SectionLoading, SectionUnavailable } from "./Section";

/** 3 to 4 live projects, each with its milestone bar (or action count). */
export function HomeProjects() {
  return (
    <HomeSection
      id="projects"
      title="Projects on the go"
      sub={<Kweyol phrase={KWEYOL.whatWeAreDoing} className="font-semibold" />}
      action={
        <Link href="/projects" className="min-h-11 items-center">
          See every project
        </Link>
      }
    >
      <Suspense fallback={<SectionLoading what="projects" className="min-h-64" />}>
        <ProjectList />
      </Suspense>
    </HomeSection>
  );
}

async function ProjectList() {
  await connection();
  let projects;
  try {
    projects = await getHomeProjects();
  } catch (error) {
    console.error("Home: could not load projects", error);
    return <SectionUnavailable what="projects" />;
  }

  if (projects.length === 0) {
    return (
      <EmptyState title="No projects on the go yet">
        When a project starts, it shows here with a bar that fills as each milestone is done.
      </EmptyState>
    );
  }

  return (
    <ul className="grid gap-4 sm:grid-cols-2">
      {projects.map((p) => (
        <ProjectCard key={p.slug} project={p} />
      ))}
    </ul>
  );
}
