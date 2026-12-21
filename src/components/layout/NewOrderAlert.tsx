import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bell, BellOff, CheckCircle2, FileImage, Loader2, ShoppingBag, X } from 'lucide-react';
import { useAppSelector } from '../../store/hooks';
import { userPermissions } from '../../lib/permissions';
import { useGetOnlineOrdersQuery, useUpdateOnlineOrderStatusMutation, type OnlineOrder } from '../../store/api/onlineOrderApi';

/**
 * "New order" alert for the main branch panel: checks for new app orders every 15 s,
 * rings (public/sounds/new_order.wav), shows a browser notification, and lets staff confirm old catalog orders right here.
 * Prescription orders have no price yet, so they only get "Review & price" (opens the order).
 * Browsers only play sound after the user has clicked the page once, so a "Turn on sound" button is shown until then.
 */
const SOUND_URL = '/sounds/new_order.wav';
const tk = (n: number | string) => `৳${Number(n || 0).toLocaleString('en-IN', { maximumFractionDigits: 0 })}`;
/** prescription orders have no price yet: say what came in instead */
const isRequest = (o: OnlineOrder) => o.orderType === 'request';
const summary = (o: OnlineOrder) =>
  isRequest(o)
    ? [o.prescriptionCount ? `${o.prescriptionCount} ছবি` : null, o.requestedCount ? `${o.requestedCount} ওষুধ` : null, 'দাম বসাতে হবে'].filter(Boolean).join(' · ')
    : `${o.items?.length || 0} item(s) · ${tk(o.total)}`;

