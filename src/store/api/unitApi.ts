import { baseApi } from './baseApi';

export interface PharmacyUnit {
  id: string;
  pharmacyId: number;
  nameEn: string;
  nameBn?: string | null;
  type: string;
  isActive: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface UnitListResponse {
  success: boolean;
  data: PharmacyUnit[];
  pagination: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
}

export interface CreateUnitPayload {
  nameEn: string;
  nameBn?: string;
  type: string;
  isActive?: boolean;
}

export const unitApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    getUnits: builder.query<
      UnitListResponse,
      { pharmacyId?: number; search?: string; type?: string; isActive?: string | boolean; page?: number; limit?: number } | void
    >({
      query: (params) => ({
        url: '/pharmacy-units',
        params: params || undefined,
      }),
      providesTags: ['Units'],
    }),

    seedDefaultUnits: builder.mutation<{ success: boolean; message: string; insertedCount: number }, void>({
      query: () => ({
        url: '/pharmacy-units/seed-defaults',
        method: 'POST',
      }),
      invalidatesTags: ['Units'],
    }),

    createUnit: builder.mutation<{ success: boolean; message: string; data: PharmacyUnit }, CreateUnitPayload>({
      query: (body) => ({
        url: '/pharmacy-units',
        method: 'POST',
        body,
      }),
      invalidatesTags: ['Units'],
    }),

    updateUnit: builder.mutation<
      { success: boolean; message: string; data: PharmacyUnit },
      { id: string; data: Partial<CreateUnitPayload> }
    >({
      query: ({ id, data }) => ({
        url: `/pharmacy-units/${id}`,
        method: 'PUT',
        body: data,
      }),
      invalidatesTags: ['Units'],
    }),

    deleteUnit: builder.mutation<{ success: boolean; message: string }, string>({
      query: (id) => ({
        url: `/pharmacy-units/${id}`,
        method: 'DELETE',
      }),
      invalidatesTags: ['Units'],
    }),
  }),
  overrideExisting: true,
});

export const {
  useGetUnitsQuery,
  useSeedDefaultUnitsMutation,
  useCreateUnitMutation,
  useUpdateUnitMutation,
  useDeleteUnitMutation,
} = unitApi;
