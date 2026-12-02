import { baseApi } from './baseApi';

export interface PharmacySupplier {
  id: string;
  pharmacyId: number;
  companyName: string;
  contactPerson?: string | null;
  phone: string;
  address?: string | null;
  isActive: boolean;
  createdAt?: string;
  updatedAt?: string;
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
  }),
  overrideExisting: true,
});

export const {
  useGetSuppliersQuery,
  useGetSupplierByIdQuery,
  useCreateSupplierMutation,
  useUpdateSupplierMutation,
  useDeleteSupplierMutation,
} = supplierApi;
