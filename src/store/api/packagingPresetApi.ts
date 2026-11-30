import { baseApi } from './baseApi';

export interface PackagingPreset {
  id: string;
  pharmacyId: number;
  name: string;
  mainPackaging: string; // Box, Bottle, Tube, Vial, Packet
  subPackaging: string;  // Strip, Sachet, Piece, Bottle, Tube
  smallestUnit: string;  // Tablet, Capsule, ml, Drops, gm, Piece
  quantityPerBox: number;   // e.g. 10 strips per box
  quantityPerStrip: number; // e.g. 10 tablets per strip
  isDefault: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface CreatePackagingPresetPayload {
  name: string;
  mainPackaging: string;
  subPackaging: string;
  smallestUnit: string;
  quantityPerBox: number;
  quantityPerStrip: number;
  isDefault?: boolean;
}

export const packagingPresetApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    getPackagingPresets: builder.query<{ success: boolean; data: PackagingPreset[] }, { pharmacyId?: number } | void>({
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
