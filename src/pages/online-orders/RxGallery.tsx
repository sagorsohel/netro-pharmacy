import React, { useCallback, useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, ExternalLink, FileText, Maximize2, RotateCw, X, ZoomIn, ZoomOut } from 'lucide-react';
import type { PrescriptionPreview } from '../../store/api/onlineOrderApi';

/**
 * Private prescription files of an order. The links are signed and last ~15 minutes;
 * the order detail refreshes every 20 s, so a fresh link is always at hand.
 */
export const RxGallery: React.FC<{ previews: PrescriptionPreview[] }> = ({ previews }) => {
  const [open, setOpen] = useState<number | null>(null);
  if (!previews.length) return <div className="text-xs text-slate-400">No prescription photo — the customer typed the medicines.</div>;
  return (
    <>
      <div className="flex flex-wrap gap-2">
        {previews.map((p, i) =>
          p.kind === 'pdf' ? (
            <a
              key={i}
              href={p.url}
              target="_blank"
              rel="noreferrer"
              className="h-20 w-16 rounded-xl bg-white border border-slate-200 flex flex-col items-center justify-center gap-1 text-[10px] font-bold text-slate-600 hover:border-violet-300"
            >
              <FileText className="h-6 w-6 text-violet-500" /> PDF {i + 1}
              <ExternalLink className="h-3 w-3" />
            </a>
          ) : (
            <button
              key={i}
              type="button"
              onClick={() => setOpen(i)}
              aria-label={`Open prescription photo ${i + 1}`}
              className="group relative h-20 w-16 rounded-xl overflow-hidden border border-slate-200 bg-slate-100 cursor-zoom-in"
            >
              <img src={p.url} alt={`Prescription ${i + 1}`} loading="lazy" className="h-full w-full object-cover" />
              <span className="absolute inset-0 bg-slate-900/0 group-hover:bg-slate-900/30 flex items-center justify-center transition">
                <Maximize2 className="h-5 w-5 text-white opacity-0 group-hover:opacity-100" />
              </span>
            </button>
          ),
        )}
      </div>
      {open !== null && <Lightbox previews={previews} index={open} onIndex={setOpen} onClose={() => setOpen(null)} />}
    </>
  );
};

const Lightbox: React.FC<{ previews: PrescriptionPreview[]; index: number; onIndex: (i: number) => void; onClose: () => void }> = ({
  previews,
  index,
  onIndex,
  onClose,
}) => {
  const [zoom, setZoom] = useState(1);
  const [rot, setRot] = useState(0);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [drag, setDrag] = useState<{ x: number; y: number } | null>(null);
  const images = previews.map((p, i) => ({ ...p, i })).filter((p) => p.kind !== 'pdf');
  const pos = Math.max(0, images.findIndex((p) => p.i === index));
  const cur = images[pos];

  const reset = () => {
    setZoom(1);
    setRot(0);
    setPan({ x: 0, y: 0 });
  };
  const go = useCallback(
    (d: number) => {
      if (images.length < 2) return;
      onIndex(images[(pos + d + images.length) % images.length].i);
      setZoom(1);
      setRot(0);
      setPan({ x: 0, y: 0 });
    },
    [images, pos, onIndex],
  );
  const zoomBy = (f: number) => setZoom((z) => Math.min(6, Math.max(1, Number((z * f).toFixed(2)))));

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      else if (e.key === 'ArrowRight') go(1);
      else if (e.key === 'ArrowLeft') go(-1);
      else if (e.key === '+' || e.key === '=') zoomBy(1.25);
      else if (e.key === '-') zoomBy(0.8);
      else if (e.key === 'r' || e.key === 'R') setRot((r) => (r + 90) % 360);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [go, onClose]);

  if (!cur) return null;
  const btn = 'h-10 w-10 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center cursor-pointer';
  return (
    <div className="fixed inset-0 z-[80] bg-slate-950/95 flex flex-col" role="dialog" aria-modal="true" aria-label="Prescription viewer">
      <div className="flex items-center justify-between gap-2 p-3 text-white">
        <span className="text-xs font-bold">
          Photo {pos + 1} / {images.length} · {Math.round(zoom * 100)}%
        </span>
        <div className="flex items-center gap-1.5">
          <button type="button" className={btn} onClick={() => zoomBy(0.8)} title="Zoom out (-)" aria-label="Zoom out">
            <ZoomOut className="h-4 w-4" />
          </button>
          <button type="button" className={btn} onClick={() => zoomBy(1.25)} title="Zoom in (+)" aria-label="Zoom in">
            <ZoomIn className="h-4 w-4" />
          </button>
          <button type="button" className={btn} onClick={() => setRot((r) => (r + 90) % 360)} title="Rotate (R)" aria-label="Rotate">
            <RotateCw className="h-4 w-4" />
          </button>
          <button type="button" className="h-10 px-3 rounded-full bg-white/10 hover:bg-white/20 text-white text-xs font-bold cursor-pointer" onClick={reset}>
            Reset
          </button>
          <a href={cur.url} target="_blank" rel="noreferrer" className={btn} title="Open in a new tab" aria-label="Open in a new tab">
            <ExternalLink className="h-4 w-4" />
          </a>
          <button type="button" className={btn} onClick={onClose} title="Close (Esc)" aria-label="Close">
            <X className="h-5 w-5" />
          </button>
        </div>
      </div>
      <div
        className={`relative flex-1 overflow-hidden select-none ${zoom > 1 ? (drag ? 'cursor-grabbing' : 'cursor-grab') : ''}`}
        onWheel={(e) => zoomBy(e.deltaY < 0 ? 1.15 : 0.87)}
        onMouseDown={(e) => zoom > 1 && setDrag({ x: e.clientX - pan.x, y: e.clientY - pan.y })}
        onMouseMove={(e) => drag && setPan({ x: e.clientX - drag.x, y: e.clientY - drag.y })}
        onMouseUp={() => setDrag(null)}
        onMouseLeave={() => setDrag(null)}
        onDoubleClick={() => (zoom > 1 ? reset() : setZoom(2.5))}
      >
        <img
          src={cur.url}
          alt={`Prescription ${pos + 1}`}
          draggable={false}
          className="absolute inset-0 m-auto max-h-full max-w-full object-contain transition-transform duration-150"
          style={{ transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom}) rotate(${rot}deg)` }}
        />
        {images.length > 1 && (
          <>
            <button type="button" onClick={() => go(-1)} className={`${btn} absolute left-3 top-1/2 -translate-y-1/2`} aria-label="Previous photo">
              <ChevronLeft className="h-5 w-5" />
            </button>
            <button type="button" onClick={() => go(1)} className={`${btn} absolute right-3 top-1/2 -translate-y-1/2`} aria-label="Next photo">
              <ChevronRight className="h-5 w-5" />
            </button>
          </>
        )}
      </div>
      <p className="text-center text-[10.5px] text-white/50 p-2">Scroll or +/- to zoom · drag to move · double-click to zoom · R to rotate · ←/→ next photo</p>
    </div>
  );
};
