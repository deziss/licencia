import { Injectable, OnModuleInit, Logger } from '@nestjs/common';
import { RabbitMqService } from '../queue/rabbitmq.service';
import { PrismaService } from '../prisma/prisma.service';
import * as crypto from 'crypto';
import * as https from 'https';
import * as http from 'http';
import { WEBHOOK_HEADER_PREFIX } from '../common/constants/app.constants';

const WEBHOOK_QUEUE = 'webhook.deliver';

@Injectable()
export class WebhookProcessor implements OnModuleInit {
  private readonly logger = new Logger(WebhookProcessor.name);

  constructor(
    private rabbitmq: RabbitMqService,
    private prisma: PrismaService,
  ) {}

  async onModuleInit() {
    await this.rabbitmq.consume(WEBHOOK_QUEUE, async (msg) => {
      await this.deliver(msg.data);
    });
  }

  private async deliver(data: {
    deliveryId: string;
    endpointId: string;
    url: string;
    secret: string;
    event: string;
    payload: any;
  }) {
    const body = JSON.stringify(data.payload);
    const timestamp = Math.floor(Date.now() / 1000);
    const signature = crypto
      .createHmac('sha256', data.secret)
      .update(`${timestamp}.${body}`)
      .digest('hex');

    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      [`${WEBHOOK_HEADER_PREFIX}-Event`]: data.event,
      [`${WEBHOOK_HEADER_PREFIX}-Delivery`]: data.deliveryId,
      [`${WEBHOOK_HEADER_PREFIX}-Signature`]: `sha256=${signature}`,
      [`${WEBHOOK_HEADER_PREFIX}-Timestamp`]: String(timestamp),
    };

    const start = Date.now();
    let responseStatus: number | null = null;
    let responseBody = '';
    let success = false;

    try {
      const result = await this.httpPost(data.url, body, headers);
      responseStatus = result.status;
      responseBody = result.body.substring(0, 500);
      success = result.status >= 200 && result.status < 300;
    } catch (err) {
      responseBody = err.message;
    }

    const durationMs = Date.now() - start;

    const delivery = await this.prisma.webhookDelivery.update({
      where: { id: data.deliveryId },
      data: {
        responseStatus,
        responseBody,
        durationMs,
        success,
        deliveredAt: success ? new Date() : null,
        attempts: { increment: 1 },
      },
    });

    if (!success && delivery.attempts < delivery.maxAttempts) {
      // Schedule retry with exponential backoff
      const delays = [30, 60, 120, 300, 600]; // seconds
      const delaySeconds = delays[delivery.attempts - 1] ?? 600;
      const nextRetryAt = new Date(Date.now() + delaySeconds * 1000);

      await this.prisma.webhookDelivery.update({
        where: { id: data.deliveryId },
        data: { nextRetryAt },
      });

      // Re-queue after delay
      setTimeout(async () => {
        await this.rabbitmq.publish(WEBHOOK_QUEUE, {
          pattern: 'webhook.deliver',
          data,
        });
      }, delaySeconds * 1000);
    }
  }

  private httpPost(
    url: string,
    body: string,
    headers: Record<string, string>,
  ): Promise<{ status: number; body: string }> {
    return new Promise((resolve, reject) => {
      const parsed = new URL(url);
      const lib = parsed.protocol === 'https:' ? https : http;
      const req = lib.request(
        { ...parsed, method: 'POST', headers: { ...headers, 'Content-Length': Buffer.byteLength(body) } },
        (res) => {
          let data = '';
          res.on('data', (chunk) => (data += chunk));
          res.on('end', () => resolve({ status: res.statusCode ?? 0, body: data }));
        },
      );
      req.on('error', reject);
      req.setTimeout(10000, () => { req.destroy(); reject(new Error('Request timeout')); });
      req.write(body);
      req.end();
    });
  }
}
