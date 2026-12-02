import { baseApi } from './baseApi';

export interface PharmacySeller {
  id: string;
  name: string;
  role: string;
  phone: string;
}

/** Active staff of this pharmacy — anyone can be picked as the seller at the POS */
export const sellerApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    getSellers: builder.query<{ success: boolean; data: PharmacySeller[] }, void>({
      query: () => '/pharmacy-sellers',
      providesTags: ['Staff'],
    }),
  }),
  overrideExisting: false,
});

export const { useGetSellersQuery } = sellerApi;

export const roleLabel = (role?: string | null) =>
  ({ owner: 'Owner / Admin', manager: 'Manager', pharmacist: 'Pharmacist', cashier: 'Cashier', staff: 'Staff', admin: 'Admin' })[
    (role || '').toLowerCase()
  ] || role || '';
