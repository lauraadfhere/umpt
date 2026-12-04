import { brandedEmail, escapeEmailHtml } from "@/lib/branded-email";

type EmailLocale = "en" | "fr" | "es" | "ar";

function emailLocale(locale: string | null | undefined): EmailLocale {
  const base = locale?.toLowerCase().split("-")[0];
  return base === "fr" || base === "es" || base === "ar" ? base : "en";
}

function emailSubject(value: string) {
  return value.replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim().slice(0, 160);
}

function paragraph(text: string) {
  return `<p style="margin:0 0 16px;font-size:15px;line-height:1.7;color:#202020">${escapeEmailHtml(text)}</p>`;
}

function quotedMessage(text: string) {
  return `<blockquote style="margin:20px 0;padding:14px 16px;background:#f5f5f5;border:1px solid #d8d8d8;font-size:15px;line-height:1.7;color:#202020;white-space:pre-wrap">${escapeEmailHtml(text)}</blockquote>`;
}

function action(label: string, url: string) {
  return `<p style="margin:26px 0">
    <a href="${escapeEmailHtml(url)}" style="display:inline-block;padding:12px 18px;background:#050505;color:#fff;text-decoration:none;font-size:14px;font-weight:700">${escapeEmailHtml(label)}</a>
  </p>`;
}

const COPY = {
  en: {
    commentSubject: "A reply to your comment on Buriet",
    commentHeading: "The conversation continued",
    commentIntro: "Hello {name}, the Buriet editorial team replied to your comment.",
    viewDiscussion: "View the discussion",
    contactReceivedSubject: "We received your message",
    contactReceivedHeading: "Thanks for getting in touch",
    contactReceived: "Hello {name}, your message has reached the Buriet team. We’ll reply to this email address.",
    contactReplySubject: "A reply from Buriet: {subject}",
    contactReplyHeading: "A reply from the Buriet team",
    contactReplyIntro: "Hello {name}, here is our response to your message about “{subject}”.",
    replyBelow: "Our reply",
    ignore: "If you did not expect this message, you can ignore it.",
  },
  fr: {
    commentSubject: "Une réponse à votre commentaire sur Buriet",
    commentHeading: "La conversation continue",
    commentIntro: "Bonjour {name}, l’équipe éditoriale de Buriet a répondu à votre commentaire.",
    viewDiscussion: "Voir la discussion",
    contactReceivedSubject: "Nous avons bien reçu votre message",
    contactReceivedHeading: "Merci de nous avoir contactés",
    contactReceived: "Bonjour {name}, votre message est bien arrivé à l’équipe Buriet. Nous répondrons à cette adresse e-mail.",
    contactReplySubject: "Réponse de Buriet : {subject}",
    contactReplyHeading: "Réponse de l’équipe Buriet",
    contactReplyIntro: "Bonjour {name}, voici notre réponse à votre message concernant « {subject} ».",
    replyBelow: "Notre réponse",
    ignore: "Si vous n’attendiez pas ce message, vous pouvez l’ignorer.",
  },
  es: {
    commentSubject: "Respuesta a tu comentario en Buriet",
    commentHeading: "La conversación continúa",
    commentIntro: "Hola {name}, el equipo editorial de Buriet ha respondido a tu comentario.",
    viewDiscussion: "Ver conversación",
    contactReceivedSubject: "Hemos recibido tu mensaje",
    contactReceivedHeading: "Gracias por escribirnos",
    contactReceived: "Hola {name}, el equipo de Buriet ha recibido tu mensaje. Responderemos a esta dirección de correo.",
    contactReplySubject: "Respuesta de Buriet: {subject}",
    contactReplyHeading: "Respuesta del equipo de Buriet",
    contactReplyIntro: "Hola {name}, aquí tienes nuestra respuesta sobre «{subject}».",
    replyBelow: "Nuestra respuesta",
    ignore: "Si no esperabas este mensaje, puedes ignorarlo.",
  },
  ar: {
    commentSubject: "رد على تعليقك في Buriet",
    commentHeading: "تستمر المحادثة",
    commentIntro: "مرحبًا {name}، ردّ فريق Buriet التحريري على تعليقك.",
    viewDiscussion: "عرض المناقشة",
    contactReceivedSubject: "لقد استلمنا رسالتك",
    contactReceivedHeading: "شكرًا لتواصلك معنا",
    contactReceived: "مرحبًا {name}، وصلت رسالتك إلى فريق Buriet. سنرد على عنوان البريد هذا.",
    contactReplySubject: "رد من Buriet: {subject}",
    contactReplyHeading: "رد من فريق Buriet",
    contactReplyIntro: "مرحبًا {name}، إليك ردنا على رسالتك بشأن «{subject}».",
    replyBelow: "ردنا",
    ignore: "إذا لم تكن تتوقع هذه الرسالة، يمكنك تجاهلها.",
  },
} as const;

function interpolate(template: string, values: Record<string, string>) {
  return template.replace(/\{(\w+)\}/g, (_match, key: string) => values[key] ?? "");
}

export async function commentReplyEmail(locale: string | null | undefined, name: string, reply: string, discussionUrl: string) {
  const copy = COPY[emailLocale(locale)];
  const safeName = name.trim() || "Reader";
  const intro = interpolate(copy.commentIntro, { name: safeName });
  return {
    subject: copy.commentSubject,
    text: `${intro}\n\n${reply}\n\n${copy.viewDiscussion}: ${discussionUrl}`,
    html: await brandedEmail(
      emailLocale(locale),
      copy.commentHeading,
      `${paragraph(intro)}${quotedMessage(reply)}${action(copy.viewDiscussion, discussionUrl)}`,
    ),
  };
}

export async function contactAcknowledgementEmail(locale: string | null | undefined, name: string) {
  const copy = COPY[emailLocale(locale)];
  const intro = interpolate(copy.contactReceived, { name: name.trim() || "Reader" });
  return {
    subject: copy.contactReceivedSubject,
    text: `${intro}\n\n${copy.ignore}`,
    html: await brandedEmail(emailLocale(locale), copy.contactReceivedHeading, `${paragraph(intro)}${paragraph(copy.ignore)}`),
  };
}

export async function contactReplyEmail(locale: string | null | undefined, name: string, subject: string, reply: string) {
  const copy = COPY[emailLocale(locale)];
  const safeName = name.trim() || "Reader";
  const safeSubject = emailSubject(subject) || copy.contactReplyHeading;
  const intro = interpolate(copy.contactReplyIntro, { name: safeName, subject: safeSubject });
  return {
    subject: interpolate(copy.contactReplySubject, { subject: safeSubject }),
    text: `${intro}\n\n${copy.replyBelow}:\n${reply}\n\n${copy.ignore}`,
    html: await brandedEmail(
      emailLocale(locale),
      copy.contactReplyHeading,
      `${paragraph(intro)}<h2 style="margin:22px 0 10px;font-size:16px;color:#050505">${copy.replyBelow}</h2>${quotedMessage(reply)}${paragraph(copy.ignore)}`,
    ),
  };
}
