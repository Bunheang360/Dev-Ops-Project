export { DueStamp } from '@/features/projects/components/due-stamp';

export function SectionHead({
  children,
  count,
  action,
}: {
  children: React.ReactNode;
  count?: number;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex items-center justify-between gap-3 border-b border-[var(--border-strong)] bg-[var(--board-section)] px-4 py-2.5">
      <h2 className="type-caps flex items-baseline gap-2 text-[13px]">
        {children}
        {count !== undefined ? <span className="type-data text-[12px]">{count}</span> : null}
      </h2>
      {action}
    </div>
  );
}
