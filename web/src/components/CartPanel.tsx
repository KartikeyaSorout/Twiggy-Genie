import { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Minus,
  Plus,
  Share2,
  ShoppingBag,
  Trash2,
  Truck,
  X,
  XCircle,
} from 'lucide-react';
import { apiFetch, type CartState, type OrderRecord, type UserProfile } from '../api';

interface CartPanelProps {
  user: UserProfile | null;
  cart: CartState | null;
  orders: OrderRecord[];
  onCartUpdated: (cart: CartState) => void;
  onOrderPlaced: (order: OrderRecord) => void;
  onCloseMobile?: () => void;
}

const LIFECYCLE_STEPS = ['PLACED', 'ACCEPTED', 'PREPARING', 'OUT_FOR_DELIVERY', 'DELIVERED'];

export function CartPanel({ user, cart, orders, onCartUpdated, onOrderPlaced, onCloseMobile }: CartPanelProps) {
  const [previewData, setPreviewData] = useState<{
    confirmation_id: string;
    total: number;
    requires_high_value_confirmation: boolean;
  } | null>(null);
  const [highValueChecked, setHighValueChecked] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [groupLink, setGroupLink] = useState('');

  const updateQty = async (dishId: string, qty: number) => {
    setError('');
    setPreviewData(null);
    const data = await apiFetch<{ cart: CartState }>(`/api/cart/items/${dishId}`, {
      method: 'PATCH',
      body: JSON.stringify({ quantity: qty }),
    });
    onCartUpdated(data.cart);
  };

  const handleClear = async () => {
    setPreviewData(null);
    setError('');
    const data = await apiFetch<{ cart: CartState }>('/api/cart', { method: 'DELETE' });
    onCartUpdated(data.cart);
  };

  const handlePreview = async () => {
    setError('');
    setBusy(true);
    try {
      const data = await apiFetch<{
        confirmation_id: string;
        total: number;
        requires_high_value_confirmation: boolean;
      }>('/api/orders/preview', { method: 'POST' });
      setPreviewData(data);
      setHighValueChecked(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Preview failed');
    } finally {
      setBusy(false);
    }
  };

  const handlePlaceOrder = async () => {
    if (!previewData) return;
    setError('');
    setBusy(true);
    try {
      const data = await apiFetch<{ order: OrderRecord }>('/api/orders', {
        method: 'POST',
        body: JSON.stringify({
          confirmation_id: previewData.confirmation_id,
          confirm_high_value: highValueChecked,
        }),
      });
      setPreviewData(null);
      onOrderPlaced(data.order);
      const emptyCart = await apiFetch<CartState>('/api/cart');
      onCartUpdated(emptyCart);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Order failed');
    } finally {
      setBusy(false);
    }
  };

  const handleCancelOrder = async (orderId: string) => {
    try {
      await apiFetch(`/api/orders/${orderId}/cancel`, { method: 'POST' });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Cancel failed');
    }
  };

  const createGroupOrder = async () => {
    try {
      const data = await apiFetch<{ share_code: string }>('/api/groups', {
        method: 'POST',
        body: JSON.stringify({ restaurant_id: cart?.restaurant?.id }),
      });
      const url = `${window.location.origin}/group/${data.share_code}`;
      setGroupLink(url);
      navigator.clipboard?.writeText(url).catch(() => {});
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not create group link');
    }
  };

  const latestOrder = orders[0];

  return (
    <aside
      aria-label="Live Cart and Order Tracker"
      className="h-full flex flex-col bg-white editorial-card rounded-3xl overflow-hidden"
    >
      {/* Header */}
      <div className="px-5 py-3.5 bg-[var(--bg-canvas)] border-b border-[var(--border-subtle)] flex items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2">
          <ShoppingBag className="w-4 h-4 text-[var(--brand-primary)]" />
          <h2 className="font-display text-sm font-bold text-[var(--text-primary)]">Safe Bill &amp; Tracker</h2>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={createGroupOrder}
            title="Start Group Order Link"
            className="px-2.5 py-1 rounded-full bg-white border border-[var(--border-subtle)] text-[var(--text-primary)] hover:bg-[var(--brand-soft)] text-[11px] font-semibold flex items-center gap-1 transition cursor-pointer"
          >
            <Share2 className="w-3 h-3 text-[var(--brand-primary)]" /> Group Link
          </button>
          {onCloseMobile && (
            <button
              type="button"
              onClick={onCloseMobile}
              aria-label="Close Cart Drawer"
              className="p-1.5 rounded-lg text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4 bg-[#FAF8F5]/60 scrollbar-thin">
        {groupLink && (
          <div className="p-3 rounded-2xl bg-[var(--brand-soft)] border border-[var(--brand-primary)]/20 text-xs space-y-1">
            <div className="font-semibold text-[var(--text-primary)]">Group Order Link Ready (Copied!)</div>
            <a href={groupLink} target="_blank" rel="noreferrer" className="text-[var(--brand-primary)] font-medium underline break-all">
              {groupLink}
            </a>
          </div>
        )}

        {error && (
          <div role="alert" className="p-3 rounded-xl bg-[var(--status-danger-bg)] border border-rose-200 text-[var(--status-danger)] text-xs font-medium">
            {error}
          </div>
        )}

        {/* Active Cart */}
        <div className="rounded-2xl border border-[var(--border-subtle)] p-4 bg-white shadow-2xs">
          {!cart || cart.empty ? (
            <div className="py-5 text-center">
              <ShoppingBag className="w-8 h-8 text-stone-300 mx-auto mb-2" />
              <p className="text-xs font-semibold text-[var(--text-primary)]">Your safe cart is empty</p>
              <p className="text-[11px] text-[var(--text-muted)] mt-0.5">
                Click any dish in the menu or ask Genie to add items.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              <div className="flex items-start justify-between pb-2.5 border-b border-[var(--border-subtle)]">
                <div>
                  <div className="font-display text-xs font-bold text-[var(--text-primary)]">{cart.restaurant?.name}</div>
                  <div className="text-[11px] text-[var(--text-muted)] flex items-center gap-1.5 mt-0.5 tabular-nums">
                    <Clock className="w-3 h-3" /> ETA {cart.eta_mins} mins • {cart.restaurant?.area}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleClear}
                  className="text-[var(--text-muted)] hover:text-[var(--status-danger)] p-1 cursor-pointer"
                  title="Clear cart"
                  aria-label="Clear cart"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="space-y-2.5">
                {cart.items.map((item) => (
                  <div key={item.dish_id} className="flex items-center justify-between gap-2 text-xs">
                    <div className="min-w-0">
                      <div className="font-semibold text-[var(--text-primary)] truncate">{item.name}</div>
                      <div className="text-[11px] text-[var(--text-muted)] tabular-nums">₹{item.unit_price} each</div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        aria-label={`Decrease ${item.name} quantity`}
                        onClick={() => void updateQty(item.dish_id, item.quantity - 1)}
                        className="w-6 h-6 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] flex items-center justify-center hover:bg-[var(--bg-subtle)] cursor-pointer"
                      >
                        <Minus className="w-3 h-3" />
                      </button>
                      <span className="w-5 text-center font-bold tabular-nums">{item.quantity}</span>
                      <button
                        type="button"
                        aria-label={`Increase ${item.name} quantity`}
                        onClick={() => void updateQty(item.dish_id, item.quantity + 1)}
                        className="w-6 h-6 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] flex items-center justify-center hover:bg-[var(--bg-subtle)] cursor-pointer"
                      >
                        <Plus className="w-3 h-3" />
                      </button>
                      <span className="w-12 text-right font-bold text-[var(--text-primary)] tabular-nums">
                        ₹{item.line_total}
                      </span>
                    </div>
                  </div>
                ))}
              </div>

              <div className="pt-2.5 border-t border-[var(--border-subtle)] space-y-1 text-xs text-[var(--text-secondary)] tabular-nums">
                <div className="flex justify-between">
                  <span>Subtotal</span>
                  <span>₹{cart.subtotal}</span>
                </div>
                <div className="flex justify-between">
                  <span>Delivery Fee</span>
                  <span>₹{cart.delivery_fee}</span>
                </div>
                <div className="flex justify-between">
                  <span>GST (5%)</span>
                  <span>₹{cart.taxes}</span>
                </div>
                <div className="flex justify-between font-bold text-sm text-[var(--text-primary)] pt-1">
                  <span>Safe Bill Total</span>
                  <span>₹{cart.total}</span>
                </div>
              </div>

              {cart.exceeds_user_budget && user && (
                <div className="p-2.5 rounded-xl bg-[var(--status-warn-bg)] border border-amber-200 text-[11px] text-[var(--status-warn)] flex items-center gap-1.5 font-medium">
                  <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                  Exceeds your ₹{user.budget} default budget
                </div>
              )}

              {!previewData ? (
                <button
                  type="button"
                  onClick={handlePreview}
                  disabled={busy}
                  className="w-full py-2.5 rounded-xl bg-[var(--text-primary)] hover:bg-stone-800 text-white text-xs font-semibold transition cursor-pointer"
                >
                  {busy ? 'Generating Confirmation ID...' : 'Preview Safe Bill & Get Confirmation ID'}
                </button>
              ) : (
                <div className="p-3.5 rounded-xl bg-[var(--status-safe-bg)] border border-emerald-200 space-y-2.5">
                  <div className="text-[11px] font-semibold text-[var(--status-safe)] flex items-center gap-1.5 flex-wrap">
                    <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                    <span>Confirmation ID:</span>
                    <code className="bg-white px-1.5 py-0.5 rounded border border-emerald-200 font-mono text-[var(--text-primary)]">
                      {previewData.confirmation_id}
                    </code>
                  </div>

                  {previewData.requires_high_value_confirmation && (
                    <label className="flex items-start gap-2 text-[11px] text-[var(--status-warn)] bg-[var(--status-warn-bg)] p-2.5 rounded-lg border border-amber-200 cursor-pointer font-medium">
                      <input
                        type="checkbox"
                        checked={highValueChecked}
                        onChange={(e) => setHighValueChecked(e.target.checked)}
                        className="mt-0.5"
                      />
                      <span>
                        <strong>High-Value Guardrail:</strong> Total ₹{previewData.total} exceeds ₹2,000. Check to explicitly confirm.
                      </span>
                    </label>
                  )}

                  <button
                    type="button"
                    onClick={handlePlaceOrder}
                    disabled={busy || (previewData.requires_high_value_confirmation && !highValueChecked)}
                    className="btn-primary w-full py-2.5 rounded-xl text-xs font-semibold disabled:opacity-50 cursor-pointer"
                  >
                    {busy ? 'Placing Order...' : `Confirm & Place Order (₹${previewData.total})`}
                  </button>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Live Order Tracking */}
        {latestOrder && (
          <div className="rounded-2xl border border-[var(--border-subtle)] p-4 space-y-3 bg-white shadow-2xs">
            <div className="flex items-center justify-between">
              <div>
                <div className="text-[10px] font-bold uppercase tracking-wider text-[var(--text-muted)]">Latest Order</div>
                <div className="font-mono text-xs font-bold text-[var(--text-primary)]">{latestOrder.id}</div>
              </div>
              <span
                className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
                  latestOrder.status === 'DELIVERED'
                    ? 'bg-[var(--status-safe-bg)] text-[var(--status-safe)]'
                    : latestOrder.status === 'CANCELLED'
                      ? 'bg-[var(--status-danger-bg)] text-[var(--status-danger)]'
                      : 'bg-[var(--brand-soft)] text-[var(--brand-primary)]'
                }`}
              >
                {latestOrder.status}
              </span>
            </div>

            <div className="text-xs text-[var(--text-secondary)] tabular-nums">
              <strong className="text-[var(--text-primary)]">{latestOrder.restaurant_name}</strong> • ₹{latestOrder.total} • ETA {latestOrder.eta_mins}m
            </div>

            {latestOrder.status !== 'CANCELLED' && (
              <div className="space-y-1.5 pt-1">
                {LIFECYCLE_STEPS.map((step) => {
                  const activeIdx = LIFECYCLE_STEPS.indexOf(latestOrder.status);
                  const stepIdx = LIFECYCLE_STEPS.indexOf(step);
                  const reached = stepIdx <= activeIdx;
                  return (
                    <div key={step} className="flex items-center gap-2 text-[11px]">
                      <span
                        className={`w-2 h-2 rounded-full transition-colors ${
                          reached ? 'bg-[var(--accent-herb)]' : 'bg-stone-200'
                        }`}
                      />
                      <span className={reached ? 'font-semibold text-[var(--text-primary)]' : 'text-[var(--text-muted)]'}>
                        {step.replace(/_/g, ' ')}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}

            {['PLACED', 'ACCEPTED', 'PREPARING'].includes(latestOrder.status) && (
              <button
                type="button"
                onClick={() => void handleCancelOrder(latestOrder.id)}
                className="w-full py-2 rounded-xl border border-rose-200 text-[var(--status-danger)] hover:bg-[var(--status-danger-bg)] text-xs font-semibold flex items-center justify-center gap-1.5 transition cursor-pointer"
              >
                <XCircle className="w-3.5 h-3.5" /> Cancel Order
              </button>
            )}
          </div>
        )}

        {orders.length > 1 && (
          <div className="space-y-2">
            <div className="text-[11px] font-bold text-[var(--text-muted)] uppercase tracking-wider flex items-center gap-1.5">
              <Truck className="w-3.5 h-3.5" /> Past Orders
            </div>
            {orders.slice(1, 4).map((o) => (
              <div
                key={o.id}
                className="p-3 rounded-xl border border-[var(--border-subtle)] text-xs flex justify-between items-center bg-white"
              >
                <div>
                  <div className="font-semibold text-[var(--text-primary)]">{o.restaurant_name}</div>
                  <div className="font-mono text-[10px] text-[var(--text-muted)]">{o.id}</div>
                </div>
                <div className="text-right tabular-nums">
                  <div className="font-bold text-[var(--text-primary)]">₹{o.total}</div>
                  <div className="text-[10px] text-[var(--text-secondary)]">{o.status}</div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </aside>
  );
}
