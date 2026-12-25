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
  XCircle,
} from 'lucide-react';
import { apiFetch, type CartState, type OrderRecord, type UserProfile } from '../api';

interface CartPanelProps {
  user: UserProfile;
  cart: CartState | null;
  orders: OrderRecord[];
  onCartUpdated: (cart: CartState) => void;
  onOrderPlaced: (order: OrderRecord) => void;
}

const LIFECYCLE_STEPS = ['PLACED', 'ACCEPTED', 'PREPARING', 'OUT_FOR_DELIVERY', 'DELIVERED'];

export function CartPanel({ user, cart, orders, onCartUpdated, onOrderPlaced }: CartPanelProps) {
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
    <div className="h-full flex flex-col bg-white border-l border-slate-200">
      {/* Header */}
      <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <ShoppingBag className="w-4 h-4 text-[#FC8019]" />
          <h2 className="text-sm font-bold text-slate-900">Live Cart &amp; Tracker</h2>
        </div>
        <button
          onClick={createGroupOrder}
          title="Start Group Order Link"
          className="px-2.5 py-1 rounded-lg bg-orange-50 hover:bg-orange-100 text-[#FC8019] text-[11px] font-semibold flex items-center gap-1 transition"
        >
          <Share2 className="w-3 h-3" /> Group Order
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-5 space-y-5 scrollbar-thin">
        {groupLink && (
          <div className="p-3 rounded-xl bg-orange-50 border border-orange-200 text-xs">
            <div className="font-bold text-orange-900 mb-1">Group Order Link Ready (Copied!)</div>
            <a href={groupLink} target="_blank" rel="noreferrer" className="text-[#FC8019] underline break-all">
              {groupLink}
            </a>
          </div>
        )}

        {error && (
          <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium">
            {error}
          </div>
        )}

        {/* Active Cart */}
        <div className="rounded-2xl border border-slate-200 p-4 bg-slate-50/50">
          {!cart || cart.empty ? (
            <div className="py-6 text-center">
              <ShoppingBag className="w-8 h-8 text-slate-300 mx-auto mb-2" />
              <p className="text-xs font-medium text-slate-500">Your cart is empty</p>
              <p className="text-[11px] text-slate-400 mt-0.5">
                Ask Genie or use Explorer to add safe dishes.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              <div className="flex items-start justify-between pb-2.5 border-b border-slate-200/70">
                <div>
                  <div className="text-xs font-bold text-slate-900">{cart.restaurant?.name}</div>
                  <div className="text-[11px] text-slate-500 flex items-center gap-1.5 mt-0.5">
                    <Clock className="w-3 h-3" /> ETA {cart.eta_mins} mins • {cart.restaurant?.area}
                  </div>
                </div>
                <button onClick={handleClear} className="text-slate-400 hover:text-rose-600 p-1" title="Clear cart">
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="space-y-2.5">
                {cart.items.map((item) => (
                  <div key={item.dish_id} className="flex items-center justify-between gap-2 text-xs">
                    <div className="min-w-0">
                      <div className="font-semibold text-slate-800 truncate">{item.name}</div>
                      <div className="text-[11px] text-slate-500">₹{item.unit_price} each</div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        onClick={() => updateQty(item.dish_id, item.quantity - 1)}
                        className="w-6 h-6 rounded-lg border border-slate-200 bg-white flex items-center justify-center hover:bg-slate-100"
                      >
                        <Minus className="w-3 h-3" />
                      </button>
                      <span className="w-5 text-center font-bold">{item.quantity}</span>
                      <button
                        onClick={() => updateQty(item.dish_id, item.quantity + 1)}
                        className="w-6 h-6 rounded-lg border border-slate-200 bg-white flex items-center justify-center hover:bg-slate-100"
                      >
                        <Plus className="w-3 h-3" />
                      </button>
                      <span className="w-12 text-right font-bold text-slate-800">₹{item.line_total}</span>
                    </div>
                  </div>
                ))}
              </div>

              <div className="pt-2.5 border-t border-slate-200/70 space-y-1 text-xs text-slate-600">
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
                <div className="flex justify-between font-bold text-sm text-slate-900 pt-1">
                  <span>Total</span>
                  <span>₹{cart.total}</span>
                </div>
              </div>

              {cart.exceeds_user_budget && (
                <div className="p-2 rounded-lg bg-amber-50 border border-amber-200 text-[11px] text-amber-800 flex items-center gap-1.5">
                  <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                  Exceeds your ₹{user.budget} default budget
                </div>
              )}

              {!previewData ? (
                <button
                  onClick={handlePreview}
                  disabled={busy}
                  className="w-full py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold transition"
                >
                  {busy ? 'Preparing Preview...' : 'Preview Order & Get Confirmation ID'}
                </button>
              ) : (
                <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 space-y-2.5">
                  <div className="text-[11px] font-semibold text-emerald-900 flex items-center gap-1.5">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    Confirmation ID: <code className="bg-white px-1.5 py-0.5 rounded">{previewData.confirmation_id}</code>
                  </div>

                  {previewData.requires_high_value_confirmation && (
                    <label className="flex items-start gap-2 text-[11px] text-amber-900 bg-amber-50 p-2 rounded-lg border border-amber-200 cursor-pointer">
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
                    onClick={handlePlaceOrder}
                    disabled={busy || (previewData.requires_high_value_confirmation && !highValueChecked)}
                    className="w-full py-2 rounded-xl bg-[#FC8019] hover:bg-[#e56e0c] text-white text-xs font-bold transition disabled:opacity-50"
                  >
                    {busy ? 'Placing...' : `Confirm & Place Order (₹${previewData.total})`}
                  </button>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Live Order Tracking */}
        {latestOrder && (
          <div className="rounded-2xl border border-slate-200 p-4 space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <div className="text-[11px] font-semibold text-slate-400">LATEST ORDER</div>
                <div className="text-xs font-bold text-slate-900">{latestOrder.id}</div>
              </div>
              <span
                className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                  latestOrder.status === 'DELIVERED'
                    ? 'bg-emerald-100 text-emerald-700'
                    : latestOrder.status === 'CANCELLED'
                      ? 'bg-rose-100 text-rose-700'
                      : 'bg-orange-100 text-[#FC8019]'
                }`}
              >
                {latestOrder.status}
              </span>
            </div>

            <div className="text-xs text-slate-600">
              <strong>{latestOrder.restaurant_name}</strong> • ₹{latestOrder.total} • ETA {latestOrder.eta_mins}m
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
                        className={`w-2 h-2 rounded-full ${
                          reached ? 'bg-emerald-500' : 'bg-slate-200'
                        }`}
                      />
                      <span className={reached ? 'font-semibold text-slate-800' : 'text-slate-400'}>
                        {step.replace(/_/g, ' ')}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}

            {['PLACED', 'ACCEPTED', 'PREPARING'].includes(latestOrder.status) && (
              <button
                onClick={() => handleCancelOrder(latestOrder.id)}
                className="w-full py-1.5 rounded-lg border border-rose-200 text-rose-600 hover:bg-rose-50 text-xs font-semibold flex items-center justify-center gap-1"
              >
                <XCircle className="w-3.5 h-3.5" /> Cancel Order
              </button>
            )}
          </div>
        )}

        {orders.length > 1 && (
          <div className="space-y-2">
            <div className="text-[11px] font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1">
              <Truck className="w-3.5 h-3.5" /> Order History
            </div>
            {orders.slice(1, 5).map((o) => (
              <div key={o.id} className="p-2.5 rounded-xl border border-slate-100 text-xs flex justify-between items-center">
                <div>
                  <div className="font-semibold text-slate-800">{o.restaurant_name}</div>
                  <div className="text-[10px] text-slate-400">{o.id}</div>
                </div>
                <div className="text-right">
                  <div className="font-bold text-slate-700">₹{o.total}</div>
                  <div className="text-[10px] text-slate-500">{o.status}</div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
