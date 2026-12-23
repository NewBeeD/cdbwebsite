"use client";

import { useActionState, useState, type ReactNode } from "react";
import { Banner, Button, Checkbox, SelectField, TextAreaField, TextField } from "@/components/ui";
import { formatEcCents } from "@/lib/money";
import {
  BUCKET_LABELS,
  BUCKETS,
  CATEGORIES,
  CATEGORY_LABELS,
  convertToEcCents,
  CURRENCIES,
  CURRENCY_LABELS,
  DEFAULT_RATES,
  METHOD_LABELS,
  METHODS,
  parseAmount,
  parseRate,
  PAYEE_KINDS,
  PAYEE_LABELS,
  type Currency,
} from "@/lib/money-entry";
import type { DonorOption, ProjectOption } from "@/lib/money-admin.server";
import { createEntry, type MoneyFormState } from "../actions";

const VILLAGE_OPTIONS = [
  { value: "colihaut", label: "Colihaut" },
  { value: "dublanc", label: "Dublanc (including Syndicate)" },
  { value: "bioche", label: "Bioche" },
];

function Choice({
  name,
  value,
  checked,
  onChange,
  label,
  hint,
}: {
  name: string;
  value: string;
  checked: boolean;
  onChange: (value: string) => void;
  label: ReactNode;
  hint?: ReactNode;
}) {
  const id = `${name}-${value}`;
  return (
    <label
      htmlFor={id}
      className="flex min-h-11 cursor-pointer items-start gap-3 rounded-md border-2 border-rule-soft p-3 has-[:checked]:border-ink"
    >
      <input
        id={id}
        type="radio"
        name={name}
        value={value}
        checked={checked}
        onChange={() => onChange(value)}
        className="mt-0.5 size-6 shrink-0 accent-[var(--c-action)]"
      />
      <span>
        <span className="font-semibold">{label}</span>
        {hint ? <span className="block text-sm text-ink-muted">{hint}</span> : null}
      </span>
    </label>
  );
}

function Fieldset({
  legend,
  children,
  error,
}: {
  legend: string;
  children: ReactNode;
  error?: string;
}) {
  return (
    <fieldset className="flex flex-col gap-4 rounded-md border-2 border-rule-soft p-4">
      <legend className="px-1 text-lg font-bold">{legend}</legend>
      {children}
      {error ? <p className="text-sm font-semibold text-[var(--f-error-fg)]">{error}</p> : null}
    </fieldset>
  );
}

/**
 * Money in or out. One form for both: the parts that don't apply are hidden (and ignored on
 * the server). The EC$ amount of a foreign gift is shown as the rate is typed. The receipt
 * photo is cleaned on the server (location and camera details removed) and stays private.
 */
export function EntryForm({
  projects,
  donors,
  today,
}: {
  projects: readonly ProjectOption[];
  donors: readonly DonorOption[];
  today: string;
}) {
  const [state, action, pending] = useActionState<MoneyFormState, FormData>(createEntry, {});
  return (
    <EntryFields
      key={state.attempt ?? 0}
      state={state}
      action={action}
      pending={pending}
      projects={projects}
      donors={donors}
      today={today}
    />
  );
}

