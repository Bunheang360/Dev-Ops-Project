import type { ReactNode } from 'react';
import { Popover, PopoverAnchor, PopoverContent } from '@/components/ui/popover';
import { cn } from '@/lib/cn';
import type { BlockTypeOption } from './block-types';

/**
 * The `/` menu. Focus never leaves the block being written in: the block's own
 * key handler moves the highlight and picks, so the filter is simply whatever
 * is typed after the slash.
 */
export function SlashMenu({
  open,
  options,
  active,
  onPick,
  onHover,
  onDismiss,
  children,
}: {
  open: boolean;
  options: BlockTypeOption[];
  active: number;
  onPick: (option: BlockTypeOption) => void;
  onHover: (index: number) => void;
  onDismiss: () => void;
  children: ReactNode;
}) {
  return (
    <Popover open={open} onOpenChange={(next) => (next ? undefined : onDismiss())}>
      <PopoverAnchor asChild>{children}</PopoverAnchor>
      <PopoverContent
        side="bottom"
        align="start"
        sideOffset={4}
        className="w-64 p-1"
        onOpenAutoFocus={(event) => event.preventDefault()}
        onCloseAutoFocus={(event) => event.preventDefault()}
      >
        <p className="type-caps px-2 pb-1 pt-1.5 text-[11.5px] text-[color:var(--text-muted)]">
          Turn into
        </p>
        {options.length === 0 ? (
          <p className="px-2 py-1.5 text-xs text-muted">No matching block type</p>
        ) : (
          <ul role="listbox" aria-label="Block types">
            {options.map((option, index) => {
              const Icon = option.icon;
              const highlighted = index === active;
              return (
                <li
                  key={option.type}
                  role="option"
                  aria-selected={highlighted}
                  // Keep focus (and the caret) in the block being written in.
                  onMouseDown={(event) => event.preventDefault()}
                  onMouseEnter={() => onHover(index)}
                  onClick={() => onPick(option)}
                  className={cn(
                    'flex cursor-pointer select-none items-center gap-2.5 rounded-[3px] px-2 py-1.5',
                    highlighted && 'bg-[var(--ink)] text-[color:var(--on-ink)]',
                  )}
                >
                  <span
                    className={cn(
                      'flex size-7 shrink-0 items-center justify-center rounded-[3px] border',
                      highlighted
                        ? 'border-current/30'
                        : 'border-[var(--border-subtle)] surface-raised',
                    )}
                  >
                    <Icon className="size-3.5" aria-hidden />
                  </span>
                  <span className="min-w-0">
                    <span className="block text-sm font-semibold leading-tight">
                      {option.label}
                    </span>
                    <span
                      className={cn(
                        'block truncate text-xs leading-tight',
                        highlighted ? 'opacity-75' : 'text-muted',
                      )}
                    >
                      {option.hint}
                    </span>
                  </span>
                </li>
              );
            })}
          </ul>
        )}
      </PopoverContent>
    </Popover>
  );
}
