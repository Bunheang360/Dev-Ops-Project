import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  type TextareaHTMLAttributes,
} from 'react';
import { cn } from '@/lib/cn';

function fit(el: HTMLTextAreaElement | null) {
  if (!el) return;
  el.style.height = 'auto';
  el.style.height = `${el.scrollHeight}px`;
}

/**
 * Text that sits on the page: no box, no scrollbar, as tall as what is written
 * in it. Grows on every change and again when the column width changes.
 */
export function AutoTextarea({
  className,
  value,
  inputRef,
  ...props
}: TextareaHTMLAttributes<HTMLTextAreaElement> & {
  value: string;
  inputRef?: (el: HTMLTextAreaElement | null) => void;
}) {
  const el = useRef<HTMLTextAreaElement | null>(null);

  const setRef = useCallback(
    (node: HTMLTextAreaElement | null) => {
      el.current = node;
      inputRef?.(node);
    },
    [inputRef],
  );

  useLayoutEffect(() => fit(el.current), [value]);

  useEffect(() => {
    const node = el.current;
    const parent = node?.parentElement;
    if (!node || !parent) return;
    const observer = new ResizeObserver(() => fit(node));
    observer.observe(parent);
    return () => observer.disconnect();
  }, []);

  return (
    <textarea
      ref={setRef}
      rows={1}
      value={value}
      spellCheck
      className={cn(
        'block w-full resize-none overflow-hidden border-0 bg-transparent p-0 text-[color:var(--text-strong)] outline-none placeholder:text-[color:var(--text-muted)] focus-visible:outline-none',
        className,
      )}
      {...props}
    />
  );
}
