
import { NestFactory, Reflector } from '@nestjs/core';
import { AppModule } from './app.module.js';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { ValidationPipe } from '@nestjs/common';
import { NestExpressApplication } from '@nestjs/platform-express';
import { APP_MODE } from './types/app.types.js';
import { createClient } from 'redis';
import session from 'express-session';
import { RedisStore } from 'connect-redis';
import { isDev } from './common/helpers/helpers.js';
import { ApiExceptionFilter } from './common/filters/api-exception.filter.js';
import { ResponseEnvelopeInterceptor } from './common/interceptors/response-envelope.interceptor.js';
import { proxyAwareSwaggerOptions } from './common/swagger/proxy-aware-options.js';

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(
    AppModule,
  );

  if (process.env.NODE_ENV === 'production') {
    app.set('trust proxy', 1);
  }

  app.disable('x-powered-by');

  app.useGlobalPipes(new ValidationPipe());
  app.useGlobalFilters(new ApiExceptionFilter());
  app.useGlobalInterceptors(
    new ResponseEnvelopeInterceptor(app.get(Reflector)),
  );

  const mode = process.env.NODE_ENV;

  if (!mode) throw new Error('mode not defined');

  const appHostName =
    mode === APP_MODE.development
      ? process.env.APP_HOST_NAME_DEV
      : process.env.APP_HOST_NAME_PROD;

  if (!appHostName) throw new Error('host name not defined');

  const appPort = process.env.APP_PORT;

  if (!appPort) throw new Error('port not defined');

  // Redis configuration

  const redisTls = process.env.REDIS_TLS === 'true';

  const redisHost =
    mode === APP_MODE.development
      ? process.env.REDIS_HOST_NAME_DEV
      : process.env.REDIS_HOST_NAME_PROD;

  const redisPort = Number(process.env.REDIS_PORT);

  if (!redisHost || !redisPort) {
    throw new Error('redis host/port not defined');
  }

  const redisPassword = process.env.REDIS_PASSWORD;

  if (!redisPassword) {
    throw new Error('redis password not defined');
  }

  const redisClient = createClient({
    socket: redisTls
      ? { host: redisHost, port: redisPort, tls: true }
      : { host: redisHost, port: redisPort },
    password: redisPassword,
  });

  redisClient.on('error', (err) =>
    console.error('Redis Client Error', err),
  );

  await redisClient.connect();

  // Session configuration

  const sessionSecret = process.env.SESSION_SECRET;

  if (!sessionSecret) {
    throw new Error('session secret not defined');
  }

  app.use(
    session({
      store: new RedisStore({ client: redisClient }),
      secret: sessionSecret,
      resave: false,
      saveUninitialized: false,
      cookie: {
        httpOnly: true,
        secure: !isDev(),
        sameSite: 'lax',
        maxAge: 1000 * 60 * 60 * 24,
      },
    }),
  );

  // CORS configuration

  app.enableCors({
    origin:
      process.env.CORS_ORIGINS
        ?.split(',')
        .map((origin) => origin.trim())
        .filter(Boolean) ?? ['http://localhost:5173'],

    credentials: true,

    methods: [
      'GET',
      'POST',
      'PUT',
      'PATCH',
      'DELETE',
      'OPTIONS',
    ],

    allowedHeaders: [
      'Content-Type',
      'Authorization',
    ],
  });

  // Swagger configuration

  const options = new DocumentBuilder()
    .setTitle('Artemida API documentation')
    .setDescription(
      'Artemida API. Sign in with POST /auth/login. Protected endpoints use the session cookie connect.sid.',
    )
    .setVersion('0.1')
    .addTag('backend')
    .addCookieAuth(
      'connect.sid',
      {
        type: 'apiKey',
        in: 'cookie',
        description: 'Session cookie returned by POST /auth/login.',
      },
      'sessionCookie',
    )
    .build();

  const document = SwaggerModule.createDocument(app, options);

  SwaggerModule.setup('api', app, document, proxyAwareSwaggerOptions);

  // Start application

  await app.listen(process.env.PORT ?? 3000);

  console.log(
    `API /DEV ENDPOINT http://${appHostName}:${appPort}\n` +
    `DOCUMENTATION IN http://${appHostName}:${appPort}/api`,
  );
}

await bootstrap();
