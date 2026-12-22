import { renderShareImage, SHARE_IMAGE_SIZE, SHARE_IMAGE_TYPE } from "@/lib/og/share-image";
import { SITE } from "@/lib/site";

// The default X (Twitter) card for every page that doesn't make its own.
export const alt = `${SITE.name}, ${SITE.title}: ${SITE.slogan}`;
export const size = SHARE_IMAGE_SIZE;
export const contentType = SHARE_IMAGE_TYPE;

export default function Image() {
  return renderShareImage({ title: "Every project. Every dollar.", kicker: SITE.villagesLine });
}
