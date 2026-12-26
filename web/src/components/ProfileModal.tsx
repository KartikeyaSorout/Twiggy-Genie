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

  // Profile fields
  const [name, setName] = useState(user?.name || '');
  const [city, setCity] = useState(user?.city || 'Bengaluru');
  const [address, setAddress] = useState(user?.address || '');
  const [diet, setDiet] = useState<DietProfile>(user?.diet || 'veg');
  const [allergens, setAllergens] = useState<string[]>(user?.allergens || ['peanuts']);
  const [budget, setBudget] = useState(user?.budget || 500);
  const [llm, setLlm] = useState<LlmSettings>(getLlmSettings());

  // Login/Signup fields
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
      className="fixed inset-0 z-50 bg-[#183024]/55 backdrop-blur-xs flex items-center justify-center p-4"
    >
      <div className="neo-card rounded-3xl max-w-xl w-full overflow-hidden bg-white">
        <div className="px-5 py-4 bg-[#FDF4DC] border-b-2 border-[#183024] flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            {user && (
              <button
                type="button"
                onClick={() => setTab('profile')}
                className={`px-3 py-1.5 rounded-full text-xs font-bold border border-[#183024] flex items-center gap-1.5 cursor-pointer ${
                  tab === 'profile' ? 'bg-[#ECA92C] text-[#183024]' : 'bg-white text-[#183024]'
                }`}
              >
                <Shield className="w-3.5 h-3.5" /> Diet &amp; Allergies
              </button>
            )}
            <button
              type="button"
              onClick={() => setTab('mcp')}
              className={`px-3 py-1.5 rounded-full text-xs font-bold border border-[#183024] flex items-center gap-1.5 cursor-pointer ${
                tab === 'mcp' ? 'bg-[#ECA92C] text-[#183024]' : 'bg-white text-[#183024]'
              }`}
            >
              <Terminal className="w-3.5 h-3.5" /> MCP Client Config
            </button>
            <button
              type="button"
              onClick={() => setTab('account')}
              className={`px-3 py-1.5 rounded-full text-xs font-bold border border-[#183024] flex items-center gap-1.5 cursor-pointer ${
                tab === 'account' ? 'bg-[#ECA92C] text-[#183024]' : 'bg-white text-[#183024]'
              }`}
            >
              <UserPlus className="w-3.5 h-3.5" /> {user ? 'Switch Account' : 'Sign In / Up'}
            </button>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="p-1.5 rounded-lg text-[#183024] hover:bg-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {error && (
          <div className="mx-6 mt-4 p-3 rounded-xl bg-[#FDE8EC] border border-[#B4233C] text-[#B4233C] text-xs font-bold">
            {error}
          </div>
        )}

        {tab === 'profile' && user && (
          <form onSubmit={handleSaveProfile} className="p-6 space-y-4 max-h-[78vh] overflow-y-auto">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="prof-name" className="block text-xs font-bold text-[#183024] mb-1">
                  Name
                </label>
                <input
                  id="prof-name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border-[1.5px] border-[#183024] text-sm"
                />
              </div>
              <div>
                <label htmlFor="prof-city" className="block text-xs font-bold text-[#183024] mb-1">
                  City
                </label>
                <select
                  id="prof-city"
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border-[1.5px] border-[#183024] text-sm bg-white"
                >
                  {CITIES.map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label htmlFor="prof-address" className="block text-xs font-bold text-[#183024] mb-1">
                Delivery Address
              </label>
              <input
                id="prof-address"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border-[1.5px] border-[#183024] text-sm"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="prof-diet" className="block text-xs font-bold text-[#183024] mb-1">
                  Diet Lock
                </label>
                <select
                  id="prof-diet"
                  value={diet}
                  onChange={(e) => setDiet(e.target.value as DietProfile)}
                  className="w-full px-3 py-2 rounded-xl border-[1.5px] border-[#183024] text-sm bg-white"
                >
                  <option value="veg">Pure Veg</option>
                  <option value="jain">Jain (No Onion/Garlic)</option>
                  <option value="eggetarian">Eggetarian</option>
                  <option value="nonveg">Non-Veg</option>
                </select>
              </div>
              <div>
                <label htmlFor="prof-budget" className="block text-xs font-bold text-[#183024] mb-1">
                  Default Budget (₹)
                </label>
                <input
                  id="prof-budget"
                  type="number"
                  value={budget}
                  onChange={(e) => setBudget(Number(e.target.value))}
                  className="w-full px-3 py-2 rounded-xl border-[1.5px] border-[#183024] text-sm tabular-nums"
                />
              </div>
            </div>

            <div>
              <span className="block text-xs font-bold text-[#183024] mb-1.5">Hard-Blocked Allergens</span>
              <div className="flex flex-wrap gap-1.5">
                {ALLERGEN_OPTIONS.map((a) => {
                  const active = allergens.includes(a);
                  return (
                    <button
                      key={a}
                      type="button"
                      onClick={() => toggleAllergen(a)}
                      className={`px-2.5 py-1 rounded-full text-xs font-bold border cursor-pointer ${
                        active
                          ? 'bg-[#FDE8EC] border-[#B4233C] text-[#B4233C]'
                          : 'bg-[#FAF6EE] border-[#183024]/30 text-[#3B5245]'
                      }`}
                    >
                      {active ? `✕ ${a}` : a}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="pt-3 border-t border-[#E3DAC8] space-y-2.5">
              <div className="text-xs font-extrabold text-[#183024]">Optional Browser LLM Key Override</div>
              <div className="grid grid-cols-2 gap-3">
                <select
                  aria-label="LLM Provider"
                  value={llm.provider}
                  onChange={(e) => setLlm({ ...llm, provider: e.target.value })}
                  className="px-3 py-2 rounded-xl border-[1.5px] border-[#183024] text-xs bg-white"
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
                  className="px-3 py-2 rounded-xl border-[1.5px] border-[#183024] text-xs"
                />
              </div>
              <input
                aria-label="LLM API Key"
                type="password"
                value={llm.apiKey}
                onChange={(e) => setLlm({ ...llm, apiKey: e.target.value })}
                placeholder="Paste API key (optional)"
                className="w-full px-3 py-2 rounded-xl border-[1.5px] border-[#183024] text-xs"
              />
            </div>

            <div className="flex items-center justify-between pt-2">
              <button
                type="button"
                onClick={() => {
                  onLogout();
                  onClose();
                }}
                className="px-3 py-2 rounded-xl text-xs font-bold text-[#B4233C] hover:bg-[#FDE8EC] flex items-center gap-1.5 cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" /> Log Out
              </button>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 rounded-xl text-xs font-bold text-[#3B5245] hover:bg-[#F3ECDD] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="neo-btn-gold px-5 py-2 rounded-xl text-xs font-extrabold cursor-pointer"
                >
                  {saving ? 'Saving...' : 'Save Guardrails'}
                </button>
              </div>
            </div>
          </form>
        )}

        {tab === 'mcp' && (
          <div className="p-6 space-y-4">
            <p className="text-xs text-[#3B5245] font-medium">
              Connect <strong>Claude Desktop</strong>, <strong>Cursor</strong>, or <strong>MCP Inspector</strong> to Twiggy&apos;s remote Streamable HTTP MCP server using your per-user Bearer token:
            </p>
            <div className="bg-[#183024] text-[#FAF6EE] rounded-2xl p-4 text-xs font-mono overflow-x-auto relative border-2 border-[#183024]">
              <button
                type="button"
                onClick={copyConfig}
                className="absolute top-3 right-3 px-2.5 py-1 rounded-lg bg-[#2A4C3B] hover:bg-[#36604B] text-[11px] flex items-center gap-1 cursor-pointer"
              >
                {copied ? <Check className="w-3 h-3 text-emerald-300" /> : <Copy className="w-3 h-3" />}
                {copied ? 'Copied' : 'Copy'}
              </button>
              <pre>{mcpConfigJson}</pre>
            </div>
            <div className="text-[11px] text-[#617469]">
              Streamable HTTP Endpoint: <code className="bg-[#FAF6EE] px-1.5 py-0.5 rounded font-mono border border-[#DDD4C2]">{mcpUrl}</code>
            </div>
          </div>
        )}

        {tab === 'account' && (
          <form onSubmit={handleAuthSubmit} className="p-6 space-y-4 max-h-[78vh] overflow-y-auto">
            <div className="flex gap-2 bg-[#FAF6EE] p-1 rounded-xl border border-[#183024]/30 w-fit">
              <button
                type="button"
                onClick={() => setAuthMode('login')}
                className={`px-4 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                  authMode === 'login' ? 'bg-[#ECA92C] text-[#183024]' : 'text-[#3B5245]'
                }`}
              >
                Log In
              </button>
              <button
                type="button"
                onClick={() => setAuthMode('signup')}
                className={`px-4 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                  authMode === 'signup' ? 'bg-[#ECA92C] text-[#183024]' : 'text-[#3B5245]'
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
                  className="px-3 py-2 rounded-xl border-[1.5px] border-[#183024] text-sm"
                />
                <select
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  className="px-3 py-2 rounded-xl border-[1.5px] border-[#183024] text-sm bg-white"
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
              className="w-full px-3 py-2 rounded-xl border-[1.5px] border-[#183024] text-sm"
            />
            <input
              type="password"
              required
              autoComplete={authMode === 'login' ? 'current-password' : 'new-password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Password"
              className="w-full px-3 py-2 rounded-xl border-[1.5px] border-[#183024] text-sm"
            />

            <button
              type="submit"
              disabled={saving}
              className="neo-btn-gold w-full py-2.5 rounded-xl text-xs font-extrabold cursor-pointer"
            >
              {saving ? 'Authenticating...' : authMode === 'login' ? 'Log In' : 'Create Account'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
