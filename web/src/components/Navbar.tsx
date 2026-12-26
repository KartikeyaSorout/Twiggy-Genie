import { ArrowRight, BarChart3, Compass, Home, Menu, MessageSquareText, ShieldCheck, ShoppingBag, SlidersHorizontal, X } from 'lucide-react';
import { useState } from 'react';
import type { UserProfile } from '../api';

export type AppPage = 'home' | 'chat' | 'explore' | 'preferences' | 'evals';

interface NavbarProps {
  user: UserProfile | null;
  activePage: AppPage;
  cartCount: number;
  onNavigate: (page: AppPage) => void;
  onOpenCart: () => void;
}

const NAV_ITEMS: Array<{ id: AppPage; label: string; icon: typeof Home }> = [
  { id: 'home', label: 'Home', icon: Home },
  { id: 'chat', label: 'Chat Assistant', icon: MessageSquareText },
  { id: 'explore', label: 'Explore Outlets', icon: Compass },
  { id: 'preferences', label: 'Diet & Allergies', icon: SlidersHorizontal },
  { id: 'evals', label: 'Evals', icon: BarChart3 },
];

export function Navbar({ user, activePage, cartCount, onNavigate, onOpenCart }: NavbarProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const go = (page: AppPage) => {
    setMobileMenuOpen(false);
    onNavigate(page);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <header className="sticky top-0 z-40 bg-[#F7FAF7]/90 backdrop-blur-lg border-b border-[var(--border-subtle)]">
      <div className="max-w-[1360px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
        {/* Brand with Attached Logo */}
        <button
          type="button"
          onClick={() => go('home')}
          className="flex items-center gap-2.5 shrink-0 group cursor-pointer text-left"
        >
          <div className="w-10 h-10 rounded-xl bg-white border border-[var(--border-subtle)] p-1 flex items-center justify-center shadow-2xs transition-transform duration-300 group-hover:scale-105">
            <img
              src="/logo.jpg"
              alt="Twiggy Genie Logo"
              className="w-full h-full object-contain mix-blend-multiply"
            />
          </div>
          <div className="leading-none">
            <div className="font-display font-extrabold text-sm sm:text-base text-[var(--text-primary)]">
              Twiggy Genie
            </div>
            <div className="text-[10px] font-medium text-[var(--brand-accent)] mt-0.5">
              Personal Food Assistant
            </div>
          </div>
        </button>

        {/* Dedicated Page Navigation */}
        <nav aria-label="Main Navigation" className="hidden xl:flex items-center gap-1 bg-[var(--bg-subtle)] p-1 rounded-full border border-[var(--border-subtle)]">
          {NAV_ITEMS.map((item) => {
            const active = activePage === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => go(item.id)}
                className={`px-3 py-1.5 rounded-full text-xs font-semibold flex items-center gap-1.5 transition cursor-pointer whitespace-nowrap ${
                  active
                    ? 'bg-[var(--brand-primary)] text-white shadow-xs'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-white/70'
                }`}
              >
                <item.icon className="w-3.5 h-3.5" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Right Controls */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => go('preferences')}
            className="hidden md:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[var(--brand-soft)] border border-[var(--border-subtle)] text-[11px] font-semibold text-[var(--brand-primary)] hover:bg-[#DCEEE2] transition cursor-pointer"
          >
            <ShieldCheck className="w-3.5 h-3.5" />
            {user ? `${user.city} • ${user.diet.toUpperCase()}` : 'Allergy Guard Active'}
          </button>

          <button
            type="button"
            onClick={onOpenCart}
            aria-label={`Open Cart (${cartCount} items)`}
            className="px-3.5 py-1.5 rounded-full bg-white border border-[var(--border-subtle)] text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--border-strong)] hover:bg-[var(--bg-subtle)] flex items-center gap-1.5 transition cursor-pointer tabular-nums shadow-2xs"
          >
            <ShoppingBag className="w-3.5 h-3.5 text-[var(--brand-primary)]" />
            <span>Cart ({cartCount})</span>
          </button>

          <button
            type="button"
            onClick={() => go('chat')}
            className="hidden sm:inline-flex btn-primary px-4 py-1.5 rounded-full text-xs font-semibold items-center gap-1.5 cursor-pointer"
          >
            <span>Order with Genie</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={() => setMobileMenuOpen((v) => !v)}
            aria-label="Toggle Navigation Menu"
            className="xl:hidden p-2 rounded-xl border border-[var(--border-subtle)] bg-white text-[var(--text-primary)] cursor-pointer"
          >
            {mobileMenuOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {mobileMenuOpen && (
        <div className="xl:hidden bg-white border-t border-[var(--border-subtle)] px-4 py-3">
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            {NAV_ITEMS.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => go(item.id)}
                className={`px-3 py-2 rounded-xl border text-xs font-semibold text-left flex items-center gap-2 ${
                  activePage === item.id
                    ? 'bg-[var(--brand-primary)] border-[var(--brand-primary)] text-white'
                    : 'bg-[var(--bg-canvas)] border-[var(--border-subtle)] text-[var(--text-primary)]'
                }`}
              >
                <item.icon className="w-3.5 h-3.5" />
                <span>{item.label}</span>
              </button>
            ))}
          </div>
        </div>
      )}
    </header>
  );
}
