import { Controller, Get } from '@nestjs/common';
import { HealthCheck, HealthCheckService, HttpHealthIndicator } from '@nestjs/terminus';
import { PrismaService } from '../prismaORM/prisma.service.js';
import { PrismaHealthIndicator } from '../prismaORM/prisma.health.js';
import { SkipResponseEnvelope } from '../common/decorators/skip-response-envelope.decorator.js';
import { ApiExtraModels, ApiOkResponse, ApiOperation, ApiServiceUnavailableResponse, ApiTags } from '@nestjs/swagger';
import { HealthCheckDto, HealthStatusDto } from './health.swagger.dto.js';

@Controller('health')
@ApiTags('Health')
@ApiExtraModels(HealthStatusDto)
export class HealthController {
  constructor(
    private health: HealthCheckService,
    private http: HttpHealthIndicator,
    private prismaService: PrismaService, 
    private prismaHealth: PrismaHealthIndicator,
  ) {}

  @Get()
  @HealthCheck()
  @SkipResponseEnvelope()
  @ApiOperation({ summary: 'Check API and dependency health', description: 'Returns the health of the API database connection and the configured NestJS documentation HTTP endpoint. This route intentionally returns the Terminus payload directly without the standard `{ success, data, message }` envelope.' })
  @ApiOkResponse({ description: 'All configured health indicators are up.', type: HealthCheckDto, schema: { example: { status: 'ok', info: { database: { status: 'up' }, 'nestjs-docs': { status: 'up' } }, error: {}, details: { database: { status: 'up' }, 'nestjs-docs': { status: 'up' } } } } })
  @ApiServiceUnavailableResponse({ description: 'One or more configured health indicators are down. Inspect `error` and `details` to identify the failing dependency.', type: HealthCheckDto, schema: { example: { status: 'error', info: { database: { status: 'up' } }, error: { 'nestjs-docs': { status: 'down' } }, details: { database: { status: 'up' }, 'nestjs-docs': { status: 'down' } } } } })
  check() {
    return this.health.check([
      () => this.http.pingCheck('nestjs-docs', 'https://docs.nestjs.com'),
      () => this.prismaHealth.isHealthy("database")
    ]);
  }
}
