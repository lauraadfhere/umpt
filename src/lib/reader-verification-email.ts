import { brandedEmail, escapeEmailHtml } from "@/lib/branded-email";

const COPY = {
  en: {
    subject: "Confirm your Buriet email",
    heading: "Confirm your email",
    greeting: "Hello",
    intro: "Confirm this email address to continue to your reader account and submit your contribution.",
    action: "Confirm email address",
    expiry: "This link expires in 20 minutes and can only be used once.",
    ignore: "If you did not request this, you can ignore this message.",
  },
  fr: {
    subject: "Confirmez votre adresse e-mail Buriet",
    heading: "Confirmez votre adresse e-mail",
    greeting: "Bonjour",
    intro: "Confirmez cette adresse pour accéder à votre espace lecteur et envoyer votre contribution.",
    action: "Confirmer l’adresse e-mail",
    expiry: "Ce lien expire dans 20 minutes et ne peut être utilisé qu’une seule fois.",
    ignore: "Si vous n’êtes pas à l’origine de cette demande, ignorez ce message.",
  },
  es: {
    subject: "Confirma tu correo de Buriet",
    heading: "Confirma tu correo",
    greeting: "Hola",
    intro: "Confirma esta dirección para acceder a tu espacio de lector y enviar tu contribución.",
    action: "Confirmar correo",
    expiry: "Este enlace caduca en 20 minutos y solo se puede usar una vez.",
    ignore: "Si no solicitaste esto, puedes ignorar este mensaje.",
  },
  ar: {
    subject: "تأكيد بريدك الإلكتروني في Buriet",
    heading: "أكّد بريدك الإلكتروني",
    greeting: "مرحبًا",
    intro: "أكّد هذا العنوان لمتابعة استخدام مساحة القارئ وإرسال مساهمتك.",
    action: "تأكيد البريد الإلكتروني",
    expiry: "تنتهي صلاحية هذا الرابط بعد 20 دقيقة ويمكن استخدامه مرة واحدة فقط.",
    ignore: "إذا لم تطلب ذلك، يمكنك تجاهل هذه الرسالة.",
  },
} as const;

export async function readerVerificationEmail(locale: string, displayName: string, verifyUrl: string) {
  const copy = COPY[locale as keyof typeof COPY] ?? COPY.en;
  const name = displayName.trim() || "Reader";
  const safeName = escapeEmailHtml(name);
  const safeUrl = escapeEmailHtml(verifyUrl);

  return {
    subject: copy.subject,
    text: `${copy.greeting} ${name},\n\n${copy.intro}\n\n${verifyUrl}\n\n${copy.expiry} ${copy.ignore}`,
    html: await brandedEmail(
      locale,
      copy.heading,
      `<p style="font-size:15px;line-height:1.7">${copy.greeting} ${safeName},</p>
       <p style="font-size:15px;line-height:1.7">${copy.intro}</p>
       <p style="margin:28px 0">
         <a href="${safeUrl}" style="display:inline-block;padding:13px 20px;background:#050505;color:#fff;text-decoration:none;font-size:15px;font-weight:700">${copy.action}</a>
       </p>
       <p style="font-size:13px;line-height:1.7;color:#52616b">${copy.expiry}</p>
       <p style="font-size:13px;line-height:1.7;color:#52616b">${copy.ignore}</p>`,
    ),
  };
}
