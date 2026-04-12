import {
  Injectable, NotFoundException, ConflictException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { RabbitMqService } from '../queue/rabbitmq.service';
import { WebhookEventType } from '@prisma/client';
import { IsString, IsOptional, IsArray, IsBoolean, IsUrl } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';
import * as crypto from 'crypto';

export class CreateWebhookDto {
  @ApiProperty() @IsUrl() url: string;
  @ApiProperty({ type: [String] }) @IsArray() events: WebhookEventType[];
  @ApiProperty({ required: false }) @IsOptional() @IsString() description?: string;
}

const WEBHOOK_QUEUE = 'webhook.deliver';

@Injectable()
export class WebhooksService {
  constructor(
    private prisma: PrismaService,
    private rabbitmq: RabbitMqService,
  ) {}

  async create(dto: CreateWebhookDto, tenantId: string) {
    const secret = crypto.randomBytes(32).toString('hex');
    return this.prisma.webhookEndpoint.create({
      data: { tenantId, url: dto.url, events: dto.events, description: dto.description, secret },
      // Never return secret after this call
    });
  }

  async findAll(tenantId: string) {
    return this.prisma.webhookEndpoint.findMany({
      where: { tenantId },
      select: { id: true, url: true, events: true, isActive: true, description: true, createdAt: true },
    });
  }

  async update(id: string, dto: Partial<CreateWebhookDto> & { isActive?: boolean }, tenantId: string) {
    const endpoint = await this.prisma.webhookEndpoint.findFirst({ where: { id, tenantId } });
    if (!endpoint) throw new NotFoundException('Webhook endpoint not found');
    return this.prisma.webhookEndpoint.update({
      where: { id },
      data: { url: dto.url, events: dto.events as any, description: dto.description, isActive: dto.isActive },
    });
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
}
