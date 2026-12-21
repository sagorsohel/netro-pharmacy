import React, { useEffect, useMemo, useState } from 'react';
import { X, Bike, MapPin, Crosshair, Loader2, CheckCircle2, AlertCircle } from 'lucide-react';
import { useGetDeliverySettingsQuery, useUpdateDeliverySettingsMutation } from '../../store/api/onlineOrderApi';
import { LocationPickerMap } from './LocationPickerMap';

interface Props {
  isOpen: boolean;
  onClose: () => void;
}

type Form = {
  mode: 'flat' | 'per_km';
  flatCharge: string;
  baseCharge: string;
  baseKm: string;
  perKmRate: string;
  minCharge: string;
  maxKm: string;
  roadFactor: string;
  lat: string;
  lng: string;
};

const num = (s: string) => (s.trim() === '' ? NaN : Number(s));

/** same rule as the backend (utils/deliveryPricing.js) for the live preview */
const previewCharge = (km: number, f: Form) => {
  const base = num(f.baseCharge) || 0;
  const baseKm = num(f.baseKm) || 0;
  const rate = num(f.perKmRate) || 0;
  const min = num(f.minCharge) || 0;
  const c = Math.max(base + Math.max(0, km - baseKm) * rate, min);
  return Math.ceil(c / 5) * 5;
};

