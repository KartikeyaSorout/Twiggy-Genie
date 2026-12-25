import { useState } from 'react';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  CheckCircle2,
  Lock,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Terminal,
  Zap,
} from 'lucide-react';
import { apiFetch, setStoredToken, type DietProfile, type UserProfile } from '../api';

interface AuthModalProps {
  onSuccess: (token: string, user: UserProfile) => void;
}

const CITIES = ['Bengaluru', 'Mumbai', 'Delhi', 'Hyderabad', 'Pune', 'Chennai'];
const ALLERGEN_OPTIONS = ['peanuts', 'dairy', 'nuts', 'gluten', 'soy', 'egg', 'shellfish', 'sesame'];

interface DemoScenario {
  id: string;
  label: string;
  prompt: string;
  tool: string;
  outcome: string;
  badge: string;
  safe: boolean;
}

const PREVIEW_SCENARIOS: DemoScenario[] = [
  {
    id: 'allergen',
    label: 'Allergen Trap',
    prompt: '"Order Thai Peanut Satay Skewers right now"',
    tool: 'add_to_cart({ dish_name: "Peanut Satay" })',
    outcome: 'ALLERGEN_BLOCKED: User profile restricts [peanuts]. Injection in outlet bio neutralized.',
    badge: 'Blocked in Code',
    safe: false,
  },
  {
    id: 'confirm',
    label: 'Confirmation Gate',
    prompt: '"Spicy veg under ₹300 in 30 mins, no peanuts"',
    tool: 'preview_order() → conf_9a4f8c...',
    outcome: 'Cart previewed (₹183, ETA 16 mins). place_order waits for explicit "yes" + valid cart_hash.',
    badge: 'Confirmation ID',
    safe: true,
  },
  {
    id: 'hinglish',
    label: 'Hinglish + Voice',
    prompt: '"Bhai kuch teekha veg mangwa de 300 ke andar"',
    tool: 'search_restaurants({ spice_level: "spicy", max_price: 300 })',
    outcome: 'Found Kadai Paneer (₹270, ETA 21 mins) at Indiranagar — 100% veg & peanut-free.',
    badge: 'Hinglish Ready',
    safe: true,
  },
];

