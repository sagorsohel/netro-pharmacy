import { baseApi } from './baseApi';

export interface MedicineDocument {
  url: string;
  name: string;
  size?: number | null;
  mimetype?: string | null;
}

export interface Medicine {
  id: string;
  name: string;
  generic: string;
  category: string;
  cartonQty: number;
  packetPerCarton: number;
  piecePerPacket: number;
  totalPieces: number;
  mainPackaging?: string;
  subPackaging?: string;
  smallestUnit?: string;
  quantityPerBox?: number;
  quantityPerStrip?: number;
  boxesPerCarton?: number;
  packingSystemId?: string;
  packingType?: string;
  rackLocation?: string;
  unitSellingPrice: string | number;
  stripSellingPrice: string | number;
  boxSellingPrice?: string | number;
  batchNo: string;
  expiryDate: string;
  minThresholdPieces: number;
  supplierId?: string;
  supplier: string;
  purchasePricePerBox?: string | number;
  branch: string;
  /** 13-digit EAN-13 code — also the barcode */
  sku?: string | null;
  dosageRuleId?: string | null;
  dosageRule?: string | null;
  dosageInstruction?: string | null;
  dosageNote?: string | null;
  /** Highest discount % the POS may give; null = no limit */
  maxDiscountPercent?: string | number | null;
  imageUrl?: string | null;
  documents?: MedicineDocument[] | null;
  createdAt?: string;
}

export interface MedicinePurchase {
  id: string;
  supplierId: string;
  supplierName?: string | null;
  supplierPhone?: string | null;
  medicineName: string;
  batchNo?: string | null;
  purchaseDate: string;
  voucherNo: string;
  boxQty: number;
  quantityPerBox: number;
  quantityPerStrip: number;
  totalPieces: number;
  mainPackaging: string;
  smallestUnit: string;
  purchasePricePerBox: string | number;
  totalAmount: string | number;
  paidAmount: string | number;
  dueAmount: string | number;
  paymentMethod: string;
  notes?: string | null;
  createdByName?: string | null;
  createdAt?: string;
}

export interface MedicineDetail extends Medicine {
  purchases: MedicinePurchase[];
}

export interface RestockPayload {
  unitType: 'box' | 'strip' | 'piece';
  quantity: number;
  supplierId: string;
  /** new buying price per box; omit to keep the previous price */
  purchasePricePerBox?: number;
  totalAmount?: number;
  paidAmount?: number;
  paymentMethod?: string;
  purchaseDate?: string;
  batchNo?: string;
  expiryDate?: string;
  notes?: string;
}

export interface CreateMedicinePayload {
  pharmacyId?: number;
  name: string;
  generic: string;
  category: string;
  cartonQty?: number;
  packetPerCarton?: number;
  piecePerPacket?: number;
  totalPieces?: number;
  mainPackaging?: string;
  subPackaging?: string;
  smallestUnit?: string;
  quantityPerBox?: number;
  quantityPerStrip?: number;
  boxesPerCarton?: number;
  packingSystemId?: string;
  packingType?: string;
  rackLocation?: string;
  unitSellingPrice: string | number;
  stripSellingPrice?: string | number;
  boxSellingPrice?: string | number;
  batchNo?: string;
  expiryDate?: string;
  minThresholdPieces?: number;
  supplierId?: string;
  supplier?: string;
  purchasePricePerBox?: string | number;
  totalPurchaseAmount?: string | number;
  paidAmount?: string | number;
  paymentMethod?: string;
  purchaseDate?: string;
  purchaseNotes?: string;
  recordPurchase?: boolean;
  restockBoxes?: number;
  branch?: string;
  /** leave empty for an auto 13-digit code, or the manufacturer's 13-digit barcode */
  sku?: string;
  dosageRuleId?: string;
  dosageRule?: string;
  dosageInstruction?: string;
  dosageNote?: string;
  maxDiscountPercent?: number | string | null;
  imageUrl?: string | null;
  documents?: MedicineDocument[];
}

export interface MedicineListResponse {
  success: boolean;
  data: Medicine[];
  /** how many medicines are expired / expire within 90 days (ignores the expiry filter) */
  expiryCounts?: { all: number; expired: number; soon: number };
  pagination: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
}

export const medicineApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    getMedicines: builder.query<
      MedicineListResponse,
      { page?: number; limit?: number; search?: string; category?: string; lowStock?: boolean; expiry?: 'expired' | 'soon' | 'alert' | 'ok'; sort?: 'expiry' } | void
    >({
      query: (params) => ({
        url: '/medicines',
        params: params || undefined,
      }),
      providesTags: ['Medicines'],
    }),

    restockMedicine: builder.mutation<
      { success: boolean; message: string; data: Medicine },
      { id: string; data: RestockPayload }
    >({
      query: ({ id, data }) => ({ url: `/medicines/${id}/restock`, method: 'POST', body: data }),
      invalidatesTags: (_res, _err, { id }) => ['Medicines', { type: 'Medicines', id }, 'Purchases', 'Suppliers'],
    }),

    getMedicineById: builder.query<{ success: boolean; data: MedicineDetail }, string>({
      query: (id) => `/medicines/${id}`,
      providesTags: (_res, _err, id) => [{ type: 'Medicines', id }],
    }),

    createMedicine: builder.mutation<{ success: boolean; message: string; data: Medicine }, CreateMedicinePayload>({
      query: (body) => ({
        url: '/medicines',
        method: 'POST',
        body,
      }),
      invalidatesTags: ['Medicines', 'Suppliers', 'Purchases'],
    }),

    /** Preview of the next auto SKU (the real one is assigned on save) */
    getNextSku: builder.query<{ success: boolean; data: { sku: string } }, void>({
      query: () => '/medicines/sku/next',
      providesTags: ['Medicines'],
    }),

    getMedicineBySku: builder.query<{ success: boolean; data: Medicine }, string>({
      query: (sku) => `/medicines/sku/${encodeURIComponent(sku)}`,
    }),

    updateMedicine: builder.mutation<{ success: boolean; message: string; data: Medicine }, { id: string; data: Partial<CreateMedicinePayload> }>({
      query: ({ id, data }) => ({
        url: `/medicines/${id}`,
        method: 'PUT',
        body: data,
      }),
      invalidatesTags: (_res, _err, { id }) => ['Medicines', 'Suppliers', 'Purchases', { type: 'Medicines', id }],
    }),

    deleteMedicine: builder.mutation<{ success: boolean; message: string }, string>({
      query: (id) => ({
        url: `/medicines/${id}`,
        method: 'DELETE',
      }),
      invalidatesTags: ['Medicines'],
    }),
  }),
  overrideExisting: true,
});

export const {
  useGetMedicinesQuery,
  useGetMedicineByIdQuery,
  useCreateMedicineMutation,
  useUpdateMedicineMutation,
  useDeleteMedicineMutation,
  useRestockMedicineMutation,
  useGetNextSkuQuery,
  useLazyGetMedicineBySkuQuery,
} = medicineApi;

