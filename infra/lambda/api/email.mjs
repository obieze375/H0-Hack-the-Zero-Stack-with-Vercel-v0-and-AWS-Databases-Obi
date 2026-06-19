import { SESClient, SendEmailCommand } from "@aws-sdk/client-ses";

const ses = new SESClient({});
const fromEmail = process.env.SES_FROM_EMAIL || "";
const sesIdentity = process.env.SES_IDENTITY || "";
const previewMode = process.env.ENABLE_EMAIL_PREVIEW === "true";

export function isEmailConfigured() {
  return Boolean(fromEmail && sesIdentity);
}

export async function sendAccountEmail({ to, subject, text, html }) {
  if (!isEmailConfigured()) {
    console.log(
      JSON.stringify({
        level: "info",
        event: "email_console_fallback",
        to,
        subject,
        text,
      })
    );
    return { delivered: false, channel: "console", preview: text };
  }

  await ses.send(
    new SendEmailCommand({
      Source: fromEmail,
      Destination: { ToAddresses: [to] },
      Message: {
        Subject: { Data: subject, Charset: "UTF-8" },
        Body: {
          Text: { Data: text, Charset: "UTF-8" },
          Html: html ? { Data: html, Charset: "UTF-8" } : undefined,
        },
      },
    })
  );

  return { delivered: true, channel: "ses" };
}

export function buildUsernameHint(username) {
  const name = String(username || "");
  if (name.length <= 2) {
    return `Your username has ${name.length} character(s).`;
  }

  const prefix = name.slice(0, 2);
  const suffix = name.slice(-2);
  const maskedMiddle = "*".repeat(Math.max(0, name.length - 4));

  return `Your username starts with "${prefix}", ends with "${suffix}", and has ${name.length} characters (${prefix}${maskedMiddle}${suffix}).`;
}

export function genericRecoveryMessage() {
  return "If that email is registered, we sent instructions to the inbox.";
}

export function withPreview(payload, delivery) {
  if (!previewMode) return payload;
  return {
    ...payload,
    deliveryPreview: delivery.preview || delivery.text,
    deliveryChannel: delivery.channel,
  };
}
