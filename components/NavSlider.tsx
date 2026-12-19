'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useRef, useState, type CSSProperties } from 'react';

const links = [
  { href: '/', label: 'About' },
  { href: '/contact', label: 'Contact' },
  { href: '/blog', label: 'Blog' },
];

const slot = (index: number) => ({ '--index': index } as CSSProperties);

export default function NavSlider() {
  const path = usePathname();
  const active = path.startsWith('/blog') ? 2 : path.startsWith('/contact') ? 1 : 0;
  const [isDocked, setIsDocked] = useState(false);
  const nav = useRef<HTMLElement>(null);

  useEffect(() => {
    const wide = window.matchMedia('(min-width: 1320px)');
    let docked = false;
    let settle: number;
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    function syncDock() {
      // Hysteresis keeps the dock stable during inertial scroll and small reversals.
      const next = wide.matches && window.scrollY > (docked ? 56 : 120);
      if (next === docked) return;
      window.clearTimeout(settle);
      const el = nav.current;
      if (el && wide.matches && !motion.matches) {
        el.dataset.moving = next ? 'left' : 'right';
        settle = window.setTimeout(() => { delete el.dataset.moving; }, 540);
      } else if (el) delete el.dataset.moving;
      docked = next;
      setIsDocked(next);
    }
    syncDock();
    wide.addEventListener('change', syncDock);
    window.addEventListener('scroll', syncDock, { passive: true });
    return () => {
      window.clearTimeout(settle);
      wide.removeEventListener('change', syncDock);
      window.removeEventListener('scroll', syncDock);
    };
  }, []);

  useEffect(() => {
    const el = nav.current;
    if (!el || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    // Move the specular reflection independently of the glass and the hit targets.
    const light = el.querySelector<HTMLElement>('.nav-light')!;
    function move(e: PointerEvent) {
      if (!el || e.pointerType !== 'mouse') return;
      const r = el.getBoundingClientRect();
      light.style.transform = `translate3d(${e.clientX - r.left}px,${e.clientY - r.top}px,0)`;
    }
    el.addEventListener('pointermove', move, { passive: true });
    return () => el.removeEventListener('pointermove', move);
  }, []);

  return (
    <header className={`nav-wrap${isDocked ? ' nav-wrap--docked' : ''}`}>
      <nav ref={nav} className="nav-glass" aria-label="Main navigation">
        <span className="nav-reflection" aria-hidden="true"><span className="nav-light" /></span>
        <span className="nav-lens" style={slot(active)} aria-hidden="true"><span /></span>
        {links.map((link, index) => (
          <Link key={link.href} href={link.href} style={slot(index)}
            className={`nav-link${active === index ? ' active' : ''}`}
            aria-current={active === index ? 'page' : undefined}>
            {link.label}
          </Link>
        ))}
        <a href="https://drive.google.com/file/d/1NwHeAfLlHy0C4XLX3pwSqAOSp6fMOiTP/view"
          target="_blank" rel="noopener noreferrer" style={slot(links.length)}
          className="nav-link nav-resume" aria-label="View resume on Google Drive (opens in a new tab)"
          title="View resume on Google Drive (opens in a new tab)">
          Resume
        </a>
      </nav>
    </header>
  );
}
