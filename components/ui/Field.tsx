import type {
  InputHTMLAttributes,
  ReactNode,
  SelectHTMLAttributes,
  TextareaHTMLAttributes,
} from "react";
import { cx } from "@/lib/cx";

/*
 * Form fields. A visible label always sits above the box (never a placeholder
 * instead of a label), boxes are at least 48px tall, and an error is written out
 * in words under the field and linked to it for screen readers.
 */

type TextFieldProps = Omit<InputHTMLAttributes<HTMLInputElement>, "id" | "name"> & {
  name: string;
  label: ReactNode;
  hint?: ReactNode;
  error?: string;
  id?: string;
};

export function TextField({
  name,
  label,
  hint,
  error,
  id = `field-${name}`,
  className,
  ...rest
}: TextFieldProps) {
  const hintId = hint ? `${id}-hint` : undefined;
  const errorId = error ? `${id}-error` : undefined;
  return (
    <div className={cx("flex flex-col gap-1.5", className)}>
      <label htmlFor={id} className="font-semibold">
        {label}
      </label>
      {hint ? (
        <p id={hintId} className="text-sm text-ink-muted">
          {hint}
        </p>
      ) : null}
      <input
        id={id}
        name={name}
        aria-invalid={error ? true : undefined}
        aria-describedby={cx(hintId, errorId) || undefined}
        className={cx(
          "min-h-12 w-full rounded-md border-2 bg-ground px-3 py-2 text-base text-ink",
          error ? "border-[var(--f-error-rule)]" : "border-rule",
        )}
        {...rest}
      />
      {error ? <FieldError id={errorId!}>{error}</FieldError> : null}
    </div>
  );
}

export function FieldError({ id, children }: { id?: string; children: ReactNode }) {
  return (
    <p id={id} className="text-sm font-semibold text-[var(--f-error-fg)]">
      {children}
    </p>
  );
}

type CheckboxProps = Omit<InputHTMLAttributes<HTMLInputElement>, "type" | "name"> & {
  name: string;
  label: ReactNode;
  hint?: ReactNode;
};

/** A checkbox with its label; the whole row (at least 44px) is the touch target. */
export function Checkbox({ name, label, hint, className, id, value, ...rest }: CheckboxProps) {
  const inputId = id ?? `check-${name}-${String(value ?? "on")}`;
  return (
    <label
      htmlFor={inputId}
      className={cx(
        "flex min-h-11 cursor-pointer items-start gap-3 rounded-md py-2 has-[:disabled]:cursor-not-allowed",
        className,
      )}
    >
      <input
        id={inputId}
        type="checkbox"
        name={name}
        value={value}
        className="mt-0.5 size-6 shrink-0 accent-[var(--c-action)]"
        {...rest}
      />
      <span className="min-w-0">
        <span className="font-semibold">{label}</span>
        {hint ? <span className="block text-sm text-ink-muted">{hint}</span> : null}
      </span>
    </label>
  );
}

/** A group of checkboxes with one shared legend and error. */
export function CheckboxGroup({
  legend,
  error,
  children,
  className,
}: {
  legend: ReactNode;
  error?: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <fieldset
      className={cx("flex flex-col gap-1", className)}
      aria-invalid={error ? true : undefined}
    >
      <legend className="mb-1 font-semibold">{legend}</legend>
      {children}
      {error ? <FieldError>{error}</FieldError> : null}
    </fieldset>
  );
}

function FieldFrame({
  id,
  label,
  hint,
  error,
  className,
  children,
}: {
  id: string;
  label: ReactNode;
  hint?: ReactNode;
  error?: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div className={cx("flex flex-col gap-1.5", className)}>
      <label htmlFor={id} className="font-semibold">
        {label}
      </label>
      {hint ? (
        <p id={`${id}-hint`} className="text-sm text-ink-muted">
          {hint}
        </p>
      ) : null}
      {children}
      {error ? <FieldError id={`${id}-error`}>{error}</FieldError> : null}
    </div>
  );
}

function boxClasses(error?: string) {
  return cx(
    "w-full rounded-md border-2 bg-ground px-3 py-2 text-base text-ink",
    error ? "border-[var(--f-error-rule)]" : "border-rule",
  );
}

type TextAreaFieldProps = Omit<TextareaHTMLAttributes<HTMLTextAreaElement>, "id" | "name"> & {
  name: string;
  label: ReactNode;
  hint?: ReactNode;
  error?: string;
  id?: string;
};

/** A box for longer writing, with the same label, hint and error as TextField. */
export function TextAreaField({
  name,
  label,
  hint,
  error,
  id = `field-${name}`,
  className,
  rows = 6,
  ...rest
}: TextAreaFieldProps) {
  return (
    <FieldFrame id={id} label={label} hint={hint} error={error} className={className}>
      <textarea
        id={id}
        name={name}
        rows={rows}
        aria-invalid={error ? true : undefined}
        aria-describedby={cx(hint ? `${id}-hint` : null, error ? `${id}-error` : null) || undefined}
        className={cx(boxClasses(error), "min-h-32 resize-y")}
        {...rest}
      />
    </FieldFrame>
  );
}

type SelectFieldProps = Omit<SelectHTMLAttributes<HTMLSelectElement>, "id" | "name"> & {
  name: string;
  label: ReactNode;
  hint?: ReactNode;
  error?: string;
  id?: string;
  options: readonly { value: string; label: string }[];
  /** The first, empty choice, e.g. "Choose one (optional)". */
  placeholder?: string;
};

/** A drop-down list: a native select, which every phone shows in its own easy picker. */
export function SelectField({
  name,
  label,
  hint,
  error,
  id = `field-${name}`,
  className,
  options,
  placeholder,
  ...rest
}: SelectFieldProps) {
  return (
    <FieldFrame id={id} label={label} hint={hint} error={error} className={className}>
      <select
        id={id}
        name={name}
        aria-invalid={error ? true : undefined}
        aria-describedby={cx(hint ? `${id}-hint` : null, error ? `${id}-error` : null) || undefined}
        className={cx(boxClasses(error), "min-h-12")}
        {...rest}
      >
        {placeholder !== undefined ? <option value="">{placeholder}</option> : null}
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </FieldFrame>
  );
}
