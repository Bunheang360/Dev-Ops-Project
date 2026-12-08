import type {
  CreateBlockInput,
  MoveBlockInput,
  UpdateBlockInput,
  UpdateDocumentInput,
} from '@worksync/shared';
import { NotFoundException, type RequestProject } from '@worksync/service-kit';
import type { PrismaClient } from './db';
import { positionBetween } from './position.util';

/**
 * One document per project, plain HEADING/PARAGRAPH/BULLET blocks ordered by a
 * fractional position, so a block can be inserted or moved between any two
 * neighbours without renumbering the rest. The project itself lives in project-service; by the time a method here
 * runs, `requireProject` has already confirmed it exists in the caller's
 * organization.
 */
export class DocumentsService {
  constructor(private readonly prisma: PrismaClient) {}

  /** Get-or-create: a project's document is lazily provisioned on first visit. */
  async get(project: RequestProject) {
    return this.prisma.document.upsert({
      where: { projectId: project.id },
      create: { projectId: project.id },
      update: {},
      include: { blocks: { orderBy: { position: 'asc' } } },
    });
  }

  async update(project: RequestProject, input: UpdateDocumentInput) {
    await this.get(project);
    return this.prisma.document.update({ where: { projectId: project.id }, data: input });
  }

  async createBlock(project: RequestProject, input: CreateBlockInput) {
    const document = await this.get(project);
    const position = this.positionAfter(document.blocks, input.afterBlockId);

    const block = await this.prisma.documentBlock.create({
      data: {
        documentId: document.id,
        type: input.type,
        content: input.content,
        position,
      },
    });
    await this.touch(document.id);
    return block;
  }

  async moveBlock(project: RequestProject, blockId: string, input: MoveBlockInput) {
    const document = await this.get(project);
    if (!document.blocks.some((block) => block.id === blockId)) throw blockNotFound();

    // Place it among the other blocks, as if it had been lifted out first.
    const others = document.blocks.filter((block) => block.id !== blockId);
    const position = this.positionAfter(others, input.afterBlockId);

    const block = await this.prisma.documentBlock.update({
      where: { id: blockId },
      data: { position },
    });
    await this.touch(document.id);
    return block;
  }

  async updateBlock(project: RequestProject, blockId: string, input: UpdateBlockInput) {
    const documentId = await this.documentIdFor(project);
    const result = await this.prisma.documentBlock.updateMany({
      where: { id: blockId, documentId },
      data: input,
    });

    if (result.count === 0) throw blockNotFound();

    await this.touch(documentId);
    return this.prisma.documentBlock.findUniqueOrThrow({ where: { id: blockId } });
  }

  async removeBlock(project: RequestProject, blockId: string) {
    const documentId = await this.documentIdFor(project);
    const result = await this.prisma.documentBlock.deleteMany({
      where: { id: blockId, documentId },
    });

    if (result.count === 0) throw blockNotFound();

    await this.touch(documentId);
  }

  /**
   * Position for a block placed directly below `afterBlockId` (`null`: at the
   * top; `undefined`: at the end). `blocks` must be sorted by position.
   */
  private positionAfter(
    blocks: { id: string; position: number }[],
    afterBlockId: string | null | undefined,
  ): number {
    if (afterBlockId === undefined) return positionBetween(blocks.at(-1)?.position ?? null, null);
    if (afterBlockId === null) return positionBetween(null, blocks[0]?.position ?? null);

    const index = blocks.findIndex((block) => block.id === afterBlockId);
    if (index === -1) throw blockNotFound();
    return positionBetween(blocks[index]!.position, blocks[index + 1]?.position ?? null);
  }

  /** Block edits count as edits to the document: keep its "last edited" honest. */
  private async touch(documentId: string) {
    await this.prisma.document.update({
      where: { id: documentId },
      data: { updatedAt: new Date() },
    });
  }

  private async documentIdFor(project: RequestProject): Promise<string> {
    const document = await this.prisma.document.findUnique({
      where: { projectId: project.id },
      select: { id: true },
    });
    if (!document) {
      throw new NotFoundException({
        error: 'DOCUMENT_NOT_FOUND',
        message: 'This project has no document yet.',
      });
    }
    return document.id;
  }

  /** project-service deleted the project — drop its document (blocks cascade). */
  async removeForProject(projectId: string): Promise<{ deleted: number }> {
    const { count } = await this.prisma.document.deleteMany({ where: { projectId } });
    return { deleted: count };
  }
}

function blockNotFound() {
  return new NotFoundException({
    error: 'BLOCK_NOT_FOUND',
    message: 'That block no longer exists.',
  });
}
