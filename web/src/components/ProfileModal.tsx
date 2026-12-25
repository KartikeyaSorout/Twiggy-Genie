import { useState } from 'react';
import { Check, Copy, Shield, Terminal, X } from 'lucide-react';
import {
  apiFetch,
  getLlmSettings,
  getStoredToken,
  setLlmSettings,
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
  const [diet, setDiet] = useState(user.diet);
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
      const data = await apiFetch<{ user: UserProfile }>('/api/auth/profile', {
        method: 'PATCH',
        body: JSON.stringify({ name, city, address, diet, allergens, budget }),
      });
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
    <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-xl w-full overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setTab('profile')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 ${
                tab === 'profile' ? 'bg-orange-50 text-[#FC8019]' : 'text-slate-600 hover:bg-slate-50'
              }`}
            >
              <Shield className="w-3.5 h-3.5" /> Profile &amp; AI Settings
            </button>
            <button
              onClick={() => setTab('mcp')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 ${
                tab === 'mcp' ? 'bg-orange-50 text-[#FC8019]' : 'text-slate-600 hover:bg-slate-50'
              }`}
            >
              <Terminal className="w-3.5 h-3.5" /> MCP Client Config
            </button>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100">
            <X className="w-4 h-4" />
          </button>
        </div>

        {tab === 'profile' ? (
          <form onSubmit={handleSave} className="p-6 space-y-4 max-h-[80vh] overflow-y-auto">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Name</label>
                <input
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">City</label>
                <select
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                >
                  {CITIES.map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Delivery Address</label>
              <input
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Diet</label>
                <select
                  value={diet}
                  onChange={(e) => setDiet(e.target.value as typeof diet)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                >
                  <option value="veg">Pure Veg</option>
                  <option value="jain">Jain</option>
                  <option value="eggetarian">Eggetarian</option>
                  <option value="nonveg">Non-Veg</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Default Budget (₹)</label>
                <input
                  type="number"
                  value={budget}
                  onChange={(e) => setBudget(Number(e.target.value))}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1.5">Allergens</label>
              <div className="flex flex-wrap gap-1.5">
                {ALLERGEN_OPTIONS.map((a) => {
                  const active = allergens.includes(a);
                  return (
                    <button
                      key={a}
                      type="button"
                      onClick={() => toggleAllergen(a)}
                      className={`px-2.5 py-1 rounded-full text-xs font-medium border ${
                        active ? 'bg-red-50 border-red-300 text-red-700' : 'bg-slate-50 border-slate-200 text-slate-600'
                      }`}
                    >
                      {active ? `✕ ${a}` : a}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="pt-3 border-t border-slate-100 space-y-3">
              <div className="text-xs font-bold text-slate-700">Optional Browser LLM Key Override</div>
              <div className="grid grid-cols-2 gap-3">
                <select
                  value={llm.provider}
                  onChange={(e) => setLlm({ ...llm, provider: e.target.value })}
                  className="px-3 py-2 rounded-xl border border-slate-200 text-xs"
                >
                  <option value="gemini">Google Gemini</option>
                  <option value="groq">Groq</option>
                  <option value="openrouter">OpenRouter</option>
                  <option value="openai">OpenAI</option>
                </select>
                <input
                  value={llm.model}
                  onChange={(e) => setLlm({ ...llm, model: e.target.value })}
                  placeholder="Model (e.g. gemini-2.5-flash)"
                  className="px-3 py-2 rounded-xl border border-slate-200 text-xs"
                />
              </div>
              <input
                type="password"
                value={llm.apiKey}
                onChange={(e) => setLlm({ ...llm, apiKey: e.target.value })}
                placeholder="Paste API key (optional if set in server .env)"
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={onClose} className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-100">
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="px-5 py-2 rounded-xl bg-[#FC8019] text-white text-xs font-semibold hover:bg-[#e56e0c]"
              >
                {saving ? 'Saving...' : 'Save Changes'}
              </button>
            </div>
          </form>
        ) : (
          <div className="p-6 space-y-4">
            <p className="text-xs text-slate-600">
              Connect <strong>Claude Desktop</strong>, <strong>Cursor</strong>, or <strong>MCP Inspector</strong> to Twiggy&apos;s remote Streamable HTTP MCP server using your per-user Bearer token:
            </p>
            <div className="bg-slate-900 text-slate-100 rounded-xl p-4 text-xs font-mono overflow-x-auto relative">
              <button
                onClick={copyConfig}
                className="absolute top-3 right-3 px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-[11px] flex items-center gap-1"
              >
                {copied ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                {copied ? 'Copied' : 'Copy'}
              </button>
              <pre>{mcpConfigJson}</pre>
            </div>
            <div className="text-[11px] text-slate-500">
              Endpoint: <code className="bg-slate-100 px-1.5 py-0.5 rounded">{mcpUrl}</code>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
