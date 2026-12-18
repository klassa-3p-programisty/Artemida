import { Injectable } from '@nestjs/common';
import type { Prisma } from '../../generated/prisma/client.js';
type Db = Prisma.TransactionClient;
export const metadata = {
  id: true,
  fileName: true,
  fileSize: true,
  fileType: true,
};
@Injectable()
export class PostgresStorage {
  save(db: Db, data: Prisma.PrivateFileCreateInput) {
    return db.privateFile.create({ data, select: metadata });
  }
  read(db: Db, id: string) {
    return db.privateFile.findUniqueOrThrow({
      where: { id },
      select: { content: true },
    });
  }
}
