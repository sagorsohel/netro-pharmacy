import { baseApi } from './baseApi';

export interface ProfitLossRow {
  date: string; // YYYY-MM-DD (day) or YYYY-MM (month), in the user's local time
  invoices: number;
  gross: number;
  discount: number;
  revenue: number;
  cost: number;
  grossProfit: number; // sales − medicine cost
  expenses: number;
  profit: number; // net = grossProfit − expenses
  margin: number;
  items: ProfitLossProduct[];
  sellers: SellerTotal[];
  expenseList: { id: string; date: string; category: string; title: string; amount: number; documents: { url: string; name: string }[] }[];
}

export interface SellerTotal {
  sellerId: string | null;
  name: string;
  invoices: number;
  revenue: number;
  cost: number;
  profit: number;
}

export interface ProfitLossProduct {
  medicineId: string | null;
  name: string;
  generic: string | null;
  unit: string;
  pieces: number;
  buyPrice: number; // avg per piece
  sellPrice: number; // avg per piece, after discounts
  revenue: number;
  cost: number;
  profit: number;
  estimated: boolean;
}

export interface ProfitLossReport {
  groupBy: 'day' | 'month';
  summary: {
    invoices: number;
    gross: number;
    discount: number;
    revenue: number;
    /** customer-app sales / counter sales / delivery charges inside revenue */
    appRevenue?: number;
    appInvoices?: number;
    counterRevenue?: number;
    deliveryIncome?: number;
    cost: number;
    grossProfit: number;
    expenses: number;
    expenseCount: number;
    expenseByCategory: { category: string; total: number }[];
    profit: number;
    margin: number;
    piecesSold: number;
    profitPeriods: number;
    lossPeriods: number;
    bestPeriod: { date: string; profit: number } | null;
    worstPeriod: { date: string; profit: number } | null;
    estimatedLines: number;
    unknownCostLines?: number;
    totalLines: number;
  };
  history: ProfitLossRow[];
  products: ProfitLossProduct[];
  sellers: SellerTotal[];
  topProducts: ProfitLossProduct[];
  lossProducts: ProfitLossProduct[];
}

export interface ProfitLossParams {
  from?: string; // ISO, local midnight
  to?: string; // ISO, exclusive
  groupBy?: 'day' | 'month';
  tzOffset?: number;
}

export interface PharmacyOverview {
  totals: {
    sales: number;
    salesBeforeDiscount: number;
    discount: number;
    invoices: number;
    piecesSold: number;
    cost: number;
    grossProfit: number;
    expenses: number;
    expenseCount: number;
    netProfit: number;
    margin: number;
    customerDue: number;
    unknownCostLines: number;
    cashIn: number;
    cashOut: number;
    cashBalance: number;
    purchases: number;
    purchaseEntries: number;
    paidToSuppliers: number;
    supplierDue: number;
  };
  today: {
    sales: number;
    invoices: number;
    grossProfit: number;
    counterSales?: number;
    counterInvoices?: number;
    appSales?: number;
    appInvoices?: number;
  };
  /** counter (POS) vs customer-app sales, all time */
  channels?: {
    counter: { sales: number; invoices: number };
    app: { sales: number; invoices: number; deliveryIncome: number };
  };
  stock: {
    medicines: number;
    pieces: number;
    valueAtCost: number;
    valueAtSale: number;
    lowStock: number;
    outOfStock: number;
    expiringSoon: number;
    expired: number;
  };
  counts: { suppliers: number; staff: number; customers: number };
  trend: { month: string; invoices: number; revenue: number; cost: number; expenses: number; profit: number }[];
  daily: { date: string; invoices: number; revenue: number; grossProfit: number }[];
  paymentMethods: { method: string; invoices: number; total: number }[];
  expenseByCategory: { category: string; total: number }[];
  stockByCategory: { category: string; medicines: number; value: number }[];
  missingCostMedicines: { medicineId: string | null; name: string; lines: number }[];
  sellers: SellerTotal[];
  topMedicines: { medicineId: string | null; name: string; pieces: number; revenue: number; cost: number; profit: number }[];
  recentSales: { id: string; invoiceNo: string; customerName: string; grandTotal: number; status: string; sellerName: string | null; createdAt: string }[];
  recentPurchases: {
    id: string;
    medicineId: string | null;
    medicineName: string;
    purchaseDate: string;
    totalAmount: number;
    dueAmount: number;
    createdByName: string | null;
    supplierId: string;
    supplierName: string | null;
  }[];
}