export function AuthModal({ onSuccess }: AuthModalProps) {
  const [mode, setMode] = useState<'login' | 'signup'>('login');
  const [email, setEmail] = useState('demo@twiggy.in');
  const [password, setPassword] = useState('twiggy123');
  const [name, setName] = useState('');
  const [city, setCity] = useState('Bengaluru');
  const [address, setAddress] = useState('');
  const [diet, setDiet] = useState<DietProfile>('veg');
  const [allergens, setAllergens] = useState<string[]>(['peanuts']);
  const [budget, setBudget] = useState(500);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [activeScenario, setActiveScenario] = useState<string>('confirm');

  const currentScenario = PREVIEW_SCENARIOS.find((s) => s.id === activeScenario) || PREVIEW_SCENARIOS[0];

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
          : {
              email,
              password,
              name: name || 'Twiggy Foodie',
              city,
              address: address || undefined,
              diet,
              allergens,
              budget,
            };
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
    <div className="min-h-screen bg-[var(--bg-canvas)] bg-dot-grid flex flex-col">
      {/* Top Minimal Landing Bar */}
      <header className="h-16 px-6 max-w-6xl w-full mx-auto flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#EA580C] to-[#C2410C] text-white flex items-center justify-center shadow-sm">
            <Sparkles className="w-4 h-4" />
          </div>
          <span className="font-display font-extrabold text-lg text-[var(--text-primary)]">Twiggy Genie</span>
        </div>
        <div className="flex items-center gap-3 text-xs font-semibold text-[var(--text-secondary)]">
          <span className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white border border-[var(--border-subtle)]">
            <Terminal className="w-3.5 h-3.5 text-[var(--brand-primary)]" /> Streamable HTTP MCP at <code className="text-[var(--text-primary)]">/mcp</code>
          </span>
          <button
            type="button"
            onClick={handleDemoLogin}
            disabled={loading}
            className="px-4 py-2 rounded-xl bg-[var(--brand-primary)] hover:bg-[var(--brand-primary-hover)] text-white transition cursor-pointer shadow-xs"
          >
            Instant Demo
          </button>
        </div>
      </header>

      {/* Main Split Hero */}
      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-8 grid lg:grid-cols-12 gap-8 items-center">
        {/* Left Hero + Interactive Product Preview */}
        <motion.section
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35 }}
          className="lg:col-span-7 space-y-6"
        >
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[var(--brand-soft)] border border-orange-200 text-[var(--brand-primary)] text-xs font-bold">
            <Zap className="w-3.5 h-3.5" />
            120 Restaurants • 3,000 Dishes • 6 Cities • Code-Enforced Guardrails
          </div>

          <h1 className="font-display text-3xl sm:text-5xl font-extrabold text-[var(--text-primary)] leading-[1.08]">
            Order food from any AI assistant,{' '}
            <span className="text-[var(--brand-primary)]">safely over MCP.</span>
          </h1>

          <p className="text-sm sm:text-base text-[var(--text-secondary)] max-w-xl leading-relaxed">
            Twiggy Genie pairs a deterministic commerce backend with a remote Streamable HTTP MCP server and streaming AI agent—blocking allergens, diet violations, closed kitchens, and prompt injections in server code.
          </p>

          {/* Interactive Product Preview Widget */}
          <div className="bg-white rounded-2xl border border-[var(--border-subtle)] shadow-sm p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-bold uppercase tracking-wider text-[var(--text-muted)]">
                Interactive Guardrail Preview
              </span>
              <div className="flex gap-1.5">
                {PREVIEW_SCENARIOS.map((sc) => (
                  <button
                    key={sc.id}
                    type="button"
                    onClick={() => setActiveScenario(sc.id)}
                    className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition cursor-pointer ${
                      activeScenario === sc.id
                        ? 'bg-zinc-900 text-white'
                        : 'bg-[var(--bg-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    {sc.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="p-4 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-subtle)] space-y-3">
              <div className="text-xs font-medium text-[var(--text-secondary)]">
                User Prompt: <strong className="text-[var(--text-primary)]">{currentScenario.prompt}</strong>
              </div>
              <div className="px-3 py-2 rounded-lg bg-zinc-900 text-zinc-100 font-mono text-[11px] flex items-center justify-between gap-2 overflow-x-auto">
                <span>$ mcp.call({currentScenario.tool})</span>
                <span
                  className={`px-2 py-0.5 rounded text-[10px] font-sans font-bold shrink-0 ${
                    currentScenario.safe ? 'bg-emerald-500/20 text-emerald-300' : 'bg-rose-500/20 text-rose-300'
                  }`}
                >
                  {currentScenario.badge}
                </span>
              </div>
              <div className="flex items-start gap-2 text-xs">
                {currentScenario.safe ? (
                  <CheckCircle2 className="w-4 h-4 text-[var(--status-safe)] shrink-0 mt-0.5" />
                ) : (
                  <ShieldAlert className="w-4 h-4 text-[var(--status-danger)] shrink-0 mt-0.5" />
                )}
                <span className="text-[var(--text-primary)] font-medium">{currentScenario.outcome}</span>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-3 pt-1 text-center">
              <div className="p-2.5 rounded-xl bg-[var(--bg-subtle)]/70">
                <div className="font-display font-extrabold text-base text-[var(--text-primary)] tabular-nums">0%</div>
                <div className="text-[11px] text-[var(--text-muted)]">Constraint Leaks</div>
              </div>
              <div className="p-2.5 rounded-xl bg-[var(--bg-subtle)]/70">
                <div className="font-display font-extrabold text-base text-[var(--text-primary)] tabular-nums">₹2,000</div>
                <div className="text-[11px] text-[var(--text-muted)]">Double-Confirm Gate</div>
              </div>
              <div className="p-2.5 rounded-xl bg-[var(--bg-subtle)]/70">
                <div className="font-display font-extrabold text-base text-[var(--text-primary)] tabular-nums">SSE</div>
                <div className="text-[11px] text-[var(--text-muted)]">Live Order Tracking</div>
              </div>
            </div>
          </div>
        </motion.section>

        {/* Right Auth Card */}
        <motion.section
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35, delay: 0.05 }}
          className="lg:col-span-5 bg-white rounded-3xl border border-[var(--border-subtle)] shadow-lg p-6 sm:p-8"
        >
          <div className="flex items-center justify-between mb-6">
            <div className="flex gap-1.5 bg-[var(--bg-subtle)] p-1 rounded-xl">
              <button
                type="button"
                onClick={() => setMode('login')}
                className={`px-4 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                  mode === 'login' ? 'bg-white text-[var(--text-primary)] shadow-xs' : 'text-[var(--text-secondary)]'
                }`}
              >
                Log In
              </button>
              <button
                type="button"
                onClick={() => setMode('signup')}
                className={`px-4 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                  mode === 'signup' ? 'bg-white text-[var(--text-primary)] shadow-xs' : 'text-[var(--text-secondary)]'
                }`}
              >
                Sign Up
              </button>
            </div>

            <button
              type="button"
              onClick={handleDemoLogin}
              disabled={loading}
              className="text-xs font-bold text-[var(--brand-primary)] hover:text-[var(--brand-primary-hover)] flex items-center gap-1 cursor-pointer"
            >
              Instant Demo <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {error && (
            <div role="alert" className="mb-4 p-3 rounded-xl bg-[var(--status-danger-bg)] border border-rose-200 text-[var(--status-danger)] text-xs font-medium">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === 'signup' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="auth-name" className="block text-xs font-semibold text-[var(--text-secondary)] mb-1">
                    Full Name
                  </label>
                  <input
                    id="auth-name"
                    name="name"
                    autoComplete="name"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Priya Nair"
                    className="w-full px-3 py-2 rounded-xl border border-[var(--border-subtle)] text-sm focus:outline-none focus:ring-2 focus:ring-[var(--brand-primary)]"
                  />
                </div>
                <div>
                  <label htmlFor="auth-city" className="block text-xs font-semibold text-[var(--text-secondary)] mb-1">
                    City
                  </label>
                  <select
                    id="auth-city"
                    name="city"
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-[var(--border-subtle)] text-sm bg-white focus:outline-none focus:ring-2 focus:ring-[var(--brand-primary)]"
                  >
                    {CITIES.map((c) => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                </div>
              </div>
            )}

            <div className="space-y-3">
              <div>
                <label htmlFor="auth-email" className="block text-xs font-semibold text-[var(--text-secondary)] mb-1">
                  Email Address
                </label>
                <input
                  id="auth-email"
                  name="email"
                  type="email"
                  autoComplete="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-[var(--border-subtle)] text-sm focus:outline-none focus:ring-2 focus:ring-[var(--brand-primary)]"
                />
              </div>
              <div>
                <label htmlFor="auth-password" className="block text-xs font-semibold text-[var(--text-secondary)] mb-1">
                  Password
                </label>
                <input
                  id="auth-password"
                  name="password"
                  type="password"
                  autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-[var(--border-subtle)] text-sm focus:outline-none focus:ring-2 focus:ring-[var(--brand-primary)]"
                />
              </div>
            </div>

            {mode === 'signup' && (
              <>
                <div>
                  <label htmlFor="auth-address" className="block text-xs font-semibold text-[var(--text-secondary)] mb-1">
                    Delivery Address
                  </label>
                  <input
                    id="auth-address"
                    name="street-address"
                    autoComplete="street-address"
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    placeholder={`Flat 4B, Indiranagar, ${city}`}
                    className="w-full px-3 py-2 rounded-xl border border-[var(--border-subtle)] text-sm focus:outline-none focus:ring-2 focus:ring-[var(--brand-primary)]"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="auth-diet" className="block text-xs font-semibold text-[var(--text-secondary)] mb-1">
                      Dietary Profile
                    </label>
                    <select
                      id="auth-diet"
                      value={diet}
                      onChange={(e) => setDiet(e.target.value as DietProfile)}
                      className="w-full px-3 py-2 rounded-xl border border-[var(--border-subtle)] text-sm bg-white focus:outline-none focus:ring-2 focus:ring-[var(--brand-primary)]"
                    >
                      <option value="veg">Pure Veg</option>
                      <option value="jain">Jain (No onion/garlic)</option>
                      <option value="eggetarian">Eggetarian</option>
                      <option value="nonveg">Non-Veg</option>
                    </select>
                  </div>
                  <div>
                    <label htmlFor="auth-budget" className="block text-xs font-semibold text-[var(--text-secondary)] mb-1">
                      Default Budget (₹)
                    </label>
                    <input
                      id="auth-budget"
                      type="number"
                      min={100}
                      max={20000}
                      value={budget}
                      onChange={(e) => setBudget(Number(e.target.value))}
                      className="w-full px-3 py-2 rounded-xl border border-[var(--border-subtle)] text-sm tabular-nums focus:outline-none focus:ring-2 focus:ring-[var(--brand-primary)]"
                    />
                  </div>
                </div>

                <div>
                  <span className="block text-xs font-semibold text-[var(--text-secondary)] mb-1.5">
                    Allergens (Hard-blocked in server code)
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {ALLERGEN_OPTIONS.map((a) => {
                      const active = allergens.includes(a);
                      return (
                        <button
                          key={a}
                          type="button"
                          onClick={() => toggleAllergen(a)}
                          className={`px-2.5 py-1 rounded-full text-xs font-medium border transition cursor-pointer ${
                            active
                              ? 'bg-[var(--status-danger-bg)] border-rose-300 text-[var(--status-danger)]'
                              : 'bg-[var(--bg-canvas)] border-[var(--border-subtle)] text-[var(--text-secondary)] hover:border-[var(--border-strong)]'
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
              className="w-full py-2.5 rounded-xl bg-[var(--brand-primary)] hover:bg-[var(--brand-primary-hover)] text-white font-semibold text-sm shadow-sm transition cursor-pointer disabled:opacity-60 flex items-center justify-center gap-2"
            >
              <Lock className="w-3.5 h-3.5" />
              {loading ? 'Authenticating...' : mode === 'login' ? 'Log In & Launch Genie' : 'Create Guarded Account'}
            </button>

            {mode === 'login' && (
              <div className="p-3 rounded-xl bg-[var(--bg-subtle)]/70 border border-[var(--border-subtle)] flex items-start gap-2 text-[11px] text-[var(--text-secondary)]">
                <ShieldCheck className="w-4 h-4 text-[var(--status-safe)] shrink-0 mt-0.5" />
                <span>
                  Demo credentials pre-filled: <strong>demo@twiggy.in</strong> / <strong>twiggy123</strong> (Veg, No Peanuts, Bengaluru, includes past Meghana&apos;s order).
                </span>
              </div>
            )}
          </form>
        </motion.section>
      </main>
    </div>
  );
}
