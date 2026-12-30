import { useState } from 'react';
import { describe, it } from 'vitest';
import { act, screen } from '@testing-library/react';
import { useLocation } from 'react-router';
import { renderWithRouter } from '@/test/utils';
import { useSearchFlag } from './use-search-flag';

function Page() {
  const [opened, setOpened] = useState(0);
  const newRequested = useSearchFlag('new');
  if (newRequested) setOpened((n) => n + 1);
  const { search } = useLocation();
  return <p>{`opened ${opened}, search "${search}"`}</p>;
}

describe('useSearchFlag', () => {
  it('reacts once to ?new=1 and removes it from the URL, keeping other params', async () => {
    const { router } = renderWithRouter(<Page />, { initialEntries: ['/?new=1&who=everyone'] });
    await screen.findByText('opened 1, search "?who=everyone"');

    // Asking again on the same page (e.g. from the command palette) works too.
    await act(() => router.navigate('/?new=1'));
    await screen.findByText('opened 2, search ""');
  });
});
