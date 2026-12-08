import { useQuery } from '@tanstack/react-query';
import type {
  CreateBlockInput,
  MoveBlockInput,
  UpdateBlockInput,
  UpdateDocumentInput,
} from '@worksync/shared';
import { api } from '@/lib/api';
import type { DocumentBlock, ProjectDocument } from '@/lib/types';

export function documentKey(orgSlug: string | undefined, projectId: string | undefined) {
  return ['document', orgSlug, projectId] as const;
}

export function useDocument(orgSlug: string | undefined, projectId: string | undefined) {
  return useQuery<ProjectDocument>({
    queryKey: documentKey(orgSlug, projectId),
    queryFn: () =>
      api.get<ProjectDocument>(`/organizations/${orgSlug}/projects/${projectId}/document`),
    enabled: Boolean(orgSlug) && Boolean(projectId),
  });
}

/**
 * The document's write calls, unwrapped. The editor applies every change to its
 * own state first and sends these in order behind it, so they are plain
 * functions rather than mutations with their own cache updates.
 */
export function documentApi(orgSlug: string, projectId: string) {
  const base = `/organizations/${orgSlug}/projects/${projectId}/document`;
  return {
    updateTitle: (input: UpdateDocumentInput) => api.patch<ProjectDocument>(base, input),
    createBlock: (input: CreateBlockInput) => api.post<DocumentBlock>(`${base}/blocks`, input),
    updateBlock: (blockId: string, input: UpdateBlockInput) =>
      api.patch<DocumentBlock>(`${base}/blocks/${blockId}`, input),
    moveBlock: (blockId: string, input: MoveBlockInput) =>
      api.patch<DocumentBlock>(`${base}/blocks/${blockId}/move`, input),
    deleteBlock: (blockId: string) => api.delete(`${base}/blocks/${blockId}`),
  };
}
