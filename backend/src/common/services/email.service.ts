import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as nodemailer from 'nodemailer';

@Injectable()
export class EmailService {
  private readonly logger = new Logger(EmailService.name);
  private transporter: nodemailer.Transporter;

  constructor(private config: ConfigService) {
    const host = this.config.get<string>('SMTP_HOST');
    const port = this.config.get<number>('SMTP_PORT') ?? 587;
    const user = this.config.get<string>('SMTP_USER');
    const pass = this.config.get<string>('SMTP_PASS');

    if (host && user) {
      this.transporter = nodemailer.createTransport({
        host,
        port,
        secure: port === 465,
        auth: { user, pass },
      });
    } else {
      // Fallback: log emails to console (dev mode)
      this.transporter = nodemailer.createTransport({ jsonTransport: true });
    }
  }

  async sendInvite(opts: {
    to: string;
    tenantName: string;
    inviterName: string;
    role: string;
    token: string;
  }) {
    const appUrl = this.config.get<string>('APP_URL') ?? 'http://localhost:5173';
    const link = `${appUrl}/invite?token=${opts.token}`;

    const html = `
      <div style="font-family:sans-serif;max-width:480px;margin:0 auto">
        <h2 style="color:#4f46e5">You've been invited to join ${opts.tenantName}</h2>
        <p><strong>${opts.inviterName}</strong> has invited you to join <strong>${opts.tenantName}</strong> as <strong>${opts.role.replace('_', ' ').toLowerCase()}</strong>.</p>
        <p style="margin:24px 0">
          <a href="${link}" style="background:#4f46e5;color:#fff;padding:12px 24px;border-radius:6px;text-decoration:none;font-weight:600">
            Accept Invitation
          </a>
        </p>
        <p style="color:#6b7280;font-size:13px">This link expires in 7 days. If you didn't expect this invitation, you can ignore this email.</p>
        <hr style="border:none;border-top:1px solid #e5e7eb;margin:24px 0"/>
        <p style="color:#9ca3af;font-size:12px">Licencia — Software Licensing Platform</p>
      </div>
    `;

    const info = await this.transporter.sendMail({
      from: this.config.get<string>('SMTP_FROM') ?? '"Licencia" <noreply@licencia.dev>',
      to: opts.to,
      subject: `You've been invited to join ${opts.tenantName} on Licencia`,
      html,
    });

    // In dev (jsonTransport), log the invite link so it's usable without SMTP
    if (!this.config.get<string>('SMTP_HOST')) {
      this.logger.log(`[DEV] Invite link for ${opts.to}: ${link}`);
    }

    return info;
  }
}
