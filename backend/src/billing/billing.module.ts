import { Module } from '@nestjs/common';
import { BillingService } from './billing.service';
import { BillingController } from './billing.controller';
import { DunningService } from './dunning.service';
import { WebhooksModule } from '../webhooks/webhooks.module';

@Module({
  imports: [WebhooksModule],
  providers: [BillingService, DunningService],
  controllers: [BillingController],
  exports: [BillingService],
})
export class BillingModule {}