export const NewOrderAlert: React.FC = () => {
  const navigate = useNavigate();
  const { user, pharmacy } = useAppSelector((s) => s.auth);
  const enabled = Boolean(pharmacy?.isMainBranch) && userPermissions(user).includes('online_orders');
  const { data } = useGetOnlineOrdersQuery({ status: 'pending' }, { skip: !enabled, pollingInterval: 15000, refetchOnFocus: true });
  const [update] = useUpdateOnlineOrderStatusMutation();

  const seen = useRef<Set<string> | null>(null);
  const audio = useRef<HTMLAudioElement | null>(null);
  const [soundOn, setSoundOn] = useState(false);
  const [alerts, setAlerts] = useState<OnlineOrder[]>([]);
  const [busy, setBusy] = useState<string | null>(null);
  const [result, setResult] = useState<Record<string, { ok: boolean; text: string }>>({});

  const ring = useCallback(() => {
    if (!audio.current) audio.current = new Audio(SOUND_URL);
    audio.current.currentTime = 0;
    audio.current
      .play()
      .then(() => setSoundOn(true))
      .catch(() => setSoundOn(false));
  }, []);

  // first click anywhere unlocks sound
  useEffect(() => {
    if (!enabled || soundOn) return;
    const unlock = () => {
      if (!audio.current) audio.current = new Audio(SOUND_URL);
      audio.current.muted = true;
      audio.current
        .play()
        .then(() => {
          audio.current!.pause();
          audio.current!.muted = false;
          setSoundOn(true);
        })
        .catch(() => {});
    };
    window.addEventListener('pointerdown', unlock, { once: true });
    return () => window.removeEventListener('pointerdown', unlock);
  }, [enabled, soundOn]);

  useEffect(() => {
    if (!data?.data) return;
    const pending = data.data;
    if (!seen.current) {
      // first load: show what is waiting, without ringing
      seen.current = new Set(pending.map((o) => o.id));
      if (pending.length) setAlerts(pending.slice(0, 3));
      return;
    }
    const fresh = pending.filter((o) => !seen.current!.has(o.id));
    fresh.forEach((o) => seen.current!.add(o.id));
    // drop alerts for orders that are no longer waiting (someone confirmed or cancelled them)
    setAlerts((cur) => {
      const still = cur.filter((a) => pending.some((p) => p.id === a.id) || result[a.id]);
      return [...fresh, ...still].slice(0, 4);
    });
    if (!fresh.length) return;
    ring();
    if ('Notification' in window && Notification.permission === 'granted') {
      const o = fresh[0];
      const n = new Notification(isRequest(o) ? 'প্রেসক্রিপশন অর্ডার 📄' : 'নতুন অর্ডার এসেছে 🛒', {
        body: `${o.customerName} · ${summary(o)}${fresh.length > 1 ? ` (+${fresh.length - 1} more)` : ''}`,
        tag: `order-${o.id}`,
      });
      n.onclick = () => {
        window.focus();
        navigate(`/online-orders?order=${o.id}`);
      };
    }
  }, [data, ring, navigate]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!enabled) return null;

  const confirm = async (o: OnlineOrder) => {
    setBusy(o.id);
    try {
      const r = await update({ id: o.id, status: 'confirmed' }).unwrap();
      setResult((m) => ({ ...m, [o.id]: { ok: true, text: r.message } }));
    } catch (e) {
      const text = (e as { data?: { message?: string } })?.data?.message || 'Could not confirm.';
      setResult((m) => ({ ...m, [o.id]: { ok: false, text } }));
    } finally {
      setBusy(null);
    }
  };
  const close = (id: string) => setAlerts((cur) => cur.filter((a) => a.id !== id));

  const askBrowser = () => {
    ring();
    if ('Notification' in window && Notification.permission === 'default') Notification.requestPermission().catch(() => {});
  };

  return (
    <div className="fixed right-4 bottom-4 z-[80] flex flex-col items-end gap-2 w-[340px] max-w-[calc(100vw-2rem)] select-none">
      {!soundOn && (
        <button
          type="button"
          onClick={askBrowser}
          className="h-9 px-3 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-bold shadow-lg flex items-center gap-1.5 cursor-pointer"
          title="Browsers need one click before they can play sound"
        >
          <BellOff className="h-4 w-4" /> Turn on new-order sound
        </button>
      )}
      {alerts.map((o) => {
        const r = result[o.id];
        return (
          <div key={o.id} className="w-full bg-white rounded-2xl shadow-2xl border border-rose-100 p-3.5 animate-in slide-in-from-right-4 fade-in duration-300">
            <div className="flex items-start gap-2.5">
              <div className="h-9 w-9 rounded-xl bg-rose-500 text-white flex items-center justify-center shrink-0">
                {isRequest(o) ? <FileImage className="h-4.5 w-4.5" /> : <ShoppingBag className="h-4.5 w-4.5" />}
              </div>
              <div className="flex-1 min-w-0">
                <div className="text-xs font-black text-dark flex items-center gap-1">
                  <Bell className="h-3.5 w-3.5 text-rose-500" /> {isRequest(o) ? 'Prescription order' : 'New order'} #{o.orderNo}
                </div>
                <div className="text-[11px] text-slate-600 truncate">
                  {o.customerName} · {summary(o)}
                  {o.fulfillment === 'pickup' ? ' · pickup' : o.distanceKm ? ` · ${Number(o.distanceKm).toFixed(1)} km` : ''}
                </div>
              </div>
              <button type="button" onClick={() => close(o.id)} className="h-6 w-6 rounded-full text-slate-400 hover:bg-slate-100 flex items-center justify-center cursor-pointer" aria-label="Close">
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
            {r ? (
              <div className={`mt-2.5 text-[11px] font-semibold rounded-lg px-2.5 py-1.5 ${r.ok ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-600'}`}>
                {r.ok && <CheckCircle2 className="inline h-3.5 w-3.5 mr-1" />}
                {r.text}
              </div>
            ) : (
              <div className="mt-2.5 flex gap-2">
                {!isRequest(o) && (
                <button
                  type="button"
                  disabled={busy === o.id}
                  onClick={() => confirm(o)}
                  className="flex-1 h-8 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center justify-center gap-1 cursor-pointer disabled:opacity-60"
                >
                  {busy === o.id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <CheckCircle2 className="h-3.5 w-3.5" />} Confirm
                </button>
                )}
                <button
                  type="button"
                  onClick={() => navigate(`/online-orders?order=${o.id}`)}
                  className="flex-1 h-8 rounded-lg bg-slate-100 hover:bg-slate-200 text-dark text-xs font-bold cursor-pointer"
                >
                  {isRequest(o) ? 'Review & price' : 'View'}
                </button>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
};