function EntryFields({
  state,
  action,
  pending,
  projects,
  donors,
  today,
}: {
  state: MoneyFormState;
  action: (form: FormData) => void;
  pending: boolean;
  projects: readonly ProjectOption[];
  donors: readonly DonorOption[];
  today: string;
}) {
  const v = state.values ?? {};
  const e = state.fieldErrors ?? {};
  const [direction, setDirection] = useState(v.direction ?? "");
  const [bucket, setBucket] = useState(v.bucket ?? "campaign");
  const [currency, setCurrency] = useState<Currency>((v.currency as Currency) || "XCD");
  const [amount, setAmount] = useState(v.amount ?? "");
  const [rate, setRate] = useState(v.fxRate ?? "");
  const [method, setMethod] = useState(v.method ?? "cash");
  const [donorChoice, setDonorChoice] = useState(v.donorChoice || "none");
  const [showName, setShowName] = useState(v.showName === "on");
  const [payeeKind, setPayeeKind] = useState(v.payeeKind ?? "");

  const minor = parseAmount(amount);
  const parsedRate = currency === "XCD" ? "1" : parseRate(rate);
  const ecCents = minor && parsedRate ? convertToEcCents(minor, parsedRate) : null;
  const chosenDonor = donors.find((d) => d.id === donorChoice);
  const projectOptions = projects.map((p) => ({ value: p.id, label: p.name }));

  return (
    <form action={action} className="flex max-w-2xl flex-col gap-6" encType="multipart/form-data">
      {state.error ? <Banner variant="error" title={state.error} /> : null}
      {Object.keys(e).length ? (
        <Banner variant="error" title="Please check the boxes marked below." />
      ) : null}

      <Fieldset legend="Money in or money out?" error={e.direction}>
        <div className="grid gap-2 sm:grid-cols-2">
          <Choice
            name="direction"
            value="in"
            checked={direction === "in"}
            onChange={setDirection}
            label="Money in"
            hint="A gift or donation received"
          />
          <Choice
            name="direction"
            value="out"
            checked={direction === "out"}
            onChange={setDirection}
            label="Money out"
            hint="A payment or expense"
          />
        </div>
      </Fieldset>

      <Fieldset legend="Which books, and what for">
        <SelectField
          name="bucket"
          label="Books"
          hint="The campaign and the Fund are separate bank accounts. Restricted money is for one project only."
          options={BUCKETS.map((b) => ({ value: b, label: BUCKET_LABELS[b] }))}
          value={bucket}
          onChange={(ev) => setBucket(ev.target.value)}
          error={e.bucket}
        />
        <SelectField
          name="project"
          label={bucket === "restricted" ? "Project (required)" : "Project (optional)"}
          placeholder="No project"
          options={projectOptions}
          defaultValue={v.project ?? ""}
          error={e.project}
        />
        <TextField
          name="occurredOn"
          type="date"
          label="Date the money moved"
          max={today}
          defaultValue={v.occurredOn ?? today}
          required
          error={e.occurredOn}
          className="max-w-60"
        />
        <TextAreaField
          name="description"
          label="What it was for"
          hint="Plain words, shown in public. E.g. “Cement for the court floor” or “Gift at the Bioche meeting”."
          rows={2}
          maxLength={300}
          defaultValue={v.description}
          required
          error={e.description}
        />
      </Fieldset>

      <Fieldset legend="Amount">
        <SelectField
          name="method"
          label="How the money moved"
          options={METHODS.filter((m) => direction !== "out" || m !== "in_kind").map((m) => ({
            value: m,
            label: METHOD_LABELS[m],
          }))}
          value={method}
          onChange={(ev) => setMethod(ev.target.value)}
          error={e.method}
        />
        {method === "in_kind" ? (
          <p className="text-sm">
            In-kind gifts are shown as <strong>estimated value</strong> and never counted in the
            bank balance.
          </p>
        ) : null}
        <SelectField
          name="currency"
          label="Currency"
          options={CURRENCIES.map((c) => ({ value: c, label: CURRENCY_LABELS[c] }))}
          value={currency}
          onChange={(ev) => {
            const next = ev.target.value as Currency;
            setCurrency(next);
            if (!rate) setRate(DEFAULT_RATES[next] ?? "");
          }}
          error={e.currency}
        />
        <TextField
          name="amount"
          label={currency === "XCD" ? "Amount in EC$" : `Amount in ${currency}`}
          inputMode="decimal"
          autoComplete="off"
          value={amount}
          onChange={(ev) => setAmount(ev.target.value)}
          required
          error={e.amount}
          className="max-w-60"
        />
        {currency !== "XCD" ? (
          <TextField
            name="fxRate"
            label={`EC$ for 1 ${currency}`}
            hint={
              currency === "USD"
                ? "The US$ is fixed at 2.70. Use the bank's rate if it differs."
                : "Use the rate on the bank statement or the transfer receipt."
            }
            inputMode="decimal"
            autoComplete="off"
            value={rate}
            onChange={(ev) => setRate(ev.target.value)}
            required
            error={e.fxRate}
            className="max-w-60"
          />
        ) : null}
        <p aria-live="polite" className="font-semibold" data-testid="ec-amount">
          {ecCents !== null && ecCents > 0 ? `Recorded as ${formatEcCents(ecCents)}` : null}
        </p>
        {method !== "in_kind" ? (
          <TextField
            name="fees"
            label="Bank or payment fees in EC$ (optional)"
            hint="Fees count as spending on the public page."
            inputMode="decimal"
            autoComplete="off"
            defaultValue={v.fees}
            error={e.fees}
            className="max-w-60"
          />
        ) : null}
      </Fieldset>

      {direction === "in" ? (
        <Fieldset legend="Who gave it">
          <SelectField
            name="donorChoice"
            label="Donor"
            hint="The donor list is private. A name shows in public only with their permission."
            options={[
              { value: "none", label: "Anonymous, or not recorded" },
              { value: "new", label: "Add a new donor…" },
              ...donors.map((d) => ({
                value: d.id,
                label: `${d.name} (${d.location}${d.named ? ", named in public" : ""})`,
              })),
            ]}
            value={donorChoice}
            onChange={(ev) => setDonorChoice(ev.target.value)}
            error={e.donorChoice}
          />
          {donorChoice === "new" ? (
            <>
              <TextField
                name="donorName"
                label="Donor's name"
                autoComplete="off"
                defaultValue={v.donorName}
                error={e.donorName}
              />
              <SelectField
                name="donorLocation"
                label="Local or diaspora"
                options={[
                  { value: "local", label: "Local (lives in Dominica)" },
                  { value: "diaspora", label: "Diaspora (lives abroad)" },
                ]}
                defaultValue={v.donorLocation || "local"}
                error={e.donorLocation}
              />
              <TextField
                name="donorCountry"
                label="Country (two letters)"
                hint="DM for Dominica, US, GB, CA…"
                maxLength={2}
                defaultValue={v.donorCountry || "DM"}
                error={e.donorCountry}
                className="max-w-40"
              />
              <SelectField
                name="donorVillage"
                label="Village (optional)"
                placeholder="Not from the constituency, or not known"
                options={VILLAGE_OPTIONS}
                defaultValue={v.donorVillage ?? ""}
                error={e.donorVillage}
              />
              <TextField
                name="donorContact"
                label="Phone or email (optional, private)"
                autoComplete="off"
                defaultValue={v.donorContact}
                error={e.donorContact}
              />
            </>
          ) : null}
          {donorChoice !== "none" && !chosenDonor?.named ? (
            <>
              <Checkbox
                name="showName"
                label="They agreed to have their name shown on the website"
                hint="Only tick this if they said yes. Without it they show as “Anonymous donor”."
                checked={showName}
                onChange={(ev) => setShowName(ev.target.checked)}
              />
              {e.showName ? (
                <p className="text-sm font-semibold text-[var(--f-error-fg)]">{e.showName}</p>
              ) : null}
              {showName ? (
                <TextField
                  name="consentOn"
                  type="date"
                  label="Date they gave permission"
                  max={today}
                  defaultValue={v.consentOn ?? today}
                  error={e.consentOn}
                  className="max-w-60"
                />
              ) : null}
            </>
          ) : chosenDonor?.named ? (
            <p className="text-sm">They have agreed to be named in public.</p>
          ) : null}
        </Fieldset>
      ) : null}

      {direction === "out" ? (
        <Fieldset legend="Who was paid" error={e.payeeKind}>
          <SelectField
            name="category"
            label="Spent on"
            placeholder="Choose one"
            options={CATEGORIES.map((c) => ({ value: c, label: CATEGORY_LABELS[c] }))}
            defaultValue={v.category ?? ""}
            error={e.category}
          />
          <div className="flex flex-col gap-2">
            {PAYEE_KINDS.map((k) => (
              <Choice
                key={k}
                name="payeeKind"
                value={k}
                checked={payeeKind === k}
                onChange={setPayeeKind}
                label={PAYEE_LABELS[k]}
              />
            ))}
          </div>
          {payeeKind === "workers" ? (
            <div className="flex flex-wrap gap-4">
              <TextField
                name="workers"
                label="How many workers"
                inputMode="numeric"
                defaultValue={v.workers}
                error={e.workers}
                className="w-40"
              />
              <TextField
                name="days"
                label="Days worked (optional)"
                inputMode="decimal"
                defaultValue={v.days}
                error={e.days}
                className="w-40"
              />
            </div>
          ) : payeeKind ? (
            <TextField
              name="payeeName"
              label={payeeKind === "individual" ? "Their name (private)" : "Name of who was paid"}
              autoComplete="off"
              defaultValue={v.payeeName}
              error={e.payeeName}
            />
          ) : null}
        </Fieldset>
      ) : null}

      <Fieldset legend="Receipt">
        <div className="flex flex-col gap-1.5">
          <label htmlFor="entry-receipt" className="font-semibold">
            Receipt photo {direction === "out" ? "(every expense needs one)" : "(optional)"}
          </label>
          <p id="entry-receipt-hint" className="text-sm text-ink-muted">
            Location and camera details are removed when it is saved. It stays private: you redact
            it next, and only the redacted copy can go public.
          </p>
          <input
            id="entry-receipt"
            name="receipt"
            type="file"
            accept="image/*"
            aria-describedby="entry-receipt-hint"
            className="min-h-12 py-2"
          />
          {e.receipt ? (
            <p className="text-sm font-semibold text-[var(--f-error-fg)]">{e.receipt}</p>
          ) : null}
        </div>
      </Fieldset>

      <Button type="submit" loading={pending} className="self-start">
        Save entry (it waits for approval)
      </Button>
    </form>
  );
}
