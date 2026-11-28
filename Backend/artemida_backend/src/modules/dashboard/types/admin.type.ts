import type { AuditAction } from '../../../generated/prisma/enums.js';

export interface AdminDashboardInfo {
  pendingRecoveryRequests: IPendingRecoveryRequestInfo[];
  recentEvents: IAdminEventInfo[];
}

export interface IPendingRecoveryRequestInfo {
  id: number;
  userId: number;
  userName: string;
  login: string;
  reason: string | null;
  createdAt: Date;
}

export interface IAdminEventInfo {
  id: string;
  action: AuditAction;
  entityType: string;
  entityId: string | null;
  createdAt: Date;
  actorName: string | null;
}