/** one staff member, one day (Dhaka) */
export type HandoverStatus = 'pending' | 'partial' | 'received' | 'nothing';
export interface StaffSalesRow {
  date: string;
  sellerId: string;
  sellerName: string;
  sellerRole: string | null;
  invoices: number;
  appOrders: number;
  sales: number;
  discount: number;
  paid: number;
  due: number;
  cashSales: number;
  dueCollected: number;
  methods: { method: string; amount: number }[];
  /** cash sales + cash due collected = what the staff should give the owner */
  cashToHandOver: number;
  received: number | null;
  short: number;
  extra: number;
  status: HandoverStatus;
  handover: { note: string | null; receivedByName: string | null; receivedAt: string | null; updatedAt: string | null } | null;
}
export interface StaffSalesReport {
  from: string;
  to: string;
  today: string;
  canUpdate: boolean;
  seesAll: boolean;
  rows: StaffSalesRow[];
  staffTotals: {
    sellerId: string;
    sellerName: string;
    sellerRole: string | null;
    days: number;
    invoices: number;
    sales: number;
    cashToHandOver: number;
    received: number;
    short: number;
    pendingDays: number;
  }[];
  totals: { invoices: number; sales: number; paid: number; due: number; dueCollected: number; cashToHandOver: number; received: number; short: number; pendingDays: number };
  staff: { id: string; name: string; role: string; isActive: boolean }[];
}
export interface HandoverInput {
  sellerId: string;
  date: string;
  amount?: number;
  expectedAmount?: number;
  note?: string;
  /** false = mark as not given yet */
  received?: boolean;
}

export const reportApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    getOverview: builder.query<{ success: boolean; data: PharmacyOverview }, void>({
      query: () => ({ url: '/pharmacy-reports/overview', params: { tzOffset: new Date().getTimezoneOffset() } }),
      providesTags: ['Invoices', 'Medicines', 'Expenses', 'Purchases', 'Suppliers', 'Staff', 'Customers'],
    }),
    getProfitLoss: builder.query<{ success: boolean; data: ProfitLossReport }, ProfitLossParams>({
      query: (params) => ({
        url: '/pharmacy-reports/profit-loss',
        params: Object.fromEntries(Object.entries(params).filter(([, v]) => v !== undefined && v !== '')),
      }),
      providesTags: ['Invoices', 'Medicines', 'Expenses'],
    }),
    // staff daily sales + cash given to the owner
    getStaffSales: builder.query<StaffSalesReport, { from?: string; to?: string; sellerId?: string; status?: string }>({
      query: (params) => ({
        url: '/pharmacy-reports/staff-sales',
        params: Object.fromEntries(Object.entries(params).filter(([, v]) => v !== undefined && v !== '' && v !== 'all')),
      }),
      transformResponse: (res: { data: StaffSalesReport }) => res.data,
      providesTags: ['StaffSales', 'Invoices', 'Customers'],
    }),
    saveStaffHandover: builder.mutation<{ message: string }, HandoverInput>({
      query: (body) => ({ url: '/pharmacy-reports/staff-sales/handover', method: 'PUT', body }),
      invalidatesTags: ['StaffSales'],
    }),
  }),
  overrideExisting: false,
});

export const { useGetProfitLossQuery, useGetOverviewQuery, useGetStaffSalesQuery, useSaveStaffHandoverMutation } = reportApi;
