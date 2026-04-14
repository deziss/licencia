import {
  Injectable, NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { RabbitMqService } from '../queue/rabbitmq.service';
import { WebhookEventType } from '@prisma/client';
import { IsString, IsOptional, IsArray, IsUrl } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';
import * as crypto from 'crypto';

export class CreateWebhookDto {
  @ApiProperty() @IsUrl() url: string;
  @ApiProperty({ type: [String] }) @IsArray() events: string[];
  @ApiProperty({ required: false }) @IsOptional() @IsString() description?: string;
}

const WEBHOOK_QUEUE = 'webhook.deliver';

// Frontend uses dot-notation ('subscription.created'), Prisma enum uses SCREAMING_SNAKE_CASE
const DOT_TO_ENUM: Record<string, WebhookEventType> = {
  'subscription.created': WebhookEventType.SUBSCRIPTION_CREATED,
  'subscription.renewed': WebhookEventType.SUBSCRIPTION_RENEWED,
  'subscription.canceled': WebhookEventType.SUBSCRIPTION_CANCELED,
  'subscription.expired': WebhookEventType.SUBSCRIPTION_EXPIRED,
  'subscription.upgraded': WebhookEventType.SUBSCRIPTION_UPGRADED,
  'subscription.downgraded': WebhookEventType.SUBSCRIPTION_DOWNGRADED,
  'license.created': WebhookEventType.LICENSE_CREATED,
  'license.activated': WebhookEventType.LICENSE_ACTIVATED,
  'license.revoked': WebhookEventType.LICENSE_REVOKED,
  'license.expired': WebhookEventType.LICENSE_EXPIRED,
  'invoice.created': WebhookEventType.INVOICE_CREATED,
  'invoice.paid': WebhookEventType.INVOICE_PAID,
  'invoice.overdue': WebhookEventType.INVOICE_OVERDUE,
  'payment.succeeded': WebhookEventType.PAYMENT_SUCCEEDED,
  'payment.failed': WebhookEventType.PAYMENT_FAILED,
  'usage.threshold_reached': WebhookEventType.USAGE_THRESHOLD_REACHED,
  'customer.created': WebhookEventType.CUSTOMER_CREATED,
};

const ENUM_TO_DOT: Record<string, string> = Object.fromEntries(
  Object.entries(DOT_TO_ENUM).map(([k, v]) => [v, k]),
);

function toEnumEvents(events?: string[]): WebhookEventType[] {
  return (events || []).map((e) => DOT_TO_ENUM[e] ?? (e as WebhookEventType));
}

function fromEnumEvents(events?: WebhookEventType[]): string[] {
  return (events || []).map((e) => ENUM_TO_DOT[e] ?? e);
}

@Injectable()
export class WebhooksService {
  constructor(
    private prisma: PrismaService,
    private rabbitmq: RabbitMqService,
  ) {}

  async create(dto: CreateWebhookDto, tenantId: string) {
    const secret = crypto.randomBytes(32).toString('hex');
    const row = await this.prisma.webhookEndpoint.create({
      data: { tenantId, url: dto.url, events: toEnumEvents(dto.events), description: dto.description, secret },
    });
    return { ...row, events: fromEnumEvents(row.events), secret: undefined };
  }

  async findAll(tenantId: string) {
    const rows = await this.prisma.webhookEndpoint.findMany({
      where: { tenantId },
      select: { id: true, url: true, events: true, isActive: true, description: true, createdAt: true },
    });
    return rows.map((r) => ({ ...r, events: fromEnumEvents(r.events) }));
  }

  async update(id: string, dto: Partial<CreateWebhookDto> & { isActive?: boolean }, tenantId: string) {
    const endpoint = await this.prisma.webhookEndpoint.findFirst({ where: { id, tenantId } });
    if (!endpoint) throw new NotFoundException('Webhook endpoint not found');
    const row = await this.prisma.webhookEndpoint.update({
      where: { id },
      data: {
        url: dto.url,
        events: dto.events ? toEnumEvents(dto.events) : undefined,
        description: dto.description,
        isActive: dto.isActive,
      },
    });
    return { ...row, events: fromEnumEvents(row.events), secret: undefined };
  }

  async remove(id: string, tenantId: string) {
    const endpoint = await this.prisma.webhookEndpoint.findFirst({ where: { id, tenantId } });
    if (!endpoint) throw new NotFoundException('Webhook endpoint not found');
    return this.prisma.webhookEndpoint.delete({ where: { id } });
  }

  async getDeliveries(endpointId: string, tenantId: string) {
    const endpoint = await this.prisma.webhookEndpoint.findFirst({
      where: { id: endpointId, tenantId },
    });
    if (!endpoint) throw new NotFoundException('Webhook endpoint not found');

    return this.prisma.webhookDelivery.findMany({
      where: { endpointId },
      orderBy: { createdAt: 'desc' },
      take: 100,
    });
  }

  async fire(event: WebhookEventType, payload: Record<string, any>, tenantId: string) {
    const endpoints = await this.prisma.webhookEndpoint.findMany({
      where: {
        tenantId,
        isActive: true,
        events: { has: event },
      },
    });

    for (const endpoint of endpoints) {
      const delivery = await this.prisma.webhookDelivery.create({
        data: {
          endpointId: endpoint.id,
          event,
          payload: { ...payload, event, timestamp: new Date().toISOString() },
        },
      });

      await this.rabbitmq.publish(WEBHOOK_QUEUE, {
        pattern: 'webhook.deliver',
        data: {
          deliveryId: delivery.id,
          endpointId: endpoint.id,
          url: endpoint.url,
          secret: endpoint.secret,
          event,
          payload: delivery.payload,
        },
      });
    }
  }

  async sendTest(id: string, tenantId: string) {
    await this.fire(WebhookEventType.CUSTOMER_CREATED, { test: true }, tenantId);
    return { message: 'Test event queued' };
  }

  async replayDelivery(deliveryId: string, tenantId: string) {
    const originalDelivery = await this.prisma.webhookDelivery.findFirst({
        where: { id: deliveryId, endpoint: { tenantId } },
        include: { endpoint: true }
    });

    if (!originalDelivery) {
        throw new NotFoundException('Delivery not found');
    }

    const { endpoint, event, payload } = originalDelivery;

    const delivery = await this.prisma.webhookDelivery.create({
      data: {
        endpointId: endpoint.id,
        event,
        payload: payload as any, // reuse the exact same payload
      },
    });

    await this.rabbitmq.publish(WEBHOOK_QUEUE, {
      pattern: 'webhook.deliver',
      data: {
        deliveryId: delivery.id,
        endpointId: endpoint.id,
        url: endpoint.url,
        secret: endpoint.secret,
        event,
        payload: delivery.payload,
      },
    });

    return { message: 'Delivery replay queued', deliveryId: delivery.id };
  }
}
