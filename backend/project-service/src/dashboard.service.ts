import type { RequestMembership } from '@worksync/service-kit';
import type { PrismaClient } from './db';
import type { Directory } from './directory';

const RECENT_PROJECTS = 5;
const MY_TASKS = 12;
const UNASSIGNED_URGENT = 5;
const PAST_DUE_PROJECTS = 5;
const OVERDUE_PROJECTS = 5;
const RECENT_ACTIVITY = 8;

const DAY = 24 * 60 * 60 * 1000;

export interface DashboardWindows {
  /** Start of the caller's local day. Due before this = overdue. */
  today: Date;
  /** End of the seventh day ahead: due before this (and not overdue) = due this week. */
  weekAhead: Date;
  /** Rolling 7-day window ending now, and the 7 days before it. */
  weekAgo: Date;
  twoWeeksAgo: Date;
}

/**
 * Date boundaries for one dashboard read. `today` is the caller's local midnight
 * as an instant; without one, UTC midnight stands in. "This week" matches the
 * client's `formatDueDate`: today through seven days out, counted in days.
 */
export function dashboardWindows(
  today: string | undefined,
  now: Date = new Date(),
): DashboardWindows {
  const parsed = today ? new Date(today) : null;
  const start =
    parsed && !Number.isNaN(parsed.getTime())
      ? parsed
      : new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));

  return {
    today: start,
    weekAhead: new Date(start.getTime() + 8 * DAY),
    weekAgo: new Date(now.getTime() - 7 * DAY),
    twoWeeksAgo: new Date(now.getTime() - 14 * DAY),
  };
}

const TASK_ROW = {
  id: true,
  key: true,
  title: true,
  priority: true,
  dueDate: true,
  project: { select: { id: true, name: true } },
  column: { select: { name: true } },
} as const;

type TaskRow = {
  id: string;
  key: string;
  title: string;
  priority: string;
  dueDate: Date | null;
  project: { id: string; name: string };
  column: { name: string };
};

function toDashboardTask(task: TaskRow) {
  return {
    id: task.id,
    key: task.key,
    title: task.title,
    priority: task.priority,
    dueDate: task.dueDate,
    projectId: task.project.id,
    projectName: task.project.name,
    columnName: task.column.name,
  };
}

/** `toColumn` from a MOVED activity's metadata, when it is there and a string. */
function toColumnOf(metadata: unknown): string | null {
  if (metadata && typeof metadata === 'object' && 'toColumn' in metadata) {
    const value = (metadata as { toColumn: unknown }).toColumn;
    return typeof value === 'string' ? value : null;
  }
  return null;
}

/**
 * The signed-in landing screen for one workspace. Lives here rather than in
 * organization-service because nearly everything it shows is project data.
 *
 * "Overdue" and "done" only mean something on a board that has declared a
 * terminal column, so both are counted only in projects that have one;
 * `tracksCompletion` tells the client whether any project does.
 */
export class DashboardService {
  constructor(
    private readonly prisma: PrismaClient,
    private readonly directory: Directory,
  ) {}

