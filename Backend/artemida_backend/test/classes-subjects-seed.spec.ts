import { validateSeedTarget } from '../prisma/seeds/classes-subjects.seed.mjs';

describe('BE-012 seed environment boundary', () => {
  it.each([
    'postgresql://dev@127.0.0.1/artemida',
    'postgresql://dev@development-db.example.invalid/artemida',
    'postgres://dev@localhost/artemida%20dev',
  ])('allows explicitly configured development database: %s', (url) => {
    expect(validateSeedTarget(url, 'development')).toEqual({
      databaseName: decodeURIComponent(new URL(url).pathname.slice(1)),
      passwordRounds: 12,
    });
  });

  it.each(['localhost', '127.0.0.1', '[::1]'])(
    'allows isolated test databases on %s',
    (host) => {
      expect(
        validateSeedTarget(
          `postgresql://${host}/artemida_classes_test_fixture`,
          'test',
        ),
      ).toEqual({
        databaseName: 'artemida_classes_test_fixture',
        passwordRounds: 4,
      });
    },
  );

  it.each([
    ['production', 'postgresql://localhost/artemida_classes_test_fixture'],
    ['production', 'postgresql://development-db.example.invalid/artemida'],
    ['test', 'postgresql://localhost/artemida'],
    [
      'test',
      'postgresql://development-db.example.invalid/artemida_classes_test_fixture',
    ],
    ['staging', 'postgresql://localhost/artemida_classes_test_fixture'],
    [undefined, 'postgresql://localhost/artemida'],
  ])('rejects unsafe or ambiguous environment %s', (mode, url) => {
    expect(() => validateSeedTarget(url, mode)).toThrow();
  });

  it.each([
    undefined,
    '',
    'not-a-url',
    'https://localhost/artemida',
    'postgresql://localhost',
    'postgresql://localhost/a/b',
  ])(
    'rejects malformed configuration without disclosing credentials: %s',
    (url) => {
      expect(() => validateSeedTarget(url, 'development')).toThrow(
        'DATABASE_URL must be a PostgreSQL connection URL with a database name',
      );
    },
  );
});
