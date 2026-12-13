import { ForbiddenException, Injectable } from "@nestjs/common";
import { IUser } from "../auth/types/types.js";
import { PrismaService } from "../../prismaORM/prisma.service.js";
import { IAssignmentShortInfo, IUnreadNotification, StudentDashboardInfo } from "./types/student.types.js";
import { IWaitingSubmissionInfo, TeacherDashboardInfo } from "./types/teacher.type.js";
import { AdminDashboardInfo, IAdminEventInfo, IPendingRecoveryRequestInfo } from "./types/admin.type.js";
import { ConfigService } from "@nestjs/config";

@Injectable()
export class DashboardService{
    private numberOfEntity: number;
    constructor(private readonly prisma: PrismaService, private readonly config: ConfigService){
        this.numberOfEntity = Number(config.getOrThrow("ENTITY_NUMBER_ON_DASHBOARD"))
    }

    async getDashboardInfo(user: IUser){
        switch(user.role){
            case "STUDENT":
                return this.getStudentInfos(user)
            case "TEACHER":
                return this.getTeacherInfos(user)    
            case "ADMIN":
                return this.getAdminInfos()
            default:
                throw new ForbiddenException('Dashboard is not available for this role');
        }
    }

    // Student: new assigments, unread notification, deadlines
    private async getStudentInfos(user: IUser){
        return await this.prisma.$transaction(async(tx)=>{
            const studentProfile = await tx.studentProfile.findUnique({
                where: {userId: user.id},
                select: {
                    student_class: true,
                    public_id: true
                }
            })
            if (!studentProfile?.student_class?.id) {
                return null;
            }

            const newAssigments: IAssignmentShortInfo[] = []
            const notifications: IUnreadNotification[] = []
            const deadlines: IAssignmentShortInfo[] = []


            const assignments = await tx.assignment.findMany({
                where: {
                    teacherAssignment: {
                        classId: studentProfile.student_class.id
                    }
                },
                orderBy: {
                    createdAt: 'desc'
                },
                take: this.numberOfEntity,
                include: {
                    teacherAssignment: {
                        include:{
                            subject: true
                        }
                    }
                }
            });

            const unreadNotifications = await tx.notification.findMany({
                where: {userId: user.id, isRead: false, deletedAt: null},
                orderBy: {
                    createdAt: 'desc'
                },
                take: this.numberOfEntity
            })

            const deadlineAssignments = await tx.assignment.findMany({
                where: {
                    teacherAssignment: {
                        classId: studentProfile.student_class.id
                    },
                    deadline: {
                        gte: new Date()
                    }
                },
                orderBy: {
                    deadline: 'asc'
                },
                include: {
                    teacherAssignment: {
                        include: {
                            subject: true
                        }
                    }
                },
                take: this.numberOfEntity
            });
            
            for(let deadlineAssignment of deadlineAssignments){
                deadlines.push({
                    id: deadlineAssignment.id,
                    title: deadlineAssignment.title,
                    description: deadlineAssignment.description,
                    deadline: deadlineAssignment.deadline,
                    subjectName: deadlineAssignment.teacherAssignment.subject.name
                })
            }

            for(let notification of unreadNotifications){
                notifications.push({
                    id: notification.id,
                    title: notification.title,
                    type: notification.type,
                })
            }

            for(let assignment of assignments){
                newAssigments.push({
                    id: assignment.id,
                    title: assignment.title,
                    description: assignment.description,
                    deadline: assignment.deadline,
                    subjectName: assignment.teacherAssignment.subject.name
                })
            }
            return {
                newAssigments,
                deadlines,
                unreadNotification: notifications
            } as StudentDashboardInfo
        })
    }
    //Teacher: new notifications and tasks awaiting review.
    private async getTeacherInfos(user:IUser){
        return this.prisma.$transaction(async(tx)=>{

            const teacherProfile = await tx.teacherProfile.findUnique({
                where: {userId: user.id},
                select: { id: true },
            })
            if(!teacherProfile?.id){
                return {
                    waitingSubmissions: [],
                    unreadNotification: [],
                } satisfies TeacherDashboardInfo;
            }
            
            const pendingWhere = {
                status: 'PENDING' as const,
                deletedAt: null,
                submission: {
                    is: {
                    deletedAt: null,
                    assignment: {
                        is: {
                        deletedAt: null,
                        teacherAssignment: {
                            is: {
                            teacherId: teacherProfile.id,
                            deletedAt: null,
                            },
                        },
                        },
                    },
                    },
                },
            };

            const submissionVersions = await tx.submissionVersion.findMany({
                where: pendingWhere,
                orderBy: { submittedAt: 'asc' },
                take: this.numberOfEntity,
                select: {
                    id: true,
                    submittedAt: true,
                    submission: {
                    select: {
                        id: true,
                        group: { select: { name: true } },
                        assignment: {
                        select: {
                            id: true,
                            title: true,
                            deadline: true,
                            teacherAssignment: {
                            select: {
                                subject: { select: { name: true } },
                                schoolClass: { select: { name: true } },
                            },
                            },
                        },
                        },
                    },
                    },
                },
            });

            const waitingSubmissions: IWaitingSubmissionInfo[] = submissionVersions.map((version) => ({
                id: version.id,
                submissionId: version.submission.id,
                assignmentId: version.submission.assignment.id,
                title: version.submission.assignment.title,
                submittedAt: version.submittedAt,
                deadline: version.submission.assignment.deadline,
                subjectName: version.submission.assignment.teacherAssignment.subject.name,
                className: version.submission.assignment.teacherAssignment.schoolClass.name,
                groupName: version.submission.group?.name ?? null,
            }));

            const unreadNotification = await tx.notification.findMany({
                where: {userId: user.id, isRead: false, deletedAt: null},
                orderBy: {
                    createdAt: 'desc'
                },
                take: this.numberOfEntity,
                select: {
                    id: true,
                    title: true,
                    type: true,
                },
            })

            return {
                waitingSubmissions,
                unreadNotification,
            } satisfies TeacherDashboardInfo;
        })
    }

