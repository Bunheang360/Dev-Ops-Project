import { z } from 'zod';

export const DOCUMENT_BLOCK_TYPES = ['HEADING', 'PARAGRAPH', 'BULLET'] as const;

const blockFields = z.object({
  type: z.enum(DOCUMENT_BLOCK_TYPES).default('PARAGRAPH'),
  content: z.string().max(10000).default(''),
});

/**
 * `afterBlockId` places the new block directly below that block; `null` puts it
 * at the top; leaving it out appends to the end.
 */
export const createBlockSchema = blockFields.extend({
  afterBlockId: z.string().uuid().nullable().optional(),
});

export const updateBlockSchema = blockFields.partial();

/** Move a block directly below `afterBlockId`, or to the top when it is `null`. */
export const moveBlockSchema = z.object({
  afterBlockId: z.string().uuid().nullable(),
});

export const updateDocumentSchema = z.object({
  title: z.string().trim().min(1, 'Give this document a title').max(120),
});

export type DocumentBlockType = (typeof DOCUMENT_BLOCK_TYPES)[number];
export type CreateBlockInput = z.infer<typeof createBlockSchema>;
export type UpdateBlockInput = z.infer<typeof updateBlockSchema>;
export type MoveBlockInput = z.infer<typeof moveBlockSchema>;
export type UpdateDocumentInput = z.infer<typeof updateDocumentSchema>;
