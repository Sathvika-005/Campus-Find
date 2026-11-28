import nodemailer from 'nodemailer';
import Notification from '../models/Notification.js';
let transporter;
function mailer() {
  if (!process.env.SMTP_HOST || !process.env.SMTP_USER || !process.env.SMTP_PASS) return null;
  transporter ||= nodemailer.createTransport({ host: process.env.SMTP_HOST, port: Number(process.env.SMTP_PORT || 587), secure: Number(process.env.SMTP_PORT) === 465, auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS } });
  return transporter;
}
export async function notify(user, title, message, link = '/') {
  if (!user) return;
  await Notification.create({ user: user._id, title, message, link });
  const transport = mailer();
  if (transport && user.email) await transport.sendMail({ from: process.env.EMAIL_FROM, to: user.email, subject: title, text: message });
}
