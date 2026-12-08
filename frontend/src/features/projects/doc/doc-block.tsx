import { memo, useCallback, useState, type KeyboardEvent } from 'react';
import { useSortable } from '@dnd-kit/sortable';
import { ArrowDown, ArrowUp, Check, Copy, GripVertical, Plus, Trash2 } from 'lucide-react';
import type { DocumentBlockType } from '@worksync/shared';
import {
  Menu,
  MenuContent,
  MenuItem,
  MenuLabel,
  MenuSeparator,
  MenuTrigger,
} from '@/components/ui/menu';
import { cn } from '@/lib/cn';
import { AutoTextarea } from './auto-textarea';
import {
  BLOCK_PLACEHOLDER,
  BLOCK_TEXT_CLASSES,
  BLOCK_TYPE_OPTIONS,
  filterBlockTypes,
  type BlockTypeOption,
} from './block-types';
import { SlashMenu } from './slash-menu';
import { TITLE_KEY, type DocEditor, type EditorBlock } from './use-doc-editor';

/** The app's hinged motion: short, two frames, no easing curve. */
const HINGE = 'duration-[90ms] [transition-timing-function:steps(2,end)]';

/** Gutter height per type: one line of that type's text, so the handles sit on line one. */
const GUTTER_HEIGHT: Record<DocumentBlockType, string> = {
  HEADING: 'h-[1.8rem]',
  PARAGRAPH: 'h-[1.65rem]',
  BULLET: 'h-[1.65rem]',
};

interface SlashState {
  /** Index of the `/` in the block's text. */
  start: number;
  query: string;
  active: number;
}

