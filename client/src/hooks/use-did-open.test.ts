import { useState } from 'react';
import { describe, expect, it } from 'vitest';
import { renderHook } from '@testing-library/react';
import { useDidOpen } from './use-did-open';

/** Counts how many times a dialog would have reset itself. */
function useResets(open: boolean) {
  const [resets, setResets] = useState(0);
  const opened = useDidOpen(open);
  if (opened) setResets((n) => n + 1);
  return resets;
}

describe('useDidOpen', () => {
  it('fires once each time open turns on', () => {
    const { result, rerender } = renderHook(({ open }) => useResets(open), {
      initialProps: { open: false },
    });
    expect(result.current).toBe(0);

    rerender({ open: true });
    rerender({ open: true });
    expect(result.current).toBe(1);

    rerender({ open: false });
    expect(result.current).toBe(1);
    rerender({ open: true });
    expect(result.current).toBe(2);
  });

  it('fires when the dialog mounts already open', () => {
    const { result } = renderHook(() => useResets(true));
    expect(result.current).toBe(1);
  });
});
