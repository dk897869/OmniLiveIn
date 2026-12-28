import nodemailer from 'nodemailer';
import { env, hasSmtp, isTest } from '../config/env.js';
import { logger } from '../config/logger.js';

let transporter: nodemailer.Transporter | null = null;

function getTransporter(): nodemailer.Transporter | null {
  if (!hasSmtp) return null;
  if (!transporter) {
    transporter = nodemailer.createTransport({
      host: env.SMTP_HOST,
      port: env.SMTP_PORT,
      secure: env.SMTP_PORT === 465,
      auth: {
        user: env.SMTP_USER,
        pass: env.SMTP_PASS,
      },
    });
  }
  return transporter;
}

export interface EmailMessage {
  to: string;
  subject: string;
  html: string;
  text: string;
}

export async function sendEmail(message: EmailMessage): Promise<{ delivered: boolean; mode: 'smtp' | 'dev_log' }> {
  const tx = getTransporter();
  if (!tx) {
    if (!isTest) {
      logger.info(
        { to: message.to, subject: message.subject },
        '[DEV EMAIL] SMTP not configured — email logged instead of delivered'
      );
    }
    return { delivered: false, mode: 'dev_log' };
  }

  try {
    await tx.sendMail({
      from: env.SMTP_FROM,
      to: message.to,
      subject: message.subject,
      html: message.html,
      text: message.text,
    });
    return { delivered: true, mode: 'smtp' };
  } catch (err) {
    logger.error({ err, to: message.to, subject: message.subject }, 'Failed to send email via SMTP');
    return { delivered: false, mode: 'dev_log' };
  }
}

export async function sendVerificationEmail(to: string, fullName: string, token: string, otp: string) {
  const verifyUrl = `${env.CLIENT_URL.split(',')[0]}/verify-email?token=${encodeURIComponent(token)}`;
  return sendEmail({
    to,
    subject: 'Verify your OmniLiveIn account',
    text: `Hi ${fullName}, verify your OmniLiveIn account using code ${otp} or open: ${verifyUrl}`,
    html: `
      <div style="font-family:Arial,sans-serif;background:#060818;color:#fff;padding:24px;border-radius:12px;">
        <h2 style="color:#00D4FF;margin:0 0 12px;">Welcome to OmniLiveIn</h2>
        <p>Hi ${fullName},</p>
        <p>Use this 6-digit verification code to confirm your email:</p>
        <div style="font-size:28px;font-weight:bold;letter-spacing:6px;background:#10152D;padding:12px 20px;border-radius:8px;display:inline-block;margin:12px 0;">${otp}</div>
        <p>Or verify directly using the link below:</p>
        <p><a href="${verifyUrl}" style="color:#EC4899;">Verify Email Address</a></p>
        <p style="color:#A0A8C0;font-size:12px;">This link and OTP expire in 30 minutes.</p>
      </div>
    `,
  });
}

export async function sendPasswordResetEmail(to: string, fullName: string, token: string) {
  const resetUrl = `${env.CLIENT_URL.split(',')[0]}/reset-password?token=${encodeURIComponent(token)}`;
  return sendEmail({
    to,
    subject: 'Reset your OmniLiveIn password',
    text: `Hi ${fullName}, reset your password at: ${resetUrl} (expires in 30 minutes).`,
    html: `
      <div style="font-family:Arial,sans-serif;background:#060818;color:#fff;padding:24px;border-radius:12px;">
        <h2 style="color:#7C3AED;margin:0 0 12px;">Password Reset Request</h2>
        <p>Hi ${fullName},</p>
        <p>Click the link below to set a new password:</p>
        <p><a href="${resetUrl}" style="color:#00D4FF;">Reset Password</a></p>
        <p style="color:#A0A8C0;font-size:12px;">If you did not request this, you can safely ignore this email. This link expires in 30 minutes.</p>
      </div>
    `,
  });
}

export async function sendPaymentConfirmationEmail(
  to: string,
  fullName: string,
  planName: string,
  amountInr: number,
  invoiceNumber: string,
  endDate: Date
) {
  return sendEmail({
    to,
    subject: `OmniLiveIn Subscription Confirmed (${invoiceNumber})`,
    text: `Hi ${fullName}, your ${planName} (₹${amountInr}) is active until ${endDate.toDateString()}. Invoice: ${invoiceNumber}.`,
    html: `
      <div style="font-family:Arial,sans-serif;background:#060818;color:#fff;padding:24px;border-radius:12px;">
        <h2 style="color:#22C55E;margin:0 0 12px;">Payment Confirmed</h2>
        <p>Hi ${fullName},</p>
        <p>Thank you for upgrading to <strong>${planName}</strong>.</p>
        <ul>
          <li>Invoice: <strong>${invoiceNumber}</strong></li>
          <li>Amount Paid: <strong>₹${amountInr}</strong></li>
          <li>Valid Until: <strong>${endDate.toISOString().slice(0, 10)}</strong></li>
          <li>Auto-Renew: <strong>Off</strong></li>
        </ul>
      </div>
    `,
  });
}
