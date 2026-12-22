import { getPlan } from "@/content/manifesto";
import { isPlanSlug, PLAN_COUNT, PLAN_SLUGS } from "@/lib/manifesto";
import { renderShareImage, SHARE_IMAGE_SIZE, SHARE_IMAGE_TYPE } from "@/lib/og/share-image";
import { SITE } from "@/lib/site";

// The link preview for one plan: its name, painted, so a WhatsApp share says which plan.
export const alt = `One of the plans: ${SITE.name}, ${SITE.title}`;
export const size = SHARE_IMAGE_SIZE;
export const contentType = SHARE_IMAGE_TYPE;

export function generateStaticParams() {
  return PLAN_SLUGS.map((slug) => ({ slug }));
}

export default async function Image({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const plan = isPlanSlug(slug) ? getPlan(slug) : null;
  return renderShareImage({
    title: plan ? plan.title : "The Plan",
    kicker: plan ? `Plan ${plan.number} of ${PLAN_COUNT} · ${SITE.slogan}` : SITE.slogan,
  });
}
