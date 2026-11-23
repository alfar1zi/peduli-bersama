"use client";

import * as Label from "@radix-ui/react-label";
import { ExclamationTriangleIcon } from "@heroicons/react/24/outline";
import { motion, useReducedMotion, type HTMLMotionProps } from "motion/react";
import type { InputHTMLAttributes, ReactNode } from "react";

export function PrimaryButton({
  children,
  ...props
}: HTMLMotionProps<"button">) {
  const reduceMotion = useReducedMotion();
  return (
    <motion.button
      whileTap={reduceMotion ? undefined : { scale: 0.98 }}
      className="inline-flex min-h-11 items-center justify-center rounded-md bg-teal-800 px-4 py-3 text-base font-semibold text-white disabled:opacity-60"
      {...props}
    >
      {children}
    </motion.button>
  );
}

export function TextField({
  id,
  label,
  error,
  ...props
}: InputHTMLAttributes<HTMLInputElement> & { label: string; error?: string }) {
  return (
    <div className="flex flex-col gap-2">
      <Label.Root htmlFor={id} className="text-sm font-medium">
        {label}
      </Label.Root>
      <input
        id={id}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${id}-error` : undefined}
        className="min-h-11 rounded-md border border-neutral-300 px-3 py-2 text-base"
        {...props}
      />
      {error ? (
        <p id={`${id}-error`} role="alert" className="text-sm text-red-700">
          {error}
        </p>
      ) : null}
    </div>
  );
}

export function Notice({ children }: { children: ReactNode }) {
  const reduceMotion = useReducedMotion();
  return (
    <motion.p
      role="alert"
      initial={reduceMotion ? false : { opacity: 0, y: 4 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.16 }}
      className="flex items-start gap-2 text-sm text-red-700"
    >
      <ExclamationTriangleIcon aria-hidden="true" className="mt-0.5 size-5 shrink-0" />
      <span>{children}</span>
    </motion.p>
  );
}
