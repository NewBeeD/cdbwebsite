import { Banner } from "@/components/ui";
import { NOTICES, type NoticeCode } from "./action-helpers";

/** The page's "done" note after a change that moved or removed its own button. */
export function Notice({ code }: { code: string | string[] | undefined }) {
  const key = Array.isArray(code) ? code[0] : code;
  if (!key || !Object.hasOwn(NOTICES, key)) return null;
  return <Banner variant="success" title={NOTICES[key as NoticeCode]} />;
}
