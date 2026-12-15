import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prismaORM/prisma.service.js';
import { TeachingAccessService } from '../teaching/teaching-access.service.js';
import type { ClassDto } from './dto/class.dto.js';

@Injectable()
export class ClassesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly access: TeachingAccessService,
  ) {}

  async list(userId: number): Promise<ClassDto[]> {
    const actor = await this.access.actor(userId);
    return this.prisma.schoolClass.findMany({
      where: this.access.classScope(actor),
      select: { id: true, name: true },
      orderBy: [{ name: 'asc' }, { id: 'asc' }],
    });
  }
}
