import { Mail, MessageCircle, Phone } from "lucide-react";
import { telLink, whatsAppLink } from "@/lib/phone";

// WhatsApp / call / email buttons. The phone number is only passed in when the
// member allows it (directory_members() hides it otherwise).
export function ContactButtons({
  name,
  phone,
  email,
  labels,
}: {
  name: string;
  phone: string | null;
  email: string | null;
  labels: { whatsapp: string; call: string; email: string };
}) {
  const cls = "flex size-11 items-center justify-center rounded-full border hover:bg-muted";
  return (
    <div className="flex shrink-0 gap-1">
      {phone ? (
        <>
          <a
            href={whatsAppLink(phone)}
            target="_blank"
            rel="noopener noreferrer"
            className={cls}
            aria-label={`${labels.whatsapp} ${name}`}
          >
            <MessageCircle className="size-5 text-success" aria-hidden />
          </a>
          <a href={telLink(phone)} className={cls} aria-label={`${labels.call} ${name}`}>
            <Phone className="size-5" aria-hidden />
          </a>
        </>
      ) : null}
      {email ? (
        <a href={`mailto:${email}`} className={cls} aria-label={`${labels.email} ${name}`}>
          <Mail className="size-5" aria-hidden />
        </a>
      ) : null}
    </div>
  );
}
