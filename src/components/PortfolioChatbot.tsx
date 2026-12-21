import { useCallback, useEffect, useRef, useState, type FormEvent, type KeyboardEvent as ReactKeyboardEvent } from 'react';
import { MessageCircle, RefreshCw, Send, X } from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import AntonFigure from './anton/AntonFigure';
import CursorShotFX from './anton/CursorShotFX';
import { useAnton } from './anton/useAnton';
import { readChatStream } from '../utils/chatStream';
import './anton/anton.css';

interface ChatMessage {
  id: string;
  sender: 'user' | 'assistant';
  text: string;
  failed?: boolean;
}

const STORAGE_KEY = 'rango_chat_history'; // Retain existing visitors' conversations.
const WELCOME: ChatMessage = {
  id: 'welcome',
  sender: 'assistant',
  text: "Hi, I'm Anton, Arsalan's personal agent. How may I help you?",
};
const PROMPTS = [
  'Which project best shows his AI engineering?',
  'Tell me about his automation experience',
  'What is his technical stack?',
  'Is he available to hire?',
];
const INTERNAL_SECTIONS = new Set(['work', 'skills', 'experience', 'about', 'footer']);

function initialMessages(): ChatMessage[] {
  try {
    const saved = JSON.parse(sessionStorage.getItem(STORAGE_KEY) || 'null');
    if (Array.isArray(saved)) {
      const valid = saved
        .filter((m) => m && typeof m.text === 'string' && (m.sender === 'user' || m.sender === 'assistant'))
        .slice(-40);
      if (valid.length) return valid.map((m) => (m.id === 'welcome' ? WELCOME : m));
    }
  } catch {
    // Chat still works without storage.
  }
  return [WELCOME];
}

