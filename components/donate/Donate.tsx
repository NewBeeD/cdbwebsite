import NextLink from "@/components/ui/NextLink";
import { connection } from "next/server";
import type { ReactNode } from "react";
import { Todo } from "@/components/content/Marks";
import { Link } from "@/components/ui";
import { CompletedIcon } from "@/components/ui/icons";
import { cx } from "@/lib/cx";
import {
  BANK_ACCOUNTS,
  bucketFor,
  donateHref,
  parseDonateChoice,
  transferReference,
  type DonateChoice,
  type GivingProject,
} from "@/lib/donate";
import { getGivingProjects } from "@/lib/donate.server";
import { onlinePayments } from "@/lib/payments";
import { SITE } from "@/lib/site";
import { OnlineGiftForm } from "./OnlineGiftForm";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

/**
 * Step 1, what the gift is for (links, so it works without JavaScript and a project can
 * share its own Donate link); step 2, how to give to it.
 */
export async function DonateSteps({ searchParams }: { searchParams: SearchParams }) {
  await connection();
  const params = await searchParams;
  let projects: GivingProject[];
  try {
    projects = await getGivingProjects();
  } catch (error) {
    console.error("Donate: could not load projects", error);
    projects = [];
  }
  const choice = parseDonateChoice(params.for, projects);
  const thanks = params.thanks === "1";

  return (
    <>
      {thanks ? (
        <p role="status" className="mb-8 rounded-md border-2 border-hull bg-ground-2 px-4 py-3">
          <strong>Thank you.</strong> Your gift shows on Every Dollar once the treasurer has entered
          it and a second person has approved it.
        </p>
      ) : null}
      <Step number={1} id="choose" title="What is your gift for?">
        <ChoiceList choice={choice} projects={projects} />
      </Step>
      <Step number={2} id="how" title={`How to give ${choiceTitle(choice)}`}>
        <HowToGive choice={choice} />
      </Step>
    </>
  );
}

function choiceTitle(choice: DonateChoice): string {
  return choice.kind === "campaign" ? "to the campaign" : `to ${choice.project.name}`;
}

function Step({
  number,
  id,
  title,
  children,
}: {
  number: number;
  id: string;
  title: string;
  children: ReactNode;
}) {
  return (
    <section aria-labelledby={`${id}-title`} id={id} className="mt-10 scroll-mt-4 first:mt-0">
      <h2 id={`${id}-title`} className="flex items-baseline gap-3 text-2xl font-bold text-balance">
        <span
          aria-hidden="true"
          className="paint inline-flex size-10 shrink-0 items-center justify-center rounded-sm bg-hull text-2xl text-on-hull"
        >
          {number}
        </span>
        <span>
          <span className="sr-only">Step {number}: </span>
          {title}
        </span>
      </h2>
      <div className="mt-4">{children}</div>
    </section>
  );
}

function ChoiceList({
  choice,
  projects,
}: {
  choice: DonateChoice;
  projects: readonly GivingProject[];
}) {
  const options = [
    {
      key: "campaign",
      label: "The campaign",
      note: "Where it is needed most: projects, events and running costs, all shown on Every Dollar.",
    },
    ...projects.map((p) => ({
      key: p.slug,
      label: p.name,
      note: "Kept for this project only.",
    })),
  ];
  const chosen = choice.kind === "campaign" ? "campaign" : choice.project.slug;
  return (
    <>
      <ul className="grid gap-2 sm:grid-cols-2" aria-label="Choose what your gift is for">
        {options.map((o) => {
          const selected = o.key === chosen;
          return (
            <li key={o.key}>
              <NextLink
                href={`${donateHref(o.key)}#how`}
                scroll={false}
                aria-current={selected ? "true" : undefined}
                className={cx(
                  "flex h-full min-h-11 items-start gap-3 rounded-md border-2 px-4 py-3 no-underline",
                  selected
                    ? "border-action bg-ground-2"
                    : "border-rule-soft bg-ground hover:border-action",
                )}
              >
                <span
                  aria-hidden="true"
                  className={cx(
                    "mt-0.5 inline-flex size-6 shrink-0 items-center justify-center rounded-full border-2",
                    selected ? "border-action bg-action text-on-action" : "border-rule",
                  )}
                >
                  {selected ? <CompletedIcon size={14} /> : null}
                </span>
                <span className="min-w-0">
                  <span className="block font-semibold text-action underline underline-offset-[0.2em]">
                    {o.label}
                  </span>
                  <span className="block text-sm text-ink-muted">{o.note}</span>
                  {selected ? <span className="sr-only">(chosen)</span> : null}
                </span>
              </NextLink>
            </li>
          );
        })}
      </ul>
      <p className="mt-3 text-sm text-ink-muted">
        Gifts to the {SITE.fundName} open once the Fund is set up in law, with its own bank account
        and Board.
      </p>
    </>
  );
}