  async get(membership: RequestMembership, userId: string, today?: string) {
    const organizationId = membership.organizationId;
    const w = dashboardWindows(today);

    const inOrg = { project: { organizationId } };
    const open = { column: { isTerminal: false } };
    // Projects that say what "finished" means, and are still being worked.
    const tracked = {
      project: {
        organizationId,
        status: { not: 'ARCHIVED' as const },
        columns: { some: { isTerminal: true } },
      },
    };
    const mine = { assignees: { some: { memberId: membership.memberId } } };
    const overdueWhere = { ...tracked, ...open, dueDate: { lt: w.today } };
    const unassignedUrgentWhere = {
      ...inOrg,
      ...open,
      assignees: { none: {} },
      priority: { in: ['HIGH' as const, 'URGENT' as const] },
    };
    const completedIn = (from: Date, to?: Date) =>
      this.prisma.taskActivity.findMany({
        where: {
          type: 'MOVED',
          task: inOrg,
          createdAt: { gte: from, ...(to ? { lt: to } : {}) },
          metadata: { path: ['toTerminal'], equals: true },
        },
        distinct: ['taskId'],
        select: { taskId: true },
      });

    const [
      projectCount,
      taskCount,
      terminalColumnCount,
      myOpen,
      myOverdue,
      myDueThisWeek,
      myTasks,
      overdue,
      overdueByProject,
      completedThisWeek,
      completedLastWeek,
      createdThisWeek,
      createdLastWeek,
      unassignedUrgent,
      unassignedUrgentCount,
      projectsPastDue,
      recentProjects,
      recentActivity,
    ] = await Promise.all([
      this.prisma.project.count({ where: { organizationId } }),
      this.prisma.task.count({ where: inOrg }),
      this.prisma.column.count({ where: { isTerminal: true, ...inOrg } }),
      this.prisma.task.count({ where: { ...inOrg, ...open, ...mine } }),
      // Same filter as the list below, so the count and the "Overdue" group agree.
      this.prisma.task.count({ where: { ...inOrg, ...open, ...mine, dueDate: { lt: w.today } } }),
      this.prisma.task.count({
        where: { ...inOrg, ...open, ...mine, dueDate: { gte: w.today, lt: w.weekAhead } },
      }),
      // Assignment is keyed by member id — the caller's comes from the membership check.
      this.prisma.task.findMany({
        where: { ...inOrg, ...open, ...mine },
        orderBy: [{ dueDate: { sort: 'asc', nulls: 'last' } }, { updatedAt: 'desc' }],
        take: MY_TASKS,
        select: TASK_ROW,
      }),
      this.prisma.task.count({ where: overdueWhere }),
      this.prisma.task.groupBy({
        by: ['projectId'],
        where: overdueWhere,
        _count: { _all: true },
      }),
      completedIn(w.weekAgo),
      completedIn(w.twoWeeksAgo, w.weekAgo),
      this.prisma.task.count({ where: { ...inOrg, createdAt: { gte: w.weekAgo } } }),
      this.prisma.task.count({
        where: { ...inOrg, createdAt: { gte: w.twoWeeksAgo, lt: w.weekAgo } },
      }),
      this.prisma.task.findMany({
        where: unassignedUrgentWhere,
        orderBy: [{ priority: 'desc' }, { dueDate: { sort: 'asc', nulls: 'last' } }],
        take: UNASSIGNED_URGENT,
        select: TASK_ROW,
      }),
      this.prisma.task.count({ where: unassignedUrgentWhere }),
      this.prisma.project.findMany({
        where: {
          organizationId,
          dueDate: { lt: w.today },
          status: { notIn: ['COMPLETED', 'ARCHIVED'] },
        },
        orderBy: { dueDate: 'asc' },
        take: PAST_DUE_PROJECTS,
        select: { id: true, key: true, name: true, dueDate: true },
      }),
      this.prisma.project.findMany({
        where: { organizationId, status: { not: 'ARCHIVED' } },
        orderBy: { updatedAt: 'desc' },
        take: RECENT_PROJECTS,
        select: {
          id: true,
          key: true,
          name: true,
          status: true,
          updatedAt: true,
          dueDate: true,
          columns: { where: { isTerminal: true }, select: { id: true } },
        },
      }),
      // Your own changes are not news to you.
      this.prisma.taskActivity.findMany({
        where: { task: inOrg, actorId: { not: userId } },
        orderBy: { createdAt: 'desc' },
        take: RECENT_ACTIVITY,
        select: {
          id: true,
          type: true,
          createdAt: true,
          actorId: true,
          metadata: true,
          task: {
            select: { id: true, key: true, title: true, project: { select: { id: true } } },
          },
        },
      }),
    ]);

    // Second round: names for the overdue projects, per-column task counts for
    // the project index, and the people behind the activity.
    const overdueTop = [...overdueByProject]
      .sort((a, b) => b._count._all - a._count._all)
      .slice(0, OVERDUE_PROJECTS);
    const recentIds = recentProjects.map((project) => project.id);

    const [overdueProjects, columnCounts, recentOverdue, actors] = await Promise.all([
      overdueTop.length
        ? this.prisma.project.findMany({
            where: { id: { in: overdueTop.map((row) => row.projectId) } },
            select: { id: true, key: true, name: true },
          })
        : [],
      recentIds.length
        ? this.prisma.task.groupBy({
            by: ['projectId', 'columnId'],
            where: { projectId: { in: recentIds } },
            _count: { _all: true },
          })
        : [],
      recentIds.length
        ? this.prisma.task.groupBy({
            by: ['projectId'],
            where: { ...overdueWhere, projectId: { in: recentIds } },
            _count: { _all: true },
          })
        : [],
      this.directory.users(recentActivity.map((activity) => activity.actorId)),
    ]);

    const projectById = new Map(overdueProjects.map((project) => [project.id, project]));
    const overdueByRecent = new Map(recentOverdue.map((row) => [row.projectId, row._count._all]));

    return {
      projectCount,
      taskCount,
      tracksCompletion: terminalColumnCount > 0,
      counts: {
        myOpen,
        myOverdue,
        myDueThisWeek,
        overdue,
        overdueProjects: overdueByProject.length,
        completedThisWeek: completedThisWeek.length,
        completedLastWeek: completedLastWeek.length,
        createdThisWeek,
        createdLastWeek,
      },
      myTasks: myTasks.map(toDashboardTask),
      attention: {
        overdueByProject: overdueTop.flatMap((row) => {
          const project = projectById.get(row.projectId);
          return project
            ? [
                {
                  projectId: project.id,
                  key: project.key,
                  name: project.name,
                  count: row._count._all,
                },
              ]
            : [];
        }),
        unassignedUrgent: unassignedUrgent.map(toDashboardTask),
        unassignedUrgentCount,
        projectsPastDue,
      },
      recentProjects: recentProjects.map((project) => {
        const terminal = new Set(project.columns.map((column) => column.id));
        let taskTotal = 0;
        let doneTaskCount = 0;
        for (const row of columnCounts) {
          if (row.projectId !== project.id) continue;
          taskTotal += row._count._all;
          if (terminal.has(row.columnId)) doneTaskCount += row._count._all;
        }
        return {
          id: project.id,
          key: project.key,
          name: project.name,
          status: project.status,
          updatedAt: project.updatedAt,
          dueDate: project.dueDate,
          taskCount: taskTotal,
          doneTaskCount,
          overdueCount: overdueByRecent.get(project.id) ?? 0,
          tracksCompletion: terminal.size > 0,
        };
      }),
      recentActivity: recentActivity.map((activity) => {
        const actor = actors.get(activity.actorId);
        return {
          id: activity.id,
          type: activity.type,
          createdAt: activity.createdAt,
          actor: {
            id: activity.actorId,
            name: actor?.name ?? 'Unknown user',
            email: actor?.email ?? '',
            avatarUrl: actor?.avatarUrl ?? null,
          },
          task: {
            id: activity.task.id,
            key: activity.task.key,
            title: activity.task.title,
            projectId: activity.task.project.id,
          },
          toColumn: activity.type === 'MOVED' ? toColumnOf(activity.metadata) : null,
        };
      }),
    };
  }
}
