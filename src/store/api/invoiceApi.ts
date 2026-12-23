import { baseApi } from './baseApi';

export interface InvoiceItem {
  medicineId: string;
  name: string;
  generic?: string;
  category?: string;
  quantity: number;
  unitPrice: number;
  totalPrice: number;
  unitType?: string;
}

export interface PharmacyInvoice {
  id: string;
  invoiceNo: string;
  customerName: string;
  phone: string;
  memberId?: string | null;
  isMember?: boolean;
  hasPrescription?: boolean;
  subtotal: string | number;
  discountAmount?: string | number;
  discountPercentage?: string | number;
  grandTotal: string | number;
  paidAmount?: string | number | null;
  dueAmount?: string | number | null;
  paymentMethod?: string | null;
  status: string;
  whatsappSent?: boolean;
  smsSent?: boolean;
  items: InvoiceItem[];
  /** staff member who sold it (chosen at the POS) */
  sellerId?: string | null;
  sellerName?: string | null;
  sellerRole?: string | null;
  /** who was logged in when it was saved */
  createdById?: string | null;
  createdByName?: string | null;
  customerId?: string | null;
  /** why the discount was given */
  discountNote?: string | null;
  /** cash the patient handed over, and the change given back */
  cashReceived?: string | number | null;
  changeAmount?: string | number | null;
  /** "pos" = counter sale, "app" = delivered order from the customer app */
  source?: 'pos' | 'app' | string | null;
  deliveryCharge?: string | number | null;
  onlineOrderId?: string | null;
  /** member discount and points on this sale (both are part of discountAmount) */
  memberDiscount?: string | number | null;
  pointsUsed?: number | null;
  pointsDiscount?: string | number | null;
  pointsEarned?: number | null;
  /** points that come when the due is paid */
  pointsPending?: number | null;
  createdAt: string;
}

/** delivered order from the customer app (older ones are known by their payment text) */
export const isAppInvoice = (inv: Pick<PharmacyInvoice, 'source' | 'paymentMethod'>) =>
  inv.source === 'app' || /^online order/i.test(String(inv.paymentMethod || ''));

export interface CreateInvoicePayload {
  customerName: string;
  phone: string;
  memberId?: string;
  isMember?: boolean;
  hasPrescription?: boolean;
  subtotal: number | string;
  discountAmount?: number | string;
  discountPercentage?: number | string;
  grandTotal: number | string;
  paidAmount?: number | string;
  dueAmount?: number | string;
  paymentMethod?: string;
  status?: string;
  whatsappSent?: boolean;
  smsSent?: boolean;
  items: InvoiceItem[];
  sellerId?: string;
  pharmacyId?: number;
  customerId?: string;
  discountNote?: string;
  cashReceived?: number | string;
  /** member bill: discountAmount is then the staff's own discount, the server adds the rest */
  applyMembership?: boolean;
  redeemPoints?: number;
}

export interface InvoiceListResponse {
  success: boolean;
  data: PharmacyInvoice[];
  pagination: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
}

export const invoiceApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    getPharmacyInvoices: builder.query<
      InvoiceListResponse,
      { page?: number; limit?: number; search?: string; status?: string; sellerId?: string; source?: 'pos' | 'app' } | void
    >({
      query: (params) => ({
        url: '/pharmacy-invoices',
        params: params || undefined,
      }),
      providesTags: ['Invoices'],
    }),

    getPharmacyInvoiceById: builder.query<{ success: boolean; data: PharmacyInvoice }, string>({
      query: (id) => `/pharmacy-invoices/${id}`,
      providesTags: (_res, _err, id) => [{ type: 'Invoices', id }],
    }),

    createPharmacyInvoice: builder.mutation<
      { success: boolean; message: string; data: PharmacyInvoice },
      CreateInvoicePayload
    >({
      query: (body) => ({
        url: '/pharmacy-invoices',
        method: 'POST',
        body,
      }),
      invalidatesTags: ['Invoices', 'Medicines', 'Stats', 'Customers', 'Membership'],
    }),
  }),
  overrideExisting: true,
});

export const {
  useGetPharmacyInvoicesQuery,
  useGetPharmacyInvoiceByIdQuery,
  useCreatePharmacyInvoiceMutation,
} = invoiceApi;

