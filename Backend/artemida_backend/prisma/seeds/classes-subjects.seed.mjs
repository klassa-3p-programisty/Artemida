import { randomBytes } from 'node:crypto';
import { pathToFileURL } from 'node:url';
import bcrypt from 'bcrypt';

const marker = 'BE-012 isolated lookup fixtures';

export function validateSeedTarget(databaseUrl, mode) {
  if (mode === 'production')
    throw new Error('BE-012 seed is disabled in production');
  let url;
  let databaseName;
  try {
    url = new URL(databaseUrl);
    databaseName = decodeURIComponent(url.pathname.slice(1));
    if (
      !['postgres:', 'postgresql:'].includes(url.protocol) ||
      !databaseName ||
      databaseName.includes('/')
    )
      throw new Error();
  } catch {
    throw new Error(
      'DATABASE_URL must be a PostgreSQL connection URL with a database name',
    );
  }
  const isolatedTest =
    ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname) &&
    /^artemida_classes_test_[a-z0-9_]+$/.test(databaseName);
  if (mode !== 'development' && !(isolatedTest && (mode === 'test' || !mode))) {
    throw new Error(
      'BE-012 seed requires NODE_ENV=development, or a loopback artemida_classes_test_* database in test mode',
    );
  }
  return { databaseName, passwordRounds: mode === 'development' ? 12 : 4 };
}

// Manual development seed; automated tests remain confined to isolated databases.
export async function seedClassesSubjects(
  db,
  password = randomBytes(32).toString('hex'),
) {
  const { databaseName, passwordRounds } = validateSeedTarget(
    process.env.DATABASE_URL,
    process.env.NODE_ENV,
  );
  const passwordHash = await bcrypt.hash(password, passwordRounds);
  return db.$transaction(
    async (tx) => {
      const [database] = await tx.$queryRaw`SELECT current_database() AS name`;
      if (database.name !== databaseName)
        throw new Error('Seed connection does not match DATABASE_URL');
      const users = {};
      for (const [name, role] of Object.entries({
        admin: 'ADMIN',
        teacherA: 'TEACHER',
        teacherB: 'TEACHER',
        unassigned: 'TEACHER',
        studentA: 'STUDENT',
        studentB: 'STUDENT',
        noClass: 'STUDENT',
      })) {
        const login = `be012.${name}`;
        const existing = await tx.user.findUnique({ where: { login } });
        if (existing && existing.description !== marker)
          throw new Error(`Seed name collision: ${login}`);
        users[name] = await tx.user.upsert({
          where: { login },
          update: {},
          create: {
            login,
            role,
            name,
            surname: 'BE012',
            description: marker,
            passwordHash,
            status: 'ACTIVE',
            mustChangePassword: false,
          },
        });
      }
      const classes = {};
      for (const name of ['2TP', '3TP', '4TP']) {
        classes[name] = await tx.schoolClass.upsert({
          where: { name: `BE012:${name}` },
          update: {},
          create: { name: `BE012:${name}` },
        });
      }
      const subjects = {};
      for (const name of ['Mathematics', 'Programming', 'English']) {
        subjects[name] = await tx.subject.upsert({
          where: { name: `BE012:${name}` },
          update: {},
          create: { name: `BE012:${name}` },
        });
      }
      const teachers = {};
      for (const name of ['teacherA', 'teacherB', 'unassigned']) {
        teachers[name] = await tx.teacherProfile.upsert({
          where: { userId: users[name].id },
          update: {},
          create: { userId: users[name].id },
        });
      }
      for (const [name, className] of [
        ['studentA', '2TP'],
        ['studentB', '3TP'],
        ['noClass', null],
      ]) {
        await tx.studentProfile.upsert({
          where: { userId: users[name].id },
          update: {},
          create: {
            userId: users[name].id,
            classId: className ? classes[className].id : null,
          },
        });
      }
      const assignments = [];
      for (const [teacher, className, subject] of [
        ['teacherA', '2TP', 'Mathematics'],
        ['teacherA', '3TP', 'Programming'],
        ['teacherB', '2TP', 'Programming'],
        ['teacherB', '4TP', 'English'],
      ]) {
        const context = {
          teacherId: teachers[teacher].id,
          classId: classes[className].id,
          subjectId: subjects[subject].id,
        };
        assignments.push(
          await tx.teacherAssignment.upsert({
            where: { teacherId_classId_subjectId: context },
            update: {},
            create: context,
          }),
        );
      }
      return { users, teachers, classes, subjects, assignments };
    },
    { timeout: 30000 },
  );
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  const { PrismaService } =
    await import('../../dist/prismaORM/prisma.service.js');
  const db = new PrismaService();
  try {
    await seedClassesSubjects(db, process.env.BE012_SEED_PASSWORD);
    console.log(
      'BE-012 development/test contexts seeded. Existing records preserved.',
    );
  } finally {
    await db.$disconnect();
  }
}
