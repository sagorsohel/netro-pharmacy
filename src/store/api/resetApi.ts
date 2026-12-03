import { baseApi } from './baseApi';

export interface ResetCounts {
  medicines: number;
  invoices: number;
  customers: number;
  customerPayments: number;
  suppliers: number;
  purchases: number;
  supplierPayments: number;
  expenses: number;
}

export interface ResetKept {
  units: number;
  categories: number;
  generics: number;
  racks: number;
  dosageRules: number;
  packingSystems: number;
  staff: number;
}

export interface ResetPreview {
  pharmacyId: number;
  confirmWord: string;
  onlyPharmacy: boolean;
  counts: ResetCounts;
  kept: ResetKept;
}

export const resetApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    getResetPreview: builder.query<{ success: boolean; data: ResetPreview }, void>({
      query: () => '/pharmacy-data-reset/preview',
      keepUnusedDataFor: 0,
    }),
    resetPharmacyData: builder.mutation<{ success: boolean; message: string; data: { deleted: ResetCounts; kept: ResetKept } }, { confirm: string }>({
      query: (body) => ({ url: '/pharmacy-data-reset', method: 'POST', body }),
    }),
  }),
  overrideExisting: true,
});

export const { useGetResetPreviewQuery, useResetPharmacyDataMutation } = resetApi;
