import { baseApi } from './baseApi';

export interface PackagingPreset {
  id: string;
  pharmacyId: number;
  name: string;
  packingType: string;     // Tablet, Capsule, Syrup, Eye Drops, Injection, Ointment
  cartonUnit: string;      // Carton
  mainPackaging: string;   // Box, Pack
  subPackaging: string;    // Strip, Sachet, Bottle, Vial, Tube
  smallestUnit: string;    // Tablet, Capsule, Bottle, ml, Drops, gm, Piece
  boxesPerCarton: number;  // e.g. 10 boxes per carton
  quantityPerBox: number;  // e.g. 10 strips per box
  quantityPerStrip: number;// e.g. 10 tablets per strip
  isDefault: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface PackagingPresetListResponse {
  success: boolean;
  data: PackagingPreset[];
  pagination?: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
}

export interface CreatePackagingPresetPayload {
  name: string;
  packingType?: string;
  cartonUnit?: string;
  mainPackaging: string;
  subPackaging: string;
  smallestUnit: string;
  boxesPerCarton?: number;
  quantityPerBox: number;
  quantityPerStrip: number;
  isDefault?: boolean;
}

export const packagingPresetApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    getPackagingPresets: builder.query<
      PackagingPresetListResponse,
      { pharmacyId?: number; search?: string; type?: string; page?: number; limit?: number } | void
    >({
      query: (params) => ({
        url: '/pharmacy-packaging-presets',
        params: params || undefined,
      }),
      providesTags: ['PackagingPresets'],
    }),

    createPackagingPreset: builder.mutation<
      { success: boolean; message: string; data: PackagingPreset },
      CreatePackagingPresetPayload
    >({
      query: (body) => ({
        url: '/pharmacy-packaging-presets',
        method: 'POST',
        body,
      }),
      invalidatesTags: ['PackagingPresets'],
    }),

    updatePackagingPreset: builder.mutation<
      { success: boolean; message: string; data: PackagingPreset },
      { id: string; data: Partial<CreatePackagingPresetPayload> }
    >({
      query: ({ id, data }) => ({
        url: `/pharmacy-packaging-presets/${id}`,
        method: 'PUT',
        body: data,
      }),
      invalidatesTags: ['PackagingPresets'],
    }),

    deletePackagingPreset: builder.mutation<{ success: boolean; message: string }, string>({
      query: (id) => ({
        url: `/pharmacy-packaging-presets/${id}`,
        method: 'DELETE',
      }),
      invalidatesTags: ['PackagingPresets'],
    }),
  }),
  overrideExisting: true,
});

export const {
  useGetPackagingPresetsQuery,
  useCreatePackagingPresetMutation,
  useUpdatePackagingPresetMutation,
  useDeletePackagingPresetMutation,
} = packagingPresetApi;
