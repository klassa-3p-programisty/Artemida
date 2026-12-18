import { applyDecorators, type Type } from '@nestjs/common';
import { ApiExtraModels, ApiResponse, getSchemaPath } from '@nestjs/swagger';
export function Result(model: Type<unknown>, status = 200, array = false) {
  const ref = { $ref: getSchemaPath(model) };
  return applyDecorators(
    ApiExtraModels(model),
    ApiResponse({
      status,
      description: 'Operation completed successfully',
      schema: {
        type: 'object',
        required: ['success', 'message', 'data'],
        properties: {
          success: { type: 'boolean', enum: [true] },
          message: {
            type: 'string',
            example: 'Operation completed successfully',
          },
          data: array ? { type: 'array', items: ref } : ref,
        },
      },
    }),
  );
}
const messages: Record<number, string> = {
  400: 'Validation failed',
  401: 'Unauthorized',
  403: 'Forbidden',
  404: 'Not found',
  409: 'Conflicting state',
  413: 'Payload too large',
  415: 'Unsupported media type',
  422: 'Invalid content',
  500: 'Internal server error',
};
export function Errors(...statuses: number[]) {
  return applyDecorators(
    ...statuses.map((status) => {
      const code =
        (
          {
            400: 'VALIDATION_ERROR',
            401: 'AUTHENTICATION_ERROR',
            403: 'AUTHORIZATION_ERROR',
            500: 'INTERNAL_SERVER_ERROR',
          } as Record<number, string>
        )[status] ?? 'HTTP_' + status;
      return ApiResponse({
        status,
        description: messages[status],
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
            error: { code, message: messages[status], details: [] },
          },
        },
      });
    }),
  );
}
