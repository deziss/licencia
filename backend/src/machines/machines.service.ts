import {
  Injectable,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../common/services/audit.service';
import { AuditAction } from '@prisma/client';
import { DeactivateMachineDto } from './dto/machine.dto';

@Injectable()
export class MachinesService {
  constructor(
    private prisma: PrismaService,
    private audit: AuditService,
  ) {}

  async findAll(tenantId: string, licenseKeyId?: string) {
    return this.prisma.licenseActivation.findMany({
      where: {
        licenseKey: { tenantId },
        ...(licenseKeyId ? { licenseKeyId } : {}),
      },
      include: {
        licenseKey: {
          select: { id: true, key: true, status: true, customerId: true },
        },
      },
      orderBy: { lastSeenAt: 'desc' },
    });
  }

  async findOne(id: string, tenantId: string) {
    const machine = await this.prisma.licenseActivation.findFirst({
      where: { id, licenseKey: { tenantId } },
      include: {
        licenseKey: {
          select: {
            id: true,
            key: true,
            status: true,
            customerId: true,
            type: true,
          },
        },
      },
    });

    if (!machine) {
      throw new NotFoundException('Machine not found');
    }
    return machine;
  }

  async deactivate(
    id: string,
    tenantId: string,
    userId: string,
    dto?: DeactivateMachineDto,
  ) {
    const machine = await this.findOne(id, tenantId);

    if (machine.deactivatedAt) {
      throw new BadRequestException('Machine is already deactivated');
    }

    await this.prisma.$transaction([
      this.prisma.licenseActivation.update({
        where: { id },
        data: { deactivatedAt: new Date() },
      }),
      this.prisma.licenseKey.update({
        where: { id: machine.licenseKeyId },
        data: { activationCount: { decrement: 1 } },
      }),
    ]);

    await this.audit.log({
      userId,
      tenantId,
      action: AuditAction.LICENSE_ACTIVATE,
      resource: 'machine',
      resourceId: machine.id,
      metadata: {
        event: 'deactivated',
        hardwareId: machine.hardwareId,
        reason: dto?.reason,
      },
    });

    return { message: 'Machine deactivated successfully' };
  }
}
