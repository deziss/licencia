import { Global, Module } from '@nestjs/common';
import { RedisService } from './services/redis.service';
import { EncryptionService } from './services/encryption.service';
import { AuditService } from './services/audit.service';

@Global()
@Module({
  providers: [RedisService, EncryptionService, AuditService],
  exports: [RedisService, EncryptionService, AuditService],
})
export class CommonModule {}
