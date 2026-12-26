import { useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import {
  AlertCircle,
  Bot,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  CloudSun,
  Loader2,
  Mic,
  MicOff,
  RotateCcw,
  Send,
  Sparkles,
  Volume2,
  VolumeX,
  Wrench,
} from 'lucide-react';
import {
  apiFetch,
  getLlmSettings,
  getStoredToken,
  type CartState,
  type ChatMessageItem,
  type ToolCallTrace,
  type UserProfile,
} from '../api';

interface ChatPanelProps {
  user: UserProfile | null;
  messages: ChatMessageItem[];
  setMessages: React.Dispatch<React.SetStateAction<ChatMessageItem[]>>;
  queuedPrompt: { id: number; text: string } | null;
  onEnsureAuth: () => Promise<string | null>;
  onCartUpdated: (cart: CartState) => void;
  onRefreshOrders: () => void;
}

interface SuggestionsResponse {
  city: string;
  slot: string;
  weather: { tempC: number; condition: string; emoji: string };
  chips: string[];
}

interface BrowserSpeechRecognition {
  lang: string;
  interimResults: boolean;
  onresult: ((e: { results?: ArrayLike<ArrayLike<{ transcript?: string }>> }) => void) | null;
  onend: (() => void) | null;
  onerror: (() => void) | null;
  start: () => void;
}

function renderInlineCode(text: string) {
  return text.split(/(`[^`]+`)/g).map((seg, i) =>
    seg.startsWith('`') && seg.endsWith('`') ? (
      <code
        key={i}
        className="px-1.5 py-0.5 rounded bg-[var(--bg-subtle)] text-[var(--text-primary)] font-mono text-[12px]"
      >
        {seg.slice(1, -1)}
      </code>
    ) : (
      <span key={i}>{seg}</span>
    )
  );
}

function FormattedText({ text }: { text: string }) {
  const lines = text.split('\n');
  return (
    <div className="space-y-1.5">
      {lines.map((line, lineIdx) => {
        const parts = line.split(/(\*\*[^*]+\*\*|`[^`]+`|\*[^*]+\*)/g);
        const rendered = parts.map((part, idx) => {
          if (part.startsWith('**') && part.endsWith('**')) {
            return (
              <strong key={idx} className="font-semibold text-[var(--text-primary)]">
                {part.slice(2, -2)}
              </strong>
            );
          }
          if (part.startsWith('`') && part.endsWith('`')) {
            return (
              <code
                key={idx}
                className="px-1.5 py-0.5 rounded bg-[var(--bg-subtle)] text-[var(--text-primary)] font-mono text-[12px]"
              >
                {part.slice(1, -1)}
              </code>
            );
          }
          if (part.startsWith('*') && part.endsWith('*') && part.length > 2) {
            return (
              <em key={idx} className="italic text-[var(--text-secondary)]">
                {renderInlineCode(part.slice(1, -1))}
              </em>
            );
          }
          return <span key={idx}>{part}</span>;
        });

        if (line.trim().startsWith('- ')) {
          return (
            <div key={lineIdx} className="flex items-start gap-2 pl-1">
              <span className="text-[var(--brand-primary)] font-bold">•</span>
              <div>{rendered}</div>
            </div>
          );
        }
        return (
          <div key={lineIdx} className={line === '' ? 'h-1.5' : ''}>
            {rendered}
          </div>
        );
      })}
    </div>
  );
}

