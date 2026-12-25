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
  user: UserProfile;
  messages: ChatMessageItem[];
  setMessages: React.Dispatch<React.SetStateAction<ChatMessageItem[]>>;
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
            <CheckCircle2 className="w-3.5 h-3.5 text-[var(--status-safe)] shrink-0" />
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

export function ChatPanel({ user, messages, setMessages, onCartUpdated, onRefreshOrders }: ChatPanelProps) {
  const [input, setInput] = useState('');
  const [streaming, setStreaming] = useState(false);
  const [suggestions, setSuggestions] = useState<SuggestionsResponse | null>(null);
  const [listening, setListening] = useState(false);
  const [ttsEnabled, setTtsEnabled] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    apiFetch<SuggestionsResponse>('/api/chat/suggestions').then(setSuggestions).catch(() => {});
  }, [user.city]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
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
      const token = getStoredToken() || '';
      const llm = getLlmSettings();
      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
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
                m.id === assistantId ? { ...m, content: `⚠️ Error: ${String(payload.message || 'Unknown error')}` } : m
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

  const resetChat = async () => {
    await apiFetch('/api/chat/history?session_id=default', { method: 'DELETE' });
    setMessages([]);
  };

  return (
    <section className="h-full flex flex-col bg-[var(--bg-canvas)]">
      {/* Contextual Weather & Voice Header */}
      <div className="px-5 py-3 bg-white border-b border-[var(--border-subtle)] flex flex-wrap items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2 text-xs">
          {suggestions ? (
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[var(--status-warn-bg)] border border-amber-200 text-[var(--status-warn)] font-semibold">
              <CloudSun className="w-3.5 h-3.5" />
              {suggestions.weather.emoji} {suggestions.city} {suggestions.weather.tempC}°C • {suggestions.slot}
            </span>
          ) : (
            <span className="h-6 w-48 rounded-full bg-zinc-100 animate-pulse" />
          )}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setTtsEnabled((v) => !v)}
            title="Toggle Voice Output (TTS)"
            className={`px-2.5 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 border transition cursor-pointer ${
              ttsEnabled
                ? 'bg-[var(--brand-soft)] border-orange-200 text-[var(--brand-primary)]'
                : 'bg-white border-[var(--border-subtle)] text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]'
            }`}
          >
            {ttsEnabled ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
            <span className="hidden sm:inline">Voice Out</span>
          </button>
          <button
            type="button"
            onClick={resetChat}
            className="px-2.5 py-1.5 rounded-xl text-xs font-semibold bg-white border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] flex items-center gap-1.5 transition cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>New Chat</span>
          </button>
        </div>
      </div>

      {/* Scrollable Chat Stream */}
      <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4 scrollbar-thin">
        {messages.length === 0 && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="max-w-xl mx-auto mt-6 sm:mt-12 text-center space-y-6"
          >
            <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-[#EA580C] to-[#C2410C] text-white flex items-center justify-center mx-auto shadow-lg shadow-orange-200/70">
              <Sparkles className="w-6 h-6" />
            </div>
            <div>
              <h1 className="font-display text-2xl font-extrabold text-[var(--text-primary)]">
                Hey {user.name.split(' ')[0]}, hungry in {user.city}?
              </h1>
              <p className="text-xs text-[var(--text-secondary)] mt-1.5">
                Active Guardrails: <strong className="text-[var(--text-primary)]">{user.diet.toUpperCase()}</strong> • Blocked Allergens:{' '}
                <strong className="text-[var(--text-primary)]">{user.allergens.join(', ') || 'None'}</strong> • Budget:{' '}
                <strong className="text-[var(--text-primary)] tabular-nums">₹{user.budget}</strong>
              </p>
            </div>
            <div className="flex flex-wrap justify-center gap-2">
              {(suggestions?.chips || []).map((chip) => (
                <button
                  key={chip}
                  type="button"
                  onClick={() => sendMessage(chip)}
                  className="px-4 py-2.5 rounded-2xl bg-white hover:bg-[var(--brand-soft)] border border-[var(--border-subtle)] hover:border-orange-300 text-xs font-medium text-[var(--text-primary)] transition text-left shadow-2xs cursor-pointer"
                >
                  “{chip}”
                </button>
              ))}
            </div>
          </motion.div>
        )}

        {messages.map((m) =>
          m.role === 'system_event' ? (
            <motion.div
              key={m.id}
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              className="flex justify-center"
            >
              <div className="px-3.5 py-1.5 rounded-full bg-[var(--status-safe-bg)] border border-emerald-200 text-[var(--status-safe)] text-xs font-semibold">
                {m.content}
              </div>
            </motion.div>
          ) : (
            <motion.div
              key={m.id}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.2 }}
              className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}
            >
              <div
                className={`max-w-2xl rounded-2xl px-4 py-3.5 text-sm leading-relaxed ${
                  m.role === 'user'
                    ? 'bg-zinc-900 text-white rounded-br-sm shadow-xs'
                    : 'bg-white border border-[var(--border-subtle)] text-[var(--text-primary)] rounded-bl-sm shadow-xs w-full'
                }`}
              >
                {m.role === 'assistant' && (
                  <div className="flex items-center gap-1.5 text-[11px] font-bold text-[var(--brand-primary)] mb-2">
                    <Bot className="w-3.5 h-3.5" /> Twiggy Genie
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
                    <Loader2 className="w-3.5 h-3.5 animate-spin" /> Calling MCP tools...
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
          sendMessage();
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
          placeholder="Ask Genie in English or Hinglish... (e.g. spicy veg under ₹300 in 30 mins)"
          className="flex-1 px-4 py-2.5 rounded-xl border border-[var(--border-subtle)] text-sm bg-[var(--bg-canvas)] focus:outline-none focus:ring-2 focus:ring-[var(--brand-primary)]"
        />

        <button
          type="submit"
          disabled={streaming || !input.trim()}
          className="px-4 py-2.5 rounded-xl bg-[var(--brand-primary)] hover:bg-[var(--brand-primary-hover)] text-white text-sm font-semibold flex items-center gap-1.5 transition cursor-pointer disabled:opacity-50"
        >
          {streaming ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
          <span className="hidden sm:inline">Send</span>
        </button>
      </form>
    </section>
  );
}
