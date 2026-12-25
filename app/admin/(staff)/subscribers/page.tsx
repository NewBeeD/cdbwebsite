import type { Metadata } from "next";
import { Card, EmptyState, Tag } from "@/components/ui";
import { requireStaff } from "@/lib/auth/staff";
import { formatDateTime } from "@/lib/dates";
import { emailConfig } from "@/lib/email";
import { formatWhatsApp, SIGNUP_CHANNEL_LABELS, STOP_PATH } from "@/lib/news";
import { getSubscribers, SUBSCRIBERS_SHOWN, type SubscriberRow } from "@/lib/news.server";
import { VILLAGE_LABELS } from "@/lib/places";
import { absoluteUrl } from "@/lib/site";
import { ActionButton, DeleteForm } from "../_components/form-bits";
import { Notice } from "../_components/notice";
import { deleteSignup, markWhatsAppAdded, stopSignup } from "./actions";

export const metadata: Metadata = { title: "News sign-ups" };

function status(r: SubscriberRow): string {
  if (r.stoppedAt) return "Stopped";
  if (r.confirmedAt) return "Getting news";
  return r.channel === "email" ? "Waiting for them to confirm" : "Add to the WhatsApp list";
}

/**
 * People who asked for news by email or WhatsApp (plan, section 8). Private, admin only:
 * never shown on the website, never shared. Each row keeps the words they agreed to.
 */
export default async function SubscribersPage({ searchParams }: PageProps<"/admin/subscribers">) {
  await requireStaff("subscribers");
  const [{ rows, total }, query] = await Promise.all([getSubscribers(), searchParams]);
  const email = emailConfig();
  const active = rows.filter((r) => !r.stoppedAt);
  const count = (channel: SubscriberRow["channel"], confirmed: boolean) =>
    active.filter((r) => r.channel === channel && (r.confirmedAt !== null) === confirmed).length;

  return (
    <main className="flex flex-col gap-6">
      <header className="flex flex-col gap-2">
        <h1 className="text-3xl font-bold">News sign-ups</h1>
        <p className="max-w-[65ch] text-ink-muted">
          People who asked for news by email or WhatsApp. Private: never shown on the website, never
          sold or shared. Send only to people marked &ldquo;Getting news&rdquo;, and stop anyone who
          asks (a WhatsApp &ldquo;STOP&rdquo;, a call, in person) straight away.
        </p>
        {!email.enabled ? (
          <p className="max-w-[65ch] font-semibold">
            Email is off ({email.reason}), so email sign-ups get no confirmation link and wait here
            unconfirmed.
          </p>
        ) : null}
        <Notice code={query.notice} />
      </header>

      <dl className="flex flex-wrap gap-x-8 gap-y-2">
        <Figure label="Email: getting news" n={count("email", true)} />
        <Figure label="Email: waiting to confirm" n={count("email", false)} />
        <Figure label="WhatsApp: getting news" n={count("whatsapp", true)} />
        <Figure label="WhatsApp: to add" n={count("whatsapp", false)} />
      </dl>

      <section aria-labelledby="send-title" className="flex flex-col gap-2">
        <h2 id="send-title" className="text-xl font-bold">
          Send lists
        </h2>
        <p className="max-w-[65ch]">
          Download who to send to (confirmed, not stopped):{" "}
          <a className="link" href="/admin/subscribers/send-list.csv?channel=email" download>
            email list (CSV)
          </a>{" "}
          ·{" "}
          <a className="link" href="/admin/subscribers/send-list.csv?channel=whatsapp" download>
            WhatsApp list (CSV)
          </a>
          . Keep the files private and delete them once used. Every news email must end with the
          stop link <strong className="break-all">{absoluteUrl(STOP_PATH)}</strong>, and every
          WhatsApp message with &ldquo;Reply STOP to stop&rdquo;.
        </p>
      </section>

      <section aria-labelledby="list-title" className="flex flex-col gap-4">
        <h2 id="list-title" className="text-xl font-bold">
          Everyone
          {total > SUBSCRIBERS_SHOWN
            ? ` (the ${SUBSCRIBERS_SHOWN} newest of ${total})`
            : ` (${total})`}
        </h2>
        {rows.length === 0 ? (
          <EmptyState title="No sign-ups yet">Sign-ups from the news page show here.</EmptyState>
        ) : (
          <ol className="flex flex-col gap-4">
            {rows.map((r) => (
              <li key={r.id}>
                <Card as="article">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <h3 className="text-lg font-bold break-all">
                      {r.channel === "whatsapp" ? formatWhatsApp(r.contact) : r.contact}
                    </h3>
                    <span className="flex flex-wrap gap-2">
                      <Tag>{SIGNUP_CHANNEL_LABELS[r.channel]}</Tag>
                      <Tag>{status(r)}</Tag>
                    </span>
                  </div>
                  <p className="mt-1 text-sm">
                    {[r.name, r.village ? VILLAGE_LABELS[r.village] : null]
                      .filter(Boolean)
                      .join(" · ") || "No name or village given"}
                  </p>
                  <p className="mt-2 max-w-[70ch] text-sm text-ink-muted">
                    Agreed on {formatDateTime(r.consentedAt)}: &ldquo;{r.consentText}&rdquo;
                    {r.confirmedAt ? ` Confirmed ${formatDateTime(r.confirmedAt)}.` : ""}
                    {r.stoppedAt ? ` Stopped ${formatDateTime(r.stoppedAt)}.` : ""}
                  </p>
                  <div className="mt-3 flex flex-wrap items-start gap-x-6 gap-y-3">
                    {r.channel === "whatsapp" && !r.confirmedAt && !r.stoppedAt ? (
                      <ActionButton
                        action={markWhatsAppAdded}
                        hidden={{ subscriberId: r.id }}
                        variant="primary"
                      >
                        I added them to the broadcast list
                      </ActionButton>
                    ) : null}
                    {!r.stoppedAt ? (
                      <ActionButton action={stopSignup} hidden={{ subscriberId: r.id }}>
                        They asked to stop
                      </ActionButton>
                    ) : null}
                    <DeleteForm
                      action={deleteSignup}
                      hidden={{ subscriberId: r.id }}
                      what="this sign-up"
                      warning="For a “forget me” request. It can't be undone; the audit log keeps a record of the change."
                    />
                  </div>
                </Card>
              </li>
            ))}
          </ol>
        )}
      </section>
    </main>
  );
}

function Figure({ label, n }: { label: string; n: number }) {
  return (
    <div className="flex items-baseline gap-2">
      <dt className="text-ink-muted">{label}</dt>
      <dd className="display text-2xl tabular-nums">{n}</dd>
    </div>
  );
}
