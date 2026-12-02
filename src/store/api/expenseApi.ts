import { baseApi } from './baseApi';
import type { UploadedFile } from './uploadApi';

export interface PharmacyExpense {
  id: string;
  pharmacyId: number;
  expenseDate: string; // YYYY-MM-DD
  category: string;
  title: string;
  amount: string | number;
  paymentMethod: string | null;
  note: string | null;
  documents: UploadedFile[] | null;
  createdBy: string | null;
  createdAt?: string;
  updatedAt?: string;
}

export interface ExpenseListParams {
  fromDate?: string;
  toDate?: string;
  category?: string;
  search?: string;
  page?: number;
  limit?: number;
}

export interface ExpenseListResponse {
  success: boolean;
  data: PharmacyExpense[];
  pagination: { total: number; page: number; limit: number; totalPages: number };
  summary: { count: number; total: number; byCategory: { category: string; count: number; total: number }[] };
  categories: string[];
}

export interface ExpensePayload {
  expenseDate: string;
  category: string;
  title: string;
  amount: number;
  paymentMethod?: string;
  note?: string;
  documents?: UploadedFile[];
}

export const expenseApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    getExpenses: builder.query<ExpenseListResponse, ExpenseListParams | void>({
      query: (params) => ({
        url: '/pharmacy-expenses',
        params: Object.fromEntries(Object.entries(params || {}).filter(([, v]) => v !== undefined && v !== '')),
      }),
      providesTags: ['Expenses'],
    }),
    createExpense: builder.mutation<{ success: boolean; message: string; data: PharmacyExpense }, ExpensePayload>({
      query: (body) => ({ url: '/pharmacy-expenses', method: 'POST', body }),
      invalidatesTags: ['Expenses'],
    }),
    updateExpense: builder.mutation<{ success: boolean; message: string; data: PharmacyExpense }, { id: string; data: Partial<ExpensePayload> }>({
      query: ({ id, data }) => ({ url: `/pharmacy-expenses/${id}`, method: 'PUT', body: data }),
      invalidatesTags: ['Expenses'],
    }),
    deleteExpense: builder.mutation<{ success: boolean; message: string }, string>({
      query: (id) => ({ url: `/pharmacy-expenses/${id}`, method: 'DELETE' }),
      invalidatesTags: ['Expenses'],
    }),
  }),
  overrideExisting: false,
});

export const { useGetExpensesQuery, useCreateExpenseMutation, useUpdateExpenseMutation, useDeleteExpenseMutation } = expenseApi;
