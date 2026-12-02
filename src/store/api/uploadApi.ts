import { baseApi } from './baseApi';

export type UploadKind = 'image' | 'document' | 'expense';

export interface UploadedFile {
  url: string;
  name: string;
  size?: number | null;
  mimetype?: string | null;
}

export const uploadApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    /** Upload one file (product photo or document) — returns its link */
    uploadPharmacyFile: builder.mutation<{ success: boolean; data: UploadedFile }, { file: File; kind: UploadKind }>({
      query: ({ file, kind }) => {
        const body = new FormData();
        body.append('kind', kind);
        body.append('file', file);
        return { url: '/pharmacy-uploads', method: 'POST', body };
      },
    }),
  }),
  overrideExisting: false,
});

export const { useUploadPharmacyFileMutation } = uploadApi;
