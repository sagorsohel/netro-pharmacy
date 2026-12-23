import { baseApi } from './baseApi';

/** Member discount and points. The hospital admin sets the rules; the server works out every bill. */
export interface MembershipRule {
  /** 0 when the member discount is switched off */
  discountPercent: number;
  minOrderAmount: number;
  protectCost: boolean;
  pointsEnabled: boolean;
  earnPerAmount: number;
  earnPoints: number;
  redeemPoints: number;
  redeemAmount: number;
}

export interface MembershipSettings extends MembershipRule {
  discountEnabled: boolean;
  refillDays: number;
  updatedByName?: string | null;
  updatedAt?: string | null;
}

export interface QuoteItem {
  medicineId: string;
  quantity: number;
  unitPrice: number;
  unitType: 'piece' | 'strip';
  piecePerPacket: number;
  piecesDeducted: number;
}

export interface QuoteRequest {
  customerId?: string;
  phone?: string;
  items: QuoteItem[];
  /** the staff's own discount (lines + bill); the bigger of the two counts */
  manualDiscount: number;
  redeemPoints: number;
}

export interface MembershipQuote {
  isMember: boolean;
  rule: MembershipRule;
  gross: number;
  /** member discount on this bill (0 when the staff's own discount is bigger) */
  memberDiscount: number;
  memberDiscountOffered: number;
  memberApplied: boolean;
  memberReason: 'off' | 'min_order' | 'not_member' | null;
  lines: { percent: number; amount: number }[];
  manualDiscount: number;
  discount: number;
  points: number;
  maxPoints: number;
  pointsUsed: number;
  pointsDiscount: number;
  total: number;
  willEarn: number;
}

export interface PointsTransaction {
  id: string;
  type: 'earn' | 'redeem' | 'refund' | 'adjust';
  points: number;
  balanceAfter: number | null;
  refType: string | null;
  refNo: string | null;
  note: string | null;
  byName: string | null;
  createdAt: string;
}

export const membershipApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    getMembershipSettings: builder.query<MembershipSettings, void>({
      query: () => '/membership/settings',
      transformResponse: (res: { data: MembershipSettings }) => res.data,
      providesTags: ['Membership'],
    }),
    quoteMembership: builder.query<MembershipQuote, QuoteRequest>({
      query: (body) => ({ url: '/membership/quote', method: 'POST', body }),
      transformResponse: (res: { data: MembershipQuote }) => res.data,
      providesTags: ['Membership'],
      keepUnusedDataFor: 0,
    }),
    getMemberTransactions: builder.query<{ data: PointsTransaction[]; pagination: { total: number; page: number; totalPages: number } }, { id: string; page?: number }>({
      query: ({ id, page = 1 }) => ({ url: `/membership/members/${id}/transactions`, params: { page, limit: 10 } }),
      providesTags: ['Membership'],
    }),
  }),
  overrideExisting: false,
});

export const { useGetMembershipSettingsQuery, useQuoteMembershipQuery, useGetMemberTransactionsQuery } = membershipApi;

/** worth of points in taka */
export const pointsWorth = (points: number, rule: Pick<MembershipRule, 'redeemPoints' | 'redeemAmount'>) =>
  rule.redeemPoints > 0 ? (points / rule.redeemPoints) * rule.redeemAmount : 0;

/** same sum as the server (utils/membership.js memberDiscountFor), to show it while the bill is being written */
export const memberDiscountPreview = (lines: { gross: number; maxPercent: number | null; cost: number }[], rule: MembershipRule) => {
  const gross = lines.reduce((a, l) => a + l.gross, 0);
  if (!(rule.discountPercent > 0) || gross < rule.minOrderAmount) return 0;
  const total = lines.reduce((a, l) => {
    let amount = (l.gross * Math.min(rule.discountPercent, l.maxPercent ?? 100)) / 100;
    if (rule.protectCost && l.cost > 0) amount = Math.min(amount, Math.max(0, l.gross - l.cost));
    return a + Math.floor(amount * 100 + 1e-6) / 100;
  }, 0);
  return Number(total.toFixed(2));
};