export const DeliverySettingsModal: React.FC<Props> = ({ isOpen, onClose }) => {
  const { data: settings, isLoading, isError } = useGetDeliverySettingsQuery(undefined, { skip: !isOpen });
  const [save, { isLoading: isSaving }] = useUpdateDeliverySettingsMutation();
  const [form, setForm] = useState<Form | null>(null);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [locating, setLocating] = useState(false);

  useEffect(() => {
    if (!isOpen) {
      setForm(null);
      setMessage(null);
      return;
    }
    if (settings && !form) {
      setForm({
        mode: settings.mode,
        flatCharge: String(settings.flatCharge ?? 0),
        baseCharge: String(settings.baseCharge ?? 0),
        baseKm: String(settings.baseKm ?? 0),
        perKmRate: String(settings.perKmRate ?? 0),
        minCharge: String(settings.minCharge ?? 0),
        maxKm: settings.maxKm === null ? '' : String(settings.maxKm),
        roadFactor: String(settings.roadFactor ?? 1.3),
        lat: settings.latitude === null ? '' : String(settings.latitude),
        lng: settings.longitude === null ? '' : String(settings.longitude),
      });
    }
  }, [isOpen, settings, form]);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  const point = useMemo(() => {
    if (!form) return null;
    const lat = num(form.lat);
    const lng = num(form.lng);
    return Number.isFinite(lat) && Number.isFinite(lng) ? { lat, lng } : null;
  }, [form]);

  if (!isOpen) return null;

  const set = (k: keyof Form, v: string) => setForm((f) => (f ? { ...f, [k]: v } : f));

  const useMyLocation = () => {
    if (!navigator.geolocation) return setMessage({ ok: false, text: 'This browser cannot read the location.' });
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocating(false);
        setForm((f) => (f ? { ...f, lat: pos.coords.latitude.toFixed(7), lng: pos.coords.longitude.toFixed(7) } : f));
      },
      () => {
        setLocating(false);
        setMessage({ ok: false, text: 'Location permission was denied. Click on the map instead.' });
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form) return;
    setMessage(null);
    if (form.mode === 'per_km' && !point) {
      return setMessage({ ok: false, text: "Set the pharmacy's location on the map first. The distance is measured from there." });
    }
    try {
      const res = await save({
        mode: form.mode,
        flatCharge: num(form.flatCharge) || 0,
        baseCharge: num(form.baseCharge) || 0,
        baseKm: num(form.baseKm) || 0,
        perKmRate: num(form.perKmRate) || 0,
        minCharge: num(form.minCharge) || 0,
        maxKm: form.maxKm.trim() === '' ? null : num(form.maxKm),
        roadFactor: num(form.roadFactor) || 1.3,
        latitude: point ? point.lat : null,
        longitude: point ? point.lng : null,
      }).unwrap();
      setMessage({ ok: true, text: res.message || 'Delivery charge saved.' });
    } catch (err) {
      const m = (err as { data?: { message?: string } })?.data?.message;
      setMessage({ ok: false, text: m || 'Could not save. Try again.' });
    }
  };

  const field = (label: string, k: keyof Form, suffix: string, hint?: string) => (
    <label className="block">
      <span className="text-[11px] font-bold text-slate-600">{label}</span>
      <div className="mt-1 flex items-center rounded-xl border border-slate-200 bg-slate-50 focus-within:ring-1 focus-within:ring-emerald-500 focus-within:bg-white">
        <input
          type="number"
          step="any"
          min="0"
          value={form ? form[k] : ''}
          onChange={(e) => set(k, e.target.value)}
          className="w-full h-9 px-3 bg-transparent text-sm text-dark focus:outline-none"
        />
        <span className="pr-3 text-xs text-slate-400 whitespace-nowrap">{suffix}</span>
      </div>
      {hint && <span className="mt-1 block text-[10px] text-slate-400">{hint}</span>}
    </label>
  );

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="delivery-settings-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="relative w-full max-w-2xl max-h-[92vh] overflow-y-auto bg-white rounded-3xl shadow-2xl border border-slate-100">
        <button
          onClick={onClose}
          type="button"
          className="absolute right-4 top-4 h-8 w-8 rounded-full flex items-center justify-center text-slate-400 hover:text-dark hover:bg-slate-100 cursor-pointer"
          aria-label="Close"
        >
          <X className="h-4 w-4" />
        </button>
        <div className="p-6">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-2xl bg-emerald-600 text-white flex items-center justify-center">
              <Bike className="h-5 w-5" />
            </div>
            <div>
              <h3 id="delivery-settings-title" className="text-base font-black text-dark">
                Home delivery charge
              </h3>
              <p className="text-xs text-slate-500">
                {settings?.name ? `${settings.name} · ` : ''}set flat or per-km delivery rate for customer app orders
              </p>
            </div>
          </div>

          {isLoading || (!form && !isError) ? (
            <div className="py-16 flex justify-center text-slate-400">
              <Loader2 className="h-6 w-6 animate-spin" />
            </div>
          ) : isError || !form ? (
            <div className="mt-6 text-sm text-rose-600">Could not load the delivery settings.</div>
          ) : (
            <form onSubmit={submit} className="mt-5 space-y-5">
              <div className="flex gap-1.5 p-1 bg-slate-100/80 rounded-2xl w-fit">
                {(
                  [
                    { id: 'per_km', label: 'By distance (per km)' },
                    { id: 'flat', label: 'Same charge everywhere' },
                  ] as const
                ).map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => set('mode', t.id)}
                    className={`px-3.5 h-8 rounded-xl text-xs font-bold cursor-pointer ${
                      form.mode === t.id ? 'bg-white text-dark shadow-sm' : 'text-slate-500 hover:text-dark'
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>

              {form.mode === 'flat' ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">{field('Delivery charge', 'flatCharge', '৳')}</div>
              ) : (
                <>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                    {field('Base charge', 'baseCharge', '৳', '0 for pure per-km rate')}
                    {field('Base km', 'baseKm', 'km', 'covers first km (0 = every km)')}
                    {field('Per km rate', 'perKmRate', '৳ / km', 'charge for each extra km')}
                    {field('Minimum charge', 'minCharge', '৳')}
                    {field('Max delivery distance', 'maxKm', 'km', 'empty = no limit; farther = pickup only')}
                    {field('Road factor', 'roadFactor', '×', 'only used if the map service is down')}
                  </div>
                  <div className="rounded-2xl bg-emerald-50 border border-emerald-100 p-3">
                    <div className="text-[11px] font-bold text-emerald-700 mb-1.5">Customers will pay (rounded up to ৳5)</div>
                    <div className="flex flex-wrap gap-2">
                      {[1, 2, 3, 5, 8].map((km) => {
                        const over = form.maxKm.trim() !== '' && km > (num(form.maxKm) || 0);
                        return (
                          <span key={km} className="px-2.5 py-1 rounded-lg bg-white text-xs font-mono text-dark border border-emerald-100">
                            {km} km = {over ? 'pickup only' : `৳${previewCharge(km, form)}`}
                          </span>
                        );
                      })}
                    </div>
                  </div>
                </>
              )}

              <div>
                <div className="flex items-center justify-between gap-2 mb-2 flex-wrap">
                  <div className="text-[11px] font-bold text-slate-600 flex items-center gap-1">
                    <MapPin className="h-3.5 w-3.5" /> Pharmacy location (distance is measured from here)
                  </div>
                  <button
                    type="button"
                    onClick={useMyLocation}
                    disabled={locating}
                    className="h-7 px-2.5 rounded-lg text-[11px] font-bold bg-slate-100 hover:bg-slate-200 text-dark flex items-center gap-1 cursor-pointer disabled:opacity-60"
                  >
                    {locating ? <Loader2 className="h-3 w-3 animate-spin" /> : <Crosshair className="h-3 w-3" />} Use my current location
                  </button>
                </div>
                <LocationPickerMap value={point} onChange={(p) => setForm((f) => (f ? { ...f, lat: p.lat.toFixed(7), lng: p.lng.toFixed(7) } : f))} />
                <div className="mt-2 grid grid-cols-2 gap-3">
                  <input
                    value={form.lat}
                    onChange={(e) => set('lat', e.target.value)}
                    placeholder="Latitude e.g. 23.7808"
                    aria-label="Latitude"
                    className="h-9 px-3 rounded-xl border border-slate-200 bg-slate-50 text-xs font-mono focus:outline-none focus:ring-1 focus:ring-emerald-500 focus:bg-white"
                  />
                  <input
                    value={form.lng}
                    onChange={(e) => set('lng', e.target.value)}
                    placeholder="Longitude e.g. 90.4135"
                    aria-label="Longitude"
                    className="h-9 px-3 rounded-xl border border-slate-200 bg-slate-50 text-xs font-mono focus:outline-none focus:ring-1 focus:ring-emerald-500 focus:bg-white"
                  />
                </div>
                <p className="mt-1 text-[10px] text-slate-400">
                  Click the map or drag the pin. Distances use{' '}
                  {settings?.mapsProvider === 'google' ? 'Google Maps' : 'OpenStreetMap (free). Add GOOGLE_MAPS_API_KEY on the server to switch to Google.'}
                </p>
              </div>

              {message && (
                <div
                  className={`flex items-start gap-2 rounded-xl p-3 text-xs ${message.ok ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-600'}`}
                >
                  {message.ok ? <CheckCircle2 className="h-4 w-4 shrink-0" /> : <AlertCircle className="h-4 w-4 shrink-0" />}
                  {message.text}
                </div>
              )}

              <div className="flex justify-end gap-2">
                <button type="button" onClick={onClose} className="h-9 px-4 rounded-xl text-xs font-bold text-slate-500 hover:bg-slate-100 cursor-pointer">
                  Close
                </button>
                <button
                  type="submit"
                  disabled={isSaving}
                  className="h-9 px-5 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                >
                  {isSaving && <Loader2 className="h-3.5 w-3.5 animate-spin" />} Save delivery charge
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
