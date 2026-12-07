import { ApiProperty } from '@nestjs/swagger';
import { AuditAction, NotificationType } from '../../generated/prisma/enums.js';

export class DashboardNotificationDto {
  @ApiProperty({ example: 42, description: 'Unique notification ID.' })
  id!: number;

  @ApiProperty({ example: 'A new assignment is available', description: 'Notification title.' })
  title!: string;

  @ApiProperty({
    enum: Object.values(NotificationType),
    example: NotificationType.NEW_ASSIGNMENT,
    description: 'Machine-readable notification type. Use it to select an icon or UI action.',
  })
  type!: NotificationType;
}

export class DashboardAssignmentDto {
  @ApiProperty({ example: 17, description: 'Assignment ID.' })
  id!: number;

  @ApiProperty({ example: 'Read chapter 4', description: 'Assignment title.' })
  title!: string;

  @ApiProperty({ example: 'Answer the questions at the end of the chapter.', nullable: true, description: 'Assignment description; may be null.' })
  description!: string | null;

  @ApiProperty({ type: String, format: 'date-time', example: '2026-12-02T15:00:00.000Z', description: 'Assignment deadline in ISO 8601 format.' })
  deadline!: Date;

  @ApiProperty({ example: 'History', description: 'Subject name.' })
  subjectName!: string;
}

export class StudentDashboardDataDto {
  @ApiProperty({ type: () => [DashboardAssignmentDto], description: 'Recently created assignments for the student class.' })
  newAssigments!: DashboardAssignmentDto[];

  @ApiProperty({ type: () => [DashboardAssignmentDto], description: 'Assignments with the nearest upcoming deadlines.' })
  deadlines!: DashboardAssignmentDto[];

  @ApiProperty({ type: () => [DashboardNotificationDto], description: 'Most recent unread notifications.' })
  unreadNotification!: DashboardNotificationDto[];
}

export class WaitingSubmissionDto {
  @ApiProperty({ example: 51, description: 'Submitted version ID. Use this ID to open this exact version for review.' })
  id!: number;

  @ApiProperty({ example: 28, description: 'Submission ID for the student or group work.' })
  submissionId!: number;

  @ApiProperty({ example: 17, description: 'Assignment ID.' })
  assignmentId!: number;

  @ApiProperty({ example: 'Essay about Ancient Rome', description: 'Assignment title.' })
  title!: string;

  @ApiProperty({ type: String, format: 'date-time', example: '2026-11-28T09:00:00.000Z', description: 'When this version was submitted.' })
  submittedAt!: Date;

  @ApiProperty({ type: String, format: 'date-time', example: '2026-11-30T09:00:00.000Z', description: 'Assignment deadline.' })
  deadline!: Date;

  @ApiProperty({ example: 'History', description: 'Subject name.' })
  subjectName!: string;

  @ApiProperty({ example: '10-A', description: 'Class assigned this work.' })
  className!: string;

  @ApiProperty({ example: 'Group 2', nullable: true, description: 'Group name; null for individual work.' })
  groupName!: string | null;
}

export class TeacherDashboardDataDto {
  @ApiProperty({ type: () => [WaitingSubmissionDto], description: 'Submitted assignment versions with `PENDING` status that are awaiting teacher review.' })
  waitingSubmissions!: WaitingSubmissionDto[];

  @ApiProperty({ type: () => [DashboardNotificationDto], description: 'Most recent unread teacher notifications.' })
  unreadNotification!: DashboardNotificationDto[];
}

export class PendingRecoveryRequestDto {
  @ApiProperty({ example: 6, description: 'Account recovery request ID.' })
  id!: number;

  @ApiProperty({ example: 104, description: 'ID of the user who requested account recovery.' })
  userId!: number;

  @ApiProperty({ example: 'Ada Lovelace', description: 'User full name.' })
  userName!: string;

  @ApiProperty({ example: 'al123456', description: 'User login.' })
  login!: string;

  @ApiProperty({ example: 'I no longer have access to my password.', nullable: true, description: 'Reason provided by the user; may be null.' })
  reason!: string | null;

  @ApiProperty({ type: String, format: 'date-time', example: '2026-11-28T10:00:00.000Z', description: 'When the request was submitted.' })
  createdAt!: Date;
}

export class AdminAuditEventDto {
  @ApiProperty({ type: String, example: '9007199254740993', description: 'Audit record ID returned as a string because the database field is BigInt.' })
  id!: string;

  @ApiProperty({ enum: Object.values(AuditAction), example: AuditAction.PASSWORD_RESET, description: 'Action recorded in the audit log.' })
  action!: AuditAction;

  @ApiProperty({ example: 'User', description: 'Type of entity affected by the action.' })
  entityType!: string;

  @ApiProperty({ example: '104', nullable: true, description: 'ID of the affected entity; may be null.' })
  entityId!: string | null;

  @ApiProperty({ type: String, format: 'date-time', example: '2026-11-28T09:30:00.000Z', description: 'When the action occurred.' })
  createdAt!: Date;

  @ApiProperty({ example: 'Grace Hopper', nullable: true, description: 'Name of the person who initiated the action; null if there is no associated user.' })
  actorName!: string | null;
}

export class AdminDashboardDataDto {
  @ApiProperty({ type: () => [PendingRecoveryRequestDto], description: 'Most recent account recovery requests still awaiting an administrator decision.' })
  pendingRecoveryRequests!: PendingRecoveryRequestDto[];

  @ApiProperty({ type: () => [AdminAuditEventDto], description: 'Most recent significant audit records. Routine `LOGIN` and `LOGOUT` actions are excluded.' })
  recentEvents!: AdminAuditEventDto[];
}
