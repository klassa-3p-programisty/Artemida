import { Module } from '@nestjs/common';
import { AppController } from './app.controller.js';
import { AppService } from './app.service.js';
import { ConfigModule } from '@nestjs/config';
import { HealthModule } from './health/health.module.js';
import { UserModule } from './modules/users/user.module.js';
import { AuthModule } from './modules/auth/auth.module.js';
import { AdminModule } from './modules/admin/admin.module.js';
import { DashboardModule } from './modules/dashboard/dashboard.module.js';
import { NotificationsModule } from './modules/notifications/notifications.module.js';
import { CalendarModule } from './modules/calendar/calendar.module.js';
import { ClassesModule } from './modules/classes/classes.module.js';
import { SubjectsModule } from './modules/subjects/subjects.module.js';


@Module({
  imports: [ConfigModule.forRoot({isGlobal: true}), HealthModule, UserModule, AuthModule, DashboardModule, NotificationsModule, AdminModule, CalendarModule, ClassesModule, SubjectsModule],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