function ToolCallBadge({ tc }: { tc: ToolCallTrace }) {
  const [open, setOpen] = useState(false);

  return (
    <div
      className={`rounded-xl border text-xs transition ${
        tc.isError
          ? 'bg-[var(--status-danger-bg)] border-rose-200 text-[var(--status-danger)]'
          : tc.running
            ? 'bg-[var(--status-warn-bg)] border-amber-200 text-[var(--status-warn)]'
            : 'bg-[var(--bg-canvas)] border-[var(--border-subtle)] text-[var(--text-secondary)]'
      }`}
    >
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        className="w-full px-3 py-2 flex items-center justify-between gap-2 text-left cursor-pointer"
      >
        <div className="flex items-center gap-2 min-w-0">
          {tc.running ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin text-[var(--brand-primary)] shrink-0" />
          ) : tc.isError ? (
            <AlertCircle className="w-3.5 h-3.5 text-[var(--status-danger)] shrink-0" />
          ) : (
            <CheckCircle2 className="w-3.5 h-3.5 text-[var(--accent-herb)] shrink-0" />
          )}
          <Wrench className="w-3 h-3 text-[var(--text-muted)] shrink-0" />
          <span className="font-mono font-semibold text-[var(--text-primary)] truncate">{tc.name}</span>
          {tc.durationMs !== undefined && (
            <span className="text-[10px] text-[var(--text-muted)] tabular-nums shrink-0">{tc.durationMs}ms</span>
          )}
        </div>
        {open ? <ChevronDown className="w-3.5 h-3.5 shrink-0" /> : <ChevronRight className="w-3.5 h-3.5 shrink-0" />}
      </button>

      {open && (
        <div className="px-3 pb-2.5 pt-1.5 border-t border-[var(--border-subtle)] space-y-2 font-mono text-[11px]">
          <div>
            <div className="text-[10px] uppercase text-[var(--text-muted)] font-sans font-bold mb-1">Arguments</div>
            <pre className="bg-white p-2 rounded-lg border border-[var(--border-subtle)] overflow-x-auto max-h-32">
              {JSON.stringify(tc.args, null, 2)}
            </pre>
          </div>
          {tc.result !== undefined && (
            <div>
              <div className="text-[10px] uppercase text-[var(--text-muted)] font-sans font-bold mb-1">MCP Output</div>
              <pre className="bg-white p-2 rounded-lg border border-[var(--border-subtle)] overflow-x-auto max-h-44">
                {JSON.stringify(tc.result, null, 2)}
              </pre>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

const DEFAULT_CHIPS = [
  'Order something spicy under ₹300 that arrives in 30 mins',
  'Bhai kuch teekha veg mangwa de 300 ke andar',
  'Order my usual from Chaat Hub 1',
];

export function ChatPanel({
  user,
  messages,
  setMessages,
  queuedPrompt,
  onEnsureAuth,
  onCartUpdated,
  onRefreshOrders,
}: ChatPanelProps) {
  const [input, setInput] = useState('');
  const [streaming, setStreaming] = useState(false);
  const [suggestions, setSuggestions] = useState<SuggestionsResponse | null>(null);
  const [listening, setListening] = useState(false);
  const [ttsEnabled, setTtsEnabled] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);
  const lastProcessedIdRef = useRef<number>(0);

  useEffect(() => {
    if (!user) return;
    apiFetch<SuggestionsResponse>('/api/chat/suggestions').then(setSuggestions).catch(() => {});
  }, [user]);

  useEffect(() => {
    if (messages.length > 0) {
      bottomRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }, [messages, streaming]);

  const speakText = (text: string) => {
    if (!ttsEnabled || !('speechSynthesis' in window)) return;
    window.speechSynthesis.cancel();
    const clean = text.replace(/[*_`#]/g, '');
    const utter = new SpeechSynthesisUtterance(clean.slice(0, 320));
    utter.lang = 'en-IN';
    window.speechSynthesis.speak(utter);
  };

  const toggleVoiceInput = () => {
    const win = window as unknown as {
      SpeechRecognition?: new () => BrowserSpeechRecognition;
      webkitSpeechRecognition?: new () => BrowserSpeechRecognition;
    };
    const SpeechRec = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!SpeechRec) {
      alert('Voice input requires Chrome or Edge Web Speech API.');
      return;
    }
    if (listening) return;
    const rec = new SpeechRec();
    rec.lang = 'en-IN';
    rec.interimResults = false;
    setListening(true);
    rec.onresult = (e) => {
      const transcript = e.results?.[0]?.[0]?.transcript || '';
      if (transcript) setInput(transcript);
    };
    rec.onend = () => setListening(false);
    rec.onerror = () => setListening(false);
    rec.start();
  };

  const sendMessage = async (textOverride?: string) => {
    const text = (textOverride ?? input).trim();
    if (!text || streaming) return;

    setInput('');
    setStreaming(true);

    const userMsg: ChatMessageItem = {
      id: `u_${Date.now()}`,
      role: 'user',
      content: text,
    };
    const assistantId = `a_${Date.now()}`;
    const assistantPlaceholder: ChatMessageItem = {
      id: assistantId,
      role: 'assistant',
      content: '',
      toolCalls: [],
    };

    setMessages((prev) => [...prev, userMsg, assistantPlaceholder]);

    try {
      const ensuredToken = getStoredToken() || (await onEnsureAuth());
      if (!ensuredToken) {
        throw new Error('Could not authenticate session. Please log in first.');
      }

      const llm = getLlmSettings();
      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${ensuredToken}`,
      };
      if (llm.apiKey) {
        headers['x-llm-provider'] = llm.provider;
        headers['x-llm-api-key'] = llm.apiKey;
        if (llm.model) headers['x-llm-model'] = llm.model;
      }

      const response = await fetch('/api/chat/stream', {
        method: 'POST',
        headers,
        body: JSON.stringify({ message: text, session_id: 'default' }),
      });

      if (!response.body) throw new Error('Streaming unavailable');

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';
      let finalReply = '';

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });

        const frames = buffer.split('\n\n');
        buffer = frames.pop() || '';

        for (const frame of frames) {
          const lines = frame.split('\n');
          let eventName = 'message';
          let dataLine = '';
          for (const line of lines) {
            if (line.startsWith('event: ')) eventName = line.slice(7).trim();
            if (line.startsWith('data: ')) dataLine += line.slice(6);
          }
          if (!dataLine) continue;
          const payload = JSON.parse(dataLine) as Record<string, unknown>;

          if (eventName === 'tool_start') {
            const call = payload as unknown as ToolCallTrace;
            setMessages((prev) =>
              prev.map((m) =>
                m.id === assistantId
                  ? { ...m, toolCalls: [...(m.toolCalls || []), { ...call, running: true }] }
                  : m
              )
            );
          } else if (eventName === 'tool_result') {
            const call = payload as unknown as ToolCallTrace;
            setMessages((prev) =>
              prev.map((m) =>
                m.id === assistantId
                  ? {
                      ...m,
                      toolCalls: (m.toolCalls || []).map((tc) =>
                        tc.callId === call.callId ? { ...call, running: false } : tc
                      ),
                    }
                  : m
              )
            );
          } else if (eventName === 'text_delta') {
            const delta = String(payload.delta || '');
            finalReply += delta;
            setMessages((prev) =>
              prev.map((m) => (m.id === assistantId ? { ...m, content: m.content + delta } : m))
            );
          } else if (eventName === 'cart_update') {
            onCartUpdated(payload as unknown as CartState);
            onRefreshOrders();
          } else if (eventName === 'error') {
            setMessages((prev) =>
              prev.map((m) =>
                m.id === assistantId
                  ? { ...m, content: `⚠️ Error: ${String(payload.message || 'Unknown error')}` }
                  : m
              )
            );
          }
        }
      }

      if (finalReply) speakText(finalReply);
    } catch (err) {
      setMessages((prev) =>
        prev.map((m) =>
          m.id === assistantId
            ? { ...m, content: `⚠️ ${err instanceof Error ? err.message : 'Request failed'}` }
            : m
        )
      );
    } finally {
      setStreaming(false);
    }
  };

  useEffect(() => {
    if (queuedPrompt && queuedPrompt.id !== lastProcessedIdRef.current) {
      lastProcessedIdRef.current = queuedPrompt.id;
      void sendMessage(queuedPrompt.text);
    }
  });

  const resetChat = async () => {
    if (getStoredToken()) {
      await apiFetch('/api/chat/history?session_id=default', { method: 'DELETE' }).catch(() => {});
    }
    setMessages([]);
  };

  const chips = suggestions?.chips || DEFAULT_CHIPS;

  return (
    <div className="editorial-card rounded-3xl overflow-hidden flex flex-col h-[560px] bg-white">
      {/* Header Bar */}
      <div className="px-5 py-3 bg-[var(--bg-canvas)] border-b border-[var(--border-subtle)] flex flex-wrap items-center justify-between gap-2 shrink-0">
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white border border-[var(--border-subtle)] text-xs font-medium text-[var(--text-secondary)]">
          <CloudSun className="w-3.5 h-3.5 text-[var(--brand-primary)]" />
          {suggestions
            ? `${suggestions.weather.emoji} ${suggestions.city} ${suggestions.weather.tempC}°C • ${suggestions.slot}`
            : `${user?.city || 'Bengaluru'} • MCP Chat Station`}
        </span>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setTtsEnabled((v) => !v)}
            title="Toggle Voice Output (TTS)"
            className={`px-2.5 py-1 rounded-full text-xs font-medium flex items-center gap-1.5 border transition cursor-pointer ${
              ttsEnabled
                ? 'bg-[var(--brand-soft)] border-[var(--brand-primary)]/30 text-[var(--brand-primary)]'
                : 'bg-white border-[var(--border-subtle)] text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]'
            }`}
          >
            {ttsEnabled ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
            <span className="hidden sm:inline">Voice Out</span>
          </button>
          <button
            type="button"
            onClick={resetChat}
            className="px-2.5 py-1 rounded-full text-xs font-medium bg-white border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] flex items-center gap-1.5 transition cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>New Chat</span>
          </button>
        </div>
      </div>

      {/* Messages Stream */}
      <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4 bg-[#FAF8F5]/70 scrollbar-thin">
        {messages.length === 0 && (
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            className="max-w-xl mx-auto mt-6 sm:mt-10 text-center space-y-5"
          >
            <div className="w-12 h-12 rounded-2xl bg-[var(--brand-soft)] border border-[var(--brand-primary)]/20 text-[var(--brand-primary)] flex items-center justify-center mx-auto">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-display text-xl font-bold text-[var(--text-primary)]">
                Hey {user ? user.name.split(' ')[0] : 'there'}, what are you craving?
              </h3>
              <p className="text-xs text-[var(--text-secondary)] mt-1">
                Active Guardrails:{' '}
                <strong className="text-[var(--text-primary)]">{(user?.diet || 'veg').toUpperCase()}</strong> • Blocked Allergens:{' '}
                <strong className="text-[var(--text-primary)]">{user?.allergens.join(', ') || 'peanuts'}</strong> • Budget:{' '}
                <strong className="text-[var(--text-primary)] tabular-nums">₹{user?.budget || 500}</strong>
              </p>
            </div>
            <div className="flex flex-wrap justify-center gap-2">
              {chips.map((chip) => (
                <button
                  key={chip}
                  type="button"
                  onClick={() => void sendMessage(chip)}
                  className="px-3.5 py-2 rounded-xl bg-white hover:bg-[var(--brand-soft)] border border-[var(--border-subtle)] hover:border-[var(--brand-primary)]/30 text-xs font-medium text-[var(--text-primary)] transition text-left shadow-2xs cursor-pointer"
                >
                  “{chip}”
                </button>
              ))}
            </div>
          </motion.div>
        )}

        {messages.map((m) =>
          m.role === 'system_event' ? (
            <div key={m.id} className="flex justify-center">
              <div className="px-3.5 py-1.5 rounded-full bg-[var(--status-safe-bg)] border border-[#1F5C44]/20 text-[var(--status-safe)] text-xs font-semibold">
                {m.content}
              </div>
            </div>
          ) : (
            <motion.div
              key={m.id}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}
            >
              <div
                className={`max-w-2xl rounded-2xl px-4 py-3 text-sm leading-relaxed ${
                  m.role === 'user'
                    ? 'bg-[var(--text-primary)] text-white rounded-br-sm shadow-xs'
                    : 'bg-white border border-[var(--border-subtle)] text-[var(--text-primary)] rounded-bl-sm shadow-2xs w-full'
                }`}
              >
                {m.role === 'assistant' && (
                  <div className="flex items-center gap-1.5 text-[11px] font-bold text-[var(--brand-primary)] mb-2">
                    <Bot className="w-3.5 h-3.5" /> Twiggy Genie (MCP)
                  </div>
                )}

                {m.toolCalls && m.toolCalls.length > 0 && (
                  <div className="space-y-1.5 mb-3">
                    {m.toolCalls.map((tc) => (
                      <ToolCallBadge key={tc.callId} tc={tc} />
                    ))}
                  </div>
                )}

                {m.role === 'user' ? (
                  <div className="whitespace-pre-wrap">{m.content}</div>
                ) : m.content ? (
                  <FormattedText text={m.content} />
                ) : (
                  <div className="flex items-center gap-2 text-xs text-[var(--text-muted)]">
                    <Loader2 className="w-3.5 h-3.5 animate-spin" /> Running MCP tools...
                  </div>
                )}
              </div>
            </motion.div>
          )
        )}
        <div ref={bottomRef} />
      </div>

      {/* Composer */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void sendMessage();
        }}
        className="p-3 sm:p-4 bg-white border-t border-[var(--border-subtle)] flex items-center gap-2 shrink-0"
      >
        <button
          type="button"
          onClick={toggleVoiceInput}
          title="Voice Ordering (Mic)"
          aria-label="Voice Ordering Microphone"
          className={`p-2.5 rounded-xl border transition cursor-pointer ${
            listening
              ? 'bg-[var(--status-danger-bg)] border-rose-300 text-[var(--status-danger)] animate-pulse'
              : 'bg-[var(--bg-canvas)] border-[var(--border-subtle)] text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]'
          }`}
        >
          {listening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
        </button>

        <input
          aria-label="Chat with Twiggy Genie"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder='Try: "Bina pyaaz-lehsun paneer, under ₹300" or "yes"'
          className="flex-1 px-4 py-2.5 rounded-xl border border-[var(--border-subtle)] text-sm bg-[var(--bg-canvas)] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--brand-primary)]/30"
        />

        <button
          type="submit"
          disabled={streaming || !input.trim()}
          className="btn-primary px-4 py-2.5 rounded-xl text-xs sm:text-sm font-semibold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
        >
          {streaming ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
          <span className="hidden sm:inline">Send</span>
        </button>
      </form>
    </div>
  );
}
