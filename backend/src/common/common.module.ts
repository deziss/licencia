import { Global, Module } from '@nestjs/common';
import { RedisService } from './services/redis.service';
import { EncryptionService } from './services/encryption.service';
import { AuditService } from './services/audit.service';
import { EmailService } from './services/email.service';

@Global()
@Module({
  providers: [RedisService, EncryptionService, AuditService, EmailService],
  exports: [RedisService, EncryptionService, AuditService, EmailService],
})
export class CommonModule {}
