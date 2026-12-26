import { useState } from 'react';
import { motion } from 'framer-motion';
import { CheckCircle2, LogOut, Shield, UserPlus } from 'lucide-react';
import {
  apiFetch,
  setStoredToken,
  type DietProfile,
  type UserProfile,
} from '../api';

interface PreferencesPageProps {
  user: UserProfile | null;
  onUpdated: (user: UserProfile) => void;
  onLogout: () => void;
}

const CITIES = ['Bengaluru', 'Mumbai', 'Delhi', 'Hyderabad', 'Pune', 'Chennai'];

const DIET_CARDS: Array<{
  id: DietProfile;
  title: string;
  desc: string;
  image: string;
  dotColor: string;
}> = [
  {
    id: 'veg',
    title: 'Pure Veg',
    desc: 'Plant-based & dairy dishes, zero meat or egg',
    image: '/food/vidyarthi-dosa.jpg',
    dotColor: 'bg-[#2F7D43]',
  },
  {
    id: 'jain',
    title: 'Jain Sattvik',
    desc: 'No onion, garlic, or root vegetables',
    image: '/food/idli-sambar.jpg',
    dotColor: 'bg-[#164429]',
  },
  {
    id: 'eggetarian',
    title: 'Eggetarian',
    desc: 'Pure veg dishes plus egg-based curries & bowls',
    image: '/food/egg-curry.jpg',
    dotColor: 'bg-amber-500',
  },
  {
    id: 'nonveg',
    title: 'Non-Veg',
    desc: 'Char-grilled chicken tikka, butter chicken & coastal curries',
    image: '/food/butter-chicken-naan.jpg',
    dotColor: 'bg-rose-600',
  },
];

const ALLERGEN_CARDS: Array<{ id: string; label: string; emoji: string; note: string }> = [
  { id: 'peanuts', label: 'Peanuts', emoji: '🥜', note: 'Salans, satays, chutneys' },
  { id: 'dairy', label: 'Dairy / Milk', emoji: '🥛', note: 'Paneer, butter, ghee, lassi' },
  { id: 'nuts', label: 'Tree Nuts', emoji: '🌰', note: 'Cashews, almonds, kulfi' },
  { id: 'gluten', label: 'Gluten / Wheat', emoji: '🌾', note: 'Naan, roti, noodles, pav' },
  { id: 'soy', label: 'Soy', emoji: '🫘', note: 'Sauces, tofu, Asian woks' },
  { id: 'egg', label: 'Egg', emoji: '🥚', note: 'Cakes, fried rice, mayo' },
  { id: 'shellfish', label: 'Shellfish', emoji: '🦐', note: 'Prawns, crab, seafood' },
  { id: 'sesame', label: 'Sesame', emoji: '⚪', note: 'Tahini, til, spice oils' },
];

