'use client';

import { useEffect } from 'react';

// Keep the original project illustrations in place until a 3D frame is ready.
export default function PortfolioObjects() {
  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    import('./portfolioRenderer').then(({ mount }) => {
      if (!signal.aborted) mount(controller);
    }).catch(() => {
      // Keep the static illustrations if the graphics bundle is unavailable.
      controller.abort();
    });
    return () => controller.abort();
  }, []);

  return null;
}
