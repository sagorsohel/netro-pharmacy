import React, { useEffect, useRef, useState } from 'react';

/**
 * Click-to-pin map (Leaflet + OpenStreetMap tiles), loaded from CDN on first use
 * so the app needs no extra npm package.
 */
type LeafletNS = any; // eslint-disable-line @typescript-eslint/no-explicit-any

const LEAFLET_CSS = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css';
const LEAFLET_JS = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.js';
let loading: Promise<LeafletNS> | null = null;

const loadLeaflet = (): Promise<LeafletNS> => {
  const w = window as unknown as { L?: LeafletNS };
  if (w.L) return Promise.resolve(w.L);
  if (loading) return loading;
  loading = new Promise((resolve, reject) => {
    if (!document.querySelector(`link[href="${LEAFLET_CSS}"]`)) {
      const css = document.createElement('link');
      css.rel = 'stylesheet';
      css.href = LEAFLET_CSS;
      document.head.appendChild(css);
    }
    const js = document.createElement('script');
    js.src = LEAFLET_JS;
    js.async = true;
    js.onload = () => resolve((window as unknown as { L: LeafletNS }).L);
    js.onerror = () => {
      loading = null;
      reject(new Error('Map could not load. Check the internet connection.'));
    };
    document.body.appendChild(js);
  });
  return loading;
};

// Dhaka, when nothing is set yet
const DEFAULT_CENTER = { lat: 23.8103, lng: 90.4125 };

interface Props {
  value: { lat: number; lng: number } | null;
  onChange: (p: { lat: number; lng: number }) => void;
  height?: number;
}

export const LocationPickerMap: React.FC<Props> = ({ value, onChange, height = 240 }) => {
  const box = useRef<HTMLDivElement>(null);
  const map = useRef<LeafletNS>(null);
  const marker = useRef<LeafletNS>(null);
  const changeRef = useRef(onChange);
  changeRef.current = onChange;
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    loadLeaflet()
      .then((L) => {
        if (cancelled || !box.current || map.current) return;
        const start = value || DEFAULT_CENTER;
        map.current = L.map(box.current).setView([start.lat, start.lng], value ? 16 : 12);
        L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
          maxZoom: 19,
          attribution: '&copy; OpenStreetMap',
        }).addTo(map.current);
        const place = (lat: number, lng: number) => {
          if (marker.current) marker.current.setLatLng([lat, lng]);
          else {
            marker.current = L.marker([lat, lng], { draggable: true }).addTo(map.current);
            marker.current.on('dragend', () => {
              const p = marker.current.getLatLng();
              changeRef.current({ lat: p.lat, lng: p.lng });
            });
          }
        };
        if (value) place(value.lat, value.lng);
        map.current.on('click', (e: { latlng: { lat: number; lng: number } }) => {
          place(e.latlng.lat, e.latlng.lng);
          changeRef.current({ lat: e.latlng.lat, lng: e.latlng.lng });
        });
        (map.current as { _place?: typeof place })._place = place;
      })
      .catch((e: Error) => setError(e.message));
    return () => {
      cancelled = true;
      if (map.current) {
        map.current.remove();
        map.current = null;
        marker.current = null;
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // typed-in coordinates move the pin
  useEffect(() => {
    if (!map.current || !value) return;
    const place = (map.current as { _place?: (lat: number, lng: number) => void })._place;
    place?.(value.lat, value.lng);
    map.current.setView([value.lat, value.lng], Math.max(map.current.getZoom(), 15));
  }, [value?.lat, value?.lng]); // eslint-disable-line react-hooks/exhaustive-deps

  if (error) {
    return <div className="rounded-2xl border border-dashed border-rose-200 bg-rose-50 p-4 text-xs text-rose-600">{error}</div>;
  }
  return <div ref={box} style={{ height }} className="w-full rounded-2xl overflow-hidden border border-slate-200 z-0" />;
};
