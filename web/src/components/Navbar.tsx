import { ArrowRight, Menu, ShieldCheck, ShoppingBag, Sparkles, X } from 'lucide-react';
import { useState } from 'react';
import type { UserProfile } from '../api';

interface NavbarProps {
  user: UserProfile | null;
  cartCount: number;
  onNavigateSection: (sectionId: string) => void;
  onOpenCart: () => void;
  onOpenProfile: () => void;
  onOrderWithGenie: () => void;
}

const NAV_LINKS = [
  { label: 'Popular Menu', target: 'popular-marquee' },
  { label: 'Chat Assistant', target: 'chat-assistant' },
  { label: 'Explore 120 Outlets', target: 'menu-explorer' },
  { label: 'How It Works', target: 'how-it-works' },
  { label: 'Hinglish Guide', target: 'hinglish-guide' },
  { label: 'Diet & MCP', target: 'profile-modal' },
];

export function Navbar({
  user,
  cartCount,
  onNavigateSection,
  onOpenCart,
  onOpenProfile,
  onOrderWithGenie,
}: NavbarProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const handleLinkClick = (target: string) => {
    setMobileMenuOpen(false);
    if (target === 'profile-modal') {
      onOpenProfile();
      return;
    }
    onNavigateSection(target);
  };

  return (
    <header className="sticky top-0 z-40 bg-[#FBF9F5]/85 backdrop-blur-lg border-b border-[var(--border-subtle)]">
      <div className="max-w-[1360px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
        {/* Brand */}
        <a href="#top" className="flex items-center gap-2.5 shrink-0 group">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#C84B24] to-[#9E3514] text-white flex items-center justify-center shadow-sm transition-transform duration-300 group-hover:scale-105">
            <Sparkles className="w-4 h-4" />
          </div>
          <div className="leading-none">
            <div className="font-display font-extrabold text-sm sm:text-base text-[var(--text-primary)]">
              Twiggy Genie
            </div>
            <div className="text-[10px] font-medium text-[var(--text-muted)] mt-0.5">
              MCP Food Assistant
            </div>
          </div>
        </a>

        {/* Nav Links */}
        <nav aria-label="Main Navigation" className="hidden xl:flex items-center gap-6">
          {NAV_LINKS.map((link) => (
            <button
              key={link.label}
              type="button"
              onClick={() => handleLinkClick(link.target)}
              className="text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--brand-primary)] transition-colors cursor-pointer whitespace-nowrap"
            >
              {link.label}
            </button>
          ))}
        </nav>

        {/* Right Controls */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onOpenProfile}
            className="hidden md:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[var(--accent-herb-soft)] border border-[#235D43]/15 text-[11px] font-semibold text-[var(--accent-herb)] hover:bg-[#DFEFE6] transition cursor-pointer"
          >
            <ShieldCheck className="w-3.5 h-3.5" />
            {user ? `${user.city} • ${user.diet.toUpperCase()}` : 'Guardrails Active'}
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
            onClick={onOrderWithGenie}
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
            {NAV_LINKS.map((link) => (
              <button
                key={link.label}
                type="button"
                onClick={() => handleLinkClick(link.target)}
                className="px-3 py-2 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-subtle)] text-xs font-medium text-[var(--text-primary)] text-left hover:bg-[var(--brand-soft)]"
              >
                {link.label}
              </button>
            ))}
          </div>
        </div>
      )}
    </header>
  );
}
