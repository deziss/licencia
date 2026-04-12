import { Injectable, OnModuleInit, OnModuleDestroy, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as amqplib from 'amqplib';

export interface QueueMessage {
  pattern: string;
  data: any;
}

@Injectable()
export class RabbitMqService implements OnModuleInit, OnModuleDestroy {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  private connection: any = null;
  private channel: amqplib.Channel | null = null;
  private readonly logger = new Logger(RabbitMqService.name);
  private reconnectTimer: NodeJS.Timeout | null = null;

  constructor(private configService: ConfigService) {}

  async onModuleInit() {
    await this.connect();
  }

  async onModuleDestroy() {
    if (this.reconnectTimer) clearTimeout(this.reconnectTimer);
    await this.channel?.close();
    await this.connection?.close();
  }

  private async connect(): Promise<void> {
    const url = this.configService.get<string>('rabbitmq.url');
    if (!url) {
      this.logger.warn('RABBITMQ_URL not set, running without queue');
      return;
    }

    try {
      this.connection = await amqplib.connect(url);
      this.channel = await this.connection.createChannel();
      await this.channel!.prefetch(10);

      this.connection.on('error', (err) => {
        this.logger.error(`RabbitMQ connection error: ${err.message}`);
        this.scheduleReconnect();
      });
      this.connection.on('close', () => {
        this.logger.warn('RabbitMQ connection closed');
        this.scheduleReconnect();
      });

      this.logger.log('RabbitMQ connected');
    } catch (error) {
      this.logger.error(`Failed to connect to RabbitMQ: ${error.message}`);
      this.scheduleReconnect();
    }
  }

  private scheduleReconnect(): void {
    if (this.reconnectTimer) return;
    this.reconnectTimer = setTimeout(async () => {
      this.reconnectTimer = null;
      await this.connect();
    }, 5000);
  }

  async assertQueue(queue: string, options?: amqplib.Options.AssertQueue): Promise<void> {
    await this.channel?.assertQueue(queue, { durable: true, ...options });
  }

  async publish(queue: string, message: QueueMessage): Promise<boolean> {
    if (!this.channel) {
      this.logger.warn(`Cannot publish to ${queue}: no channel`);
      return false;
    }
    await this.assertQueue(queue);
    return this.channel.sendToQueue(
      queue,
      Buffer.from(JSON.stringify(message)),
      { persistent: true },
    );
  }

  async consume(
    queue: string,
    handler: (msg: QueueMessage) => Promise<void>,
  ): Promise<void> {
    if (!this.channel) {
      this.logger.warn(`Cannot consume ${queue}: no channel`);
      return;
    }
    await this.assertQueue(queue);
    await this.channel.consume(queue, async (msg) => {
      if (!msg) return;
      try {
        const parsed: QueueMessage = JSON.parse(msg.content.toString());
        await handler(parsed);
        this.channel!.ack(msg);
      } catch (error) {
        this.logger.error(`Error processing message from ${queue}: ${error.message}`);
        // Retry up to 3 times, then dead-letter
        const retryCount = (msg.properties.headers?.['x-retry-count'] || 0) + 1;
        if (retryCount <= 3) {
          this.channel!.nack(msg, false, false);
          setTimeout(() => {
            this.channel?.sendToQueue(queue, msg.content, {
              persistent: true,
              headers: { 'x-retry-count': retryCount },
            });
          }, Math.pow(2, retryCount) * 1000);
        } else {
          this.logger.error(`Max retries exceeded for message in ${queue}`);
          this.channel!.ack(msg);
        }
      }
    });
  }
}
