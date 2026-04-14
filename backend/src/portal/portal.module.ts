import { Module } from '@nestjs/common';
import { PortalService } from './portal.service';
import { PortalController } from './portal.controller';
import { CommonModule } from '../common/common.module';
import { SubscriptionsModule } from '../subscriptions/subscriptions.module';
import { LicensesModule } from '../licenses/licenses.module';

@Module({
  imports: [CommonModule, SubscriptionsModule, LicensesModule],
  controllers: [PortalController],
  providers: [PortalService],
})
export class PortalModule {}
