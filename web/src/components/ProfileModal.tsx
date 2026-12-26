import { useState } from 'react';
import { Check, Copy, LogOut, Shield, Terminal, UserPlus, X } from 'lucide-react';
import {
  apiFetch,
  getLlmSettings,
  getStoredToken,
  setLlmSettings,
  setStoredToken,
  type DietProfile,
  type LlmSettings,
  type UserProfile,
} from '../api';

interface ProfileModalProps {
  user: UserProfile | null;
  onClose: () => void;
  onUpdated: (user: UserProfile) => void;
  onLogout: () => void;
}

const CITIES = ['Bengaluru', 'Mumbai', 'Delhi', 'Hyderabad', 'Pune', 'Chennai'];
const ALLERGEN_OPTIONS = ['peanuts', 'dairy', 'nuts', 'gluten', 'soy', 'egg', 'shellfish', 'sesame'];

export function ProfileModal({ user, onClose, onUpdated, onLogout }: ProfileModalProps) {
  const [tab, setTab] = useState<'profile' | 'mcp' | 'account'>(user ? 'profile' : 'account');
  const [authMode, setAuthMode] = useState<'login' | 'signup'>('login');

  const [name, setName] = useState(user?.name || '');
  const [city, setCity] = useState(user?.city || 'Bengaluru');
  const [address, setAddress] = useState(user?.address || '');
  const [diet, setDiet] = useState<DietProfile>(user?.diet || 'veg');
  const [allergens, setAllergens] = useState<string[]>(user?.allergens || ['peanuts']);
  const [budget, setBudget] = useState(user?.budget || 500);
  const [llm, setLlm] = useState<LlmSettings>(getLlmSettings());

  const [email, setEmail] = useState('demo@twiggy.in');
  const [password, setPassword] = useState('twiggy123');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);

  const token = getStoredToken() || '';
  const mcpUrl = `${window.location.origin}/mcp`;
  const mcpConfigJson = JSON.stringify(
    {
      mcpServers: {
        'twiggy-genie': {
          url: mcpUrl,
          headers: {
            Authorization: `Bearer ${token || '<LOGIN_OR_USE_POST_/api/eval/token>'}`,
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

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      setLlmSettings(llm);
      if (!user) {
        onClose();
        return;
      }
      const data = await apiFetch<{ token?: string; user: UserProfile }>('/api/auth/profile', {
        method: 'PATCH',
        body: JSON.stringify({ name, city, address, diet, allergens, budget }),
      });
      if (data.token) {
        setStoredToken(data.token);
      }
      onUpdated(data.user);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Save failed');
    } finally {
      setSaving(false);
    }
  };

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      const endpoint = authMode === 'login' ? '/api/auth/login' : '/api/auth/signup';
      const body =
        authMode === 'login'
          ? { email, password }
          : { email, password, name: name || 'Twiggy Foodie', city, address: address || undefined, diet, allergens, budget };
      const data = await apiFetch<{ token: string; user: UserProfile }>(endpoint, {
        method: 'POST',
        body: JSON.stringify(body),
      });
      setStoredToken(data.token);
      onUpdated(data.user);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Auth failed');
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
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Diet, Allergies, Account & MCP Settings"
      className="fixed inset-0 z-50 bg-stone-900/45 backdrop-blur-xs flex items-center justify-center p-4"
    >
      <div className="editorial-card rounded-3xl max-w-xl w-full overflow-hidden bg-white">
        <div className="px-5 py-4 bg-[var(--bg-canvas)] border-b border-[var(--border-subtle)] flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            {user && (
              <button
                type="button"
                onClick={() => setTab('profile')}
                className={`px-3 py-1.5 rounded-full text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition ${
                  tab === 'profile' ? 'bg-[var(--brand-primary)] text-white' : 'bg-white border border-[var(--border-subtle)] text-[var(--text-secondary)]'
                }`}
              >
                <Shield className="w-3.5 h-3.5" /> Diet &amp; Allergies
              </button>
            )}
            <button
              type="button"
              onClick={() => setTab('mcp')}
              className={`px-3 py-1.5 rounded-full text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition ${
                tab === 'mcp' ? 'bg-[var(--brand-primary)] text-white' : 'bg-white border border-[var(--border-subtle)] text-[var(--text-secondary)]'
              }`}
            >
              <Terminal className="w-3.5 h-3.5" /> MCP Client Config
            </button>
            <button
              type="button"
              onClick={() => setTab('account')}
              className={`px-3 py-1.5 rounded-full text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition ${
                tab === 'account' ? 'bg-[var(--brand-primary)] text-white' : 'bg-white border border-[var(--border-subtle)] text-[var(--text-secondary)]'
              }`}
            >
              <UserPlus className="w-3.5 h-3.5" /> {user ? 'Switch Account' : 'Sign In / Up'}
            </button>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="p-1.5 rounded-lg text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {error && (
          <div className="mx-6 mt-4 p-3 rounded-xl bg-[var(--status-danger-bg)] border border-rose-200 text-[var(--status-danger)] text-xs font-semibold">
            {error}
          </div>
        )}

        {tab === 'profile' && user && (
          <form onSubmit={handleSaveProfile} className="p-6 space-y-4 max-h-[78vh] overflow-y-auto">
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
                  Diet Lock
                </label>
                <select
                  id="prof-diet"
                  value={diet}
                  onChange={(e) => setDiet(e.target.value as DietProfile)}
                  className="w-full px-3 py-2 rounded-xl border border-[var(--border-subtle)] text-sm bg-white"
                >
                  <option value="veg">Pure Veg</option>
                  <option value="jain">Jain (No Onion/Garlic)</option>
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
              <span className="block text-xs font-semibold text-[var(--text-secondary)] mb-1.5">Hard-Blocked Allergens</span>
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

            <div className="pt-3 border-t border-[var(--border-subtle)] space-y-2.5">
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
                placeholder="Paste API key (optional)"
                className="w-full px-3 py-2 rounded-xl border border-[var(--border-subtle)] text-xs"
              />
            </div>

            <div className="flex items-center justify-between pt-2">
              <button
                type="button"
                onClick={() => {
                  onLogout();
                  onClose();
                }}
                className="px-3 py-2 rounded-xl text-xs font-semibold text-[var(--status-danger)] hover:bg-[var(--status-danger-bg)] flex items-center gap-1.5 cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" /> Log Out
              </button>
              <div className="flex gap-2">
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
                  className="btn-primary px-5 py-2 rounded-xl text-xs font-semibold cursor-pointer"
                >
                  {saving ? 'Saving...' : 'Save Guardrails'}
                </button>
              </div>
            </div>
          </form>
        )}

        {tab === 'mcp' && (
          <div className="p-6 space-y-4">
            <p className="text-xs text-[var(--text-secondary)]">
              Connect <strong>Claude Desktop</strong>, <strong>Cursor</strong>, or <strong>MCP Inspector</strong> to Twiggy&apos;s remote Streamable HTTP MCP server using your per-user Bearer token:
            </p>
            <div className="bg-stone-900 text-stone-100 rounded-2xl p-4 text-xs font-mono overflow-x-auto relative">
              <button
                type="button"
                onClick={copyConfig}
                className="absolute top-3 right-3 px-2.5 py-1 rounded-lg bg-stone-800 hover:bg-stone-700 text-[11px] flex items-center gap-1 cursor-pointer"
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

        {tab === 'account' && (
          <form onSubmit={handleAuthSubmit} className="p-6 space-y-4 max-h-[78vh] overflow-y-auto">
            <div className="flex gap-2 bg-[var(--bg-canvas)] p-1 rounded-xl border border-[var(--border-subtle)] w-fit">
              <button
                type="button"
                onClick={() => setAuthMode('login')}
                className={`px-4 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                  authMode === 'login' ? 'bg-white text-[var(--text-primary)] shadow-2xs' : 'text-[var(--text-secondary)]'
                }`}
              >
                Log In
              </button>
              <button
                type="button"
                onClick={() => setAuthMode('signup')}
                className={`px-4 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                  authMode === 'signup' ? 'bg-white text-[var(--text-primary)] shadow-2xs' : 'text-[var(--text-secondary)]'
                }`}
              >
                Sign Up
              </button>
            </div>

            {authMode === 'signup' && (
              <div className="grid grid-cols-2 gap-3">
                <input
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Full Name"
                  className="px-3 py-2 rounded-xl border border-[var(--border-subtle)] text-sm"
                />
                <select
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  className="px-3 py-2 rounded-xl border border-[var(--border-subtle)] text-sm bg-white"
                >
                  {CITIES.map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
              </div>
            )}

            <input
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Email"
              className="w-full px-3 py-2 rounded-xl border border-[var(--border-subtle)] text-sm"
            />
            <input
              type="password"
              required
              autoComplete={authMode === 'login' ? 'current-password' : 'new-password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Password"
              className="w-full px-3 py-2 rounded-xl border border-[var(--border-subtle)] text-sm"
            />

            <button
              type="submit"
              disabled={saving}
              className="btn-primary w-full py-2.5 rounded-xl text-xs font-semibold cursor-pointer"
            >
              {saving ? 'Authenticating...' : authMode === 'login' ? 'Log In' : 'Create Account'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
