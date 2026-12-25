import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { SectionLoading } from "@/components/home/Section";
import { PageHeader } from "@/components/site";
import { Banner, Button, Link, TextField } from "@/components/ui";
import { HONEYPOT_FIELD } from "@/lib/contact";
import { isToken, NEWS_PATH } from "@/lib/news";
import { findSubscription } from "@/lib/news.server";
import { changeSubscription, stopByTyping } from "./actions";

export const metadata: Metadata = {
  title: "Your news sign-up",
  robots: { index: false, follow: false },
};

/**
 * Where the links in a sign-up email lead: ?token=…&do=confirm or &do=stop. Shows whose
 * sign-up it is (mostly hidden) and one button; after it, ?done= says what happened.
 * No share button or "Last updated": this page is private to the link's owner.
 */
export default function SubscriptionPage({ searchParams }: PageProps<"/news/subscription">) {
  return (
    <>
      <PageHeader
        crumbs={[
          { label: "Home", href: "/" },
          { label: "News", href: NEWS_PATH },
          { label: "Your sign-up" },
        ]}
        title="Your news sign-up"
      />
      <Suspense fallback={<SectionLoading what="sign-up" className="min-h-40" />}>
        {searchParams.then((q) => (
          <Subscription
            token={typeof q.token === "string" ? q.token : null}
            what={q.do === "stop" ? "stop" : "confirm"}
            done={typeof q.done === "string" ? q.done : null}
            problem={q.problem === "1"}
          />
        ))}
      </Suspense>
      <p className="mt-8">
        <Link href={NEWS_PATH} className="min-h-11 items-center">
          Read the latest news
        </Link>
      </p>
    </>
  );
}

const DONE: Record<string, { variant: "success" | "info" | "error"; title: string; text: string }> =
  {
    confirmed: {
      variant: "success",
      title: "Thank you. You're signed up.",
      text: "The news will come by email, about once every week or two. Every email has a link to stop.",
    },
    stopped: {
      variant: "success",
      title: "Done. No more news emails or messages.",
      text: "You can sign up again on the news page at any time.",
    },
    unknown: {
      variant: "info",
      title: "That link doesn't match a sign-up.",
      text: "It may be old, or the sign-up was already removed. To be sure, sign up again on the news page, or tell us through the contact page.",
    },
    error: {
      variant: "error",
      title: "That didn't work just now.",
      text: "Please open the link from your email again in a few minutes.",
    },
  };

async function Subscription({
  token,
  what,
  done,
  problem,
}: {
  token: string | null;
  what: "confirm" | "stop";
  done: string | null;
  problem: boolean;
}) {
  await connection();
  if (done) {
    const d = DONE[done] ?? DONE.unknown!;
    return (
      <div role="status">
        <Banner variant={d.variant} title={d.title}>
          {d.text}
        </Banner>
      </div>
    );
  }
  if (!token && what === "stop") return <StopForm problem={problem} />;
  if (!isToken(token)) {
    const d = DONE.unknown!;
    return (
      <Banner variant={d.variant} title={d.title}>
        {d.text}
      </Banner>
    );
  }

  let sub;
  try {
    sub = await findSubscription(token);
  } catch (error) {
    console.error("News sign-up: could not look up a link", error);
    const d = DONE.error!;
    return (
      <Banner variant={d.variant} title={d.title}>
        {d.text}
      </Banner>
    );
  }
  if (!sub) {
    const d = DONE.unknown!;
    return (
      <Banner variant={d.variant} title={d.title}>
        {d.text}
      </Banner>
    );
  }
  if (sub.stopped) {
    const d = DONE.stopped!;
    return (
      <Banner variant="info" title="This sign-up is already stopped.">
        {d.text}
      </Banner>
    );
  }

  const confirming = what === "confirm" && sub.channel === "email";
  if (confirming && sub.confirmed) {
    return (
      <Banner variant="success" title="You're already signed up.">
        News comes to {sub.masked}. Every email has a link to stop.
      </Banner>
    );
  }

  return (
    <form action={changeSubscription} className="flex max-w-xl flex-col items-start gap-4">
      <input type="hidden" name="token" value={token} />
      <input type="hidden" name="do" value={confirming ? "confirm" : "stop"} />
      <p className="text-lg">
        {confirming ? (
          <>
            Press the button to start getting news at <strong>{sub.masked}</strong>.
          </>
        ) : (
          <>
            Press the button to stop all news to <strong>{sub.masked}</strong>.
          </>
        )}
      </p>
      <Button type="submit" variant={confirming ? "primary" : "secondary"}>
        {confirming ? "Yes, send me the news" : "Stop the news"}
      </Button>
    </form>
  );
}

/** The general stop link (every news email has it): type the address or number. */
function StopForm({ problem }: { problem: boolean }) {
  return (
    <form action={stopByTyping} noValidate className="flex max-w-xl flex-col items-start gap-4">
      <p className="text-lg">Stop getting news by email or WhatsApp.</p>
      <TextField
        id="stop-contact"
        name="contact"
        label="Your email address or WhatsApp number"
        autoComplete="email"
        className="w-full"
        error={
          problem
            ? "Type the email address, like name@example.com, or the number, like 767 555 0100."
            : undefined
        }
        required
      />
      <div aria-hidden="true" className="absolute -left-[9999px] h-px w-px overflow-hidden">
        <label htmlFor={`stop-${HONEYPOT_FIELD}`}>Leave this empty</label>
        <input
          id={`stop-${HONEYPOT_FIELD}`}
          type="text"
          name={HONEYPOT_FIELD}
          tabIndex={-1}
          autoComplete="off"
          defaultValue=""
        />
      </div>
      <Button type="submit" variant="secondary">
        Stop the news
      </Button>
    </form>
  );
}
