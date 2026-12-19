import { baseApi } from './baseApi';

/** Orders placed in the Netro Pharmacy customer app. They go to the main branch. */
export type OnlineOrderStatus = 'pending' | 'confirmed' | 'packed' | 'out_for_delivery' | 'ready_for_pickup' | 'completed' | 'cancelled';

export interface OnlineOrderItem {
  medicineId: string;
  name: string;
  generic?: string;
  category?: string;
  unitType: 'piece' | 'strip';
  quantity: number;
  unitPrice: number;
  totalPrice: number;
  piecePerPacket?: number;
  piecesDeducted?: number;
}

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
} = onlineOrderApi;
