import { Controller, Get, UseGuards } from "@nestjs/common";
import { ApiCookieAuth, ApiExtraModels, ApiForbiddenResponse, ApiOkResponse, ApiOperation, ApiTags, ApiUnauthorizedResponse, getSchemaPath } from "@nestjs/swagger";
import { AuthGuard } from "../auth/guards/auth.guard.js";
import { CurrentUser } from "../auth/decorators/user.decorator.js";
import { DashboardService } from "./dashboard.service.js";
import { type IUser } from "../auth/types/types.js";
import { AdminDashboardDataDto, StudentDashboardDataDto, TeacherDashboardDataDto } from "./dashboard.swagger.dto.js";

@UseGuards(AuthGuard)
@Controller("dashboard")
@ApiTags('Dashboard')
@ApiCookieAuth('sessionCookie')
@ApiExtraModels(StudentDashboardDataDto, TeacherDashboardDataDto, AdminDashboardDataDto)
export class DashboardController{
    constructor(private readonly dashboardService: DashboardService){}

    @Get()
    @ApiOperation({
        summary: 'Get the current user dashboard',
        description: [
            'Returns a concise dashboard selected from the authenticated user role in the current session. The role is not supplied as a request parameter; the server derives it from the signed-in user.',
            '',
            '**STUDENT:** recent assignments, upcoming deadlines, and unread notifications.',
            '**TEACHER:** submissions with `PENDING` status that are awaiting review, and unread notifications.',
            '**ADMIN:** pending account recovery requests and recent significant audit records. Routine login and logout records are excluded.',
            '',
            'Each list is limited by the `ENTITY_NUMBER_ON_DASHBOARD` setting. An empty list means there are currently no items of that type. Dates are returned as ISO 8601 strings.',
            'In Swagger UI, call `POST /auth/login` first, then authorize with the returned `connect.sid` cookie. This API uses a session cookie; it does not use a bearer token.',
        ].join('\n'),
    })
    @ApiOkResponse({
        description: 'Dashboard data in the standard API envelope. The shape of `data` depends on the authenticated user role.',
        content: {
            'application/json': {
                schema: {
                    type: 'object',
                    required: ['success', 'data', 'message'],
                    properties: {
                        success: { type: 'boolean', example: true, description: 'Indicates that the request succeeded.' },
                        message: { type: 'string', example: 'Operation completed successfully', description: 'Short API status message.' },
                        data: {
                            oneOf: [
                                { $ref: getSchemaPath(StudentDashboardDataDto) },
                                { $ref: getSchemaPath(TeacherDashboardDataDto) },
                                { $ref: getSchemaPath(AdminDashboardDataDto) },
                            ],
                            description: 'The response data shape is selected using the role in the current session.',
                        },
                    },
                },
                examples: {
                    student: {
                        summary: 'Student',
                        value: { success: true, message: 'Operation completed successfully', data: { newAssigments: [], deadlines: [], unreadNotification: [] } },
                    },
                    teacher: {
                        summary: 'Teacher',
                        value: { success: true, message: 'Operation completed successfully', data: { waitingSubmissions: [], unreadNotification: [] } },
                    },
                    admin: {
                        summary: 'Administrator',
                        value: { success: true, message: 'Operation completed successfully', data: { pendingRecoveryRequests: [], recentEvents: [] } },
                    },
                },
            },
        },
    })
    @ApiUnauthorizedResponse({
        description: 'The session is missing or expired, or the account is blocked. Sign in using `POST /auth/login`.',
        schema: { example: { success: false, error: { code: 'AUTHENTICATION_ERROR', message: 'Authentication required', details: [] } } },
    })
    @ApiForbiddenResponse({
        description: 'No dashboard is configured for the current user role (for example, `TESTER`).',
        schema: { example: { success: false, error: { code: 'AUTHORIZATION_ERROR', message: 'Dashboard is not available for this role', details: [] } } },
    })
    async getDashboardInfo(@CurrentUser() user: IUser){
        return this.dashboardService.getDashboardInfo(user)
    }

}
