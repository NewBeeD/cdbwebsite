import { PublicFrame } from "@/components/site";

export default function SiteLayout({ children }: LayoutProps<"/">) {
  return <PublicFrame>{children}</PublicFrame>;
}
