import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { toast } from 'sonner';
import type { DocumentBlockType } from '@worksync/shared';
import type { ProjectDocument } from '@/lib/types';
import { documentApi } from '../hooks/use-document';

export interface EditorBlock {
  /** Stable client key. Equals the server id for blocks loaded from the server. */
  key: string;
  type: DocumentBlockType;
  content: string;
  /** Inserted during this visit: plays the enter animation once. */
  isNew?: boolean;
  /** On its way out: plays the exit animation, then leaves the list. */
  leaving?: boolean;
}

export type Caret = 'start' | 'end' | number;

/** Key the title registers its input under, so blocks can move focus up to it. */
export const TITLE_KEY = '__title';

const SAVE_DELAY = 600;
const EXIT_MS = 90;

/**
 * The document editor's state and its sync with the server.
 *
 * Every edit lands in local state at once, so typing, splitting and deleting
 * never wait on the network. Writes go out behind it through one queue, in the
 * order they were made: a block typed into before its create call returns gets
 * its id first and its content after, and a move never races the insert it
 * depends on. Content is saved after a short pause in typing, or on blur.
 *
 * If a write fails, the editor reloads the document from the server rather
 * than guess which of its local changes survived.
 */
export function useDocEditor(options: {
  orgSlug: string;
  projectId: string;
  doc: ProjectDocument | undefined;
  refetch: () => Promise<{ data?: ProjectDocument }>;
}) {
  const { orgSlug, projectId, doc, refetch } = options;
  const apiRef = useRef(documentApi(orgSlug, projectId));
  apiRef.current = documentApi(orgSlug, projectId);

  const [blocks, setBlocksState] = useState<EditorBlock[]>([]);
  const blocksRef = useRef<EditorBlock[]>([]);
  const setBlocks = useCallback((update: (current: EditorBlock[]) => EditorBlock[]) => {
    blocksRef.current = update(blocksRef.current);
    setBlocksState(blocksRef.current);
  }, []);

  const [title, setTitle] = useState('');
  const savedTitle = useRef('');

  /** Client key → server id, filled in as create calls return. */
  const ids = useRef(new Map<string, string>());
  /** What the server holds per block, so an unchanged block is never re-sent. */
  const saved = useRef(new Map<string, { type: DocumentBlockType; content: string }>());
  const timers = useRef(new Map<string, ReturnType<typeof setTimeout>>());
  const queue = useRef<Promise<unknown>>(Promise.resolve());

  const [pending, setPending] = useState(0);
  const [failed, setFailed] = useState(false);
  const [savedAt, setSavedAt] = useState<Date | null>(null);
  const [editedAt, setEditedAt] = useState<Date | null>(null);
  const loadedId = useRef<string | null>(null);
  const [ready, setReady] = useState(false);

  const load = useCallback((source: ProjectDocument) => {
    timers.current.forEach(clearTimeout);
    timers.current.clear();
    ids.current = new Map(source.blocks.map((block) => [block.id, block.id]));
    saved.current = new Map(
      source.blocks.map((block) => [block.id, { type: block.type, content: block.content }]),
    );
    blocksRef.current = source.blocks.map((block) => ({
      key: block.id,
      type: block.type,
      content: block.content,
    }));
    setBlocksState(blocksRef.current);
    setTitle(source.title);
    savedTitle.current = source.title;
    setEditedAt(new Date(source.updatedAt));
    loadedId.current = source.id;
    setReady(true);
  }, []);

  useEffect(() => {
    if (doc && loadedId.current !== doc.id) load(doc);
  }, [doc, load]);

  const resync = useCallback(async () => {
    const { data } = await refetch();
    if (data) load(data);
    setFailed(false);
  }, [refetch, load]);

  /** Run a write after every write before it. One failure reloads the document. */
  const enqueue = useCallback(
    (write: () => Promise<unknown>) => {
      setPending((count) => count + 1);
      queue.current = queue.current
        .then(write)
        .then(
          () => {
            setSavedAt(new Date());
            setEditedAt(new Date());
          },
          () => {
            setFailed(true);
            toast.error('Some changes did not save. Reloading the latest version.', {
              id: 'doc-save-failed',
            });
            void resync();
          },
        )
        .finally(() => setPending((count) => count - 1));
    },
    [resync],
  );

  const serverId = (key: string) => {
    const id = ids.current.get(key);
    if (!id) throw new Error(`Block ${key} was never created`);
    return id;
  };

  const get = useCallback((key: string) => blocksRef.current.find((b) => b.key === key), []);

  /** Send a block's current type and content, if they differ from the server's. */
  const flush = useCallback(
    (key: string) => {
      const timer = timers.current.get(key);
      if (timer) clearTimeout(timer);
      timers.current.delete(key);

      enqueue(async () => {
        const block = blocksRef.current.find((b) => b.key === key);
        const last = saved.current.get(key);
        if (!block || block.leaving || !ids.current.has(key)) return;
        if (last && last.type === block.type && last.content === block.content) return;

        await apiRef.current.updateBlock(serverId(key), {
          type: block.type,
          content: block.content,
        });
        saved.current.set(key, { type: block.type, content: block.content });
      });
    },
    [enqueue],
  );

  const update = useCallback(
    (key: string, patch: Partial<Pick<EditorBlock, 'type' | 'content'>>) => {
      setBlocks((current) => current.map((b) => (b.key === key ? { ...b, ...patch } : b)));
      if (patch.type !== undefined) {
        flush(key);
        return;
      }
      const timer = timers.current.get(key);
      if (timer) clearTimeout(timer);
      timers.current.set(
        key,
        setTimeout(() => flush(key), SAVE_DELAY),
      );
    },
    [setBlocks, flush],
  );

  /** Insert below `afterKey` (`null`: at the top). Returns the new block's key. */
  const insertAfter = useCallback(
    (afterKey: string | null, init: Pick<EditorBlock, 'type' | 'content'>) => {
      const key = crypto.randomUUID();
      setBlocks((current) => {
        const index = afterKey === null ? -1 : current.findIndex((b) => b.key === afterKey);
        const at = afterKey !== null && index === -1 ? current.length : index + 1;
        const next = [...current];
        next.splice(at, 0, { key, ...init, isNew: true });
        return next;
      });

      enqueue(async () => {
        // Sent with whatever was typed into it while the call was queued.
        const block = blocksRef.current.find((b) => b.key === key) ?? { key, ...init };
        const created = await apiRef.current.createBlock({
          type: block.type,
          content: block.content,
          afterBlockId: afterKey === null ? null : serverId(afterKey),
        });
        ids.current.set(key, created.id);
        saved.current.set(key, { type: created.type, content: created.content });
      });
      return key;
    },
    [setBlocks, enqueue],
  );

  const remove = useCallback(
    (key: string) => {
      const timer = timers.current.get(key);
      if (timer) clearTimeout(timer);
      timers.current.delete(key);

      setBlocks((current) => current.map((b) => (b.key === key ? { ...b, leaving: true } : b)));
      setTimeout(() => setBlocks((current) => current.filter((b) => b.key !== key)), EXIT_MS);

      enqueue(async () => {
        await apiRef.current.deleteBlock(serverId(key));
        ids.current.delete(key);
        saved.current.delete(key);
      });
    },
    [setBlocks, enqueue],
  );

  /** Place `key` directly below `afterKey` (`null`: at the top). */
  const move = useCallback(
    (key: string, afterKey: string | null) => {
      setBlocks((current) => {
        const moving = current.find((b) => b.key === key);
        if (!moving) return current;
        const rest = current.filter((b) => b.key !== key);
        const at = afterKey === null ? 0 : rest.findIndex((b) => b.key === afterKey) + 1;
        rest.splice(at, 0, moving);
        return rest;
      });

      enqueue(() =>
        apiRef.current.moveBlock(serverId(key), {
          afterBlockId: afterKey === null ? null : serverId(afterKey),
        }),
      );
    },
    [setBlocks, enqueue],
  );

  const saveTitle = useCallback(
    (value: string) => {
      const next = value.trim();
      if (!next) {
        // A document always has a title: an emptied one falls back.
        setTitle(savedTitle.current);
        return;
      }
      setTitle(next);
      if (next === savedTitle.current) return;
      savedTitle.current = next;
      enqueue(() => apiRef.current.updateTitle({ title: next }));
    },
    [enqueue],
  );

  // Leaving the page sends whatever is still waiting on the typing pause.
  useEffect(
    () => () => {
      for (const key of [...timers.current.keys()]) flush(key);
    },
    [flush],
  );

  // ---- Focus ---------------------------------------------------------------

  const inputs = useRef(new Map<string, HTMLTextAreaElement>());
  const pendingFocus = useRef<{ key: string; caret: Caret } | null>(null);
  const [, setFocusTick] = useState(0);

  const register = useCallback((key: string, el: HTMLTextAreaElement | null) => {
    if (el) inputs.current.set(key, el);
    else inputs.current.delete(key);
  }, []);

  /** Focus a block (or the title) once it is on the page, with the caret placed. */
  const focus = useCallback((key: string, caret: Caret = 'end') => {
    pendingFocus.current = { key, caret };
    setFocusTick((tick) => tick + 1);
  }, []);

  useLayoutEffect(() => {
    const target = pendingFocus.current;
    if (!target) return;
    const el = inputs.current.get(target.key);
    if (!el) return;
    pendingFocus.current = null;
    el.focus();
    const at =
      target.caret === 'start'
        ? 0
        : target.caret === 'end'
          ? el.value.length
          : Math.min(target.caret, el.value.length);
    el.setSelectionRange(at, at);
  });

  // ---- Drag bookkeeping ------------------------------------------------------

  const dragEndedAt = useRef(0);
  const markDragEnded = useCallback(() => {
    dragEndedAt.current = Date.now();
  }, []);
  /** A drag ends with a click on the handle; that click must not open its menu. */
  const recentlyDragged = useCallback(() => Date.now() - dragEndedAt.current < 250, []);

  const status = useMemo(
    () => ({
      saving: pending > 0,
      failed,
      justSaved: savedAt !== null && pending === 0,
      savedAt,
      editedAt,
    }),
    [pending, failed, savedAt, editedAt],
  );

  return {
    ready,
    blocks,
    title,
    setTitle,
    saveTitle,
    get,
    update,
    flush,
    insertAfter,
    remove,
    move,
    register,
    focus,
    markDragEnded,
    recentlyDragged,
    status,
  };
}

export type DocEditor = ReturnType<typeof useDocEditor>;
