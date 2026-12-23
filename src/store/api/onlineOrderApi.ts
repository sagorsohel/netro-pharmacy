import { baseApi } from './baseApi';
import type { MembershipRule } from './membershipApi';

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
  maxDiscountPercent?: number | null;
  /** part of the member discount on this line */
  memberDiscount?: number;
  memberDiscountPercent?: number;
  schedule?: LineSchedule | null;
}

/** how to take the medicine: becomes a reminder in the customer's app when the order is delivered */
export interface LineSchedule {
  times: string[];
  qtyPerDose?: number | null;
  meal?: 'before' | 'after' | 'with' | 'empty' | null;
  /** taken every day without an end */
  regular?: boolean;
  days?: number | null;
}

/** points a member can use on a priced order */
export interface PointsOffer {
  balance: number;
  step: number;
  stepAmount: number;
  maxPoints: number;
  maxDiscount: number;
  willEarn: number;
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
  pieceCost?: number;
  stripCost?: number;
  available: number;
  lowStock: boolean;
  maxDiscountPercent?: number | null;
}

/** one line sent to PUT /online-orders/:id/items */
export type BillLinePayload =
  | { medicineId: string; unitType: 'piece' | 'strip'; quantity: number; costPrice?: number; schedule?: LineSchedule }
  | { custom: true; name: string; quantity: number; unitLabel?: string; unitPrice: number; costPrice?: number; schedule?: LineSchedule }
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
  memberDiscount?: string | null;
  pointsUsed?: number | null;
  pointsDiscount?: string | null;
  pointsEarned?: number | null;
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
  member?: { id: string; memberCode: string; name: string; phone: string; isMember?: boolean; pointsBalance?: number } | null;
  membership?: { isMember: boolean; rule: MembershipRule | null; offer: PointsOffer | null };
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
  /** delivery rider + OTP + profit + cash handover */
  riderId?: string | null;
  riderName?: string | null;
  riderPhone?: string | null;
  riderAssignedAt?: string | null;
  riderAssignedByName?: string | null;
  riderAcceptedAt?: string | null;
  pickedUpAt?: string | null;
  hasDeliveryOtp?: boolean;
  otpLocked?: boolean;
  deliveredAt?: string | null;
  completedById?: string | null;
  completedByName?: string | null;
  completedByType?: string | null;
  completedBy?: { id?: string | null; name?: string | null; type?: string | null; withOtp?: boolean } | null;
  deliveredWithOtp?: boolean;
  costTotal?: string | number | null;
  profit?: string | number | null;
  cashAmount?: string | number | null;
  cashStatus?: 'with_rider' | 'submitted' | 'received' | null;
  cashHandoverId?: string | null;
}

export interface DeliveryRider {
  id: string;
  pharmacyId: number;
  name: string;
  phone: string;
  isActive: boolean;
  lastLoginAt?: string | null;
  createdByName?: string | null;
  createdAt?: string | null;
  cashWithRider?: number;
  cashSubmitted?: number;
  activeOrders?: number;
}

export interface OrderHistorySummary {
  orders: number;
  sales: number;
  medicineSales: number;
  deliveryCharges: number;
  cost: number;
  profit: number;
  costUnknownOrders: number;
  salesWithoutCost: number;
  loss: number;
  lossOrders: number;
  cashWithRiders: number;
  cashReceived: number;
  deliveredWithCode: number;
  cancelled: { orders: number; amount: number };
}

export interface OrderHistoryResponse {
  success: boolean;
  data: OnlineOrder[];
  summary: OrderHistorySummary;
  byRider: { riderId: string; riderName: string; orders: number; amount: number; deliveryCharges: number }[];
  byCompletedBy: { id: string | null; name: string; type: string; orders: number }[];
  pagination: { total: number; page: number; limit: number; totalPages: number };
}

export interface CashHandover {
  id: string;
  pharmacyId: number;
  riderId: string;
  riderName: string;
  orderIds: string[];
  orderCount: number;
  expectedAmount: number;
  receivedAmount: number | null;
  shortBy: number | null;
  status: 'pending' | 'approved' | 'rejected';
  riderNote?: string | null;
  submittedAt: string;
  approvedById?: string | null;
  approvedByName?: string | null;
  approvedAt?: string | null;
  adminNote?: string | null;
  orders?: { id: string; orderNo: string; customerName: string; total: string; cashAmount: string; deliveredAt: string }[];
}

export interface CashHandoversResponse {
  success: boolean;
  data: CashHandover[];
  riders: { riderId: string; riderName: string; withRider: number; submitted: number; orders: number }[];
  pendingCount: number;
  pagination: { total: number; page: number; limit: number; totalPages: number };
}

export interface DeliveryPricingSettings {
  pharmacyId: number;
  name: string;
  address?: string | null;
  deliveryEnabled: boolean;
  mode: 'flat' | 'per_km';
  flatCharge: number;
  baseCharge: number;
  baseKm: number;
  perKmRate: number;
  minCharge: number;
  maxKm: number | null;
  roadFactor: number;
  latitude: number | null;
  longitude: number | null;
  examples?: { km: number; charge: number }[];
  mapsProvider?: 'google' | 'openstreetmap';
}

export type DeliveryPricingPayload = Partial<
  Pick<DeliveryPricingSettings, 'mode' | 'flatCharge' | 'baseCharge' | 'baseKm' | 'perKmRate' | 'minCharge' | 'maxKm' | 'roadFactor' | 'latitude' | 'longitude'>
>;

