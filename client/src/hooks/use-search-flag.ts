import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router';

/**
 * A one-shot URL flag such as `?new=1` (sent by quick actions). Returns true during the render in
 * which the flag appears, so the page can react right away, then tidies it out of the URL.
 */
export function useSearchFlag(name: string): boolean {
  const [params, setParams] = useSearchParams();
  const present = params.get(name) === '1';
  const [seen, setSeen] = useState(false);
  if (present !== seen) setSeen(present);

  useEffect(() => {
    if (!present) return;
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        next.delete(name);
        return next;
      },
      { replace: true },
    );
  }, [present, name, setParams]);

  return present && !seen;
}
