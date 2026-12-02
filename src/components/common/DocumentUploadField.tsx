import React, { useRef, useState } from 'react';
import { FileText, Loader2, Paperclip, Upload, X } from 'lucide-react';
import { useUploadPharmacyFileMutation, type UploadedFile, type UploadKind } from '../../store/api/uploadApi';

export const MAX_UPLOAD_SIZE = 10 * 1024 * 1024; // matches the server limit
const DOC_ACCEPT = '.pdf,.doc,.docx,.xls,.xlsx,.txt,.csv,image/*';

export const formatSize = (bytes?: number | null) => {
  if (!bytes) return '';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
};

interface Props {
  documents: UploadedFile[];
  onChange: React.Dispatch<React.SetStateAction<UploadedFile[]>>;
  /** lets the parent block "Save" while files are still uploading */
  onUploadingChange?: (busy: boolean) => void;
  kind?: UploadKind;
  max?: number;
  label?: React.ReactNode;
  emptyHint?: string;
  minHeight?: number;
}

/** Multiple optional documents (PDF, Word, Excel, images). Files upload as soon as they are picked or dropped. */
export const DocumentUploadField: React.FC<Props> = ({
  documents,
  onChange,
  onUploadingChange,
  kind = 'document',
  max = 10,
  label,
  emptyHint = 'PDF, Word, Excel, images · several at once',
  minHeight = 150,
}) => {
  const [upload] = useUploadPharmacyFileMutation();
  const input = useRef<HTMLInputElement>(null);
  const [pending, setPending] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [dragOver, setDragOver] = useState(false);

  // number of files still uploading
  const inFlight = useRef(0);
  const track = (delta: number) => {
    inFlight.current = Math.max(0, inFlight.current + delta);
    onUploadingChange?.(inFlight.current > 0);
  };

  const pick = async (fileList: FileList | null) => {
    const files = Array.from(fileList || []);
    if (input.current) input.current.value = '';
    if (!files.length) return;
    setError(null);
    const room = max - documents.length - pending.length;
    if (room <= 0) return setError(`You can attach at most ${max} files.`);
    const tooBig = files.filter((f) => f.size > MAX_UPLOAD_SIZE);
    const ok = files.filter((f) => f.size <= MAX_UPLOAD_SIZE).slice(0, room);
    const problems: string[] = [];
    if (tooBig.length) problems.push(`${tooBig.map((f) => f.name).join(', ')} is over 10 MB`);
    if (files.length - tooBig.length > room) problems.push(`only ${room} more file(s) allowed`);

    setPending((p) => [...p, ...ok.map((f) => f.name)]);
    track(ok.length);
    for (const file of ok) {
      try {
        const res = await upload({ file, kind }).unwrap();
        if (!res?.data?.url) throw new Error('no url');
        const doc = { ...res.data, name: res.data.name || file.name, size: res.data.size ?? file.size };
        onChange((prev) => [...prev, doc]); // show each file as soon as it is done
      } catch (err: any) {
        problems.push(`${file.name}: ${err?.data?.message || 'upload failed'}`);
      }
      setPending((p) => {
        const i = p.indexOf(file.name);
        return i < 0 ? p : [...p.slice(0, i), ...p.slice(i + 1)];
      });
      track(-1);
    }
    if (problems.length) setError(problems.join(' · '));
  };

  return (
    <div>
      {label !== undefined && <span className="block text-[11px] font-semibold text-slate-600 mb-1.5">{label}</span>}
      <input ref={input} type="file" multiple accept={DOC_ACCEPT} className="hidden" onChange={(e) => pick(e.target.files)} />
      {error && (
        <div className="mb-2 p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-[11px] font-medium flex items-start gap-2">
          <span className="flex-1">{error}</span>
          <button type="button" onClick={() => setError(null)} className="cursor-pointer" aria-label="Dismiss">
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragOver(true);
        }}
        onDragLeave={() => setDragOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragOver(false);
          pick(e.dataTransfer.files);
        }}
        style={{ minHeight }}
        className={`rounded-2xl border-2 border-dashed p-3 transition ${dragOver ? 'border-primary bg-primary/5' : 'border-slate-200'}`}
      >
        {documents.length === 0 && pending.length === 0 ? (
          <button
            type="button"
            onClick={() => input.current?.click()}
            style={{ minHeight: minHeight - 28 }}
            className="w-full flex flex-col items-center justify-center gap-1.5 text-slate-400 hover:text-primary cursor-pointer"
          >
            <Upload className="h-6 w-6" />
            <span className="text-[11px] font-semibold">Click or drop files here</span>
            <span className="text-[10px]">{emptyHint}</span>
          </button>
        ) : (
          <div className="space-y-1.5">
            {documents.map((d, i) => (
              <div key={`${d.url}-${i}`} className="flex items-center gap-2 px-2.5 py-2 rounded-xl bg-slate-50 border border-slate-100">
                <FileText className="h-4 w-4 text-primary shrink-0" />
                <a href={d.url} target="_blank" rel="noreferrer" className="flex-1 min-w-0 text-xs font-semibold text-dark truncate hover:text-primary hover:underline">
                  {d.name}
                </a>
                <span className="text-[10px] text-slate-400 shrink-0">{formatSize(d.size)}</span>
                <button
                  type="button"
                  onClick={() => onChange((prev) => prev.filter((_, j) => j !== i))}
                  className="p-1 rounded-md text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                  aria-label={`Remove ${d.name}`}
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
            {pending.map((name, i) => (
              <div key={`p-${name}-${i}`} className="flex items-center gap-2 px-2.5 py-2 rounded-xl bg-white border border-dashed border-slate-200 text-slate-400">
                <Loader2 className="h-4 w-4 animate-spin shrink-0" />
                <span className="flex-1 min-w-0 text-xs truncate">{name}</span>
                <span className="text-[10px]">uploading…</span>
              </div>
            ))}
            {documents.length + pending.length < max && (
              <button
                type="button"
                onClick={() => input.current?.click()}
                className="w-full h-9 rounded-xl text-[11px] font-semibold text-primary hover:bg-primary/5 inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Paperclip className="h-3.5 w-3.5" /> Add more files
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

export default DocumentUploadField;
