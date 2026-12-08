import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { toast } from 'sonner';
import {
  closestCenter,
  DndContext,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
} from '@dnd-kit/core';
import { arrayMove, SortableContext, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { hasRole } from '@worksync/shared';
import { Card, Skeleton } from '@/components/ui/primitives';
import { QueryError } from '@/components/query-error';
import { SaveStatus } from '@/components/ui/save-status';
import { relativeTime } from '@/lib/format';
import { useAuth } from '@/stores/auth';
import { ProjectViewSwitch } from './components/project-view-switch';
import { AutoTextarea } from './doc/auto-textarea';
import { DocBlock } from './doc/doc-block';
import { TITLE_KEY, useDocEditor } from './doc/use-doc-editor';
import { useDocument } from './hooks/use-document';
import { useProjects } from './hooks/use-projects';
import { ProjectKey } from './components/project-key';

/** The paper fills the view, so a short doc still reads as a page. */
const PAPER =
  'leaf mx-auto flex w-full max-w-3xl min-h-[calc(100dvh-var(--header-height)-7.5rem)] flex-col px-6 pb-10 pt-10 sm:px-16 sm:pt-14';

/**
 * A project's document: a title and a column of text blocks — paragraphs,
 * headings and bullet items — written straight onto the page. Enter starts a
 * new block, Backspace at the start joins it to the one above, `/` picks a
 * block type, and the handle beside each block drags it or opens its menu.
 * Everything saves as you go.
 */
export function DocPage() {
  const { projectId } = useParams<{ projectId: string }>();
  const { organizations, activeOrgSlug } = useAuth();
  const org = organizations.find((o) => o.slug === activeOrgSlug) ?? organizations[0];
  const canEdit = org ? hasRole(org.role, 'MEMBER') : false;

  const { data: doc, isError, error, refetch, isRefetching } = useDocument(org?.slug, projectId);
  const { data: projects } = useProjects(org?.slug);
  const project = projects?.find((p) => p.id === projectId);

  if (!org || !projectId) return null;

  return (
    <div className="mx-auto w-full max-w-3xl">
      <header className="mb-3 flex items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-2">
          {project ? (
            <>
              <ProjectKey value={project.key} />
              <Link
                to={`/projects/${projectId}`}
                className="truncate text-sm font-semibold hover:underline"
              >
                {project.name}
              </Link>
            </>
          ) : (
            <Skeleton className="h-5 w-40" />
          )}
        </div>
        <ProjectViewSwitch projectId={projectId} />
      </header>

      {isError ? (
        <Card className="mx-auto max-w-lg">
          <QueryError
            error={error}
            onRetry={() => void refetch()}
            retrying={isRefetching}
            title="Couldn't load this document"
          />
        </Card>
      ) : (
        <DocEditorView
          key={projectId}
          orgSlug={org.slug}
          projectId={projectId}
          canEdit={canEdit}
          doc={doc}
          refetch={refetch}
        />
      )}
    </div>
  );
}

function DocEditorView({
  orgSlug,
  projectId,
  canEdit,
  doc,
  refetch,
}: {
  orgSlug: string;
  projectId: string;
  canEdit: boolean;
  doc: Parameters<typeof useDocEditor>[0]['doc'];
  refetch: Parameters<typeof useDocEditor>[0]['refetch'];
}) {
  const editor = useDocEditor({ orgSlug, projectId, doc, refetch });
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 4 } }));
  const registerTitle = useCallback(
    (el: HTMLTextAreaElement | null) => editor.register(TITLE_KEY, el),
    [editor],
  );

  // Blocks still animating out are skipped when deciding who is above or below.
  const live = editor.blocks.filter((b) => !b.leaving);

  const handleDelete = useCallback(
    (key: string) => {
      const index = live.findIndex((b) => b.key === key);
      const snapshot = live[index];
      if (!snapshot) return;
      const above = live[index - 1]?.key ?? null;

      editor.remove(key);
      if (above) editor.focus(above, 'end');

      // Undo rather than a confirmation: a block is a sentence or two, and
      // stopping to confirm every deletion while writing is worse than the
      // occasional mistake. Undo puts it back where it was.
      toast('Block deleted', {
        action: {
          label: 'Undo',
          onClick: () => {
            const stillThere = above && editor.get(above) && !editor.get(above)?.leaving;
            const restored = editor.insertAfter(stillThere ? above : null, {
              type: snapshot.type,
              content: snapshot.content,
            });
            editor.focus(restored, 'end');
          },
        },
      });
    },
    [editor, live],
  );

  function handleDragEnd({ active, over }: DragEndEvent) {
    editor.markDragEnded();
    if (!over || active.id === over.id) return;
    const from = live.findIndex((b) => b.key === active.id);
    const to = live.findIndex((b) => b.key === over.id);
    if (from === -1 || to === -1) return;
    const reordered = arrayMove(live, from, to);
    editor.move(String(active.id), reordered[to - 1]?.key ?? null);
  }

  /** A click on the empty page below the last block continues the document. */
  function continueWriting() {
    if (!canEdit) return;
    const last = live.at(-1);
    if (last && last.type === 'PARAGRAPH' && last.content === '') {
      editor.focus(last.key, 'end');
      return;
    }
    editor.focus(
      editor.insertAfter(last?.key ?? null, { type: 'PARAGRAPH', content: '' }),
      'start',
    );
  }

  if (!editor.ready) {
    return (
      <div className={PAPER} aria-busy>
        <Skeleton className="h-11 w-2/3" />
        <Skeleton className="mt-3 h-3.5 w-36" />
        <div className="mt-10 space-y-3">
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-4 w-11/12" />
          <Skeleton className="h-4 w-3/4" />
        </div>
      </div>
    );
  }

  return (
    <article className={PAPER}>
      <AutoTextarea
        inputRef={registerTitle}
        value={editor.title}
        aria-label="Document title"
        placeholder="Untitled"
        readOnly={!canEdit}
        maxLength={120}
        onChange={(event) => editor.setTitle(event.target.value.replace(/\n/g, ' '))}
        onBlur={(event) => canEdit && editor.saveTitle(event.target.value)}
        onKeyDown={(event) => {
          const el = event.currentTarget;
          const atEnd = el.selectionStart === el.value.length;
          if (event.key === 'Enter' || (event.key === 'ArrowDown' && atEnd)) {
            event.preventDefault();
            editor.saveTitle(el.value);
            const first = live[0];
            if (first) editor.focus(first.key, 'start');
            else if (canEdit)
              editor.focus(editor.insertAfter(null, { type: 'PARAGRAPH', content: '' }), 'start');
          }
        }}
        className="type-title text-[40px] sm:text-[44px]"
      />

      <DocMeta status={editor.status} canEdit={canEdit} />

      <div className="mt-8">
        <DndContext
          sensors={sensors}
          collisionDetection={closestCenter}
          onDragEnd={handleDragEnd}
          onDragCancel={editor.markDragEnded}
        >
          <SortableContext
            items={editor.blocks.map((b) => b.key)}
            strategy={verticalListSortingStrategy}
          >
            {editor.blocks.map((block) => {
              const index = live.indexOf(block);
              return (
                <DocBlock
                  key={block.key}
                  block={block}
                  prevKey={index > 0 ? live[index - 1]!.key : null}
                  nextKey={index >= 0 ? (live[index + 1]?.key ?? null) : null}
                  canEdit={canEdit}
                  editor={editor}
                  onDelete={handleDelete}
                />
              );
            })}
          </SortableContext>
        </DndContext>

        {live.length === 0 && !canEdit ? (
          <p className="type-read text-muted">Nothing written here yet.</p>
        ) : null}
      </div>

      {canEdit ? (
        <div
          aria-hidden
          onMouseDown={(event) => {
            event.preventDefault();
            continueWriting();
          }}
          className="min-h-24 flex-1 cursor-text"
        />
      ) : null}
    </article>
  );
}

