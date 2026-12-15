import type { SwaggerCustomOptions } from '@nestjs/swagger';

function isProxied(request: unknown): boolean {
  return (
    typeof request === 'object' &&
    request !== null &&
    'headers' in request &&
    typeof request.headers === 'object' &&
    request.headers !== null &&
    'x-forwarded-proto' in request.headers &&
    Boolean(request.headers['x-forwarded-proto'])
  );
}

// The checked-in Nginx host strips /api from application requests. Keep
// Swagger operations identical and select the matching same-origin server.
export const proxyAwareSwaggerOptions: SwaggerCustomOptions = {
  patchDocumentOnRequest: (request, _response, document) => ({
    ...document,
    servers: [
      {
        url: isProxied(request) ? '/api' : '/',
        description: isProxied(request) ? 'Nginx API proxy' : 'Direct backend',
      },
    ],
  }),
};
