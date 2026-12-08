import { Logger, type InternalClient, type RequestUser } from '@worksync/service-kit';
import type { PrismaClient } from './db';
import type { Directory } from './directory';

export interface TaskEvent {
  organizationId: string;
  projectId: string;
  taskId: string;
  actor: RequestUser;
  type: 'TASK_ASSIGNED' | 'COMMENT_ADDED';
  /**
   * Who to tell. Omitted → every current assignee of the task. A comment also
   * tells the task's creator.
   */
  memberIds?: string[];
}

/**
 * Builds the payload notification-service needs and sends it.
 *
 * Resolving recipients happens here, because this service knows who is assigned
 * to a task; organization-service turns member ids into user ids. The display
 * fields (actor name, project name, task title) are included so
 * notification-service can store a snapshot and never call back.
 *
 * Callers fire-and-forget (`void notifier.taskEvent(...)`): a notification
 * failure must never fail the task change the user just made.
 */
export class Notifier {
  private readonly logger = new Logger('Notifier');

  constructor(
    private readonly prisma: PrismaClient,
    private readonly directory: Directory,
    private readonly notifications: InternalClient,
  ) {}

  async taskEvent(event: TaskEvent): Promise<void> {
    try {
      const task = await this.prisma.task.findUnique({
        where: { id: event.taskId },
        select: {
          id: true,
          key: true,
          title: true,
          createdById: true,
          project: { select: { id: true, name: true } },
        },
      });
      if (!task) return;

      const memberIds =
        event.memberIds ??
        (
          await this.prisma.taskAssignee.findMany({
            where: { taskId: event.taskId },
            select: { memberId: true },
          })
        ).map((row) => row.memberId);
      const members =
        memberIds.length > 0
          ? await this.directory.members(event.organizationId, memberIds)
          : new Map<string, { userId: string }>();

      const userIds = [...members.values()].map((member) => member.userId);
      // A comment also reaches whoever created the task, assigned or not: the
      // person who asked for the work wants to hear when someone talks about it.
      // createdById is already a user id, so it skips the member lookup.
      if (event.type === 'COMMENT_ADDED') userIds.push(task.createdById);

      const recipientIds = [...new Set(userIds)].filter((userId) => userId !== event.actor.id);
      if (recipientIds.length === 0) return;

      const actors = await this.directory.users([event.actor.id]);

      await this.notifications.post('/internal/notifications', {
        organizationId: event.organizationId,
        projectId: event.projectId,
        taskId: event.taskId,
        type: event.type,
        recipientIds,
        actor: {
          id: event.actor.id,
          name: event.actor.name,
          avatarUrl: actors.get(event.actor.id)?.avatarUrl ?? null,
        },
        project: task.project,
        task: { id: task.id, key: task.key, title: task.title },
      });
    } catch (error) {
      this.logger.error(
        `Could not send ${event.type} notification for task ${event.taskId}: ${(error as Error).message}`,
      );
    }
  }
}