export function PreferencesPage({ user, onUpdated, onLogout }: PreferencesPageProps) {
  const [tab, setTab] = useState<'profile' | 'account'>(user ? 'profile' : 'account');
  const [authMode, setAuthMode] = useState<'login' | 'signup'>('login');

  const [name, setName] = useState(user?.name || '');
  const [city, setCity] = useState(user?.city || 'Bengaluru');
  const [address, setAddress] = useState(user?.address || '');
  const [diet, setDiet] = useState<DietProfile>(user?.diet || 'veg');
  const [allergens, setAllergens] = useState<string[]>(user?.allergens || ['peanuts']);
  const [budget, setBudget] = useState(user?.budget || 500);

  const [email, setEmail] = useState('demo@twiggy.in');
  const [password, setPassword] = useState('twiggy123');
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState('');
  const [error, setError] = useState('');

  const toggleAllergen = (a: string) => {
    setAllergens((prev) => (prev.includes(a) ? prev.filter((x) => x !== a) : [...prev, a]));
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    setSavedNotice('');
    try {
      if (!user) return;
      const data = await apiFetch<{ token?: string; user: UserProfile }>('/api/auth/profile', {
        method: 'PATCH',
        body: JSON.stringify({ name, city, address, diet, allergens, budget }),
      });
      if (data.token) setStoredToken(data.token);
      onUpdated(data.user);
      setSavedNotice('Your dietary and delivery preferences have been saved.');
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
    setSavedNotice('');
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
      setTab('profile');
      setSavedNotice('Signed in successfully.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto">
      <div className="editorial-card rounded-3xl overflow-hidden bg-white">
        <div className="px-6 py-5 bg-[var(--bg-canvas)] border-b border-[var(--border-subtle)] flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="font-display text-xl font-extrabold text-[var(--text-primary)]">
              Diet, Allergies &amp; Account
            </h1>
            <p className="text-xs text-[var(--text-secondary)] mt-0.5">
              Choose your visual dietary lock and protected allergens — enforced automatically across every order.
            </p>
          </div>
          <div className="flex items-center gap-2">
            {user && (
              <button
                type="button"
                onClick={() => setTab('profile')}
                className={`px-3.5 py-1.5 rounded-full text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition ${
                  tab === 'profile'
                    ? 'bg-[var(--brand-primary)] text-white'
                    : 'bg-white border border-[var(--border-subtle)] text-[var(--text-secondary)]'
                }`}
              >
                <Shield className="w-3.5 h-3.5" /> Diet &amp; Allergies
              </button>
            )}
            <button
              type="button"
              onClick={() => setTab('account')}
              className={`px-3.5 py-1.5 rounded-full text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition ${
                tab === 'account'
                  ? 'bg-[var(--brand-primary)] text-white'
                  : 'bg-white border border-[var(--border-subtle)] text-[var(--text-secondary)]'
              }`}
            >
              <UserPlus className="w-3.5 h-3.5" /> {user ? 'Switch Account' : 'Sign In / Up'}
            </button>
          </div>
        </div>

        {error && (
          <div className="mx-6 mt-5 p-3 rounded-xl bg-[var(--status-danger-bg)] border border-rose-200 text-[var(--status-danger)] text-xs font-semibold">
            {error}
          </div>
        )}

        {savedNotice && (
          <div className="mx-6 mt-5 p-3 rounded-xl bg-[var(--status-safe-bg)] border border-[#BFD1C4] text-[var(--status-safe)] text-xs font-semibold flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{savedNotice}</span>
          </div>
        )}

        {tab === 'profile' && user ? (
          <form onSubmit={handleSaveProfile} className="p-6 space-y-6">
            {/* Visual Diet Selector Cards with Real Food Images */}
            <div className="space-y-2.5">
              <span className="block text-xs font-bold uppercase tracking-wider text-[var(--text-secondary)]">
                1. Choose Your Dietary Profile
              </span>
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                {DIET_CARDS.map((card) => {
                  const selected = diet === card.id;
                  return (
                    <motion.button
                      key={card.id}
                      type="button"
                      whileHover={{ y: -2 }}
                      onClick={() => setDiet(card.id)}
                      className={`rounded-2xl overflow-hidden border text-left transition cursor-pointer flex flex-col ${
                        selected
                          ? 'border-[var(--brand-primary)] ring-2 ring-[var(--brand-primary)]/20 bg-[var(--brand-soft)]'
                          : 'border-[var(--border-subtle)] bg-white hover:border-[var(--border-strong)]'
                      }`}
                    >
                      <div className="relative h-24 w-full overflow-hidden">
                        <img src={card.image} alt={card.title} className="w-full h-full object-cover" />
                        <div className="absolute inset-0 bg-gradient-to-t from-black/55 to-transparent" />
                        <span className="absolute top-2 left-2 w-5 h-5 rounded-md bg-white/95 flex items-center justify-center shadow-2xs">
                          <span className={`w-2.5 h-2.5 rounded-full ${card.dotColor}`} />
                        </span>
                        {selected && (
                          <CheckCircle2 className="w-5 h-5 text-white fill-[#164429] absolute top-2 right-2" />
                        )}
                      </div>
                      <div className="p-3">
                        <div className="font-display font-bold text-xs text-[var(--text-primary)]">{card.title}</div>
                        <div className="text-[11px] text-[var(--text-muted)] mt-0.5 leading-snug">{card.desc}</div>
                      </div>
                    </motion.button>
                  );
                })}
              </div>
            </div>

            {/* Visual Allergen Shield Cards */}
            <div className="space-y-2.5">
              <span className="block text-xs font-bold uppercase tracking-wider text-[var(--text-secondary)]">
                2. Select Allergens to Block Automatically
              </span>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                {ALLERGEN_CARDS.map((item) => {
                  const active = allergens.includes(item.id);
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => toggleAllergen(item.id)}
                      className={`p-3 rounded-2xl border text-left transition cursor-pointer flex items-start gap-2.5 ${
                        active
                          ? 'bg-[var(--status-danger-bg)] border-rose-300 text-[var(--status-danger)]'
                          : 'bg-[var(--bg-canvas)] border-[var(--border-subtle)] text-[var(--text-primary)] hover:bg-white'
                      }`}
                    >
                      <span className="text-lg leading-none mt-0.5">{item.emoji}</span>
                      <div className="min-w-0">
                        <div className="text-xs font-bold flex items-center gap-1">
                          <span>{item.label}</span>
                          {active && <span className="text-[10px]">• Blocked</span>}
                        </div>
                        <div className="text-[10px] opacity-75 truncate">{item.note}</div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Delivery & Budget Details */}
            <div className="grid sm:grid-cols-3 gap-4 pt-2 border-t border-[var(--border-subtle)]">
              <div>
                <label htmlFor="pref-name" className="block text-xs font-semibold text-[var(--text-secondary)] mb-1">
                  Full Name
                </label>
                <input
                  id="pref-name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-xl border border-[var(--border-subtle)] text-sm"
                />
              </div>
              <div>
                <label htmlFor="pref-city" className="block text-xs font-semibold text-[var(--text-secondary)] mb-1">
                  Delivery City
                </label>
                <select
                  id="pref-city"
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-xl border border-[var(--border-subtle)] text-sm bg-white"
                >
                  {CITIES.map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="pref-budget" className="block text-xs font-semibold text-[var(--text-secondary)] mb-1">
                  Default Budget (₹)
                </label>
                <input
                  id="pref-budget"
                  type="number"
                  value={budget}
                  onChange={(e) => setBudget(Number(e.target.value))}
                  className="w-full px-3.5 py-2 rounded-xl border border-[var(--border-subtle)] text-sm tabular-nums"
                />
              </div>
            </div>

            <div>
              <label htmlFor="pref-address" className="block text-xs font-semibold text-[var(--text-secondary)] mb-1">
                Delivery Address
              </label>
              <input
                id="pref-address"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                className="w-full px-3.5 py-2 rounded-xl border border-[var(--border-subtle)] text-sm"
              />
            </div>

            <div className="flex items-center justify-between pt-3 border-t border-[var(--border-subtle)]">
              <button
                type="button"
                onClick={onLogout}
                className="px-3.5 py-2 rounded-xl text-xs font-semibold text-[var(--status-danger)] hover:bg-[var(--status-danger-bg)] flex items-center gap-1.5 cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" /> Sign Out
              </button>
              <button
                type="submit"
                disabled={saving}
                className="btn-primary px-6 py-2.5 rounded-xl text-xs font-semibold cursor-pointer"
              >
                {saving ? 'Saving...' : 'Save Preferences'}
              </button>
            </div>
          </form>
        ) : (
          <form onSubmit={handleAuthSubmit} className="p-6 space-y-4">
            <div className="flex gap-2 bg-[var(--bg-canvas)] p-1 rounded-xl border border-[var(--border-subtle)] w-fit">
              <button
                type="button"
                onClick={() => setAuthMode('login')}
                className={`px-4 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                  authMode === 'login' ? 'bg-white text-[var(--text-primary)] shadow-2xs' : 'text-[var(--text-secondary)]'
                }`}
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => setAuthMode('signup')}
                className={`px-4 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                  authMode === 'signup' ? 'bg-white text-[var(--text-primary)] shadow-2xs' : 'text-[var(--text-secondary)]'
                }`}
              >
                Create Account
              </button>
            </div>

            {authMode === 'signup' && (
              <div className="grid sm:grid-cols-2 gap-3">
                <input
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Full Name"
                  className="px-3.5 py-2.5 rounded-xl border border-[var(--border-subtle)] text-sm"
                />
                <select
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  className="px-3.5 py-2.5 rounded-xl border border-[var(--border-subtle)] text-sm bg-white"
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
              placeholder="Email Address"
              className="w-full px-3.5 py-2.5 rounded-xl border border-[var(--border-subtle)] text-sm"
            />
            <input
              type="password"
              required
              autoComplete={authMode === 'login' ? 'current-password' : 'new-password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Password"
              className="w-full px-3.5 py-2.5 rounded-xl border border-[var(--border-subtle)] text-sm"
            />

            <button
              type="submit"
              disabled={saving}
              className="btn-primary w-full py-2.5 rounded-xl text-xs font-semibold cursor-pointer"
            >
              {saving ? 'Please wait...' : authMode === 'login' ? 'Sign In' : 'Create Account'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
