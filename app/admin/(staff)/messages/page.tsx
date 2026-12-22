import type { Metadata } from "next";
import { Card, EmptyState, Tag } from "@/components/ui";
import { requireStaff } from "@/lib/auth/staff";
import { formatDateTime } from "@/lib/dates";
import { getDb } from "@/lib/db";
import { emailConfig } from "@/lib/email";
import { VILLAGE_LABELS } from "@/lib/places";

export const metadata: Metadata = { title: "Messages" };

const SHOWN = 100;

/**
 * Contact-form messages, newest first. Read only, admin only. Each one is also emailed to
 * the admin when email is set up; this list is the record either way.
 */
export default async function MessagesPage() {
  await requireStaff("messages");
  const messages = await getDb().contactMessage.findMany({
    orderBy: { createdAt: "desc" },
    take: SHOWN,
    select: {
      id: true,
      name: true,
      phone: true,
      email: true,
      village: true,
      message: true,
      transactionNumber: true,
      notifiedAt: true,
      createdAt: true,
    },
  });
  const email = emailConfig();

  return (
    <main className="flex flex-col gap-6">
      <header>
        <h1 className="text-3xl font-bold">Messages</h1>
        <p className="mt-1 max-w-[65ch] text-ink-muted">
          Sent through the contact form. Private: never shown on the website. We promise a reply
          within 3 days. The newest {SHOWN} are shown.
        </p>
        {!email.enabled ? (
          <p className="mt-2 max-w-[65ch] font-semibold">
            Email notices are off ({email.reason}), so check this page for new messages.
          </p>
        ) : null}
      </header>

      {messages.length === 0 ? (
        <EmptyState title="No messages yet">New messages from the contact form show here.</EmptyState>
      ) : (
        <ol className="flex flex-col gap-4">
          {messages.map((m) => (
            <li key={m.id}>
              <Card as="article">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <h2 className="text-lg font-bold">{m.name}</h2>
                  <time dateTime={m.createdAt.toISOString()} className="text-sm text-ink-muted">
                    {formatDateTime(m.createdAt)}
                  </time>
                </div>
                <p className="mt-1 text-sm">
                  {[
                    m.phone ? `Phone: ${m.phone}` : null,
                    m.email ? `Email: ${m.email}` : null,
                    m.village ? VILLAGE_LABELS[m.village] : null,
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </p>
                <div className="mt-2 flex flex-wrap gap-2">
                  {m.transactionNumber ? <Tag>Entry #{m.transactionNumber}</Tag> : null}
                  {m.notifiedAt ? null : <Tag>Not emailed</Tag>}
                </div>
                <p className="mt-3 max-w-[70ch] whitespace-pre-line">{m.message}</p>
              </Card>
            </li>
          ))}
        </ol>
      )}
    </main>
  );
}