export interface OnlineOrderSettings {
  pharmacyId: number;
  name: string;
  isMainBranch: boolean;
  onlineOrdersEnabled: boolean;
  deliveryEnabled: boolean;
  pickupEnabled: boolean;
  deliveryCharge: number;
  /** delivery pricing (editable by owner / manager or hospital admin) */
  deliveryPricing?: DeliveryPricingSettings;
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
    updateOnlineOrderStatus: builder.mutation<{ message: string; data: OnlineOrder }, { id: string; status: OnlineOrderStatus; reason?: string; usePoints?: number }>({
      query: ({ id, ...body }) => ({ url: `/online-orders/${id}/status`, method: 'PATCH', body }),
      invalidatesTags: ['OnlineOrders', 'Medicines', 'Invoices', 'Stats', 'Customers', 'Membership', 'Reminders'],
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
    logOnlineOrderCall: builder.mutation<{ message: string; data: OnlineOrder }, { id: string; outcome: CallOutcome; note?: string; usePoints?: number }>({
      query: ({ id, ...body }) => ({ url: `/online-orders/${id}/call`, method: 'POST', body }),
      invalidatesTags: ['OnlineOrders', 'Medicines', 'Stats', 'Membership'],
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
    getDeliverySettings: builder.query<DeliveryPricingSettings, void>({
      query: () => '/online-orders/delivery-settings',
      transformResponse: (res: { data: DeliveryPricingSettings }) => res.data,
      providesTags: ['OnlineOrders'],
    }),
    updateDeliverySettings: builder.mutation<{ message: string; data: DeliveryPricingSettings }, DeliveryPricingPayload>({
      query: (body) => ({ url: '/online-orders/delivery-settings', method: 'PUT', body }),
      invalidatesTags: ['OnlineOrders'],
    }),
    // ---- riders ----
    getRiders: builder.query<DeliveryRider[], { active?: boolean } | void>({
      query: (params) => ({ url: '/online-orders/riders', params: params?.active ? { active: 1 } : undefined }),
      transformResponse: (res: { data: DeliveryRider[] }) => res.data,
      providesTags: ['OnlineOrders'],
    }),
    createRider: builder.mutation<{ message: string; data: DeliveryRider }, { name: string; phone: string; password: string }>({
      query: (body) => ({ url: '/online-orders/riders', method: 'POST', body }),
      invalidatesTags: ['OnlineOrders'],
    }),
    updateRider: builder.mutation<{ message: string; data: DeliveryRider }, { riderId: string; name?: string; phone?: string; isActive?: boolean }>({
      query: ({ riderId, ...body }) => ({ url: `/online-orders/riders/${riderId}`, method: 'PATCH', body }),
      invalidatesTags: ['OnlineOrders'],
    }),
    resetRiderPassword: builder.mutation<{ message: string }, { riderId: string; password: string }>({
      query: ({ riderId, password }) => ({ url: `/online-orders/riders/${riderId}/reset-password`, method: 'POST', body: { password } }),
    }),
    assignOrderRider: builder.mutation<{ message: string; data: OnlineOrder }, { id: string; riderId: string | null }>({
      query: ({ id, riderId }) => ({ url: `/online-orders/${id}/rider`, method: 'PUT', body: { riderId } }),
      invalidatesTags: ['OnlineOrders'],
    }),
    // ---- online order history & profit ----
    getOrderHistory: builder.query<
      OrderHistoryResponse,
      { from?: string; to?: string; status?: 'completed' | 'cancelled' | 'all'; riderId?: string; search?: string; page?: number; limit?: number }
    >({
      query: (params) => ({ url: '/online-orders/history', params }),
      providesTags: ['OnlineOrders'],
    }),
    // ---- rider cash handovers ----
    getCashHandovers: builder.query<CashHandoversResponse, { status?: 'pending' | 'approved' | 'rejected' | 'all'; riderId?: string; page?: number }>({
      query: (params) => ({ url: '/online-orders/cash-handovers', params }),
      providesTags: ['OnlineOrders'],
    }),
    getCashHandover: builder.query<CashHandover, string>({
      query: (id) => `/online-orders/cash-handovers/${id}`,
      transformResponse: (res: { data: CashHandover }) => res.data,
      providesTags: ['OnlineOrders'],
    }),
    approveCashHandover: builder.mutation<{ message: string; data: CashHandover }, { handoverId: string; receivedAmount?: number; note?: string }>({
      query: ({ handoverId, ...body }) => ({ url: `/online-orders/cash-handovers/${handoverId}/approve`, method: 'POST', body }),
      invalidatesTags: ['OnlineOrders'],
    }),
    rejectCashHandover: builder.mutation<{ message: string; data: CashHandover }, { handoverId: string; note: string }>({
      query: ({ handoverId, note }) => ({ url: `/online-orders/cash-handovers/${handoverId}/reject`, method: 'POST', body: { note } }),
      invalidatesTags: ['OnlineOrders'],
    }),
    collectRiderCash: builder.mutation<{ message: string; data: CashHandover }, { riderId: string; receivedAmount?: number; note?: string }>({
      query: (body) => ({ url: '/online-orders/cash-handovers/collect', method: 'POST', body }),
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
  useGetDeliverySettingsQuery,
  useUpdateDeliverySettingsMutation,
  useGetConfirmHistoryQuery,
  useClaimOnlineOrderMutation,
  useReleaseOnlineOrderClaimMutation,
  useUpdateOnlineOrderItemsMutation,
  useLogOnlineOrderCallMutation,
  useSearchOrderMedicinesQuery,
  useGetRidersQuery,
  useCreateRiderMutation,
  useUpdateRiderMutation,
  useResetRiderPasswordMutation,
  useAssignOrderRiderMutation,
  useGetOrderHistoryQuery,
  useGetCashHandoversQuery,
  useGetCashHandoverQuery,
  useApproveCashHandoverMutation,
  useRejectCashHandoverMutation,
  useCollectRiderCashMutation,
} = onlineOrderApi;
