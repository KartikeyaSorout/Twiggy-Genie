import { ArrowRight, Menu, ShoppingBag, X, Zap } from 'lucide-react';
import { useState } from 'react';
import type { UserProfile } from '../api';
import { GenieMascotSvg } from './ChatStationCard';

interface NavbarProps {
  user: UserProfile | null;
  cartCount: number;
  onNavigateSection: (sectionId: string) => void;
  onOpenCart: () => void;
  onOpenProfile: () => void;
  onOrderWithGenie: () => void;
}

const NAV_LINKS = [
  { label: 'Menu', target: 'menu-explorer' },
  { label: 'How It Works', target: 'how-it-works' },
  { label: 'Diet & Allergies', target: 'profile-modal' },
  { label: 'Hinglish Guide', target: 'hinglish-guide' },
  { label: 'Chat Assistant', target: 'chat-assistant' },
  { label: 'Safe Billing', target: 'how-it-works' },
  { label: 'Live Tracking', target: 'cart-drawer' },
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
    if (target === 'cart-drawer') {
      onOpenCart();
      return;
    }
    onNavigateSection(target);
  };

  return (
    <header className="sticky top-0 z-40 bg-[#FAF6EE]/92 backdrop-blur-md border-b border-[#E3DAC8]">
      <div className="max-w-[1360px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
        {/* Brand Logo */}
        <a href="#top" className="flex items-center gap-2 shrink-0 group">
          <GenieMascotSvg className="w-10 h-10 transition-transform group-hover:scale-105" />
          <div className="leading-none">
            <div className="font-poster text-sm sm:text-base tracking-tight text-[#183024]">
              TWIGGY GENIE
            </div>
            <div className="text-[9px] font-bold tracking-[0.14em] text-[#3B5245] uppercase mt-0.5">
              AI FOOD ASSISTANT
            </div>
          </div>
        </a>

        {/* Desktop Nav Links */}
        <nav aria-label="Main Navigation" className="hidden xl:flex items-center gap-5">
          {NAV_LINKS.map((link) => (
            <button
              key={link.label}
              type="button"
              onClick={() => handleLinkClick(link.target)}
              className="text-xs font-semibold text-[#183024]/85 hover:text-[#183024] hover:underline underline-offset-4 decoration-2 decoration-[#ECA92C] transition cursor-pointer whitespace-nowrap"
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
            className="hidden md:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#FDF2D6] border border-[#DFC996] text-[11px] font-bold text-[#183024] hover:bg-[#FCE8B8] transition cursor-pointer"
          >
            <Zap className="w-3.5 h-3.5 text-[#D98212] fill-[#ECA92C]" />
            {user ? `${user.city} • ${user.diet.toUpperCase()}` : 'Chat-to-Order Assistant'}
          </button>

          <button
            type="button"
            onClick={onOpenCart}
            aria-label={`Open Cart (${cartCount} items)`}
            className="px-3 py-1.5 rounded-full bg-white border-[1.5px] border-[#183024] text-xs font-bold text-[#183024] hover:bg-[#F3ECDD] flex items-center gap-1.5 transition cursor-pointer tabular-nums"
          >
            <ShoppingBag className="w-3.5 h-3.5" />
            <span>Cart ({cartCount})</span>
          </button>

          <button
            type="button"
            onClick={onOrderWithGenie}
            className="hidden sm:inline-flex neo-btn-gold px-4 py-1.5 rounded-full text-xs font-extrabold items-center gap-1.5 cursor-pointer"
          >
            <span>Order with Genie</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={() => setMobileMenuOpen((v) => !v)}
            aria-label="Toggle Navigation Menu"
            className="xl:hidden p-2 rounded-xl border border-[#183024] bg-white text-[#183024] cursor-pointer"
          >
            {mobileMenuOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {/* Responsive Mobile/Tablet Nav Drawer */}
      {mobileMenuOpen && (
        <div className="xl:hidden bg-[#FAF6EE] border-t border-[#E3DAC8] px-4 py-3 space-y-2">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {NAV_LINKS.map((link) => (
              <button
                key={link.label}
                type="button"
                onClick={() => handleLinkClick(link.target)}
                className="px-3 py-2 rounded-xl bg-white border border-[#183024]/30 text-xs font-semibold text-[#183024] text-left hover:bg-[#FDF2D6]"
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
