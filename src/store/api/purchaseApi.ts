import { baseApi } from './baseApi';
import type { PharmacySupplier, SupplierPurchaseItem } from './supplierApi';

/** One purchase voucher = everything bought from one supplier on one day */
export interface PurchaseVoucher {
  key: string;
  date: string;
  voucherNo: string;
  supplierId: string;
  supplier: PharmacySupplier | null;
  itemsCount: number;
  totalBoxes: number;
  totalAmount: number;
  paidAmount: number;
  dueAmount: number;
  status: 'PAID' | 'PARTIAL' | 'DUE';
  items: SupplierPurchaseItem[];
  /** staff who entered the purchases in this voucher */
  buyers?: string[];
}

export interface PurchaseVoucherParams {
  fromDate?: string; // YYYY-MM-DD, inclusive
  toDate?: string; // YYYY-MM-DD, inclusive
  supplierId?: string;
  search?: string;
  status?: '' | 'due' | 'paid';
  page?: number;
  limit?: number;
}

export interface PurchaseVoucherResponse {
  success: boolean;
  data: PurchaseVoucher[];
  pagination: { total: number; page: number; limit: number; totalPages: number };
  summary: {
    vouchers: number;
    items: number;
    boxes: number;
    totalAmount: number;
    paidAmount: number;
    dueAmount: number;
    dueVouchers: number;
  };
}

export const purchaseApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    getPurchaseVouchers: builder.query<PurchaseVoucherResponse, PurchaseVoucherParams | void>({
      query: (params) => ({
        url: '/pharmacy-purchases',
        params: Object.fromEntries(Object.entries(params || {}).filter(([, v]) => v !== undefined && v !== '')),
      }),
      providesTags: ['Purchases', 'Suppliers'],
    }),
  }),
  overrideExisting: false,
});

export const { useGetPurchaseVouchersQuery } = purchaseApi;
