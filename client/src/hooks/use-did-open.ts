import { useState } from 'react';

/**
 * True during the render in which `open` turns on. Dialogs use it to reset their local state as
 * they open, while rendering, instead of in an effect that would first paint the stale values.
 */
export function useDidOpen(open: boolean): boolean {
  const [wasOpen, setWasOpen] = useState(false);
  if (open !== wasOpen) setWasOpen(open);
  return open && !wasOpen;
}
