import { applyDecorators, type Type } from '@nestjs/common';
import {
  ApiCookieAuth,
  ApiExtraModels,
  ApiOkResponse,
  ApiResponse,
  getSchemaPath,
} from '@nestjs/swagger';

export function LookupResponse(
  model: Type<unknown>,
  example: { id: number; name: string },
) {
  return applyDecorators(
    ApiExtraModels(model),
    ApiOkResponse({
      description:
        'Authorized records ordered by name then id ascending. No duplicates; no access yields data: [].',
      schema: {
        type: 'object',
        required: ['success', 'data', 'message'],
        properties: {
          success: { type: 'boolean', enum: [true] },
          data: { type: 'array', items: { $ref: getSchemaPath(model) } },
          message: { type: 'string' },
        },
        example: {
          success: true,
          data: [example],
          message: 'Operation completed successfully',
        },
      },
    }),
  );
}

export function LookupAuthAndErrors() {
  return applyDecorators(
    ApiCookieAuth('sessionCookie'),
    ...[
      [
        400,
        'VALIDATION_ERROR',
        'Validation failed',
        'Malformed classId or unsupported query parameter. Details contain validation messages.',
      ],
      [
        401,
        'AUTHENTICATION_ERROR',
        'Unauthorized',
        'Session missing, invalid or expired; account blocked or deleted.',
      ],
      [
        403,
        'AUTHORIZATION_ERROR',
        'Forbidden',
        'Only active ADMIN, TEACHER and STUDENT accounts with completed password change are allowed.',
      ],
      [
        404,
        'HTTP_404',
        'Class not found',
        'Selected class is missing, deleted or inaccessible; identical response for all cases.',
      ],
      [
        500,
        'INTERNAL_SERVER_ERROR',
        'Internal server error',
        'Unexpected server error; no database details disclosed.',
      ],
    ].map(([status, code, message, description]) =>
      ApiResponse({
        status: Number(status),
        description: String(description),
        schema: {
          type: 'object',
          required: ['success', 'error'],
          properties: {
            success: { type: 'boolean', enum: [false] },
            error: {
              type: 'object',
              required: ['code', 'message', 'details'],
              properties: {
                code: { type: 'string' },
                message: { type: 'string' },
                details: { type: 'array', items: { type: 'string' } },
              },
            },
          },
          example: {
            success: false,
            error: {
              code,
              message,
              details:
                Number(status) === 400
                  ? ['classId must be an integer number']
                  : [],
            },
          },
        },
      }),
    ),
  );
}
