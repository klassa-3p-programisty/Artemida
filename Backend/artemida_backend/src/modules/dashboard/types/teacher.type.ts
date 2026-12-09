import type { IUnreadNotification } from './student.types.js';

export interface TeacherDashboardInfo {
  waitingSubmissions: IWaitingSubmissionInfo[];
  unreadNotification: IUnreadNotification[];
}

export interface IWaitingSubmissionInfo {
  id: number;
  submissionId: number;
  assignmentId: number;
  title: string;
  submittedAt: Date;
  deadline: Date;
  subjectName: string;
  className: string;
  groupName: string | null;
}
