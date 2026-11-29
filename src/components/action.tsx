"use client";

import { cva, type VariantProps } from "class-variance-authority";
import Link from "next/link";
import * as React from "react";
import { cn } from "@/lib/utils";

/**
 * The one action component.
 *
 * On paper, a button is a printed block, not a chip of plastic: a filled green
 * rectangle for the single thing the screen asks for, an outlined rectangle for
 * the alternative, and underlined green text for a tertiary route. No shadow,
 * no gradient, no lift on press: the fill simply darkens.
 *
 * Navigation and form submission share the same appearance, so `ActionLink` is
 * a real anchor rather than a button wrapped around one.
 */
const action = cva(
  "inline-flex items-center justify-center gap-2 rounded-[var(--radius-control)] text-[15px] font-semibold leading-none transition-colors duration-150",
  {
    variants: {
      tone: {
        primary: "w-full bg-[#146c34] text-white active:bg-[#0e702e] disabled:bg-rule-strong",
        quiet: "w-full border border-rule bg-sheet text-ink-900 active:bg-wash",
        ghost: "w-full text-ink-900 active:bg-wash",
        destructive: "w-full border-[1.5px] border-[#c62828] bg-sheet text-[#c62828] active:bg-[#a51f1f] active:text-white",
        bare: "text-[#146c34] underline decoration-1 underline-offset-4 active:text-[#0e702e]",
      },
      size: {
        md: "min-h-12 px-5",
        lg: "min-h-[48px] px-5",
      },
    },
    defaultVariants: { tone: "primary", size: "md" },
  },
);

export interface ActionProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof action> {}

export const Action = React.forwardRef<HTMLButtonElement, ActionProps>(function Action(
  { tone, size, className, type = "button", ...props },
  ref,
) {
  return <button ref={ref} type={type} className={cn(action({ tone, size }), className)} {...props} />;
});

export function ActionLink({
  href,
  tone,
  size,
  className,
  children,
  ...props
}: {
  href: string;
  tone?: VariantProps<typeof action>["tone"];
  size?: VariantProps<typeof action>["size"];
  className?: string;
  children: React.ReactNode;
} & Omit<React.ComponentProps<typeof Link>, "href" | "className" | "children">) {
  return (
    <Link href={href} className={cn(action({ tone, size }), className)} {...props}>
      {children}
    </Link>
  );
}
