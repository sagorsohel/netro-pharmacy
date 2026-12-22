import { baseApi } from './baseApi';

/** Staff attendance: staff check in / out from the Netro app on the pharmacy Wi-Fi. Times are Asia/Dhaka. */
export type DayStatus = 'present' | 'late' | 'absent' | 'leave' | 'off_day';
export type ListStatus = DayStatus | 'not_yet' | 'not_tracked' | 'upcoming';

export interface AttendanceProof {
  ssid?: string | null;
  bssid?: string | null;
  ip?: string | null;
  lat?: number | null;
  lng?: number | null;
  accuracy?: number | null;
  distanceM?: number | null;
  deviceName?: string | null;
  platform?: string | null;
}

export interface AttendanceRecord {
  id: string;
  pharmacyId: number;
  userId: string;
  userName: string | null;
  workDate: string;
  dayStatus: DayStatus;
  checkInAt: string | null;
  checkInStatus: 'on_time' | 'late' | null;
  lateMinutes: number;
  checkOutAt: string | null;
  checkOutStatus: 'on_time' | 'early' | 'missing' | null;
  earlyMinutes: number;
  workedMinutes: number | null;
  checkInProof: AttendanceProof | null;
  checkOutProof: AttendanceProof | null;
  flags: string[];
  note: string | null;
  editedByName: string | null;
  editedReason: string | null;
  editedAt: string | null;
}

export interface AttendanceSettings {
  pharmacyId: number;
  enabled: boolean;
  checkInStart: string;
  checkInEnd: string;
  checkInOpensBefore: number;
  checkOutStart: string;
  checkOutEnd: string;
  requireWifi: boolean;
  requireLocation: boolean;
  radiusM: number;
  weeklyOffDays: number[];
  exemptUserIds: string[];
  startDate: string | null;
  updatedByName?: string | null;
}

export interface WifiNetwork {
  id: string;
  ssid: string;
  bssid: string;
  label: string | null;
  addedByName: string | null;
  createdAt: string;
}

export interface StaffLite {
  id: string;
  name: string;
  phone: string;
  role: string;
}

export interface StaffDevice {
  id: string;
  userId: string;
  userName: string | null;
  deviceId: string;
  deviceName: string | null;
  status: 'pending' | 'approved' | 'blocked';
  decidedByName: string | null;
  lastUsedAt: string | null;
  createdAt: string;
}

export interface MonthSummary {
  present: number;
  late: number;
  lateMinutes: number;
  earlyLeave: number;
  earlyMinutes: number;
  absent: number;
  leave: number;
  offDay: number;
  missingCheckOut: number;
  workedMinutes: number;
  flagged: number;
}

const api = baseApi.enhanceEndpoints({ addTagTypes: ['Attendance'] });

export const attendanceApi = api.injectEndpoints({
  endpoints: (builder) => ({
    getAttendanceSettings: builder.query<
      { settings: AttendanceSettings; networks: WifiNetwork[]; location: { lat: number; lng: number; source: 'attendance' | 'pharmacy' } | null; staff: StaffLite[]; pendingDevices: number },
      void
    >({
      query: () => '/pharmacy-attendance/settings',
      transformResponse: (res: any) => res.data,
      providesTags: ['Attendance'],
    }),
    updateAttendanceSettings: builder.mutation<any, Partial<AttendanceSettings>>({
      query: (body) => ({ url: '/pharmacy-attendance/settings', method: 'PUT', body }),
      invalidatesTags: ['Attendance'],
    }),
    removeAttendanceWifi: builder.mutation<any, string>({
      query: (id) => ({ url: `/pharmacy-attendance/wifi/${id}`, method: 'DELETE' }),
      invalidatesTags: ['Attendance'],
    }),
    getAttendanceDevices: builder.query<StaffDevice[], string | void>({
      query: (status) => ({ url: '/pharmacy-attendance/devices', params: status ? { status } : undefined }),
      transformResponse: (res: any) => res.data,
      providesTags: ['Attendance'],
    }),
    decideAttendanceDevice: builder.mutation<any, { id: string; status: 'approved' | 'blocked' }>({
      query: ({ id, status }) => ({ url: `/pharmacy-attendance/devices/${id}`, method: 'PATCH', body: { status } }),
      invalidatesTags: ['Attendance'],
    }),
    getAttendanceDaily: builder.query<
      {
        date: string;
        offDay: boolean;
        totals: { staff: number; present: number; late: number; absent: number; leave: number; notYet: number; checkedOut: number; flagged: number };
        staff: { user: StaffLite; record: AttendanceRecord | null; status: ListStatus }[];
      },
      string | void
    >({
      query: (date) => ({ url: '/pharmacy-attendance/daily', params: date ? { date } : undefined }),
      transformResponse: (res: any) => res.data,
      providesTags: ['Attendance'],
    }),
    getAttendanceMonthly: builder.query<{ month: string; from: string; to: string; workingDays: number; staff: { user: StaffLite; summary: MonthSummary }[] }, string>({
      query: (month) => ({ url: '/pharmacy-attendance/monthly', params: { month } }),
      transformResponse: (res: any) => res.data,
      providesTags: ['Attendance'],
    }),
    getAttendanceRecords: builder.query<{ from: string; to: string; records: AttendanceRecord[] }, { from: string; to: string; userId?: string }>({
      query: ({ from, to, userId }) => ({ url: '/pharmacy-attendance/records', params: { from, to, ...(userId ? { userId } : {}) } }),
      transformResponse: (res: any) => res.data,
      providesTags: ['Attendance'],
    }),
    updateAttendanceRecord: builder.mutation<any, { id: string; checkInTime?: string | null; checkOutTime?: string | null; dayStatus?: DayStatus; reason: string }>({
      query: ({ id, ...body }) => ({ url: `/pharmacy-attendance/records/${id}`, method: 'PATCH', body }),
      invalidatesTags: ['Attendance'],
    }),
    createAttendanceRecord: builder.mutation<any, { userId: string; workDate: string; dayStatus: DayStatus; checkInTime?: string; checkOutTime?: string; reason: string }>({
      query: (body) => ({ url: '/pharmacy-attendance/records', method: 'POST', body }),
      invalidatesTags: ['Attendance'],
    }),
  }),
});

export const {
  useGetAttendanceSettingsQuery,
  useUpdateAttendanceSettingsMutation,
  useRemoveAttendanceWifiMutation,
  useGetAttendanceDevicesQuery,
  useDecideAttendanceDeviceMutation,
  useGetAttendanceDailyQuery,
  useGetAttendanceMonthlyQuery,
  useGetAttendanceRecordsQuery,
  useUpdateAttendanceRecordMutation,
  useCreateAttendanceRecordMutation,
} = attendanceApi;
