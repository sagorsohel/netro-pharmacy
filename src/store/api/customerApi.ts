import { baseApi } from './baseApi';

export interface PharmacyCustomer {
  id: string;
  pharmacyId: number;
  customerCode?: string;
  name: string;
  phone: string;
  email?: string | null;
  age?: number | null;
  gender?: string;
  bloodGroup?: string | null;
  address?: string | null;
  refDoctor?: string | null;
  totalOrders: number;
  totalSpent: string;
  /** can log in to the Netro Pharmacy app */
  appMember?: boolean;
  memberSince?: string | null;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
  // from their invoices (list endpoint)
  invoices?: number;
  bought?: number;
  paid?: number;
  due?: number;
  lastPurchaseAt?: string | null;
}

export interface CustomerSaleItem {
  medicineId: string | null;
  name: string;
  generic: string | null;
  unitType: string;
  quantity: number;
  unitPrice: number;
  totalPrice: number;
}

export interface CustomerSale {
  id: string;
  invoiceNo: string;
  createdAt: string;
  total: number;
  discount: number;
  paidAtCounter: number;
  dueTaken: number;
  paid: number;
  due: number;
  dueRecorded: boolean;
  status: string;
  paymentMethod: string | null;
  sellerName: string | null;
  items: CustomerSaleItem[];
}

export interface CustomerPayment {
  id: string;
  receiptNo: string;
  paymentDate: string;
  amount: string | number;
  paymentMethod: string | null;
  note: string | null;
  allocations: { invoiceId: string; invoiceNo: string; amount: number; dueBefore?: number; dueAfter?: number }[];
  createdByName: string | null;
  createdAt: string;
}

export type CustomerTimelineEvent =
  | {
      type: 'SALE';
      date: string;
      invoiceId: string;
      invoiceNo: string;
      total: number;
      paid: number;
      dueAdded: number;
      itemsCount: number;
      sellerName: string | null;
      balance: number;
    }
  | {
      type: 'PAYMENT';
      date: string;
      paymentDate: string;
      receiptNo: string;
      amount: number;
      paymentMethod: string | null;
      note: string | null;
      allocations: { invoiceId: string; invoiceNo: string; amount: number }[];
      createdByName: string | null;
      balance: number;
    };

export interface CustomerHistory {
  customer: PharmacyCustomer;
  summary: {
    invoices: number;
    bought: number;
    paid: number;
    due: number;
    dueTakenTotal: number;
    settledTotal: number;
    payments: number;
    firstPurchaseAt: string | null;
    lastPurchaseAt: string | null;
    unrecordedDueInvoices: number;
  };
  sales: CustomerSale[];
  payments: CustomerPayment[];
  timeline: CustomerTimelineEvent[];
  favourites: { medicineId: string | null; name: string; times: number; amount: number }[];
}

export interface SettleDuePayload {
  amount: number;
  paymentMethod?: string;
  note?: string;
  paymentDate?: string;
  invoiceId?: string;
}

export interface CustomerListResponse {
  success: boolean;
  data: PharmacyCustomer[];
  pagination: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
  summary?: { customers: number; withDue: number; totalDue: number; totalBought: number };
}

export interface CreateCustomerPayload {
  name: string;
  phone: string;
  email?: string;
  age?: number | string;
  gender?: string;
  bloodGroup?: string;
  address?: string;
  refDoctor?: string;
}

/** App membership of a customer */
export interface MembershipInfo {
  customerId: string;
  /** member: gets the discount and points */
  appMember: boolean;
  /** has an app account (a member always has one; others made it themselves) */
  hasAccount: boolean;
  accountId: string | null;
  points: number;
  pointsWorth: number;
  photoUrl: string | null;
  age: number | null;
  bloodGroup: string | null;
  address: string | null;
  memberCode: string | null;
  passwordSet: boolean;
  memberSince: string | null;
  lastLoginAt: string | null;
}

/** medicine reminder ("ওষুধ খাওয়ার সময়") — set by the main branch, rings in the customer's app */
export type ReminderMeal = 'before' | 'after' | 'with' | 'empty';
export interface MedicineReminder {
  id: string;
  medicineId?: string | null;
  medicineName: string;
  generic?: string | null;
  dose?: string | null;
  times: string[];
  meal?: ReminderMeal | null;
  mealLabel?: string | null;
  mealLabelBn?: string | null;
  note?: string | null;
  startDate: string;
  endDate?: string | null;
  days?: number | null;
  isActive: boolean;
  state: 'running' | 'upcoming' | 'finished' | 'paused';
  /** pharmacy = set here, order = made from a delivered order, customer = added in the app */
  source?: string;
  qtyPerDose?: number | null;
  /** pieces left at home (null = not counted) */
  stock?: { left: number; runsOutOn: string | null; daysLeft: number | null; enough: boolean } | null;
  createdByName?: string | null;
  updatedAt?: string;
}
export interface RemindersInfo {
  hasApp: boolean;
  phoneSynced: boolean;
  reminders: MedicineReminder[];
}
export interface ReminderInput {
  medicineId?: string | null;
  medicineName?: string;
  generic?: string | null;
  dose?: string | null;
  times?: string[];
  meal?: ReminderMeal | null;
  note?: string | null;
  startDate?: string;
  endDate?: string | null;
  days?: number | null;
  isActive?: boolean;
  qtyPerDose?: number | null;
  stockQty?: number | null;
}

