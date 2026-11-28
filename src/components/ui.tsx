"use client";

import * as Label from "@radix-ui/react-label";
import { ExclamationTriangleIcon } from "@heroicons/react/24/outline";
import { motion, useReducedMotion } from "motion/react";
import type { InputHTMLAttributes, ReactNode, SelectHTMLAttributes } from "react";
import { cn } from "@/lib/utils";
import { Action, type ActionProps } from "./action";

/**
 * Form and page primitives, built on the paper system.
 *
 * A field on paper is a rule under the text, not a box around it: the boxed
 * input is the single most "generated web app" element on a page like this, and
 * an underline keeps the column reading as one document. The select and the
 * textarea follow the same treatment so a form never mixes two metaphors.
 */

export function PrimaryButton({ className, ...props }: ActionProps) {
  return <Action className={className} {...props} />;
}

export function SecondaryButton({ tone = "quiet", ...props }: ActionProps) {
  return <Action tone={tone} {...props} />;
}

const fieldShell =
  // min-h-11: an underline field still has to clear a 44px touch target, which
  // py-2 plus 16px text alone does not reach.
  "min-h-11 w-full border-0 border-b border-rule-strong bg-transparent px-0 py-2 text-base text-ink-900 placeholder:text-ink-400 focus:border-brick-600 focus:outline-none focus-visible:outline-none";

export function TextField({
  id,
  label,
  error,
  hint,
  ...props
}: InputHTMLAttributes<HTMLInputElement> & { label: string; error?: string; hint?: string }) {
  return (
    <div className="flex flex-col gap-1">
      <Label.Root htmlFor={id} className="label text-ink-700">
        {label}
      </Label.Root>
      <input
        id={id}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${id}-error` : hint ? `${id}-hint` : undefined}
        className={fieldShell}
        {...props}
      />
      {hint && !error ? (
        <p id={`${id}-hint`} className="meta">
          {hint}
        </p>
      ) : null}
      {error ? (
        <p id={`${id}-error`} role="alert" className="text-[13px] font-semibold text-danger-700">
          {error}
        </p>
      ) : null}
    </div>
  );
}

export function SelectField({
  id,
  label,
  error,
  children,
  ...props
}: SelectHTMLAttributes<HTMLSelectElement> & { label: string; error?: string }) {
  return (
    <div className="flex flex-col gap-1">
      <Label.Root htmlFor={id} className="label text-ink-700">
        {label}
      </Label.Root>
      <select
        id={id}
        aria-invalid={error ? true : undefined}
        className={`${fieldShell} pr-6`}
        {...props}
      >
        {children}
      </select>
      {error ? (
        <p role="alert" className="text-[13px] font-semibold text-danger-700">
          {error}
        </p>
      ) : null}
    </div>
  );
}

/** A label plus its control, for radio and checkbox groups. */
export function ChoiceGroup({
  legend,
  children,
}: {
  legend: string;
  children: ReactNode;
}) {
  return (
    <fieldset className="flex flex-col">
      <legend className="label mb-1 text-ink-700">{legend}</legend>
      <div className="flex flex-col">{children}</div>
    </fieldset>
  );
}

export function Choice({
  children,
  ...props
}: InputHTMLAttributes<HTMLInputElement> & { children: ReactNode }) {
  return (
    <label className="row-press flex min-h-12 items-center gap-1 text-[15px] text-ink-900">
      <input {...props} />
      <span className="min-w-0">{children}</span>
    </label>
  );
}

export function Notice({ children }: { children: ReactNode }) {
  const reduceMotion = useReducedMotion();
  return (
    <motion.p
      role="alert"
      initial={reduceMotion ? false : { opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.15 }}
      className="flex items-start gap-2 border-l-2 border-danger-700 bg-danger-100 px-3 py-2 text-[14px] font-medium text-danger-700"
    >
      <ExclamationTriangleIcon aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
      <span>{children}</span>
    </motion.p>
  );
}

/** A section of the page: a mono label, a rule, then content. No box. */
export function Section({
  label,
  action,
  children,
  className,
}: {
  label: string;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={cn("flex flex-col gap-2", className)}>
      <div className="flex items-baseline justify-between gap-3 border-b border-rule pb-1.5">
        <h2 className="label text-ink-700">{label}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}

/** A panel on the sheet colour, marked only by a rule. */
export function Panel({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("border border-rule bg-sheet p-4", className)}>{children}</div>
  );
}
