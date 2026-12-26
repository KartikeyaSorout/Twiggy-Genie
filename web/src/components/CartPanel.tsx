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
      className="h-full flex flex-col bg-white neo-card rounded-3xl overflow-hidden"
    >
      {/* Header */}
      <div className="px-5 py-3.5 bg-[#FDF4DC] border-b-2 border-[#183024] flex items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2">
          <ShoppingBag className="w-4 h-4 text-[#183024]" />
          <h2 className="font-poster text-sm text-[#183024] uppercase">Safe Bill &amp; Tracker</h2>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={createGroupOrder}
            title="Start Group Order Link"
            className="px-2.5 py-1 rounded-full bg-white border border-[#183024] text-[#183024] hover:bg-[#D3ECD9] text-[11px] font-bold flex items-center gap-1 transition cursor-pointer"
          >
            <Share2 className="w-3 h-3" /> Group Link
          </button>
          {onCloseMobile && (
            <button
              type="button"
              onClick={onCloseMobile}
              aria-label="Close Cart Drawer"
              className="p-1.5 rounded-lg text-[#183024] hover:bg-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4 bg-[#FAF6EE]/50 scrollbar-thin">
        {groupLink && (
          <div className="p-3 rounded-2xl bg-[#FDF2D6] border-[1.5px] border-[#183024] text-xs space-y-1">
            <div className="font-bold text-[#183024]">Group Order Link Ready (Copied!)</div>
            <a href={groupLink} target="_blank" rel="noreferrer" className="text-[#1E6B48] font-semibold underline break-all">
              {groupLink}
            </a>
          </div>
        )}

        {error && (
          <div role="alert" className="p-3 rounded-xl bg-[#FDE8EC] border border-[#B4233C] text-[#B4233C] text-xs font-bold">
            {error}
          </div>
        )}

        {/* Active Cart */}
        <div className="rounded-2xl border-[1.5px] border-[#183024] p-4 bg-white shadow-[0_2px_0_#183024]">
          {!cart || cart.empty ? (
            <div className="py-5 text-center">
              <ShoppingBag className="w-8 h-8 text-[#617469]/50 mx-auto mb-2" />
              <p className="text-xs font-bold text-[#183024]">Your safe cart is empty</p>
              <p className="text-[11px] text-[#617469] mt-0.5">
                Click + on any Popular Order or ask Genie to add dishes.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              <div className="flex items-start justify-between pb-2.5 border-b border-[#E3DAC8]">
                <div>
                  <div className="font-display text-xs font-extrabold text-[#183024]">{cart.restaurant?.name}</div>
                  <div className="text-[11px] text-[#3B5245] flex items-center gap-1.5 mt-0.5 tabular-nums font-medium">
                    <Clock className="w-3 h-3" /> ETA {cart.eta_mins} mins • {cart.restaurant?.area}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleClear}
                  className="text-[#617469] hover:text-[#B4233C] p-1 cursor-pointer"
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
                      <div className="font-bold text-[#183024] truncate">{item.name}</div>
                      <div className="text-[11px] text-[#617469] tabular-nums">₹{item.unit_price} each</div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        aria-label={`Decrease ${item.name} quantity`}
                        onClick={() => void updateQty(item.dish_id, item.quantity - 1)}
                        className="w-6 h-6 rounded-lg border border-[#183024] bg-[#FAF6EE] flex items-center justify-center hover:bg-[#F3ECDD] cursor-pointer"
                      >
                        <Minus className="w-3 h-3" />
                      </button>
                      <span className="w-5 text-center font-bold tabular-nums">{item.quantity}</span>
                      <button
                        type="button"
                        aria-label={`Increase ${item.name} quantity`}
                        onClick={() => void updateQty(item.dish_id, item.quantity + 1)}
                        className="w-6 h-6 rounded-lg border border-[#183024] bg-[#FAF6EE] flex items-center justify-center hover:bg-[#F3ECDD] cursor-pointer"
                      >
                        <Plus className="w-3 h-3" />
                      </button>
                      <span className="w-12 text-right font-extrabold text-[#183024] tabular-nums">
                        ₹{item.line_total}
                      </span>
                    </div>
                  </div>
                ))}
              </div>

              <div className="pt-2.5 border-t border-[#E3DAC8] space-y-1 text-xs text-[#3B5245] tabular-nums font-medium">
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
                <div className="flex justify-between font-extrabold text-sm text-[#183024] pt-1">
                  <span>Safe Bill Total</span>
                  <span>₹{cart.total}</span>
                </div>
              </div>

              {cart.exceeds_user_budget && user && (
                <div className="p-2.5 rounded-xl bg-[#FEF3D4] border border-[#183024]/30 text-[11px] text-[#9A5B0C] flex items-center gap-1.5 font-bold">
                  <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                  Exceeds your ₹{user.budget} default budget
                </div>
              )}

              {!previewData ? (
                <button
                  type="button"
                  onClick={handlePreview}
                  disabled={busy}
                  className="w-full py-2.5 rounded-xl bg-[#183024] hover:bg-[#234433] text-white text-xs font-extrabold transition cursor-pointer"
                >
                  {busy ? 'Generating Confirmation ID...' : 'Preview Safe Bill & Get Confirmation ID'}
                </button>
              ) : (
                <div className="p-3.5 rounded-xl bg-[#DCF2E3] border-[1.5px] border-[#183024] space-y-2.5">
                  <div className="text-[11px] font-bold text-[#15623F] flex items-center gap-1.5 flex-wrap">
                    <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                    <span>Confirmation ID:</span>
                    <code className="bg-white px-1.5 py-0.5 rounded border border-[#183024]/30 font-mono text-[#183024]">
                      {previewData.confirmation_id}
                    </code>
                  </div>

                  {previewData.requires_high_value_confirmation && (
                    <label className="flex items-start gap-2 text-[11px] text-[#9A5B0C] bg-[#FEF3D4] p-2.5 rounded-lg border border-[#183024]/30 cursor-pointer font-semibold">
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
                    className="neo-btn-gold w-full py-2.5 rounded-xl text-xs font-extrabold disabled:opacity-50 cursor-pointer"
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
          <div className="rounded-2xl border-[1.5px] border-[#183024] p-4 space-y-3 bg-white shadow-[0_2px_0_#183024]">
            <div className="flex items-center justify-between">
              <div>
                <div className="text-[10px] font-extrabold uppercase tracking-wider text-[#617469]">Latest Order</div>
                <div className="font-mono text-xs font-bold text-[#183024]">{latestOrder.id}</div>
              </div>
              <span
                className={`px-2.5 py-0.5 rounded-full border border-[#183024] text-[10px] font-extrabold ${
                  latestOrder.status === 'DELIVERED'
                    ? 'bg-[#DCF2E3] text-[#15623F]'
                    : latestOrder.status === 'CANCELLED'
                      ? 'bg-[#FDE8EC] text-[#B4233C]'
                      : 'bg-[#FEF3D4] text-[#9A5B0C]'
                }`}
              >
                {latestOrder.status}
              </span>
            </div>

            <div className="text-xs text-[#3B5245] tabular-nums font-medium">
              <strong className="text-[#183024]">{latestOrder.restaurant_name}</strong> • ₹{latestOrder.total} • ETA {latestOrder.eta_mins}m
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
                        className={`w-2.5 h-2.5 rounded-full border border-[#183024] ${
                          reached ? 'bg-[#1E6B48]' : 'bg-[#F3ECDD]'
                        }`}
                      />
                      <span className={reached ? 'font-bold text-[#183024]' : 'text-[#617469]'}>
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
                className="w-full py-2 rounded-xl border border-[#B4233C] text-[#B4233C] hover:bg-[#FDE8EC] text-xs font-bold flex items-center justify-center gap-1.5 transition cursor-pointer"
              >
                <XCircle className="w-3.5 h-3.5" /> Cancel Order
              </button>
            )}
          </div>
        )}

        {orders.length > 1 && (
          <div className="space-y-2">
            <div className="text-[11px] font-extrabold text-[#3B5245] uppercase tracking-wider flex items-center gap-1.5">
              <Truck className="w-3.5 h-3.5" /> Past Orders
            </div>
            {orders.slice(1, 4).map((o) => (
              <div
                key={o.id}
                className="p-3 rounded-xl border border-[#183024]/30 text-xs flex justify-between items-center bg-white"
              >
                <div>
                  <div className="font-bold text-[#183024]">{o.restaurant_name}</div>
                  <div className="font-mono text-[10px] text-[#617469]">{o.id}</div>
                </div>
                <div className="text-right tabular-nums">
                  <div className="font-extrabold text-[#183024]">₹{o.total}</div>
                  <div className="text-[10px] text-[#3B5245] font-semibold">{o.status}</div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </aside>
  );
}
