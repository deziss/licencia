import { Module } from '@nestjs/common';
import { UsageService } from './usage.service';
import { UsageController } from './usage.controller';
import { UsageProcessor } from './usage.processor';

@Module({
  providers: [UsageService, UsageProcessor],
  controllers: [UsageController],
  exports: [UsageService],
})
export class UsageModule {}
