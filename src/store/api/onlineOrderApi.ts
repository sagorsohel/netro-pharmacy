import { baseApi } from './baseApi';

/** Orders placed in the Netro Pharmacy customer app. They go to the main branch. */
export type OnlineOrderStatus = 'pending' | 'priced' | 'confirmed' | 'packed' | 'out_for_delivery' | 'ready_for_pickup' | 'completed' | 'cancelled';

export interface OnlineOrderItem {
  /** request orders: stock = from the inventory, custom = staff price (not in stock), unavailable = could not be found */
  lineType?: 'stock' | 'custom' | 'unavailable';
  medicineId: string | null;
  name: string;
  generic?: string;
  category?: string;
  unitType: 'piece' | 'strip';
  quantity: number;
  unitPrice: number;
  totalPrice: number;
  piecePerPacket?: number;
  piecesDeducted?: number;
  unitLabel?: string;
  costPrice?: number;
  note?: string | null;
}

/** what the customer typed in the app */
export interface RequestedItem {
  name: string;
  quantity?: number | null;
  unit?: string | null;
}

export interface PrescriptionPreview {
  kind: 'image' | 'pdf' | string;
  format?: string | null;
  /** signed link, works for ~15 minutes */
  url: string;
  expiresInSeconds?: number;
}

export interface OrderClaim {
  id: string;
  name: string;
  at: string;
  until: string;
}

/** a medicine found by the bill search */
export interface OrderMedicineHit {
  id: string;
  name: string;
  generic?: string | null;
  category?: string | null;
  unit: string;
  strip: string;
  perStrip: number;
  piecePrice: number;
  stripPrice: number;
  available: number;
  lowStock: boolean;
}

/** one line sent to PUT /online-orders/:id/items */
export type BillLinePayload =
  | { medicineId: string; unitType: 'piece' | 'strip'; quantity: number }
  | { custom: true; name: string; quantity: number; unitLabel?: string; unitPrice: number; costPrice?: number }
  | { unavailable: true; name: string; quantity?: number | null; note?: string };

export type CallOutcome = 'confirmed' | 'no_answer' | 'call_later' | 'rejected';

export interface OnlineOrderEvent {
  status: OnlineOrderStatus;
  at: string;
  by?: string;
  byId?: string | null;
  byType?: 'customer' | 'pharmacy' | 'admin';
  note?: string;
}

export interface OnlineOrder {
  id: string;
  orderNo: string;
  appCustomerId: string;
  pharmacyId: number;
  customerName: string;
  phone: string;
  status: OnlineOrderStatus;
  fulfillment: 'delivery' | 'pickup';
  deliveryAddress?: string | null;
  note?: string | null;
  prescriptionUrl?: string | null;
  items: OnlineOrderItem[];
  subtotal: string;
  deliveryCharge: string;
  total: string;
  paymentMethod: string;
  invoiceId?: string | null;
  invoiceNo?: string | null;
  /** confirmed: its medicines were taken out of stock and kept aside */
  stockHeld?: boolean;
  /** delivery location on the map + road distance from the pharmacy */
  deliveryLat?: string | null;
  deliveryLng?: string | null;
  distanceKm?: string | null;
  /** first staff member who confirmed it */
  confirmedById?: string | null;
  confirmedByName?: string | null;
  confirmedAt?: string | null;
  cancelReason?: string | null;
  timeline: OnlineOrderEvent[];
  createdAt: string;
  updatedAt: string;
  member?: { id: string; memberCode: string; name: string; phone: string } | null;
  nextStatuses?: OnlineOrderStatus[];
  /** cart = old catalog order, request = prescription / typed list */
  orderType?: 'cart' | 'request';
  requestedItems?: RequestedItem[];
  prescriptionCount?: number;
  requestedCount?: number;
  prescriptionPreviews?: PrescriptionPreview[];
  reviewing?: OrderClaim | null;
  pricedAt?: string | null;
  pricedByName?: string | null;
  callAttempts?: number;
  lastCallAt?: string | null;
  lastCallOutcome?: CallOutcome | null;
  customerApprovedVia?: 'app' | 'phone' | 'staff' | null;
  customerApprovedAt?: string | null;
  /** request orders cancel themselves after this if not confirmed */
  expiresAt?: string | null;
}

export interface OnlineOrderSettings {
  pharmacyId: number;
  name: string;
  isMainBranch: boolean;
  onlineOrdersEnabled: boolean;
  deliveryEnabled: boolean;
  pickupEnabled: boolean;
  deliveryCharge: number;
  /** set by the hospital admin (read-only here) */
  deliveryPricing?: {
    mode: 'flat' | 'per_km';
    flatCharge: number;
    baseCharge: number;
    baseKm: number;
    perKmRate: number;
    minCharge: number;
    maxKm: number | null;
    latitude: number | null;
    longitude: number | null;
  };
}

