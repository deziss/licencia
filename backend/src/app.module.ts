import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { ScheduleModule } from '@nestjs/schedule';
import { ThrottlerModule } from '@nestjs/throttler';
import {
  appConfig,
  authConfig,
  redisConfig,
  rabbitmqConfig,
  encryptionConfig,
  licenseConfig,
} from './config';
import { PrismaModule } from './prisma/prisma.module';
import { CommonModule } from './common/common.module';
import { QueueModule } from './queue/queue.module';
import { AuthModule } from './auth/auth.module';
import { TenantsModule } from './tenants/tenants.module';
import { ProductsModule } from './products/products.module';
import { PlansModule } from './plans/plans.module';
import { CustomersModule } from './customers/customers.module';
import { SubscriptionsModule } from './subscriptions/subscriptions.module';
import { LicensesModule } from './licenses/licenses.module';
import { UsageModule } from './usage/usage.module';
import { BillingModule } from './billing/billing.module';
import { WebhooksModule } from './webhooks/webhooks.module';
import { AuditModule } from './audit/audit.module';
import { AccountModule } from './account/account.module';
import { AdminModule } from './admin/admin.module';
import { HealthController } from './health/health.controller';
import { MachinesModule } from './machines/machines.module';
import { PortalModule } from './portal/portal.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      load: [appConfig, authConfig, redisConfig, rabbitmqConfig, encryptionConfig, licenseConfig],
    }),
    ScheduleModule.forRoot(),
    ThrottlerModule.forRoot([
      { name: 'short', ttl: 1000, limit: 20 },
      { name: 'medium', ttl: 60000, limit: 300 },
    ]),
    PrismaModule,
    CommonModule,
    QueueModule,
    AuthModule,
    TenantsModule,
    ProductsModule,
    PlansModule,
    CustomersModule,
    SubscriptionsModule,
    LicensesModule,
    UsageModule,
    BillingModule,
    WebhooksModule,
    AuditModule,
    AccountModule,
    AdminModule,
    MachinesModule,
    PortalModule,
  ],
  controllers: [HealthController],
})
export class AppModule {}