function HowToGive({ choice }: { choice: DonateChoice }) {
  const reference = transferReference(choice);
  const account = BANK_ACCOUNTS[bucketFor(choice)];
  const online = onlinePayments();
  const forValue = choice.kind === "campaign" ? "campaign" : choice.project.slug;

  return (
    <div className="grid gap-x-8 gap-y-8 lg:grid-cols-2">
      <Way title="By bank transfer">
        {account ? (
          <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1">
            <dt className="text-ink-muted">Bank</dt>
            <dd className="font-semibold">{account.bank}</dd>
            <dt className="text-ink-muted">Account name</dt>
            <dd className="font-semibold">{account.accountName}</dd>
            <dt className="text-ink-muted">Account number</dt>
            <dd className="font-semibold tabular-nums">{account.accountNumber}</dd>
          </dl>
        ) : (
          <Todo>
            The bank details for{" "}
            {choice.kind === "campaign" ? "the campaign's account" : "project gifts"} are being
            confirmed by the treasurer. Until they are here, please give cash with a receipt, or{" "}
            <Link href="/contact" prefetch={false}>
              ask us
            </Link>
            .
          </Todo>
        )}
        <p className="mt-3">Write this reference on the transfer, so we know what it is for:</p>
        <p className="mt-1 inline-block rounded-sm border-2 border-ink px-3 py-1 font-mono text-xl font-bold tracking-wider">
          {reference}
        </p>
        <p className="mt-3 text-sm text-ink-muted">
          Bank fees count as spending on Every Dollar, so the record matches the bank.
        </p>
      </Way>

      <Way title="Cash, with a receipt">
        <ol className="list-decimal space-y-1.5 pl-5">
          <li>Give it to the treasurer, in person.</li>
          <li>
            Get a numbered receipt on the spot. <strong>Never give cash without one.</strong>
          </li>
          <li>Your gift is posted on Every Dollar the same way as a transfer.</li>
        </ol>
        <Todo>Name the treasurer and where and when to find them, once confirmed.</Todo>
      </Way>

      <Way title="From abroad">
        <p>
          Send an international transfer to the account above, with the same reference. We record
          what you sent in your own currency, the exchange rate and any fees.
        </p>
        {account ? (
          <p className="mt-2">
            SWIFT code: <strong className="font-mono">{account.swift}</strong>
          </p>
        ) : (
          <Todo>Add the SWIFT code for gifts from abroad, with the bank details.</Todo>
        )}
      </Way>

      <Way title="Online">
        {online.enabled ? (
          <>
            <p>Pay by card with {online.provider.label}.</p>
            <OnlineGiftForm forValue={forValue} providerLabel={online.provider.label} />
          </>
        ) : (
          <p>
            Online giving is coming. We are choosing a safe way to take card payments, from home and
            from abroad. Until then, please use a bank transfer or cash.
          </p>
        )}
      </Way>
    </div>
  );
}

function Way({ title, children }: { title: string; children: ReactNode }) {
  return (
    // A ruled section, not a box: the notes and reference box inside it stay the only boxes.
    <section className="border-t-2 border-rule pt-4">
      <h3 className="mb-2 text-xl font-bold">{title}</h3>
      {children}
    </section>
  );
}
