import { cn } from "@/lib/utils";

/**
 * Status and urgency tags.
 *
 * One flat printed block: mono, uppercase, small. Not a pill, not a chip with a
 * dot, not a container inside a container. Urgency is the only tag allowed to
 * carry colour, because it is the only one that changes what a reader does.
 */
export function Tag({
  children,
  tone = "neutral",
  className,
}: {
  children: React.ReactNode;
  tone?: "neutral" | "urgent" | "good";
  className?: string;
}) {
  const tones = {
    neutral: "bg-wash text-ink-700",
    urgent: "bg-urgent-100 text-urgent-700",
    good: "bg-moss-100 text-moss-800",
  } as const;

  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center px-1.5 py-1 font-mono text-[10.5px] font-medium uppercase leading-none tracking-[0.08em]",
        tones[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}
