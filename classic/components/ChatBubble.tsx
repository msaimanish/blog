'use client';

import { memo, useCallback, useEffect, useRef, useState } from 'react';
import ReactMarkdown from 'react-markdown';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import {
  ArrowDown, ArrowUp, ArrowUpRight, Boxes, Check, ChevronDown, Copy, Mail, Plus, RotateCcw,
  Sparkles, Square, Trophy, X, Zap,
} from 'lucide-react';
import { CHAT_LIMIT, HISTORY_LIMIT, questions } from '@/lib/chat';
import ChatBot from './ChatBot';

type Turn = {
  question: string;
  answer?: string;
  error?: string;
  status: 'pending' | 'answered' | 'failed' | 'stopped';
};

function isExternal(href?: string) {
  if (!href) return false;
  try {
    const url = new URL(href, window.location.href);
    return ['http:', 'https:'].includes(url.protocol) &&
      ![window.location.origin, 'https://www.msaimanish.tech', 'https://msaimanish.tech'].includes(url.origin);
  } catch {
    return false;
  }
}

/** Links to this site's pages stay on it, wherever it is served from. The bare address is the 3D site's. */
const BASE = process.env.NEXT_PUBLIC_BASE ?? '';
function local(href?: string) {
  if (!BASE || !href) return href;
  const path = href.replace(/^https:\/\/(www\.)?msaimanish\.tech(?=\/|$)/, '').replace(/^\/#(blog|contact)$/, '/$1'); // the model writes these two like the sections
  if (path !== href && /^\/?$/.test(path)) return '/';
  return /^\/(?!\/)/.test(path) && path !== BASE && !path.startsWith(`${BASE}/`) ? BASE + path : path;
}

/** Addresses written out in an answer become links too. Those already inside one are left alone. */
const linked = (text: string) => text.replace(/(\]\(|\[|<)?(https?:\/\/[^\s<>()[\]]*[^\s<>()[\].,;:!?'"*_])/g, (all, inside, url) => inside ? all : `<${url}>`);

const starters = [
  { question: questions.projects, Icon: Boxes },
  { question: questions.latest, Icon: Zap },
  { question: questions.awards, Icon: Trophy },
];

function Welcome({ ask }: { ask: (question: string) => void }) {
  return (
    <div className="chat-welcome"
      onPointerMove={event => {
        if (event.pointerType !== 'mouse') return;
        const welcome = event.currentTarget;
        const rect = welcome.getBoundingClientRect();
        welcome.style.setProperty('--look-x', `${(event.clientX - rect.left) / rect.width * 8 - 4}px`);
        welcome.style.setProperty('--look-y', `${Math.min(3, (event.clientY - rect.top - 50) / 35)}px`);
      }}
      onPointerLeave={event => {
        event.currentTarget.style.removeProperty('--look-x');
        event.currentTarget.style.removeProperty('--look-y');
      }}
    >
      <div className="bot-sky" aria-hidden="true">
        <div className="bot-orbit" />
        <ChatBot />
        <Sparkles size={18} /><Sparkles size={13} />
      </div>
      <h2>Ask about Manish</h2>
      <p>Explore his projects, skills and experience.</p>
      <div className="chat-starters">
        {starters.map(({ question, Icon }) => (
          <button key={question} type="button" onClick={() => ask(question)}>
            <Icon size={18} aria-hidden="true" />
            {question}
            <ArrowUpRight size={16} aria-hidden="true" />
          </button>
        ))}
      </div>
    </div>
  );
}

const Reply = memo(function Reply({ text, leave }: { text: string; leave: () => void }) {
  const [copyState, setCopyState] = useState('Copy');
  useEffect(() => {
    if (copyState === 'Copy') return;
    const timer = window.setTimeout(() => setCopyState('Copy'), 2200);
    return () => window.clearTimeout(timer);
  }, [copyState]);

  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setCopyState('Copied');
    } catch {
      setCopyState('Select text to copy');
    }
  }

  return (
    <div className="chat-response">
      <div className="chat-markdown">
        <ReactMarkdown
          skipHtml
          components={{
            a: ({ href, children }) => (
              <a href={local(href)} target={isExternal(href) ? '_blank' : undefined} rel="noreferrer"
                onClick={() => { if (!isExternal(href)) leave(); }}>{children}</a>
            ),
            img: () => null,
          }}
        >{linked(text)}</ReactMarkdown>
      </div>
      <button className="chat-copy" type="button" onClick={copy} aria-live="polite">
        {copyState === 'Copied' ? <Check size={13} /> : <Copy size={13} />} {copyState}
      </button>
    </div>
  );
});

export default function ChatBubble() {
  const reduced = useReducedMotion();
  const [rolled, setRolled] = useState(false);
  const [open, setOpen] = useState(false);
  const [seen, setSeen] = useState<Turn>();
  const [more, setMore] = useState(false);
  const [input, setInput] = useState('');
  const [turns, setTurns] = useState<Turn[]>([]);
  const dock = useRef<HTMLDivElement>(null);
  const launcher = useRef<HTMLButtonElement>(null);
  const composer = useRef<HTMLTextAreaElement>(null);
  const history = useRef<HTMLDivElement>(null);
  const request = useRef<AbortController | null>(null);
  const last = turns.at(-1);
  const busy = last?.status === 'pending';
  const unread = !open && seen !== last && (last?.status === 'answered' || last?.status === 'failed');

  useEffect(() => {
    // The launcher only unrolls at the top, including Safari's elastic overscroll.
    const syncLauncher = () => setRolled(window.scrollY > 0);
    syncLauncher();
    window.addEventListener('scroll', syncLauncher, { passive: true });
    window.addEventListener('pageshow', syncLauncher);
    return () => {
      window.removeEventListener('scroll', syncLauncher);
      window.removeEventListener('pageshow', syncLauncher);
      request.current?.abort();
    };
  }, []);

  function minimize() {
    setOpen(false);
    requestAnimationFrame(() => launcher.current?.focus({ preventScroll: true }));
  }

  // A link to a part of this site closes the chat, which would otherwise cover what it leads to.
  const leave = useCallback(() => setOpen(false), []);

  useEffect(() => {
    if (!open) return;
    if (window.matchMedia('(pointer: fine)').matches) composer.current?.focus({ preventScroll: true });
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') minimize();
    };
    const outside = (e: PointerEvent) => {
      if (!dock.current?.contains(e.target as Node)) setOpen(false);
    };
    // Keep the composer above the mobile keyboard, including iOS viewport panning.
    const viewport = window.visualViewport;
    const style = dock.current?.style;
    function fit() {
      if (!viewport || viewport.scale !== 1) return;
      style?.setProperty('--chat-height', viewport.height + 'px');
      style?.setProperty('--keyboard', Math.max(0, innerHeight - viewport.offsetTop - viewport.height) + 'px');
    }
    fit();
    viewport?.addEventListener('resize', fit);
    viewport?.addEventListener('scroll', fit);
    document.addEventListener('keydown', onKey);
    document.addEventListener('pointerdown', outside);
    return () => {
      viewport?.removeEventListener('resize', fit);
      viewport?.removeEventListener('scroll', fit);
      style?.removeProperty('--chat-height');
      style?.removeProperty('--keyboard');
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('pointerdown', outside);
    };
  }, [open]);

  useEffect(() => {
    if (open) setSeen(last);
  }, [open, last]);

  useEffect(() => {
    const box = history.current;
    if (!open || !box) return;
    // Keep the beginning of long answers visible without scrolling the page.
    box.scrollTop = box.querySelector<HTMLElement>('.chat-turn:last-child')?.offsetTop ?? 0;
    const measure = () => setMore(box.scrollHeight - box.scrollTop - box.clientHeight > 24);
    const observer = new ResizeObserver(measure);
    observer.observe(box);
    if (box.firstElementChild) observer.observe(box.firstElementChild);
    box.addEventListener('scroll', measure, { passive: true });
    return () => {
      observer.disconnect();
      box.removeEventListener('scroll', measure);
    };
  }, [open, last]);

  useEffect(() => {
    const field = composer.current;
    if (!field) return;
    field.style.height = 'auto';
    field.style.height = field.scrollHeight + 'px';
  }, [input, open]);

  function stop() {
    request.current?.abort();
    request.current = null;
    setTurns(previous => previous.map(t => t.status === 'pending' ? { ...t, status: 'stopped' } : t));
  }

  function reset() {
    request.current?.abort();
    request.current = null;
    setTurns([]);
    setInput('');
    composer.current?.focus({ preventScroll: true });
  }

  async function ask(raw: string, retry = false) {
    const question = raw.trim();
    if (!question || request.current) return;
    const previous = retry ? turns.slice(0, -1) : turns;
    const controller = new AbortController();
    request.current = controller;
    if (window.matchMedia('(pointer: fine)').matches) composer.current?.focus({ preventScroll: true });
    setTurns([...previous, { question, status: 'pending' }]);

    // Never feed network errors or canceled requests to the model as conversation.
    const messages = previous.filter(t => t.answer).slice(-Math.floor(HISTORY_LIMIT / 2))
      .flatMap(t => [{ role: 'user', content: t.question }, { role: 'assistant', content: t.answer }]);
    messages.push({ role: 'user', content: question });

    try {
      const response = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ messages }),
        signal: controller.signal,
      });
      const { message } = await response.json();
      if (typeof message !== 'string' || !message.trim()) throw new Error('Empty reply');
      if (controller.signal.aborted) return;
      const turn: Turn = response.ok
        ? { question, status: 'answered', answer: message }
        : { question, status: 'failed', error: message };
      setTurns([...previous, turn]);
    } catch {
      if (!controller.signal.aborted) setTurns([...previous, { question, status: 'failed' }]);
    } finally {
      if (request.current === controller) request.current = null;
    }
  }

  return (
    <div ref={dock} className="chat-dock" data-open={open}>
      <button
        ref={launcher}
        className="chat-launch"
        data-rolled={rolled || open}
        data-busy={busy}
        data-unread={unread}
        onClick={() => setOpen(value => !value)}
        aria-label={open ? 'Minimize chat' : unread ? 'Ask about Manish, new reply' : 'Ask about Manish'}
        aria-expanded={open}
        aria-controls={open ? 'portfolio-chat-panel' : undefined}
        type="button"
      >
        <span className="chat-orb" aria-hidden="true"><ChatBot /><ChevronDown size={22} /></span>
        <span className="chat-label" aria-hidden="true">{unread ? 'View new reply' : 'Ask about Manish'}</span>
        {unread && <span className="chat-badge" />}
      </button>

      <AnimatePresence>
        {open && (
          <motion.section
            key="panel"
            id="portfolio-chat-panel"
            className="chat-panel"
            aria-label="Ask about Manish"
            role="dialog"
            initial={{ opacity: 0, scale: .84, y: 18 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: .92, y: 12, transition: { duration: reduced ? 0 : .16 } }}
            transition={reduced ? { duration: 0 } : { type: 'spring', stiffness: 395, damping: 30 }}
          >
            <div className="chat-toolbar">
              {last ? <ChatBot /> : <Sparkles size={17} aria-hidden="true" />}
              <strong>{last ? 'Ask about Manish' : 'Portfolio AI'}</strong>
              {last && <button type="button" onClick={reset} aria-label="New chat" title="New chat"><Plus size={18} /></button>}
              <button type="button" onClick={minimize} aria-label="Close chat" title="Minimize"><X size={18} /></button>
            </div>

            <div className="chat-body">
              <div className="chat-content" ref={history}>
                {!last ? <Welcome ask={ask} /> : (
                  <div className="chat-log" role="log" aria-label="Conversation" aria-live="polite">
                    {turns.map(({ question, status, answer, error }, i) => (
                      <div className="chat-turn" key={i}>
                        <div className="chat-question">{question}</div>
                        {answer && <Reply text={answer} leave={leave} />}
                        {status === 'pending' && (
                          <div className="chat-wait"><i /><i /><i /><span className="sr-only">Thinking…</span></div>
                        )}
                        {(status === 'stopped' || status === 'failed') && (
                          <div className="chat-retry">
                            {status === 'stopped' ? 'Reply stopped.' : error ?? 'I couldn’t reach the assistant.'}
                            {i === turns.length - 1 && (
                              <button type="button" onClick={() => ask(question, true)}><RotateCcw size={14} /> Try again</button>
                            )}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {more && last && (
                <button
                  className="chat-down"
                  type="button"
                  aria-label="Scroll to latest reply"
                  onClick={() => {
                    const box = history.current;
                    if (box) box.scrollTo({ top: box.scrollHeight, behavior: reduced ? 'instant' : 'smooth' });
                  }}
                >
                  <ArrowDown size={16} />
                </button>
              )}
            </div>
            <form className="chat-compose" onSubmit={e => {
              e.preventDefault();
              if (!input.trim() || request.current) return;
              void ask(input);
              setInput('');
            }}>
              <textarea
                ref={composer}
                value={input}
                onChange={e => setInput(e.target.value)}
                onKeyDown={e => {
                  if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
                    e.preventDefault();
                    e.currentTarget.form?.requestSubmit();
                  }
                }}
                rows={1}
                placeholder={last ? 'Ask a follow-up…' : 'Ask a question…'}
                maxLength={CHAT_LIMIT}
                aria-label="Your question"
                autoComplete="off"
                enterKeyHint="send"
              />
              {busy ? (
                <button key="stop" type="button" onClick={stop} aria-label="Stop response" title="Stop response"><Square size={14} fill="currentColor" /></button>
              ) : (
                <button key="send" type="submit" disabled={!input.trim()} aria-label="Send" title="Send"><ArrowUp size={19} /></button>
              )}
            </form>
            <div className="chat-foot">
              <span>{input.length > CHAT_LIMIT - 80 ? `${input.length} / ${CHAT_LIMIT}` : 'AI can make mistakes.'}</span>
              <a href="mailto:msaimanishreddy123@gmail.com"><Mail size={13} /> Email Manish</a>
            </div>
          </motion.section>
        )}
      </AnimatePresence>
    </div>
  );
}