/** "Edited 3 minutes ago", and while writing, the save state beside it. */
function DocMeta({
  status,
  canEdit,
}: {
  status: ReturnType<typeof useDocEditor>['status'];
  canEdit: boolean;
}) {
  // Re-render each half minute so the relative time stays true.
  const [, tick] = useState(0);
  useEffect(() => {
    const id = setInterval(() => tick((n) => n + 1), 30_000);
    return () => clearInterval(id);
  }, []);

  // "Saved" is news for a moment, then the edit time says it.
  const [showSaved, setShowSaved] = useState(false);
  useEffect(() => {
    if (!status.savedAt) return;
    setShowSaved(true);
    const id = setTimeout(() => setShowSaved(false), 2000);
    return () => clearTimeout(id);
  }, [status.savedAt]);

  const showStatus = canEdit && (status.saving || status.failed || showSaved);

  return (
    <div className="mt-3 flex h-5 items-center gap-2 text-[12px] text-muted">
      {status.editedAt ? (
        <span className="type-data">Edited {relativeTime(status.editedAt)}</span>
      ) : null}
      {showStatus ? (
        <>
          <span aria-hidden>·</span>
          <SaveStatus pending={status.saving} error={status.failed} className="animate-in-fade" />
        </>
      ) : null}
    </div>
  );
}
