import { baseApi } from './baseApi';

export interface PharmacyCategory {
  id: string;
  pharmacyId: number;
  name: string;
  description?: string | null;
  isActive: boolean;
  createdAt?: string;
}

export interface PharmacyGeneric {
  id: string;
  pharmacyId: number;
  name: string;
  therapeuticClass?: string | null;
  isActive: boolean;
  createdAt?: string;
}

export interface PharmacyRack {
  id: string;
  pharmacyId: number;
  name: string;
  zone?: string | null;
  description?: string | null;
  isActive: boolean;
  createdAt?: string;
}

export interface PharmacyDosageRule {
  id: string;
  pharmacyId: number;
  name: string; // e.g. "1+0+1"
  instruction?: string | null; // e.g. "After meal"
  isActive: boolean;
  createdAt?: string;
}

export interface PaginatedCatalogResponse<T> {
  success: boolean;
  data: T[];
  pagination: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
}

export interface CatalogQueryParams {
  pharmacyId?: number;
  search?: string;
  isActive?: string | boolean;
  page?: number;
  limit?: number;
}

export const productCatalogApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    // Categories / Dosage Forms
    getCategories: builder.query<PaginatedCatalogResponse<PharmacyCategory>, CatalogQueryParams | void>({
      query: (params) => ({ url: '/pharmacy-categories', params: params || undefined }),
      providesTags: ['Categories'],
    }),
    seedDefaultCategories: builder.mutation<{ success: boolean; message: string }, void>({
      query: () => ({ url: '/pharmacy-categories/seed-defaults', method: 'POST' }),
      invalidatesTags: ['Categories'],
    }),
    createCategory: builder.mutation<
      { success: boolean; message: string; data: PharmacyCategory },
      { name: string; description?: string; isActive?: boolean }
    >({
      query: (body) => ({ url: '/pharmacy-categories', method: 'POST', body }),
      invalidatesTags: ['Categories'],
    }),
    updateCategory: builder.mutation<
      { success: boolean; message: string; data: PharmacyCategory },
      { id: string; data: { name?: string; description?: string; isActive?: boolean } }
    >({
      query: ({ id, data }) => ({ url: `/pharmacy-categories/${id}`, method: 'PUT', body: data }),
      invalidatesTags: ['Categories'],
    }),
    deleteCategory: builder.mutation<{ success: boolean; message: string }, string>({
      query: (id) => ({ url: `/pharmacy-categories/${id}`, method: 'DELETE' }),
      invalidatesTags: ['Categories'],
    }),

    // Generic Names / Formulas
    getGenerics: builder.query<PaginatedCatalogResponse<PharmacyGeneric>, CatalogQueryParams | void>({
      query: (params) => ({ url: '/pharmacy-generics', params: params || undefined }),
      providesTags: ['Generics'],
    }),
    seedDefaultGenerics: builder.mutation<{ success: boolean; message: string }, void>({
      query: () => ({ url: '/pharmacy-generics/seed-defaults', method: 'POST' }),
      invalidatesTags: ['Generics'],
    }),
    createGeneric: builder.mutation<
      { success: boolean; message: string; data: PharmacyGeneric },
      { name: string; therapeuticClass?: string; isActive?: boolean }
    >({
      query: (body) => ({ url: '/pharmacy-generics', method: 'POST', body }),
      invalidatesTags: ['Generics'],
    }),
    updateGeneric: builder.mutation<
      { success: boolean; message: string; data: PharmacyGeneric },
      { id: string; data: { name?: string; therapeuticClass?: string; isActive?: boolean } }
    >({
      query: ({ id, data }) => ({ url: `/pharmacy-generics/${id}`, method: 'PUT', body: data }),
      invalidatesTags: ['Generics'],
    }),
    deleteGeneric: builder.mutation<{ success: boolean; message: string }, string>({
      query: (id) => ({ url: `/pharmacy-generics/${id}`, method: 'DELETE' }),
      invalidatesTags: ['Generics'],
    }),

    // Rack / Shelf Locations
    getRacks: builder.query<PaginatedCatalogResponse<PharmacyRack>, CatalogQueryParams | void>({
      query: (params) => ({ url: '/pharmacy-racks', params: params || undefined }),
      providesTags: ['Racks'],
    }),
    seedDefaultRacks: builder.mutation<{ success: boolean; message: string }, void>({
      query: () => ({ url: '/pharmacy-racks/seed-defaults', method: 'POST' }),
      invalidatesTags: ['Racks'],
    }),
    createRack: builder.mutation<
      { success: boolean; message: string; data: PharmacyRack },
      { name: string; zone?: string; description?: string; isActive?: boolean }
    >({
      query: (body) => ({ url: '/pharmacy-racks', method: 'POST', body }),
      invalidatesTags: ['Racks'],
    }),
    updateRack: builder.mutation<
      { success: boolean; message: string; data: PharmacyRack },
      { id: string; data: { name?: string; zone?: string; description?: string; isActive?: boolean } }
    >({
      query: ({ id, data }) => ({ url: `/pharmacy-racks/${id}`, method: 'PUT', body: data }),
      invalidatesTags: ['Racks'],
    }),
    deleteRack: builder.mutation<{ success: boolean; message: string }, string>({
      query: (id) => ({ url: `/pharmacy-racks/${id}`, method: 'DELETE' }),
      invalidatesTags: ['Racks'],
    }),

    // Dosage Rules ("medicine khawar niyom")
    getDosageRules: builder.query<PaginatedCatalogResponse<PharmacyDosageRule>, CatalogQueryParams | void>({
      query: (params) => ({ url: '/pharmacy-dosage-rules', params: params || undefined }),
      providesTags: ['DosageRules'],
    }),
    seedDefaultDosageRules: builder.mutation<{ success: boolean; message: string }, void>({
      query: () => ({ url: '/pharmacy-dosage-rules/seed-defaults', method: 'POST' }),
      invalidatesTags: ['DosageRules'],
    }),
    createDosageRule: builder.mutation<
      { success: boolean; message: string; data: PharmacyDosageRule },
      { name: string; instruction?: string; isActive?: boolean }
    >({
      query: (body) => ({ url: '/pharmacy-dosage-rules', method: 'POST', body }),
      invalidatesTags: ['DosageRules'],
    }),
    updateDosageRule: builder.mutation<
      { success: boolean; message: string; data: PharmacyDosageRule },
      { id: string; data: { name?: string; instruction?: string; isActive?: boolean } }
    >({
      query: ({ id, data }) => ({ url: `/pharmacy-dosage-rules/${id}`, method: 'PUT', body: data }),
      invalidatesTags: ['DosageRules'],
    }),
    deleteDosageRule: builder.mutation<{ success: boolean; message: string }, string>({
      query: (id) => ({ url: `/pharmacy-dosage-rules/${id}`, method: 'DELETE' }),
      invalidatesTags: ['DosageRules'],
    }),
  }),
  overrideExisting: true,
});

export const {
  useGetCategoriesQuery,
  useSeedDefaultCategoriesMutation,
  useCreateCategoryMutation,
  useUpdateCategoryMutation,
  useDeleteCategoryMutation,
  useGetGenericsQuery,
  useSeedDefaultGenericsMutation,
  useCreateGenericMutation,
  useUpdateGenericMutation,
  useDeleteGenericMutation,
  useGetRacksQuery,
  useSeedDefaultRacksMutation,
  useCreateRackMutation,
  useUpdateRackMutation,
  useDeleteRackMutation,
  useGetDosageRulesQuery,
  useSeedDefaultDosageRulesMutation,
  useCreateDosageRuleMutation,
  useUpdateDosageRuleMutation,
  useDeleteDosageRuleMutation,
} = productCatalogApi;