export const customerApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    getPharmacyCustomers: builder.query<
      CustomerListResponse,
      { search?: string; isActive?: boolean; page?: number; limit?: number; hasDue?: boolean; sort?: 'due' | 'bought' | 'recent' | 'name' | 'newest' } | void
    >({
      query: (params) => ({
        url: '/pharmacy-customers',
        params: params || undefined,
      }),
      providesTags: ['Customers', 'Invoices'],
    }),

    getCustomerHistory: builder.query<{ success: boolean; data: CustomerHistory }, string>({
      query: (id) => `/pharmacy-customers/${id}/history`,
      providesTags: ['Customers', 'Invoices'],
    }),

    settleCustomerDue: builder.mutation<
      { success: boolean; message: string; data: { payment: CustomerPayment; dueLeft: number } },
      { id: string; data: SettleDuePayload }
    >({
      query: ({ id, data }) => ({ url: `/pharmacy-customers/${id}/payments`, method: 'POST', body: data }),
      invalidatesTags: ['Customers', 'Invoices', 'Stats'],
    }),

    getPharmacyCustomerById: builder.query<{ success: boolean; data: PharmacyCustomer }, string>({
      query: (id) => `/pharmacy-customers/${id}`,
      providesTags: ['Customers'],
    }),

    createPharmacyCustomer: builder.mutation<
      { success: boolean; message: string; data: PharmacyCustomer },
      CreateCustomerPayload
    >({
      query: (body) => ({
        url: '/pharmacy-customers',
        method: 'POST',
        body,
      }),
      invalidatesTags: ['Customers'],
    }),

    // ---- app membership (customer can log in to the Netro Pharmacy app)
    getCustomerReminders: builder.query<RemindersInfo, string>({
      query: (id) => `/pharmacy-customers/${id}/reminders`,
      transformResponse: (res: { data: RemindersInfo }) => res.data,
      providesTags: (_r, _e, id) => [{ type: 'Reminders', id }],
    }),
    addCustomerReminder: builder.mutation<{ message: string; data: MedicineReminder }, { customerId: string; body: ReminderInput }>({
      query: ({ customerId, body }) => ({ url: `/pharmacy-customers/${customerId}/reminders`, method: 'POST', body }),
      invalidatesTags: (_r, _e, a) => [{ type: 'Reminders', id: a.customerId }],
    }),
    updateCustomerReminder: builder.mutation<{ message: string; data: MedicineReminder }, { customerId: string; reminderId: string; body: ReminderInput }>({
      query: ({ customerId, reminderId, body }) => ({ url: `/pharmacy-customers/${customerId}/reminders/${reminderId}`, method: 'PUT', body }),
      invalidatesTags: (_r, _e, a) => [{ type: 'Reminders', id: a.customerId }],
    }),
    deleteCustomerReminder: builder.mutation<{ message: string }, { customerId: string; reminderId: string }>({
      query: ({ customerId, reminderId }) => ({ url: `/pharmacy-customers/${customerId}/reminders/${reminderId}`, method: 'DELETE' }),
      invalidatesTags: (_r, _e, a) => [{ type: 'Reminders', id: a.customerId }],
    }),
    getMembership: builder.query<{ data: MembershipInfo }, string>({
      query: (id) => `/pharmacy-customers/${id}/membership`,
      providesTags: ['Membership'],
    }),
    giveMembership: builder.mutation<{ message: string; data: MembershipInfo }, string>({
      query: (id) => ({ url: `/pharmacy-customers/${id}/membership`, method: 'POST' }),
      invalidatesTags: ['Membership', 'Customers'],
    }),
    removeMembership: builder.mutation<{ message: string; data: MembershipInfo }, string>({
      query: (id) => ({ url: `/pharmacy-customers/${id}/membership`, method: 'DELETE' }),
      invalidatesTags: ['Membership', 'Customers'],
    }),
    resetMemberPassword: builder.mutation<{ message: string; data: MembershipInfo }, string>({
      query: (id) => ({ url: `/pharmacy-customers/${id}/membership/reset-password`, method: 'POST' }),
      invalidatesTags: ['Membership'],
    }),

    updatePharmacyCustomer: builder.mutation<
      { success: boolean; message: string; data: PharmacyCustomer },
      { id: string; data: Partial<CreateCustomerPayload> & { isActive?: boolean } }
    >({
      query: ({ id, data }) => ({
        url: `/pharmacy-customers/${id}`,
        method: 'PUT',
        body: data,
      }),
      invalidatesTags: ['Customers'],
    }),
  }),
});

export const {
  useGetPharmacyCustomersQuery,
  useGetPharmacyCustomerByIdQuery,
  useCreatePharmacyCustomerMutation,
  useUpdatePharmacyCustomerMutation,
  useGetCustomerHistoryQuery,
  useSettleCustomerDueMutation,
  useGetMembershipQuery,
  useGetCustomerRemindersQuery,
  useAddCustomerReminderMutation,
  useUpdateCustomerReminderMutation,
  useDeleteCustomerReminderMutation,
  useGiveMembershipMutation,
  useRemoveMembershipMutation,
  useResetMemberPasswordMutation,
} = customerApi;

