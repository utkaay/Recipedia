import { outlookReady, sendOutlookMail } from "./outlook.js";
import nodemailer from "nodemailer";

export function mailConfigured() {
  if (process.env.MAIL_PROVIDER === "outlook") return outlookReady();
  if (process.env.MAIL_PROVIDER && process.env.MAIL_PROVIDER !== "smtp")
    return false;
  const port = Number(process.env.SMTP_PORT);
  return Boolean(
    process.env.SMTP_HOST &&
      Number.isInteger(port) &&
      port > 0 &&
      port <= 65535 &&
      process.env.SMTP_USER &&
      process.env.SMTP_PASS &&
      process.env.MAIL_FROM
  );
}

export async function sendResetCode(email, code) {
  const subject = "Recipedia password reset";
  const text = [
    "Use this code in Recipedia to reset your password.",
    code,
    "The code expires in 10 minutes. Do not share it.",
    "If you did not request a password reset, you can ignore this email.",
  ].join("\n\n");
  if (process.env.MAIL_PROVIDER === "outlook") {
    return sendOutlookMail(email, subject, text);
  }

  const port = Number(process.env.SMTP_PORT);
  const localTest =
    process.env.NODE_ENV === "test" && process.env.SMTP_HOST === "127.0.0.1";
  const transport = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port,
    secure: port === 465,
    requireTLS: !localTest,
    auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
    connectionTimeout: 10000,
    greetingTimeout: 10000,
    socketTimeout: 15000,
    disableFileAccess: true,
    disableUrlAccess: true,
  });

  await transport.sendMail({
    from: process.env.MAIL_FROM,
    to: email,
    subject,
    text,
  });
}