export const DocBlock = memo(function DocBlock({
  block,
  prevKey,
  nextKey,
  canEdit,
  editor,
  onDelete,
}: {
  block: EditorBlock;
  prevKey: string | null;
  nextKey: string | null;
  canEdit: boolean;
  editor: DocEditor;
  onDelete: (key: string) => void;
}) {
  const { key, type, content } = block;
  const [slash, setSlash] = useState<SlashState | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const options = slash ? filterBlockTypes(slash.query) : [];

  const {
    attributes,
    listeners,
    setNodeRef,
    setActivatorNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({
    id: key,
    disabled: !canEdit,
    transition: { duration: 120, easing: 'steps(3, end)' },
  });

  const register = useCallback(
    (el: HTMLTextAreaElement | null) => editor.register(key, el),
    [editor, key],
  );

  function turnInto(next: DocumentBlockType, nextContent = content) {
    editor.update(key, { type: next, content: nextContent });
  }

  function pick(option: BlockTypeOption) {
    if (!slash) return;
    // Drop the "/query" that summoned the menu, keep everything else.
    const end = slash.start + 1 + slash.query.length;
    const rest = content.slice(0, slash.start) + content.slice(end);
    setSlash(null);
    turnInto(option.type, rest);
    editor.focus(key, slash.start);
  }

  function handleChange(event: React.ChangeEvent<HTMLTextAreaElement>) {
    const value = event.target.value;
    const caret = event.target.selectionStart;

    // "# " and "- " at the very start of a line turn the block into that type.
    if (caret === 2 && type !== 'HEADING' && value.startsWith('# ')) {
      turnInto('HEADING', value.slice(2));
      editor.focus(key, 'start');
      return;
    }
    if (caret === 2 && type !== 'BULLET' && /^[-*] /.test(value)) {
      turnInto('BULLET', value.slice(2));
      editor.focus(key, 'start');
      return;
    }

    editor.update(key, { content: value });

    if (slash) {
      const query = value.slice(slash.start + 1, caret);
      const stillOpen =
        caret > slash.start &&
        value[slash.start] === '/' &&
        !/\s/.test(query) &&
        query.length <= 20;
      setSlash(stillOpen ? { ...slash, query, active: 0 } : null);
      return;
    }

    const typedSlash =
      value.length === content.length + 1 &&
      value[caret - 1] === '/' &&
      (caret === 1 || /\s/.test(value[caret - 2] ?? ''));
    if (typedSlash) setSlash({ start: caret - 1, query: '', active: 0 });
  }

  function handleKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.nativeEvent.isComposing) return;
    const el = event.currentTarget;
    const { selectionStart: start, selectionEnd: end, value } = el;
    const collapsed = start === end;

    if (slash) {
      if (event.key === 'Escape') {
        event.preventDefault();
        setSlash(null);
        return;
      }
      if (options.length > 0) {
        if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
          event.preventDefault();
          const step = event.key === 'ArrowDown' ? 1 : -1;
          setSlash({ ...slash, active: (slash.active + step + options.length) % options.length });
          return;
        }
        if (event.key === 'Enter' || event.key === 'Tab') {
          event.preventDefault();
          pick(options[slash.active] ?? options[0]!);
          return;
        }
      }
    }

    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      // Enter on an empty list item ends the list.
      if (type === 'BULLET' && value === '') {
        turnInto('PARAGRAPH');
        editor.focus(key, 'start');
        return;
      }
      editor.update(key, { content: value.slice(0, start) });
      const created = editor.insertAfter(key, {
        type: type === 'BULLET' ? 'BULLET' : 'PARAGRAPH',
        content: value.slice(end),
      });
      editor.focus(created, 'start');
      return;
    }

    if (event.key === 'Backspace' && collapsed && start === 0) {
      // First a heading or list item turns back into text; then it joins the block above.
      if (type !== 'PARAGRAPH') {
        event.preventDefault();
        turnInto('PARAGRAPH');
        editor.focus(key, 'start');
        return;
      }
      if (prevKey) {
        const prev = editor.get(prevKey);
        if (!prev) return;
        event.preventDefault();
        editor.update(prevKey, { content: prev.content + value });
        editor.remove(key);
        editor.focus(prevKey, prev.content.length);
      }
      return;
    }

    if (event.key === 'Delete' && collapsed && start === value.length && nextKey) {
      const next = editor.get(nextKey);
      if (!next) return;
      event.preventDefault();
      editor.update(key, { content: value + next.content });
      editor.remove(nextKey);
      editor.focus(key, value.length);
      return;
    }

    // Up and down walk between blocks once the caret cannot go further in this one.
    if ((event.key === 'ArrowUp' || event.key === 'ArrowDown') && collapsed && !event.shiftKey) {
      const up = event.key === 'ArrowUp';
      const target = up ? (prevKey ?? TITLE_KEY) : nextKey;
      if (!target) return;
      const atEdge = up ? start === 0 : start === value.length;
      if (atEdge) {
        event.preventDefault();
        editor.focus(target, up ? 'end' : 'start');
        return;
      }
      // Otherwise let the caret move; if it could not (first or last line), go on.
      requestAnimationFrame(() => {
        if (el.selectionStart === start) editor.focus(target, up ? 'end' : 'start');
      });
    }
  }

  const style = {
    transform: transform ? `translate3d(0, ${Math.round(transform.y)}px, 0)` : undefined,
    transition,
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={cn(
        'group/block relative -mx-3 rounded-[var(--radius-control)] px-3 py-[3px] transition-colors',
        HINGE,
        canEdit && 'focus-within:bg-brand-50/40 dark:focus-within:bg-transparent',
        type === 'HEADING' && 'mt-5 first:mt-0',
        block.isNew && 'block-enter',
        block.leaving && 'block-exit',
        isDragging && 'z-10 bg-[var(--surface-raised)] shadow-[var(--shadow-soft)]',
      )}
    >
      {canEdit ? (
        <>
          {/* Focus bar: which block the caret is in, in the section's colour. */}
          <span
            aria-hidden
            className={cn(
              'absolute inset-y-1 left-0 w-0.5 rounded-full bg-[var(--section)] opacity-0 transition-opacity group-focus-within/block:opacity-100',
              HINGE,
            )}
          />

          <div
            className={cn(
              'absolute -left-12 top-[3px] hidden items-center gap-0.5 opacity-0 transition-opacity group-focus-within/block:opacity-100 group-hover/block:opacity-100 sm:flex',
              GUTTER_HEIGHT[type],
              HINGE,
              (menuOpen || isDragging) && 'opacity-100',
            )}
          >
            <button
              type="button"
              aria-label="Add a block below"
              onMouseDown={(event) => event.preventDefault()}
              onClick={() =>
                editor.focus(editor.insertAfter(key, { type: 'PARAGRAPH', content: '' }), 'start')
              }
              className={cn(
                'flex size-6 cursor-pointer items-center justify-center rounded-[3px] text-muted transition-colors hover:surface-muted hover:text-[color:var(--text-strong)]',
                HINGE,
              )}
            >
              <Plus className="size-4" aria-hidden />
            </button>

            <Menu open={menuOpen} onOpenChange={setMenuOpen}>
              <MenuTrigger asChild>
                <button
                  type="button"
                  ref={setActivatorNodeRef}
                  {...attributes}
                  {...listeners}
                  aria-label="Drag to move, or click for block options"
                  onPointerDown={(event) => {
                    listeners?.onPointerDown?.(event);
                    // The drag sensor owns the press; the menu opens on click instead.
                    event.preventDefault();
                  }}
                  onClick={() => {
                    if (!editor.recentlyDragged()) setMenuOpen(true);
                  }}
                  className={cn(
                    'flex h-6 w-5 cursor-grab items-center justify-center rounded-[3px] text-muted transition-colors hover:surface-muted hover:text-[color:var(--text-strong)] active:cursor-grabbing',
                    HINGE,
                  )}
                >
                  <GripVertical className="size-4" aria-hidden />
                </button>
              </MenuTrigger>
              <MenuContent
                align="start"
                side="bottom"
                className="w-52"
                onCloseAutoFocus={(event) => event.preventDefault()}
              >
                <MenuLabel>Turn into</MenuLabel>
                {BLOCK_TYPE_OPTIONS.map((option) => {
                  const Icon = option.icon;
                  return (
                    <MenuItem
                      key={option.type}
                      onSelect={() => {
                        turnInto(option.type);
                        editor.focus(key, 'end');
                      }}
                    >
                      <Icon className="size-4" aria-hidden />
                      <span className="flex-1">{option.label}</span>
                      {option.type === type ? <Check className="size-3.5" aria-hidden /> : null}
                    </MenuItem>
                  );
                })}
                <MenuSeparator />
                <MenuItem
                  disabled={!prevKey}
                  onSelect={() => {
                    if (!prevKey) return;
                    const above = editor.blocks.findIndex((b) => b.key === prevKey);
                    editor.move(key, editor.blocks[above - 1]?.key ?? null);
                    editor.focus(key, 'end');
                  }}
                >
                  <ArrowUp className="size-4" aria-hidden />
                  Move up
                </MenuItem>
                <MenuItem
                  disabled={!nextKey}
                  onSelect={() => {
                    if (!nextKey) return;
                    editor.move(key, nextKey);
                    editor.focus(key, 'end');
                  }}
                >
                  <ArrowDown className="size-4" aria-hidden />
                  Move down
                </MenuItem>
                <MenuItem
                  onSelect={() => {
                    const copy = editor.insertAfter(key, { type, content });
                    editor.focus(copy, 'end');
                  }}
                >
                  <Copy className="size-4" aria-hidden />
                  Duplicate
                </MenuItem>
                <MenuSeparator />
                <MenuItem tone="danger" onSelect={() => onDelete(key)}>
                  <Trash2 className="size-4" aria-hidden />
                  Delete
                </MenuItem>
              </MenuContent>
            </Menu>
          </div>
        </>
      ) : null}

      <SlashMenu
        open={slash !== null}
        options={options}
        active={slash?.active ?? 0}
        onPick={pick}
        onHover={(index) =>
          setSlash((current) => (current ? { ...current, active: index } : current))
        }
        onDismiss={() => setSlash(null)}
      >
        <div className="flex items-start">
          {type === 'BULLET' ? (
            // Square marker, centred on the first line of Garamond text.
            <span aria-hidden className="type-read relative w-5 shrink-0 self-stretch">
              <span className="absolute left-0.5 top-[calc(0.775em-3px)] size-1.5 bg-[var(--ink)]" />
            </span>
          ) : null}
          <AutoTextarea
            key={type}
            inputRef={register}
            value={content}
            readOnly={!canEdit}
            aria-label={`${BLOCK_TYPE_OPTIONS.find((o) => o.type === type)?.label ?? 'Text'} block`}
            placeholder={canEdit ? BLOCK_PLACEHOLDER[type] : undefined}
            onChange={canEdit ? handleChange : undefined}
            onKeyDown={canEdit ? handleKeyDown : undefined}
            onBlur={() => {
              setSlash(null);
              if (canEdit) editor.flush(key);
            }}
            className={cn(
              BLOCK_TEXT_CLASSES[type],
              // The hint shows only in the block being written in.
              'placeholder:opacity-0 focus:placeholder:opacity-100',
              // Keyed on type: a type change remounts the text, and the quick
              // fade carries the change of face.
              'animate-in-fade',
            )}
          />
        </div>
      </SlashMenu>
    </div>
  );
});
