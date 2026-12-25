import { useState } from 'react';
import { Check, Copy, Shield, Terminal, X } from 'lucide-react';
import {
  apiFetch,
  getLlmSettings,
  getStoredToken,
  setLlmSettings,
  type DietProfile,
  type LlmSettings,
  type UserProfile,
} from '../api';

interface ProfileModalProps {
  user: UserProfile;
  onClose: () => void;
  onUpdated: (user: UserProfile) => void;
}

const CITIES = ['Bengaluru', 'Mumbai', 'Delhi', 'Hyderabad', 'Pune', 'Chennai'];
const ALLERGEN_OPTIONS = ['peanuts', 'dairy', 'nuts', 'gluten', 'soy', 'egg', 'shellfish', 'sesame'];

export function ProfileModal({ user, onClose, onUpdated }: ProfileModalProps) {
  const [name, setName] = useState(user.name);
  const [city, setCity] = useState(user.city);
  const [address, setAddress] = useState(user.address);
  const [diet, setDiet] = useState<DietProfile>(user.diet);
  const [allergens, setAllergens] = useState<string[]>(user.allergens);
  const [budget, setBudget] = useState(user.budget);
  const [llm, setLlm] = useState<LlmSettings>(getLlmSettings());
  const [saving, setSaving] = useState(false);
  const [copied, setCopied] = useState(false);
  const [tab, setTab] = useState<'profile' | 'mcp'>('profile');

  const token = getStoredToken() || '';
  const mcpUrl = `${window.location.origin}/mcp`;
  const mcpConfigJson = JSON.stringify(
    {
      mcpServers: {
        'twiggy-genie': {
          url: mcpUrl,
          headers: {
            Authorization: `Bearer ${token}`,
          },
        },
      },
    },
    null,
    2
  );

  const toggleAllergen = (a: string) => {
    setAllergens((prev) => (prev.includes(a) ? prev.filter((x) => x !== a) : [...prev, a]));
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      setLlmSettings(llm);
      const data = await apiFetch<{ token?: string; user: UserProfile }>('/api/auth/profile', {
        method: 'PATCH',
        body: JSON.stringify({ name, city, address, diet, allergens, budget }),
      });
      if (data.token) {
        const { setStoredToken } = await import('../api');
        setStoredToken(data.token);
      }
      onUpdated(data.user);
      onClose();
    } finally {
      setSaving(false);
    }
  };

  const copyConfig = () => {
    navigator.clipboard.writeText(mcpConfigJson);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div role="dialog" aria-modal="true" aria-label="Profile and MCP Configuration" className="fixed inset-0 z-50 bg-zinc-900/50 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-2xl border border-[var(--border-subtle)] max-w-xl w-full overflow-hidden">
        <div className="px-6 py-4 border-b border-[var(--border-subtle)] flex items-center justify-between">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setTab('profile')}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition ${
                tab === 'profile'
                  ? 'bg-[var(--brand-soft)] text-[var(--brand-primary)]'
                  : 'text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]'
              }`}
            >
              <Shield className="w-3.5 h-3.5" /> Profile &amp; AI Settings
            </button>
            <button
              type="button"
              onClick={() => setTab('mcp')}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition ${
                tab === 'mcp'
                  ? 'bg-[var(--brand-soft)] text-[var(--brand-primary)]'
                  : 'text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]'
              }`}
            >
              <Terminal className="w-3.5 h-3.5" /> MCP Client Config
            </button>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {tab === 'profile' ? (
          <form onSubmit={handleSave} className="p-6 space-y-4 max-h-[80vh] overflow-y-auto">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="prof-name" className="block text-xs font-semibold text-[var(--text-secondary)] mb-1">
                  Name
                </label>
                <input
                  id="prof-name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-[var(--border-subtle)] text-sm"
                />
              </div>
              <div>
                <label htmlFor="prof-city" className="block text-xs font-semibold text-[var(--text-secondary)] mb-1">
                  City
                </label>
                <select
                  id="prof-city"
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-[var(--border-subtle)] text-sm bg-white"
                >
                  {CITIES.map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label htmlFor="prof-address" className="block text-xs font-semibold text-[var(--text-secondary)] mb-1">
                Delivery Address
              </label>
              <input
                id="prof-address"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-[var(--border-subtle)] text-sm"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="prof-diet" className="block text-xs font-semibold text-[var(--text-secondary)] mb-1">
                  Diet
                </label>
                <select
                  id="prof-diet"
                  value={diet}
                  onChange={(e) => setDiet(e.target.value as DietProfile)}
                  className="w-full px-3 py-2 rounded-xl border border-[var(--border-subtle)] text-sm bg-white"
                >
                  <option value="veg">Pure Veg</option>
                  <option value="jain">Jain</option>
                  <option value="eggetarian">Eggetarian</option>
                  <option value="nonveg">Non-Veg</option>
                </select>
              </div>
              <div>
                <label htmlFor="prof-budget" className="block text-xs font-semibold text-[var(--text-secondary)] mb-1">
                  Default Budget (₹)
                </label>
                <input
                  id="prof-budget"
                  type="number"
                  value={budget}
                  onChange={(e) => setBudget(Number(e.target.value))}
                  className="w-full px-3 py-2 rounded-xl border border-[var(--border-subtle)] text-sm tabular-nums"
                />
              </div>
            </div>

            <div>
              <span className="block text-xs font-semibold text-[var(--text-secondary)] mb-1.5">Allergens</span>
              <div className="flex flex-wrap gap-1.5">
                {ALLERGEN_OPTIONS.map((a) => {
                  const active = allergens.includes(a);
                  return (
                    <button
                      key={a}
                      type="button"
                      onClick={() => toggleAllergen(a)}
                      className={`px-2.5 py-1 rounded-full text-xs font-medium border cursor-pointer ${
                        active
                          ? 'bg-[var(--status-danger-bg)] border-rose-300 text-[var(--status-danger)]'
                          : 'bg-[var(--bg-canvas)] border-[var(--border-subtle)] text-[var(--text-secondary)]'
                      }`}
                    >
                      {active ? `✕ ${a}` : a}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="pt-3 border-t border-[var(--border-subtle)] space-y-3">
              <div className="text-xs font-bold text-[var(--text-primary)]">Optional Browser LLM Key Override</div>
              <div className="grid grid-cols-2 gap-3">
                <select
                  aria-label="LLM Provider"
                  value={llm.provider}
                  onChange={(e) => setLlm({ ...llm, provider: e.target.value })}
                  className="px-3 py-2 rounded-xl border border-[var(--border-subtle)] text-xs bg-white"
                >
                  <option value="gemini">Google Gemini</option>
                  <option value="groq">Groq</option>
                  <option value="openrouter">OpenRouter</option>
                  <option value="openai">OpenAI</option>
                </select>
                <input
                  aria-label="LLM Model"
                  value={llm.model}
                  onChange={(e) => setLlm({ ...llm, model: e.target.value })}
                  placeholder="Model (e.g. gemini-2.5-flash)"
                  className="px-3 py-2 rounded-xl border border-[var(--border-subtle)] text-xs"
                />
              </div>
              <input
                aria-label="LLM API Key"
                type="password"
                value={llm.apiKey}
                onChange={(e) => setLlm({ ...llm, apiKey: e.target.value })}
                placeholder="Paste API key (optional if configured on server)"
                className="w-full px-3 py-2 rounded-xl border border-[var(--border-subtle)] text-xs"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-xl text-xs font-semibold text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="px-5 py-2 rounded-xl bg-[var(--brand-primary)] text-white text-xs font-semibold hover:bg-[var(--brand-primary-hover)] cursor-pointer"
              >
                {saving ? 'Saving...' : 'Save Changes'}
              </button>
            </div>
          </form>
        ) : (
          <div className="p-6 space-y-4">
            <p className="text-xs text-[var(--text-secondary)]">
              Connect <strong>Claude Desktop</strong>, <strong>Cursor</strong>, or <strong>MCP Inspector</strong> to Twiggy&apos;s remote Streamable HTTP MCP server using your per-user Bearer token:
            </p>
            <div className="bg-zinc-900 text-zinc-100 rounded-2xl p-4 text-xs font-mono overflow-x-auto relative">
              <button
                type="button"
                onClick={copyConfig}
                className="absolute top-3 right-3 px-2.5 py-1 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-[11px] flex items-center gap-1 cursor-pointer"
              >
                {copied ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                {copied ? 'Copied' : 'Copy'}
              </button>
              <pre>{mcpConfigJson}</pre>
            </div>
            <div className="text-[11px] text-[var(--text-muted)]">
              Streamable HTTP Endpoint: <code className="bg-[var(--bg-subtle)] px-1.5 py-0.5 rounded font-mono">{mcpUrl}</code>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