    private getAdminInfos(){
        return this.prisma.$transaction(async(tx)=>{
            const [requests, events] = await Promise.all([
                tx.passwordResetRequest.findMany({
                    where: { status: 'PENDING', deletedAt: null },
                    orderBy: { createdAt: 'desc' },
                    take: this.numberOfEntity,
                    select: {
                        id: true,
                        userId: true,
                        reason: true,
                        createdAt: true,
                        user: {
                            select: {
                                name: true,
                                surname: true,
                                login: true,
                            },
                        },
                    },
                }),
                tx.auditLog.findMany({
                    where: {
                        deletedAt: null,
                        action: { notIn: ['LOGIN', 'LOGOUT'] },
                    },
                    orderBy: { createdAt: 'desc' },
                    take: this.numberOfEntity,
                    select: {
                        id: true,
                        action: true,
                        entityType: true,
                        entityId: true,
                        createdAt: true,
                        actor: {
                            select: {
                                name: true,
                                surname: true,
                            },
                        },
                    },
                }),
            ]);

            const pendingRecoveryRequests: IPendingRecoveryRequestInfo[] = requests.map((request) => ({
                id: request.id,
                userId: request.userId,
                userName: `${request.user.name} ${request.user.surname}`,
                login: request.user.login,
                reason: request.reason,
                createdAt: request.createdAt,
            }));

            const recentEvents: IAdminEventInfo[] = events.map((event) => ({
                id: event.id.toString(),
                action: event.action,
                entityType: event.entityType,
                entityId: event.entityId,
                createdAt: event.createdAt,
                actorName: event.actor ? `${event.actor.name} ${event.actor.surname}` : null,
            }));

            return {
                pendingRecoveryRequests,
                recentEvents,
            } satisfies AdminDashboardInfo;
        });
    }
}
