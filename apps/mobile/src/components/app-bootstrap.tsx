import type { PropsWithChildren } from 'react';
import { useEffect } from 'react';
import { useLinkStore } from '../store/link-store';

export function AppBootstrap({ children }: PropsWithChildren) {
  const initialize = useLinkStore((state) => state.initialize);

  useEffect(() => {
    void initialize();
  }, [initialize]);

  return children;
}
