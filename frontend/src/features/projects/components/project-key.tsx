import { cn } from '@/lib/cn';

/** A project's key as a small orange tab, as it appears on the board and its doc. */
export function ProjectKey({ value, className }: { value: string; className?: string }) {
  return (
    <span
      className={cn(
        'type-data shrink-0 rounded-[2px] border border-[var(--border-strong)] bg-tab-orange px-1.5 py-px text-[12px] font-semibold text-[oklch(0.18_0.01_80)]',
        className,
      )}
    >
      {value}
    </span>
  );
}
