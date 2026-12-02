import { baseApi } from './baseApi';

export interface PharmacySupplier {
  id: string;
  pharmacyId: number;
  companyName: string;
  contactPerson?: string | null;
  phone: string;
  address?: string | null;
  isActive: boolean;
  totalBilled?: number;
  totalPaid?: number;
  totalDue?: number;
  purchaseCount?: number;
  createdAt?: string;
  updatedAt?: string;
}

export interface SupplierPurchaseItem {
  id: string;
  pharmacyId: number;
  supplierId: string;
  medicineId?: string | null;
  medicineName: string;
  generic?: string | null;
  batchNo?: string | null;
  purchaseDate: string;
  voucherNo: string;
  boxQty: number;
  quantityPerBox: number;
  quantityPerStrip: number;
  totalPieces: number;
  mainPackaging: string;
  subPackaging: string;
  smallestUnit: string;
  purchasePricePerBox: string | number;
  totalAmount: string | number;
  paidAmount: string | number;
  dueAmount: string | number;
  paymentMethod: string;
  notes?: string | null;
  /** staff member who entered this purchase */
  createdByName?: string | null;
  createdAt?: string;
}

export interface SupplierDailyVoucher {
  date: string;
  voucherNo: string;
  itemsCount: number;
  totalBoxes: number;
  totalAmount: number;
  paidAmount: number;
  dueAmount: number;
  items: SupplierPurchaseItem[];
}

export interface SupplierPaymentItem {
  id: string;
  pharmacyId: number;
  supplierId: string;
  purchaseId?: string | null;
  paymentDate: string;
  receiptNo: string;
  amount: string | number;
  paymentMethod: string;
  note?: string | null;
  createdAt?: string;
}

export interface SupplierHistorySummary {
  totalBilled: number;
  totalPaid: number;
  totalDue: number;
  advanceBalance: number;
  totalItems: number;
  totalBoxes: number;
  supplyDaysCount: number;
}

export interface SupplierHistoryResponse {
  success: boolean;
  data: {
    supplier: PharmacySupplier;
    summary: SupplierHistorySummary;
    dailyVouchers: SupplierDailyVoucher[];
    payments: SupplierPaymentItem[];
  };
}

export interface SupplierListResponse {
  success: boolean;
  data: PharmacySupplier[];
  pagination?: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
}

export interface CreateSupplierPayload {
  companyName: string;
  contactPerson?: string;
  phone: string;
  address?: string;
}

export interface UpdateSupplierPayload {
  companyName?: string;
  contactPerson?: string;
  phone?: string;
  address?: string;
  isActive?: boolean;
}

export interface RecordSupplierPaymentPayload {
  amount: number | string;
  paymentDate?: string;
  paymentMethod?: string;
  note?: string;
  targetDate?: string;
}

export const supplierApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    getSuppliers: builder.query<
      SupplierListResponse,
      { pharmacyId?: number; search?: string; isActive?: boolean; page?: number; limit?: number } | void
    >({
      query: (params) => ({
        url: '/pharmacy-suppliers',
        params: params || undefined,
      }),
      providesTags: ['Suppliers'],
    }),

    getSupplierById: builder.query<{ success: boolean; data: PharmacySupplier }, string>({
      query: (id) => `/pharmacy-suppliers/${id}`,
      providesTags: (_res, _err, id) => [{ type: 'Suppliers', id }],
    }),

    getSupplierHistory: builder.query<SupplierHistoryResponse, string>({
      query: (id) => `/pharmacy-suppliers/${id}/history`,
      providesTags: (_res, _err, id) => ['Suppliers', { type: 'Suppliers', id }],
    }),

    createSupplier: builder.mutation<
      { success: boolean; message: string; data: PharmacySupplier },
      CreateSupplierPayload
    >({
      query: (body) => ({
        url: '/pharmacy-suppliers',
        method: 'POST',
        body,
      }),
      invalidatesTags: ['Suppliers'],
    }),

    updateSupplier: builder.mutation<
      { success: boolean; message: string; data: PharmacySupplier },
      { id: string; data: UpdateSupplierPayload }
    >({
      query: ({ id, data }) => ({
        url: `/pharmacy-suppliers/${id}`,
        method: 'PUT',
        body: data,
      }),
      invalidatesTags: (_res, _err, { id }) => ['Suppliers', { type: 'Suppliers', id }],
    }),

    deleteSupplier: builder.mutation<{ success: boolean; message: string }, string>({
      query: (id) => ({
        url: `/pharmacy-suppliers/${id}`,
        method: 'DELETE',
      }),
      invalidatesTags: ['Suppliers'],
    }),

    recordSupplierPayment: builder.mutation<
      { success: boolean; message: string; data: { payment: SupplierPaymentItem; summary: SupplierHistorySummary } },
      { id: string; data: RecordSupplierPaymentPayload }
    >({
      query: ({ id, data }) => ({
        url: `/pharmacy-suppliers/${id}/payments`,
        method: 'POST',
        body: data,
      }),
      invalidatesTags: (_res, _err, { id }) => ['Suppliers', { type: 'Suppliers', id }],
    }),
  }),
  overrideExisting: true,
});

export const {
  useGetSuppliersQuery,
  useGetSupplierByIdQuery,
  useGetSupplierHistoryQuery,
  useCreateSupplierMutation,
  useUpdateSupplierMutation,
  useDeleteSupplierMutation,
  useRecordSupplierPaymentMutation,
} = supplierApi;
