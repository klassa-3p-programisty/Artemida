import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module.js';
import { UserModule } from '../users/user.module.js';
import { PrismaModule } from '../../prismaORM/prisma.module.js';
import { FilesController } from './files.controller.js';
import { FilesService } from './files.service.js';
import { PostgresStorage } from './postgres.storage.js';
import { SftpStorage } from './sftp.storage.js';
@Module({
  imports: [AuthModule, UserModule, PrismaModule],
  controllers: [FilesController],
  providers: [FilesService, PostgresStorage, SftpStorage],
  exports: [FilesService],
})
export class FilesModule {}
