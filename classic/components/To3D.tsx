'use client';

import { useEffect, useState } from 'react';

/** The way back to the 3D site, unless this browser was sent here because it can't draw it. */
export default function To3D() {
  const [shown, setShown] = useState(false);
  useEffect(() => { try { setShown(sessionStorage.getItem('no3d') !== 'none'); } catch { setShown(true); } }, []);
  if (!shown) return null;
  return (
    // A plain link on purpose: it leaves this site for the one at the root.
    // eslint-disable-next-line @next/next/no-html-link-for-pages
    <a className="glass to-3d" href="/" onClick={() => { try { sessionStorage.setItem('no3d', 'asked'); } catch { /* private window */ } }}>
      3D version
    </a>
  );
}
