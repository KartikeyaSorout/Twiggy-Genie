import { Compass, LogOut, MessageSquareText, ShieldCheck, ShoppingBag, SlidersHorizontal, Sparkles } from 'lucide-react';
import type { UserProfile } from '../api';

export type WorkspaceTab = 'chat' | 'explorer';

interface NavbarProps {
  user: UserProfile;
  activeTab: WorkspaceTab;
  onTabChange: (tab: WorkspaceTab) => void;
  cartCount: number;
  onOpenMobileCart: () => void;
  onOpenProfile: () => void;
  onLogout: () => void;
}

export function Navbar({
  user,
  activeTab,
  onTabChange,
  cartCount,
  onOpenMobileCart,
  onOpenProfile,
  onLogout,
}: NavbarProps) {
  return (
    <header className="sticky top-0 z-30 h-16 bg-white/85 backdrop-blur-md border-b border-[var(--border-subtle)] px-4 sm:px-6 flex items-center justify-between gap-3 shrink-0">
      {/* Brand + Profile Pill */}
      <div className="flex items-center gap-3 min-w-0">
        <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#EA580C] to-[#C2410C] text-white flex items-center justify-center shadow-sm shrink-0">
          <Sparkles className="w-4 h-4" />
        </div>
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span className="font-display text-sm sm:text-base font-extrabold text-[var(--text-primary)] truncate">
              Twiggy Genie
            </span>
            <span className="hidden sm:inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[var(--status-safe-bg)] text-[var(--status-safe)] text-[10px] font-bold uppercase tracking-wide">
              <ShieldCheck className="w-3 h-3" /> MCP Guarded
            </span>
          </div>
          <p className="text-[11px] text-[var(--text-muted)] truncate">
            {user.city} • {user.diet.toUpperCase()}
            {user.allergens.length > 0 ? ` • No ${user.allergens.join(', ')}` : ''} • ₹{user.budget}
          </p>
        </div>
      </div>

      {/* Center Segmented Nav */}
      <nav aria-label="Primary Workspace" className="hidden md:flex items-center bg-[var(--bg-subtle)] p-1 rounded-xl border border-[var(--border-subtle)]">
        <button
          type="button"
          onClick={() => onTabChange('chat')}
          className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition cursor-pointer ${
            activeTab === 'chat'
              ? 'bg-white text-[var(--text-primary)] shadow-xs'
              : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
          }`}
        >
          <MessageSquareText className="w-3.5 h-3.5 text-[var(--brand-primary)]" />
          Genie Chat
        </button>
        <button
          type="button"
          onClick={() => onTabChange('explorer')}
          className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition cursor-pointer ${
            activeTab === 'explorer'
              ? 'bg-white text-[var(--text-primary)] shadow-xs'
              : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
          }`}
        >
          <Compass className="w-3.5 h-3.5 text-[var(--brand-primary)]" />
          Explore 120 Outlets
        </button>
      </nav>

      {/* Right Controls */}
      <div className="flex items-center gap-2">
        {/* Mobile tab toggle */}
        <button
          type="button"
          onClick={() => onTabChange(activeTab === 'chat' ? 'explorer' : 'chat')}
          className="md:hidden px-2.5 py-1.5 rounded-xl bg-[var(--bg-subtle)] text-[var(--text-primary)] text-xs font-semibold flex items-center gap-1"
          aria-label="Switch view"
        >
          {activeTab === 'chat' ? <Compass className="w-3.5 h-3.5 text-[var(--brand-primary)]" /> : <MessageSquareText className="w-3.5 h-3.5 text-[var(--brand-primary)]" />}
          <span className="hidden xs:inline">{activeTab === 'chat' ? 'Explore' : 'Chat'}</span>
        </button>

        {/* Mobile Cart Drawer Trigger */}
        <button
          type="button"
          onClick={onOpenMobileCart}
          className="lg:hidden relative px-2.5 py-1.5 rounded-xl bg-[var(--brand-soft)] border border-orange-200 text-[var(--brand-primary)] text-xs font-bold flex items-center gap-1.5"
          aria-label="Open Cart & Order Tracker"
        >
          <ShoppingBag className="w-3.5 h-3.5" />
          <span className="tabular-nums">{cartCount}</span>
        </button>

        <button
          type="button"
          onClick={onOpenProfile}
          className="px-3 py-1.5 rounded-xl bg-white hover:bg-[var(--bg-subtle)] border border-[var(--border-subtle)] text-[var(--text-primary)] text-xs font-semibold flex items-center gap-1.5 transition cursor-pointer"
        >
          <SlidersHorizontal className="w-3.5 h-3.5 text-[var(--text-secondary)]" />
          <span className="hidden sm:inline">Profile &amp; MCP</span>
        </button>

        <button
          type="button"
          onClick={onLogout}
          title="Log out"
          aria-label="Log out"
          className="p-2 rounded-xl text-[var(--text-muted)] hover:text-[var(--status-danger)] hover:bg-[var(--status-danger-bg)] transition cursor-pointer"
        >
          <LogOut className="w-4 h-4" />
        </button>
      </div>
    </header>
  );
}
