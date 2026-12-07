import { ApiProperty } from '@nestjs/swagger';

export class HealthStatusDto {
  @ApiProperty({ enum: ['up', 'down'], example: 'up', description: 'Health of this dependency.' })
  status!: 'up' | 'down';
}

export class HealthCheckDto {
  @ApiProperty({ enum: ['ok', 'error', 'shutting_down'], example: 'ok', description: 'Overall health-check result.' })
  status!: 'ok' | 'error' | 'shutting_down';

  @ApiProperty({ type: 'object', additionalProperties: { $ref: '#/components/schemas/HealthStatusDto' }, description: 'Dependencies that passed their health checks.' })
  info!: Record<string, HealthStatusDto>;

  @ApiProperty({ type: 'object', additionalProperties: { $ref: '#/components/schemas/HealthStatusDto' }, description: 'Dependencies that failed their health checks; empty when everything is healthy.' })
  error!: Record<string, HealthStatusDto>;

  @ApiProperty({ type: 'object', additionalProperties: { $ref: '#/components/schemas/HealthStatusDto' }, description: 'All checked dependencies and their statuses.' })
  details!: Record<string, HealthStatusDto>;
}
