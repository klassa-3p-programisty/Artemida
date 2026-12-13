import { Module } from '@nestjs/common';
import { AppController } from './app.controller.js';
import { AppService } from './app.service.js';
import { ConfigModule } from '@nestjs/config';
import { HealthModule } from './health/health.module.js';
import { UserModule } from './modules/users/user.module.js';
import { AuthModule } from './modules/auth/auth.module.js';
<<<<<<< HEAD
import { AdminModule } from './modules/admin/admin.module.js';

@Module({
  imports: [ConfigModule.forRoot({isGlobal: true}), HealthModule, UserModule, AuthModule, AdminModule],
=======
import { DashboardModule } from './modules/dashboard/dashboard.module.js';
import { NotificationsModule } from './modules/notifications/notifications.module.js';

@Module({
  imports: [ConfigModule.forRoot({isGlobal: true}), HealthModule, UserModule, AuthModule, DashboardModule, NotificationsModule],
>>>>>>> adc3f3411f53c527f37807614e1a926ce71fd8a0
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