export interface ConfirmHistoryResponse {
  data: {
    id: string;
    orderId: string;
    orderNo: string | null;
    actorId: string | null;
    actorName: string | null;
    actorType: string;
    minutesSinceOrder: number | null;
    createdAt: string;
    customerName: string | null;
    total: string | null;
  }[];
  byStaff: { actorId: string | null; actorName: string | null; count: number; avgMinutes: number | null }[];
  pagination: { total: number; page: number; limit: number; totalPages: number };
}

export interface OnlineOrderSummary {
  pending: number;
  priced?: number;
  active: number;
  /** today (Dhaka) */
  today?: { delivered: number; amount: number; deliveryCharges: number; cancelled: number };
  /** cash the delivery person should bring back / customers will pay at the counter */
  onTheWay?: { orders: number; cashToCollect: number };
  readyForPickup?: { orders: number; cashToCollect: number };
}

export const onlineOrderApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    getOnlineOrders: builder.query<
      { data: OnlineOrder[]; counts: Record<string, number>; pagination: { total: number; page: number; limit: number; totalPages: number } },
      { status?: string; search?: string; page?: number }
    >({
      query: ({ status = 'active', search, page = 1 }) => ({ url: '/online-orders', params: { status, page, limit: 20, ...(search ? { search } : {}) } }),
      providesTags: ['OnlineOrders'],
    }),
    getOnlineOrder: builder.query<OnlineOrder, string>({
      query: (id) => `/online-orders/${id}`,
      transformResponse: (res: { data: OnlineOrder }) => res.data,
      providesTags: ['OnlineOrders'],
    }),
    getOnlineOrderSummary: builder.query<OnlineOrderSummary, void>({
      query: () => '/online-orders/summary',
      transformResponse: (res: { data: OnlineOrderSummary }) => res.data,
      providesTags: ['OnlineOrders'],
    }),
    updateOnlineOrderStatus: builder.mutation<{ message: string; data: OnlineOrder }, { id: string; status: OnlineOrderStatus; reason?: string }>({
      query: ({ id, ...body }) => ({ url: `/online-orders/${id}/status`, method: 'PATCH', body }),
      invalidatesTags: ['OnlineOrders', 'Medicines', 'Invoices', 'Stats', 'Customers'],
    }),
    claimOnlineOrder: builder.mutation<{ message: string; data: { reviewing: OrderClaim | null } }, { id: string; force?: boolean }>({
      query: ({ id, force }) => ({ url: `/online-orders/${id}/claim`, method: 'POST', body: { force: !!force } }),
      invalidatesTags: ['OnlineOrders'],
    }),
    releaseOnlineOrderClaim: builder.mutation<{ data: { reviewing: null } }, string>({
      query: (id) => ({ url: `/online-orders/${id}/claim`, method: 'DELETE' }),
      invalidatesTags: ['OnlineOrders'],
    }),
    updateOnlineOrderItems: builder.mutation<{ message: string; data: OnlineOrder }, { id: string; lines: BillLinePayload[]; force?: boolean }>({
      query: ({ id, ...body }) => ({ url: `/online-orders/${id}/items`, method: 'PUT', body }),
      invalidatesTags: ['OnlineOrders'],
    }),
    logOnlineOrderCall: builder.mutation<{ message: string; data: OnlineOrder }, { id: string; outcome: CallOutcome; note?: string }>({
      query: ({ id, ...body }) => ({ url: `/online-orders/${id}/call`, method: 'POST', body }),
      invalidatesTags: ['OnlineOrders', 'Medicines', 'Stats'],
    }),
    searchOrderMedicines: builder.query<OrderMedicineHit[], string>({
      query: (q) => ({ url: '/online-orders/medicine-search', params: { q } }),
      transformResponse: (res: { data: OrderMedicineHit[] }) => res.data,
      keepUnusedDataFor: 30,
    }),
    getConfirmHistory: builder.query<ConfirmHistoryResponse, { from?: string; to?: string; staffId?: string; page?: number }>({
      query: (params) => ({ url: '/online-orders/confirm-history', params }),
      providesTags: ['OnlineOrders'],
    }),
    getOnlineOrderSettings: builder.query<OnlineOrderSettings, void>({
      query: () => '/online-orders/settings',
      transformResponse: (res: { data: OnlineOrderSettings }) => res.data,
      providesTags: ['OnlineOrders'],
    }),
    updateOnlineOrderSettings: builder.mutation<{ message: string; data: OnlineOrderSettings }, Partial<OnlineOrderSettings>>({
      query: (body) => ({ url: '/online-orders/settings', method: 'PUT', body }),
      invalidatesTags: ['OnlineOrders'],
    }),
  }),
  overrideExisting: false,
});

export const {
  useGetOnlineOrdersQuery,
  useGetOnlineOrderQuery,
  useGetOnlineOrderSummaryQuery,
  useUpdateOnlineOrderStatusMutation,
  useGetOnlineOrderSettingsQuery,
  useUpdateOnlineOrderSettingsMutation,
  useGetConfirmHistoryQuery,
  useClaimOnlineOrderMutation,
  useReleaseOnlineOrderClaimMutation,
  useUpdateOnlineOrderItemsMutation,
  useLogOnlineOrderCallMutation,
  useSearchOrderMedicinesQuery,
} = onlineOrderApi;
