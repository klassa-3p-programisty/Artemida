import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prismaORM/prisma.service.js';
import { TeachingAccessService } from '../teaching/teaching-access.service.js';
import type { SubjectDto, SubjectsQueryDto } from './dto/subject.dto.js';

@Injectable()
export class SubjectsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly access: TeachingAccessService,
  ) {}

  async list(userId: number, query: SubjectsQueryDto): Promise<SubjectDto[]> {
    const actor = await this.access.actor(userId);
    if (query.classId !== undefined)
      await this.access.requireClass(actor, query.classId);
    return this.prisma.subject.findMany({
      where: this.access.subjectScope(actor, query.classId),
      select: { id: true, name: true },
      orderBy: [{ name: 'asc' }, { id: 'asc' }],
    });
  }
}
