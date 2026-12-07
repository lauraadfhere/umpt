import { brandedEmail, escapeEmailHtml, getPublicSiteUrl } from "@/lib/branded-email";
import type { Book } from "@/lib/catalog";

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

const BOOK_ANNOUNCEMENT_COPY = {
  en: {
    subject: "New book from Buriet: {title}",
    heading: "A new book to explore",
    intro: "We’ve added a new title to the Buriet book collection.",
    by: "By {authors}",
    action: "Explore the book",
    unsubscribe: "You’re receiving this because you subscribed to Buriet updates. Unsubscribe from book announcements.",
  },
  fr: {
    subject: "Nouveau livre chez Buriet : {title}",
    heading: "Un nouveau livre à découvrir",
    intro: "Un nouveau titre vient de rejoindre la collection de livres Buriet.",
    by: "Par {authors}",
    action: "Découvrir le livre",
    unsubscribe: "Vous recevez cet e-mail car vous êtes abonné aux actualités Buriet. Se désabonner des annonces de livres.",
  },
  es: {
    subject: "Nuevo libro de Buriet: {title}",
    heading: "Un nuevo libro para descubrir",
    intro: "Hemos añadido un nuevo título a la colección de libros de Buriet.",
    by: "Por {authors}",
    action: "Ver el libro",
    unsubscribe: "Recibes este correo porque te suscribiste a las novedades de Buriet. Cancelar las novedades de libros.",
  },
  ar: {
    subject: "كتاب جديد من Buriet: {title}",
    heading: "كتاب جديد بانتظار اكتشافك",
    intro: "أضفنا عنواناً جديداً إلى مجموعة كتب Buriet.",
    by: "بقلم {authors}",
    action: "اكتشف الكتاب",
    unsubscribe: "تصلك هذه الرسالة لأنك اشتركت في تحديثات Buriet. إلغاء الاشتراك في إعلانات الكتب.",
  },
} as const;

function interpolate(template: string, values: Record<string, string>) {
  return template.replace(/\{(\w+)\}/g, (_match, key: string) => values[key] ?? "");
}

export async function bookAnnouncementEmail(
  locale: string | null | undefined,
  book: Pick<Book, "slug" | "title" | "authors" | "excerpt" | "description" | "cover">,
  unsubscribeUrl: string,
) {
  const language = emailLocale(locale);
  const copy = BOOK_ANNOUNCEMENT_COPY[language];
  const title = book.title.replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim().slice(0, 180);
  const authors = book.authors.join(", ") || "Buriet";
  const description = (book.description || book.excerpt).trim().slice(0, 1_200);
  const siteUrl = getPublicSiteUrl();
  const bookUrl = `${siteUrl}/${language}/books/${encodeURIComponent(book.slug)}`;
  let coverUrl = "";
  if (book.cover) {
    try {
      const parsed = new URL(book.cover, siteUrl);
      if (parsed.protocol === "https:") coverUrl = parsed.toString();
    } catch {
      coverUrl = "";
    }
  }
  const subject = interpolate(copy.subject, { title });
  const safeBookUrl = escapeEmailHtml(bookUrl);
  const safeUnsubscribeUrl = escapeEmailHtml(unsubscribeUrl);
  const image = coverUrl
    ? `<p style="margin:22px 0;text-align:center"><a href="${safeBookUrl}"><img src="${escapeEmailHtml(coverUrl)}" alt="${escapeEmailHtml(title)}" width="220" style="display:inline-block;width:220px;max-width:100%;height:auto;border:1px solid #dedede"></a></p>`
    : "";
  const byline = interpolate(copy.by, { authors: escapeEmailHtml(authors) });
  const textByline = interpolate(copy.by, { authors });
  const content = `<p style="font-size:15px;line-height:1.7;color:#202020">${escapeEmailHtml(copy.intro)}</p>
    ${image}
    <h2 style="margin:20px 0 8px;font-size:19px;line-height:1.4;color:#111">${escapeEmailHtml(title)}</h2>
    <p style="margin:0 0 14px;font-size:13px;color:#52616b">${byline}</p>
    <p style="font-size:15px;line-height:1.7;color:#202020;white-space:pre-line">${escapeEmailHtml(description)}</p>
    <p style="margin:26px 0"><a href="${safeBookUrl}" style="display:inline-block;padding:12px 18px;background:#050505;color:#fff;text-decoration:none;font-size:14px;font-weight:700">${escapeEmailHtml(copy.action)}</a></p>
    <p style="margin:30px 0 0;border-top:1px solid #dedede;padding-top:16px;font-size:12px;line-height:1.6;color:#52616b"><a href="${safeUnsubscribeUrl}" style="color:#333;text-decoration:underline">${escapeEmailHtml(copy.unsubscribe)}</a></p>`;

  return {
    subject,
    text: `${copy.intro}\n\n${title}\n${textByline}\n\n${description}\n\n${copy.action}: ${bookUrl}\n\n${copy.unsubscribe} ${unsubscribeUrl}`,
    html: await brandedEmail(language, copy.heading, content),
  };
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

export async function contactReplyEmail(locale: string | null | undefined, name: string, subject: string, reply: { text: string; html: string }) {
  const copy = COPY[emailLocale(locale)];
  const safeName = name.trim() || "Reader";
  const safeSubject = emailSubject(subject) || copy.contactReplyHeading;
  const intro = interpolate(copy.contactReplyIntro, { name: safeName, subject: safeSubject });
  const replyBlock = reply.html
    ? `<div style="margin:20px 0;padding:14px 16px;background:#f5f5f5;border:1px solid #d8d8d8;font-size:15px;line-height:1.7;color:#202020">${reply.html}</div>`
    : quotedMessage(reply.text);
  return {
    subject: interpolate(copy.contactReplySubject, { subject: safeSubject }),
    text: `${intro}\n\n${copy.replyBelow}:\n${reply.text}\n\n${copy.ignore}`,
    html: await brandedEmail(
      emailLocale(locale),
      copy.contactReplyHeading,
      `${paragraph(intro)}<h2 style="margin:22px 0 10px;font-size:16px;color:#050505">${copy.replyBelow}</h2>${replyBlock}${paragraph(copy.ignore)}`,
    ),
  };
}
