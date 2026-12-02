import nodemailer from 'nodemailer';
import Notification from '../models/Notification.js';

let transporter;

function mailer() {
  if (!process.env.SMTP_HOST || !process.env.SMTP_USER || !process.env.SMTP_PASS) return null;
  transporter ||= nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: Number(process.env.SMTP_PORT || 587),
    secure: Number(process.env.SMTP_PORT) === 465,
    auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
  });
  return transporter;
}

/**
 * Create an in-app notification and, when SMTP is configured, send an email.
 * Notification/email failures must never break the user's core action.
 */
export async function notify(user, title, message, link = '/') {
  if (!user?._id) return;
  try {
    await Notification.create({ user: user._id, title, message, link });
  } catch (error) {
    console.error('Could not create notification:', error.message);
    return;
  }

  const transport = mailer();
  if (!transport || !user.email) return;

  // Fire-and-forget: email is a side effect, not part of the request result.
  transport
    .sendMail({ from: process.env.EMAIL_FROM, to: user.email, subject: title, text: message })
    .catch((error) => console.error('Email notification failed:', error.message));
}
