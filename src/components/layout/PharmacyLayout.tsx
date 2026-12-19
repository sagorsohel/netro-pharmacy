import React, { useEffect, useRef } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { PharmacySidebar } from './PharmacySidebar';
import { PharmacyHeader } from './PharmacyHeader';
import { NewOrderAlert } from './NewOrderAlert';
import { useAppDispatch } from '../../store/hooks';
import { updateProfile } from '../../store/slices/authSlice';
import { useGetPharmacyMeQuery } from '../../store/api/authApi';

export const PharmacyLayout: React.FC = () => {
  const mainRef = useRef<HTMLElement>(null);
  const { pathname } = useLocation();
  const dispatch = useAppDispatch();

  // the owner may change this user's pages at any time: refresh them on every app load / focus
  const { data: me } = useGetPharmacyMeQuery(undefined, { refetchOnFocus: true, refetchOnMountOrArgChange: 60 });
  useEffect(() => {
    const u = me?.data?.user;
    const p = (me?.data as { pharmacy?: { isMainBranch?: boolean } } | undefined)?.pharmacy;
    if (u)
      dispatch(
        updateProfile({
          user: { role: u.role, name: u.name, permissions: u.permissions ?? null },
          ...(p ? { pharmacy: { isMainBranch: Boolean(p.isMainBranch) } } : {}),
        })
      );
  }, [me, dispatch]);

  // every new page starts at the top of the content area
  useEffect(() => {
    mainRef.current?.scrollTo({ top: 0 });
  }, [pathname]);

  return (
    // `fixed inset-0` + `overflow-clip`: the frame (header + sidebar) can never scroll,
    // only <main> does. `relative` on <main> keeps hidden helper elements (e.g. the native
    // <select> that Radix Select renders) inside it instead of stretching the whole page.
    <div className="fixed inset-0 overflow-clip bg-[#F8FAFC] text-dark flex flex-col gap-4 font-sans select-none p-4 sm:p-5">
      {/* 1. Top Navigation Bar */}
      <PharmacyHeader />

      {/* 2. Main Content Canvas: Fixed Sidebar + Scrollable Content */}
      <div className="flex-1 flex gap-4 lg:gap-5 items-stretch min-h-0 overflow-clip">
        {/* Left Fixed Floating Rounded Sidebar */}
        <div className="hidden md:flex h-full shrink-0">
          <PharmacySidebar />
        </div>

        {/* Right Scrollable Content */}
        <main
          ref={mainRef}
          className="relative flex-1 min-w-0 h-full overflow-y-auto overscroll-contain no-scrollbar"
          style={{ scrollbarWidth: 'none', msOverflowStyle: 'none' }}
        >
          <Outlet />
        </main>
      </div>

      {/* rings + Confirm button when a customer orders from the app (main branch only) */}
      <NewOrderAlert />
    </div>
  );
};

export default PharmacyLayout;
