import type {
  PrismaClient,
  User,
  TeacherProfile,
  SchoolClass,
  Subject,
  TeacherAssignment,
} from '../../dist/generated/prisma/client.js';

export interface LookupSeedContexts {
  users: Record<
    | 'admin'
    | 'teacherA'
    | 'teacherB'
    | 'unassigned'
    | 'studentA'
    | 'studentB'
    | 'noClass',
    User
  >;
  teachers: Record<'teacherA' | 'teacherB' | 'unassigned', TeacherProfile>;
  classes: Record<'2TP' | '3TP' | '4TP', SchoolClass>;
  subjects: Record<'Mathematics' | 'Programming' | 'English', Subject>;
  assignments: TeacherAssignment[];
}

export function seedClassesSubjects(
  db: PrismaClient,
  password?: string,
): Promise<LookupSeedContexts>;

export function validateSeedTarget(
  databaseUrl: string | undefined,
  mode: string | undefined,
): {
  databaseName: string;
  passwordRounds: number;
};