export default function PortfolioChatbot({ activeSection: _activeSection = 'home' }: { activeSection?: string }) {
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>(initialMessages);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);

  const openChat = useCallback(() => setOpen(true), []);
  const anton = useAnton(open, openChat);

  const inputRef = useRef<HTMLInputElement>(null);
  const mobileLauncherRef = useRef<HTMLButtonElement>(null);
  const logRef = useRef<HTMLDivElement>(null);
  const controller = useRef<AbortController | null>(null);
  const inFlight = useRef(false);

  const close = useCallback(() => {
    setOpen(false);
    requestAnimationFrame(() => {
      if (anton.desktop) {
        anton.stageRef.current?.focus();
      } else {
        mobileLauncherRef.current?.focus();
      }
    });
  }, [anton.desktop, anton.stageRef]);

  useEffect(() => () => controller.current?.abort(), []);

  useEffect(() => {
    try {
      sessionStorage.setItem(STORAGE_KEY, JSON.stringify(messages.slice(-40)));
    } catch {
      // Optional.
    }
  }, [messages]);

  useEffect(() => {
    if (open) inputRef.current?.focus();
  }, [open]);

  useEffect(() => {
    const log = logRef.current;
    if (log) log.scrollTop = log.scrollHeight;
  }, [messages, busy, open]);

  useEffect(() => {
    if (!open) return;
    const onEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close();
    };
    document.addEventListener('keydown', onEscape);
    return () => document.removeEventListener('keydown', onEscape);
  }, [open, close]);

  async function send(text: string, retry = false) {
    const trimmed = text.trim();
    if (!trimmed || inFlight.current) return;
    inFlight.current = true;
    setBusy(true);
    setError(false);
    setInput('');

    const clean = messages.filter((m) => !m.failed && m.text && m.id !== 'welcome');
    const history =
      retry && clean.at(-1)?.sender === 'user'
        ? clean
        : [...clean, { id: crypto.randomUUID(), sender: 'user' as const, text: trimmed }];
    const id = crypto.randomUUID();
    setMessages([WELCOME, ...history, { id, sender: 'assistant', text: '' }]);

    controller.current = new AbortController();
    const timeout = setTimeout(() => controller.current?.abort(), 45000);
    try {
      const response = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messages: history.slice(-10).map(({ sender, text: msgText }) => ({ sender, text: msgText })),
        }),
        signal: controller.current.signal,
      });
      if (!response.ok || !response.body) {
        throw new Error(response.status === 429 ? 'rate-limit' : 'unavailable');
      }
      await readChatStream(response.body, (streamed) =>
        setMessages((prev) => prev.map((m) => (m.id === id ? { ...m, text: streamed } : m))),
      );
    } catch (err) {
      const fallbackText =
        err instanceof Error && err.message === 'rate-limit'
          ? 'A few too many messages right now. Please try again in 10 minutes or email Arsalan directly.'
          : 'The chat service is unavailable right now. Please retry or email Arsalan at arsalanqasim400@gmail.com.';
      setMessages((prev) =>
        prev.map((m) =>
          m.id === id ? { ...m, text: m.text ? `${m.text}\n\n${fallbackText}` : fallbackText, failed: true } : m,
        ),
      );
      setError(true);
    } finally {
      clearTimeout(timeout);
      setBusy(false);
      inFlight.current = false;
    }
  }

  function handleStageKeyDown(e: ReactKeyboardEvent<HTMLDivElement>) {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      anton.markGreeted();
      setOpen(true);
    }
  }

  const stageTransform =
    anton.deleteState === 'deleting'
      ? `translate3d(${anton.offset.x}px, ${anton.offset.y}px, 0) scale(0.08) rotate(220deg)`
      : `translate3d(${anton.offset.x}px, ${anton.offset.y}px, 0)`;

  const showDeleteZone = anton.desktop && (anton.isDragging || anton.deleteState === 'deleting');
  const stageClasses = [
    'anton-stage',
    anton.isDragging ? 'is-dragging' : '',
    anton.isReturning ? 'is-returning' : '',
    anton.deleteState === 'deleting' ? 'is-deleting' : '',
    open ? 'is-chat-open' : '',
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <aside className="anton-companion" aria-label="Anton portfolio assistant" data-anton-obstacle="true">
      {/* Desktop: transparent live 3D companion directly on the page */}
      {anton.desktop && anton.deleteState !== 'removed' && (
        <>
          <div
            ref={anton.stageRef}
            className={stageClasses}
            style={{ transform: stageTransform }}
            role="button"
            tabIndex={open ? -1 : 0}
            aria-label="Chat with Anton — click to open chat or drag to move"
            aria-expanded={open}
            aria-controls="anton-chat"
            aria-hidden={open || anton.deleteState === 'deleting'}
            onKeyDown={handleStageKeyDown}
            {...anton.stageHandlers}
          >
            <div
              className={`anton-speech-bubble ${!open && anton.deleteState === 'alive' && anton.speechText ? 'is-visible' : ''}`}
              role="status"
              aria-live="polite"
            >
              <span>{anton.speechText ?? ''}</span>
            </div>

            <AntonFigure
              performance={anton.performance}
              render3D={anton.render3D}
              aimTarget={anton.aimTarget}
              onShotTrigger={anton.triggerShotFX}
              onStatus={anton.setSceneStatus}
            />
          </div>

          {/* Bottom-center circular delete drop target, revealed only while dragging */}
          <div
            ref={anton.deleteZoneRef}
            className={[
              'anton-delete-zone',
              showDeleteZone ? 'is-visible' : '',
              anton.isOverDelete ? 'is-armed' : '',
              anton.deleteState === 'deleting' ? 'is-puffing' : '',
            ]
              .filter(Boolean)
              .join(' ')}
            aria-hidden="true"
          >
            <span className="anton-delete-puff" />
            <X size={22} strokeWidth={2} />
          </div>

          <CursorShotFX shot={anton.activeShot} onComplete={anton.clearShotFX} />
        </>
      )}

      {/* Mobile (< 768px): compact circular chat launcher */}
      {!anton.desktop && !open && (
        <button
          ref={mobileLauncherRef}
          type="button"
          className="anton-mobile-launcher"
          onClick={() => setOpen(true)}
          aria-label="Chat with Anton"
          aria-expanded={false}
          aria-controls="anton-chat"
        >
          <MessageCircle size={22} strokeWidth={1.85} />
        </button>
      )}

      {/* Simple minimal right-side chat drawer */}
      {open && (
        <section
          id="anton-chat"
          role="dialog"
          aria-label="Chat with Anton"
          aria-modal="false"
          className="anton-chat"
        >
          <header className="anton-chat-header">
            <h2>Anton</h2>
            <div className="anton-header-actions">
              <button
                type="button"
                className="anton-icon-btn"
                aria-label="Reset conversation"
                title="Reset conversation"
                disabled={busy}
                onClick={() => {
                  setMessages([WELCOME]);
                  setError(false);
                }}
              >
                <RefreshCw size={15} />
              </button>
              <button
                type="button"
                className="anton-icon-btn"
                aria-label="Close chat"
                title="Close chat"
                onClick={close}
              >
                <X size={18} />
              </button>
            </div>
          </header>

          <div
            ref={logRef}
            className="anton-chat-log"
            role="log"
            aria-label="Conversation"
            aria-live="polite"
            aria-relevant="additions text"
            aria-busy={busy}
          >
            {messages
              .filter((m) => m.text)
              .map((m) => (
                <div key={m.id} className={`anton-message ${m.sender}`}>
                  <span className="anton-speaker">{m.sender === 'user' ? 'You' : 'Anton'}</span>
                  <ReactMarkdown
                    components={{
                      a: ({ href, children }) => (
                        <a
                          href={href}
                          onClick={(e) => {
                            const id = href?.slice(1);
                            if (href?.startsWith('#') && id && (INTERNAL_SECTIONS.has(id) || id.startsWith('case/'))) {
                              e.preventDefault();
                              window.location.hash = id;
                              if (!anton.desktop) close();
                            }
                          }}
                          target={href?.startsWith('#') ? undefined : '_blank'}
                          rel="noopener noreferrer"
                        >
                          {children}
                        </a>
                      ),
                    }}
                  >
                    {m.text}
                  </ReactMarkdown>
                </div>
              ))}
          </div>

          {(busy || error) && (
            <div className="anton-response-status" role="status">
              {busy ? 'Anton is thinking…' : 'Connection interrupted.'}
            </div>
          )}

          {error && (
            <div className="anton-retry">
              <button
                type="button"
                onClick={() => send(messages.filter((m) => m.sender === 'user').at(-1)?.text || '', true)}
              >
                Retry last message
              </button>
              <a href="mailto:arsalanqasim400@gmail.com">Email Arsalan ↗</a>
            </div>
          )}

          <div className="anton-prompts" aria-label="Suggested questions">
            {PROMPTS.map((p) => (
              <button key={p} type="button" disabled={busy} onClick={() => send(p)}>
                {p}
              </button>
            ))}
          </div>

          <form
            onSubmit={(e: FormEvent) => {
              e.preventDefault();
              send(input);
            }}
            className="anton-chat-form"
          >
            <label className="sr-only" htmlFor="anton-question">
              Ask Anton about Arsalan
            </label>
            <input
              ref={inputRef}
              id="anton-question"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              disabled={busy}
              maxLength={500}
              autoComplete="off"
              placeholder="Ask about Arsalan's work…"
            />
            <button type="submit" aria-label="Send message" disabled={busy || !input.trim()}>
              <Send size={16} />
            </button>
          </form>
        </section>
      )}
    </aside>
  );
}
