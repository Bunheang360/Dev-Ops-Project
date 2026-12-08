import { Heading1, List, Pilcrow, type LucideIcon } from 'lucide-react';
import type { DocumentBlockType } from '@worksync/shared';

export interface BlockTypeOption {
  type: DocumentBlockType;
  label: string;
  hint: string;
  icon: LucideIcon;
  /** Extra words the `/` filter matches. */
  keywords: string;
}

export const BLOCK_TYPE_OPTIONS: BlockTypeOption[] = [
  {
    type: 'PARAGRAPH',
    label: 'Text',
    hint: 'Plain writing',
    icon: Pilcrow,
    keywords: 'text paragraph plain body',
  },
  {
    type: 'HEADING',
    label: 'Heading',
    hint: 'Section title — or type # and a space',
    icon: Heading1,
    keywords: 'heading title section h1',
  },
  {
    type: 'BULLET',
    label: 'Bullet list',
    hint: 'A simple list — or type - and a space',
    icon: List,
    keywords: 'bullet list unordered ul point',
  },
];

export function filterBlockTypes(query: string): BlockTypeOption[] {
  const q = query.trim().toLowerCase();
  if (!q) return BLOCK_TYPE_OPTIONS;
  return BLOCK_TYPE_OPTIONS.filter(
    (option) => option.label.toLowerCase().includes(q) || option.keywords.includes(q),
  );
}

/** Per-type text style. Headings are sentence case: they are content, not labels. */
export const BLOCK_TEXT_CLASSES: Record<DocumentBlockType, string> = {
  HEADING: 'type-doc-heading',
  PARAGRAPH: 'type-read',
  BULLET: 'type-read',
};

export const BLOCK_PLACEHOLDER: Record<DocumentBlockType, string> = {
  HEADING: 'Heading',
  PARAGRAPH: "Type '/' for commands",
  BULLET: 'List item',
};
