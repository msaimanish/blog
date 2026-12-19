'use client';

import { useEffect, useRef, useState } from 'react';
import { Check, Copy } from 'lucide-react';

export default function CopyAddress({ email }: { email: string }) {
  const [state, setState] = useState<'idle' | 'copied' | 'manual'>('idle');
  const reset = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(reset.current), []);
  async function copy() {
    window.clearTimeout(reset.current);
    try {
      await navigator.clipboard.writeText(email);
      setState('copied');
      reset.current = window.setTimeout(() => setState('idle'), 2400);
    } catch {
      setState('manual');
    }
  }
  return (
    <>
      <button type="button" className="copy-address" onClick={copy} aria-live="polite">
        {state === 'copied' ? <><Check size={16} /> Copied</> : <><Copy size={16} /> Copy email</>}
      </button>
      {state === 'manual' && <input aria-label="Email address" readOnly value={email} autoFocus onFocus={e => e.target.select()} />}
    </>
  );
}
