import { screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { useSession } from '@/providers/session';
import { jsonResponse, renderWithSession } from '@/test/utils';
import { PhoneActions } from './phone-actions';

const user = { id: 'u1', firstName: 'Asha', lastName: 'Rao', email: 'asha@example.com' };

function SignedIn({ phone }: { phone: string }) {
  return useSession().status === 'authenticated' ? (
    <PhoneActions phone={phone} firstName="Riya" />
  ) : null;
}

afterEach(() => vi.unstubAllGlobals());

describe('PhoneActions', () => {
  it('links to a call and a WhatsApp chat with a greeting', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: RequestInfo | URL) =>
        String(input instanceof Request ? input.url : input).includes('/auth/status')
          ? jsonResponse({ success: true, data: { needsSetup: false, companyName: 'Acme' } })
          : jsonResponse({ success: true, data: { accessToken: 't', expiresIn: 900, user } }),
      ),
    );
    renderWithSession(<SignedIn phone="098450 12345" />);
    expect(await screen.findByRole('link', { name: 'Call 098450 12345' })).toHaveAttribute(
      'href',
      'tel:+919845012345',
    );
    expect(screen.getByRole('link', { name: /^WhatsApp/ })).toHaveAttribute(
      'href',
      `https://wa.me/919845012345?text=${encodeURIComponent('Hi Riya, this is Asha from Acme. ')}`,
    );
  });
});
