import { useState } from 'react';
import { Flame, ShieldCheck, Sparkles, UserCheck } from 'lucide-react';
import { apiFetch, setStoredToken, type UserProfile } from '../api';

interface AuthModalProps {
  onSuccess: (token: string, user: UserProfile) => void;
}

const CITIES = ['Bengaluru', 'Mumbai', 'Delhi', 'Hyderabad', 'Pune', 'Chennai'];
const ALLERGEN_OPTIONS = ['peanuts', 'dairy', 'nuts', 'gluten', 'soy', 'egg', 'shellfish', 'sesame'];

export function AuthModal({ onSuccess }: AuthModalProps) {
  const [mode, setMode] = useState<'login' | 'signup'>('login');
  const [email, setEmail] = useState('demo@twiggy.in');
  const [password, setPassword] = useState('twiggy123');
  const [name, setName] = useState('');
  const [city, setCity] = useState('Bengaluru');
  const [address, setAddress] = useState('');
  const [diet, setDiet] = useState<'veg' | 'jain' | 'eggetarian' | 'nonveg'>('veg');
  const [allergens, setAllergens] = useState<string[]>(['peanuts']);
  const [budget, setBudget] = useState(500);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const toggleAllergen = (a: string) => {
    setAllergens((prev) => (prev.includes(a) ? prev.filter((x) => x !== a) : [...prev, a]));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const endpoint = mode === 'login' ? '/api/auth/login' : '/api/auth/signup';
      const body =
        mode === 'login'
          ? { email, password }
          : { email, password, name: name || 'Twiggy Foodie', city, address: address || undefined, diet, allergens, budget };
      const data = await apiFetch<{ token: string; user: UserProfile }>(endpoint, {
        method: 'POST',
        body: JSON.stringify(body),
      });
      setStoredToken(data.token);
      onSuccess(data.token, data.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed');
    } finally {
      setLoading(false);
    }
  };

  const handleDemoLogin = async () => {
    setError('');
    setLoading(true);
    try {
      const data = await apiFetch<{ token: string; user: UserProfile }>('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email: 'demo@twiggy.in', password: 'twiggy123' }),
      });
      setStoredToken(data.token);
      onSuccess(data.token, data.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Demo login failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-orange-50 via-white to-amber-50 flex items-center justify-center p-4">
      <div className="max-w-4xl w-full grid md:grid-cols-5 bg-white rounded-3xl shadow-xl border border-orange-100 overflow-hidden">
        {/* Left Hero */}
        <div className="md:col-span-2 bg-gradient-to-br from-[#FC8019] to-[#E25822] text-white p-8 flex flex-col justify-between">
          <div>
            <div className="inline-flex items-center gap-2 bg-white/15 backdrop-blur px-3 py-1.5 rounded-full text-xs font-semibold mb-6">
              <Sparkles className="w-3.5 h-3.5" />
              MCP-Powered AI Ordering
            </div>
            <h1 className="text-3xl font-extrabold tracking-tight mb-3">Twiggy Genie</h1>
            <p className="text-orange-50 text-sm leading-relaxed">
              Order safely across 120 restaurants &amp; 3,000 dishes in 6 Indian cities using natural language, Hinglish, voice, or any MCP client.
            </p>
          </div>

          <div className="space-y-3 mt-8 text-xs text-orange-50">
            <div className="flex items-center gap-2.5">
              <ShieldCheck className="w-4 h-4 shrink-0 text-white" />
              <span>Code-enforced allergen, Jain/veg &amp; ₹2,000 guardrails</span>
            </div>
            <div className="flex items-center gap-2.5">
              <Flame className="w-4 h-4 shrink-0 text-white" />
              <span>Streaming tool trace + live order status SSE</span>
            </div>
            <div className="flex items-center gap-2.5">
              <UserCheck className="w-4 h-4 shrink-0 text-white" />
              <span>Per-user Bearer token works on /mcp &amp; web</span>
            </div>
          </div>
        </div>

        {/* Right Form */}
        <div className="md:col-span-3 p-8">
          <div className="flex items-center justify-between mb-6">
            <div className="flex gap-2 bg-slate-100 p-1 rounded-xl">
              <button
                type="button"
                onClick={() => setMode('login')}
                className={`px-4 py-1.5 rounded-lg text-sm font-semibold transition ${
                  mode === 'login' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
                }`}
              >
                Log In
              </button>
              <button
                type="button"
                onClick={() => setMode('signup')}
                className={`px-4 py-1.5 rounded-lg text-sm font-semibold transition ${
                  mode === 'signup' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
                }`}
              >
                Sign Up
              </button>
            </div>

            <button
              type="button"
              onClick={handleDemoLogin}
              disabled={loading}
              className="text-xs font-semibold text-[#FC8019] hover:text-[#e26700] underline underline-offset-2"
            >
              Instant Demo Login
            </button>
          </div>

          {error && (
            <div className="mb-4 p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-medium">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === 'signup' && (
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">Full Name</label>
                  <input
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Priya Nair"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-orange-400"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">City</label>
                  <select
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-orange-400"
                  >
                    {CITIES.map((c) => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                </div>
              </div>
            )}

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Email</label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-orange-400"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Password</label>
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-orange-400"
                />
              </div>
            </div>

            {mode === 'signup' && (
              <>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">Delivery Address</label>
                  <input
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    placeholder={`Flat 4B, ${city}`}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-orange-400"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1">Dietary Profile</label>
                    <select
                      value={diet}
                      onChange={(e) => setDiet(e.target.value as typeof diet)}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-orange-400"
                    >
                      <option value="veg">Pure Veg</option>
                      <option value="jain">Jain (No onion/garlic/root)</option>
                      <option value="eggetarian">Eggetarian</option>
                      <option value="nonveg">Non-Veg</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1">Default Budget (₹)</label>
                    <input
                      type="number"
                      min={100}
                      max={20000}
                      value={budget}
                      onChange={(e) => setBudget(Number(e.target.value))}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-orange-400"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1.5">Allergens (Hard-blocked in code)</label>
                  <div className="flex flex-wrap gap-1.5">
                    {ALLERGEN_OPTIONS.map((a) => {
                      const active = allergens.includes(a);
                      return (
                        <button
                          key={a}
                          type="button"
                          onClick={() => toggleAllergen(a)}
                          className={`px-2.5 py-1 rounded-full text-xs font-medium border transition ${
                            active
                              ? 'bg-red-50 border-red-300 text-red-700'
                              : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100'
                          }`}
                        >
                          {active ? `✕ ${a}` : a}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full py-2.5 rounded-xl bg-[#FC8019] hover:bg-[#e56e0c] text-white font-semibold text-sm shadow-md shadow-orange-200 transition disabled:opacity-60"
            >
              {loading ? 'Please wait...' : mode === 'login' ? 'Log In & Open Genie' : 'Create Account'}
            </button>

            {mode === 'login' && (
              <p className="text-[11px] text-center text-slate-500">
                Demo account pre-filled: <strong>demo@twiggy.in</strong> / <strong>twiggy123</strong> (Veg, No Peanuts, Bengaluru, has past Meghana&apos;s order!)
              </p>
            )}
          </form>
        </div>
      </div>
    </div>
  );
}
