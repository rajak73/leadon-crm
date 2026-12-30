import { Fragment } from 'react';
import { useLeadsByPhone } from '@/api/leads';
import { Callout } from '@/components/ui/callout';
import { TextLink } from '@/components/ui/link';
import { useDebouncedValue } from '@/hooks/use-debounced-value';
import { personName } from '@/lib/format';

interface SamePhoneNoticeProps {
  phone: string;
  /** The lead being viewed or edited, so it isn't reported as its own duplicate. */
  exceptId?: string;
  /** Called when a link to the other lead is followed (e.g. to close a dialog). */
  onOpen?: () => void;
  className?: string;
}

/** Warns that other leads already have this phone number. */
export function SamePhoneNotice({ phone, exceptId, onOpen, className }: SamePhoneNoticeProps) {
  const { data: matches = [] } = useLeadsByPhone(useDebouncedValue(phone, 400), exceptId);
  if (!matches.length) return null;
  return (
    <Callout tone="warning" title="Possible duplicate" className={className}>
      Same phone number as{' '}
      {matches.map((m, i) => (
        <Fragment key={m.id}>
          {i > 0 && ', '}
          <TextLink to={`/leads/${m.id}`} onClick={onOpen}>
            {personName(m)}
          </TextLink>
        </Fragment>
      ))}
      .
    </Callout>
  );
}
