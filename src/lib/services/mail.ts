import { createTransport } from 'nodemailer';
import { env } from '../env';

/**
 * Sends the password reset link when SMTP_URL and MAIL_FROM are configured. Without them the link
 * is printed in development only; in production the admin hands out links from /quan-tri.
 */
export async function sendResetLink(to: string, link: string) {
  if (!env.smtpUrl || !env.mailFrom) {
    if (!env.production) console.info(`[dev] password reset link for ${to}: ${link}`);
    return;
  }
  await createTransport(env.smtpUrl).sendMail({
    from: env.mailFrom,
    to,
    subject: 'Đặt lại mật khẩu — Chùa Lộc Uyển',
    text: `Mở liên kết sau trong 60 phút để đặt lại mật khẩu:\n${link}\n\nNếu bạn không yêu cầu, hãy bỏ qua thư này.`,
  });
}
