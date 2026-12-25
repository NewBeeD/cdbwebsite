import { PublicFrame } from "@/components/site";
import { Analytics } from "@/components/site/Analytics";

export default function SiteLayout({ children }: LayoutProps<"/">) {
  return (
    <>
      <PublicFrame>{children}</PublicFrame>
      {/* Public pages only: the admin and /emergency are never counted. */}
      <Analytics />
    </>
  );
}
