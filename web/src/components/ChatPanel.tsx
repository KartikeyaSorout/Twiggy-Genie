import { useEffect, useRef, useState } from 'react';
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

function FormattedText({ text }: { text: string }) {
  const parts = text.split(/(\*\*[^*]+\*\*|`[^`]+`|\*[^*]+\*)/g);
  return (
    <>
      {parts.map((part, idx) => {
        if (part.startsWith('**') && part.endsWith('**')) {
          return <strong key={idx} className="font-semibold text-slate-900">{part.slice(2, -2)}</strong>;
        }
        if (part.startsWith('`') && part.endsWith('`')) {
          return (
            <code key={idx} className="px-1 py-0.5 rounded bg-slate-100 text-slate-800 font-mono text-[12px]">
              {part.slice(1, -1)}
            </code>
          );
        }
        if (part.startsWith('*') && part.endsWith('*') && part.length > 2) {
          return <em key={idx} className="italic text-slate-600">{part.slice(1, -1)}</em>;
        }
        return <span key={idx}>{part}</span>;
      })}
    </>
  );
}

function ToolCallBadge({ tc }: { tc: ToolCallTrace }) {
  const [open, setOpen] = useState(false);

  return (
    <div
      className={`rounded-xl border text-xs transition ${
        tc.isError
          ? 'bg-rose-50/70 border-rose-200 text-rose-900'
          : tc.running
            ? 'bg-amber-50/70 border-amber-200 text-amber-900'
            : 'bg-slate-50 border-slate-200 text-slate-700'
      }`}
    >
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="w-full px-3 py-1.5 flex items-center justify-between gap-2 text-left"
      >
        <div className="flex items-center gap-2 min-w-0">
          {tc.running ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin text-[#FC8019] shrink-0" />
          ) : tc.isError ? (
            <AlertCircle className="w-3.5 h-3.5 text-rose-600 shrink-0" />
          ) : (
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
          )}
          <Wrench className="w-3 h-3 text-slate-400 shrink-0" />
          <span className="font-mono font-semibold truncate">{tc.name}</span>
          {tc.durationMs !== undefined && (
            <span className="text-[10px] text-slate-400 shrink-0">{tc.durationMs}ms</span>
          )}
        </div>
        {open ? <ChevronDown className="w-3.5 h-3.5 shrink-0" /> : <ChevronRight className="w-3.5 h-3.5 shrink-0" />}
      </button>

      {open && (
        <div className="px-3 pb-2.5 pt-1 border-t border-slate-200/60 space-y-1.5 font-mono text-[11px]">
          <div>
            <div className="text-[10px] uppercase text-slate-400 font-sans font-bold">Args</div>
            <pre className="bg-white/80 p-2 rounded-lg overflow-x-auto max-h-32">
              {JSON.stringify(tc.args, null, 2)}
            </pre>
          </div>
          {tc.result !== undefined && (
            <div>
              <div className="text-[10px] uppercase text-slate-400 font-sans font-bold">Result</div>
              <pre className="bg-white/80 p-2 rounded-lg overflow-x-auto max-h-44">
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
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const SpeechRec = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRec) {
      alert('Voice input requires Chrome or Edge Web Speech API.');
      return;
    }
    if (listening) return;
    const rec = new SpeechRec();
    rec.lang = 'en-IN';
    rec.interimResults = false;
    setListening(true);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    rec.onresult = (e: any) => {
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
          const payload = JSON.parse(dataLine);

          if (eventName === 'tool_start') {
            setMessages((prev) =>
              prev.map((m) =>
                m.id === assistantId
                  ? { ...m, toolCalls: [...(m.toolCalls || []), { ...payload, running: true }] }
                  : m
              )
            );
          } else if (eventName === 'tool_result') {
            setMessages((prev) =>
              prev.map((m) =>
                m.id === assistantId
                  ? {
                      ...m,
                      toolCalls: (m.toolCalls || []).map((tc) =>
                        tc.callId === payload.callId ? { ...payload, running: false } : tc
                      ),
                    }
                  : m
              )
            );
          } else if (eventName === 'text_delta') {
            finalReply += payload.delta;
            setMessages((prev) =>
              prev.map((m) => (m.id === assistantId ? { ...m, content: m.content + payload.delta } : m))
            );
          } else if (eventName === 'cart_update') {
            onCartUpdated(payload);
            onRefreshOrders();
          } else if (eventName === 'error') {
            setMessages((prev) =>
              prev.map((m) =>
                m.id === assistantId ? { ...m, content: `⚠️ Error: ${payload.message}` } : m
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
    <div className="h-full flex flex-col bg-slate-50/70">
      {/* Contextual Header Banner */}
      <div className="px-5 py-3 bg-white border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xs text-slate-600">
          {suggestions && (
            <>
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-amber-50 text-amber-800 font-semibold">
                <CloudSun className="w-3.5 h-3.5" />
                {suggestions.weather.emoji} {suggestions.city} {suggestions.weather.tempC}°C • {suggestions.slot}
              </span>
            </>
          )}
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => setTtsEnabled((v) => !v)}
            title="Toggle Voice Output (TTS)"
            className={`px-2.5 py-1 rounded-lg text-xs font-medium flex items-center gap-1 border ${
              ttsEnabled ? 'bg-orange-50 border-orange-200 text-[#FC8019]' : 'bg-white border-slate-200 text-slate-600'
            }`}
          >
            {ttsEnabled ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
            Voice Out
          </button>
          <button
            onClick={resetChat}
            className="px-2.5 py-1 rounded-lg text-xs font-medium bg-white border border-slate-200 text-slate-600 hover:bg-slate-50 flex items-center gap-1"
          >
            <RotateCcw className="w-3.5 h-3.5" /> New Chat
          </button>
        </div>
      </div>

      {/* Messages Area */}
      <div className="flex-1 overflow-y-auto p-5 space-y-4 scrollbar-thin">
        {messages.length === 0 && (
          <div className="max-w-xl mx-auto mt-8 text-center space-y-5">
            <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-[#FC8019] to-[#E25822] text-white flex items-center justify-center mx-auto shadow-lg shadow-orange-200">
              <Sparkles className="w-6 h-6" />
            </div>
            <div>
              <h2 className="text-xl font-bold text-slate-900">Hey {user.name.split(' ')[0]}, hungry in {user.city}?</h2>
              <p className="text-xs text-slate-500 mt-1">
                Active guardrails: <strong>{user.diet.toUpperCase()}</strong> • Blocked allergens:{' '}
                <strong>{user.allergens.join(', ') || 'None'}</strong> • Budget: <strong>₹{user.budget}</strong>
              </p>
            </div>
            <div className="flex flex-wrap justify-center gap-2">
              {(suggestions?.chips || []).map((chip) => (
                <button
                  key={chip}
                  onClick={() => sendMessage(chip)}
                  className="px-3.5 py-2 rounded-xl bg-white hover:bg-orange-50 border border-slate-200 hover:border-orange-200 text-xs font-medium text-slate-700 transition text-left"
                >
                  “{chip}”
                </button>
              ))}
            </div>
          </div>
        )}

        {messages.map((m) =>
          m.role === 'system_event' ? (
            <div key={m.id} className="flex justify-center">
              <div className="px-3.5 py-1.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold">
                {m.content}
              </div>
            </div>
          ) : (
            <div key={m.id} className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
              <div
                className={`max-w-2xl rounded-2xl px-4 py-3 text-sm leading-relaxed ${
                  m.role === 'user'
                    ? 'bg-slate-900 text-white rounded-br-sm'
                    : 'bg-white border border-slate-200 text-slate-800 rounded-bl-sm shadow-xs w-full'
                }`}
              >
                {m.role === 'assistant' && (
                  <div className="flex items-center gap-1.5 text-[11px] font-bold text-[#FC8019] mb-2">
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

                <div className="whitespace-pre-wrap">
                  {m.content ? <FormattedText text={m.content} /> : streaming ? 'Thinking...' : ''}
                </div>
              </div>
            </div>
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
        className="p-4 bg-white border-t border-slate-200 flex items-center gap-2"
      >
        <button
          type="button"
          onClick={toggleVoiceInput}
          title="Voice Ordering (Mic)"
          className={`p-2.5 rounded-xl border transition ${
            listening
              ? 'bg-rose-50 border-rose-300 text-rose-600 animate-pulse'
              : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100'
          }`}
        >
          {listening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
        </button>

        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Ask Genie in English or Hinglish... (e.g. spicy veg under ₹300 in 30 mins)"
          className="flex-1 px-4 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-orange-400"
        />

        <button
          type="submit"
          disabled={streaming || !input.trim()}
          className="px-4 py-2.5 rounded-xl bg-[#FC8019] hover:bg-[#e56e0c] text-white text-sm font-semibold flex items-center gap-1.5 transition disabled:opacity-50"
        >
          {streaming ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
          Send
        </button>
      </form>
    </div>
  );
}
