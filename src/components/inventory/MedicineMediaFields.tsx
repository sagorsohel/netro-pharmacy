import React, { useRef, useState } from 'react';
import { ImagePlus, Loader2, Trash2, X } from 'lucide-react';
import { useUploadPharmacyFileMutation, type UploadedFile } from '../../store/api/uploadApi';
import { DocumentUploadField, MAX_UPLOAD_SIZE } from '../common/DocumentUploadField';

export { formatSize } from '../common/DocumentUploadField';

interface Props {
  imageUrl: string;
  onImageChange: (url: string) => void;
  documents: UploadedFile[];
  onDocumentsChange: React.Dispatch<React.SetStateAction<UploadedFile[]>>;
  /** lets the parent block "Save" while files are still uploading */
  onUploadingChange?: (busy: boolean) => void;
}

/** Optional product photo + multiple documents. Files upload as soon as they are picked. */
export const MedicineMediaFields: React.FC<Props> = ({ imageUrl, onImageChange, documents, onDocumentsChange, onUploadingChange }) => {
  const [upload] = useUploadPharmacyFileMutation();
  const imageInput = useRef<HTMLInputElement>(null);
  const [imageBusy, setImageBusy] = useState(false);
  const [docsBusy, setDocsBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const report = (img: boolean, docs: boolean) => onUploadingChange?.(img || docs);

  const pickImage = async (file?: File) => {
    if (imageInput.current) imageInput.current.value = '';
    if (!file) return;
    setError(null);
    if (!file.type.startsWith('image/')) return setError('Product photo must be an image (JPG, PNG, WEBP).');
    if (file.size > MAX_UPLOAD_SIZE) return setError('Photo is larger than 10 MB.');
    setImageBusy(true);
    report(true, docsBusy);
    try {
      const res = await upload({ file, kind: 'image' }).unwrap();
      if (!res?.data?.url) throw new Error('no url');
      onImageChange(res.data.url);
    } catch (err: any) {
      setError(err?.data?.message || 'Photo upload failed.');
    } finally {
      setImageBusy(false);
      report(false, docsBusy);
    }
  };

  return (
    <div className="space-y-4">
      {error && (
        <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium flex items-start gap-2">
          <span className="flex-1">{error}</span>
          <button type="button" onClick={() => setError(null)} className="cursor-pointer" aria-label="Dismiss">
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-[180px_1fr] gap-4">
        {/* Product photo */}
        <div>
          <span className="block text-[11px] font-semibold text-slate-600 mb-1.5">Product photo</span>
          <input ref={imageInput} type="file" accept="image/*" className="hidden" onChange={(e) => pickImage(e.target.files?.[0])} />
          {imageUrl ? (
            <div className="relative h-[150px] rounded-2xl border border-slate-200 overflow-hidden bg-slate-50">
              <img src={imageUrl} alt="Product" className="h-full w-full object-contain" />
              <div className="absolute inset-x-0 bottom-0 p-2 flex gap-1.5 bg-gradient-to-t from-black/50 to-transparent">
                <button
                  type="button"
                  onClick={() => imageInput.current?.click()}
                  className="flex-1 h-7 rounded-lg bg-white/95 text-[11px] font-semibold text-dark cursor-pointer"
                >
                  Change
                </button>
                <button
                  type="button"
                  onClick={() => onImageChange('')}
                  className="h-7 w-7 rounded-lg bg-white/95 text-rose-600 flex items-center justify-center cursor-pointer"
                  aria-label="Remove photo"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => imageInput.current?.click()}
              disabled={imageBusy}
              className="h-[150px] w-full rounded-2xl border-2 border-dashed border-slate-200 hover:border-primary/60 hover:bg-primary/5 text-slate-400 hover:text-primary flex flex-col items-center justify-center gap-1.5 transition cursor-pointer disabled:cursor-wait"
            >
              {imageBusy ? <Loader2 className="h-6 w-6 animate-spin" /> : <ImagePlus className="h-6 w-6" />}
              <span className="text-[11px] font-semibold">{imageBusy ? 'Uploading…' : 'Add photo'}</span>
              <span className="text-[10px]">JPG / PNG · max 10 MB</span>
            </button>
          )}
        </div>

        {/* Documents */}
        <DocumentUploadField
          label={
            <>
              Documents <span className="font-normal text-slate-400">(licence, invoice, leaflet… up to 10)</span>
            </>
          }
          documents={documents}
          onChange={onDocumentsChange}
          onUploadingChange={(busy) => {
            setDocsBusy(busy);
            report(imageBusy, busy);
          }}
        />
      </div>
    </div>
  );
};

export default MedicineMediaFields;
