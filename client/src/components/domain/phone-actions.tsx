import { MessageCircle, Phone } from 'lucide-react';
import { phoneDigits } from '@leados/shared';
import { buttonClasses } from '@/components/ui/button';
import { useCurrentUser, useSession } from '@/providers/session';

/** Call and WhatsApp buttons for a phone number. Renders nothing if the number can't be dialled. */
export function PhoneActions({ phone, firstName }: { phone: string; firstName?: string }) {
  const me = useCurrentUser();
  const { companyName } = useSession();
  const digits = phoneDigits(phone);
  if (!digits) return null;
  const greeting = `Hi${firstName ? ` ${firstName}` : ''}, this is ${me.firstName}${companyName ? ` from ${companyName}` : ''}. `;
  const button = buttonClasses({ variant: 'ghost', size: 'sm', iconOnly: true });
  return (
    <span className="inline-flex shrink-0">
      <a href={`tel:+${digits}`} className={button} aria-label={`Call ${phone}`} title="Call">
        <Phone aria-hidden />
      </a>
      <a
        href={`https://wa.me/${digits}?text=${encodeURIComponent(greeting)}`}
        target="_blank"
        rel="noreferrer noopener"
        className={button}
        aria-label={`WhatsApp ${phone} (opens in a new tab)`}
        title="WhatsApp"
      >
        <MessageCircle aria-hidden />
      </a>
    </span>
  );
}
