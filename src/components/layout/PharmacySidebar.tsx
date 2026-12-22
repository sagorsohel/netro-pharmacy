import React from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAppDispatch, useAppSelector } from '../../store/hooks';
import { logout } from '../../store/slices/authSlice';
import { userPermissions, type PermissionKey } from '../../lib/permissions';
import {
  LayoutGrid,
  ShoppingCart,
  Pill,
  PlusCircle,
  Receipt,
  Users,
  Truck,
  SlidersHorizontal,
  Settings,
  LogOut,
  History,
  TrendingUp,
  Wallet,
  HandCoins,
  Contact,
  Smartphone,
  Fingerprint,
} from 'lucide-react';
import { useGetOnlineOrderSummaryQuery } from '../../store/api/onlineOrderApi';

export const PharmacySidebar: React.FC = () => {
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const location = useLocation();
  const { user, pharmacy } = useAppSelector((state) => state.auth);
  const role = (user?.role || 'staff').toLowerCase();
  const isOwnerOrManager = role === 'owner' || role === 'manager';

  const allowed = userPermissions(user);
  const pagePermission: Record<string, PermissionKey> = {
    dashboard: 'dashboard',
    pos: 'pos',
    inventory: 'inventory',
    'stock-in': 'stock_in',
    purchases: 'purchases',
    invoices: 'invoices',
    customers: 'customers',
    'profit-loss': 'profit_loss',
    expenses: 'expenses',
    suppliers: 'suppliers',
    'product-settings': 'product_settings',
    'online-orders': 'online_orders',
    'staff-sales': 'staff_sales',
    attendance: 'attendance',
  };

  // new orders from the customer app (main branch only)
  const showOrders = Boolean(pharmacy?.isMainBranch) && allowed.includes('online_orders');
  const { data: orderSummary } = useGetOnlineOrderSummaryQuery(undefined, { skip: !showOrders, pollingInterval: 30000 });
  const badges: Record<string, number> = { 'online-orders': orderSummary?.pending || 0 };

  const allNavItems = [
    { id: 'dashboard', path: '/dashboard', label: 'Dashboard', icon: LayoutGrid },
    { id: 'pos', path: '/pos', label: 'POS Billing Counter', icon: ShoppingCart },
    ...(pharmacy?.isMainBranch ? [{ id: 'online-orders', path: '/online-orders', label: 'Online Orders', icon: Smartphone }] : []),
    { id: 'inventory', path: '/inventory', label: 'Medicine Stock', icon: Pill },
    { id: 'stock-in', path: '/inventory/stock-in', label: 'Add Medicine', icon: PlusCircle },
    { id: 'purchases', path: '/purchases', label: 'Purchase History', icon: History },
    { id: 'invoices', path: '/invoices', label: 'Sales & Invoices', icon: Receipt },
    { id: 'staff-sales', path: '/staff-sales', label: 'Staff Sales History', icon: HandCoins },
    { id: 'attendance', path: '/attendance', label: 'Staff Attendance', icon: Fingerprint },
    { id: 'customers', path: '/customers', label: 'Customers', icon: Contact },
    { id: 'profit-loss', path: '/profit-loss', label: 'Profit & Loss', icon: TrendingUp },
    { id: 'expenses', path: '/expenses', label: 'Expenses', icon: Wallet },
    { id: 'suppliers', path: '/suppliers', label: 'Supplier Depots', icon: Truck },
    { id: 'product-settings', path: '/product-settings', label: 'Product Settings', icon: SlidersHorizontal },
    ...(isOwnerOrManager
      ? [{ id: 'staff', path: '/staff', label: 'Branch Staff', icon: Users }]
      : []),
    { id: 'settings', path: '/settings', label: 'Profile & Settings', icon: Settings },
  ];
  // only the pages this staff member is allowed to use
  const navItems = allNavItems.filter((item) => !pagePermission[item.id] || allowed.includes(pagePermission[item.id]));

  const handleSignOut = () => {
    dispatch(logout());
    navigate('/');
  };

  const isItemActive = (path: string) => {
    if (path === '/dashboard') return location.pathname === '/dashboard';
    if (path === '/inventory') return location.pathname === '/inventory' || (/^\/inventory\/(?!stock-in)/.test(location.pathname));
    // exact page or its sub-pages (so /staff does not light up on /staff-sales)
    return location.pathname === path || location.pathname.startsWith(`${path}/`);
  };

  return (
    <aside className="w-56 h-full bg-white rounded-3xl p-4 shadow-[0_4px_20px_rgba(0,0,0,0.02)] border border-slate-100 flex flex-col justify-between shrink-0 select-none overflow-hidden">
      {/* Navigation Menu */}
      <nav
        className="space-y-1.5 overflow-y-auto no-scrollbar flex-1 pr-0.5"
        style={{ scrollbarWidth: 'none', msOverflowStyle: 'none' }}
      >
        <div className="px-3.5 pb-2 text-[10px] font-bold text-slate-400 uppercase tracking-wider">
          Pharmacy Menu
        </div>
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = isItemActive(item.path);

          return (
            <Link
              key={item.id}
              to={item.path}
              className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                active
                  ? 'bg-emerald-600 text-white shadow-sm shadow-emerald-600/25'
                  : 'text-slate-600 hover:text-dark hover:bg-slate-50'
              }`}
            >
              <Icon className={`h-4 w-4 ${active ? 'text-white' : 'text-slate-500'}`} />
              <span className="flex-1">{item.label}</span>
              {badges[item.id] > 0 && (
                <span className={`min-w-5 h-5 px-1.5 rounded-full text-[10px] font-black flex items-center justify-center ${active ? 'bg-white text-emerald-700' : 'bg-rose-500 text-white'}`}>
                  {badges[item.id]}
                </span>
              )}
            </Link>
          );
        })}
      </nav>

      {/* User Info & Sign Out Footer */}
      <div className="pt-4 border-t border-slate-100 space-y-3 shrink-0">
        <div className="flex items-center gap-2.5 px-2">
          <div className="h-9 w-9 rounded-full bg-emerald-500/10 text-emerald-700 font-bold flex items-center justify-center text-xs ring-1 ring-emerald-500/20 shrink-0">
            {user?.name ? user.name.charAt(0).toUpperCase() : 'U'}
          </div>
          <div className="overflow-hidden text-left">
            <h5 className="text-xs font-bold text-dark truncate">
              {user?.name || 'Staff User'}
            </h5>
            <p className="text-[10px] text-slate-400 font-mono truncate">
              {user?.phone || 'Pharmacy ID #' + (pharmacy?.id || '1001')}
            </p>
          </div>
        </div>

        <button
          onClick={handleSignOut}
          type="button"
          className="w-full py-2 px-3 rounded-xl border border-rose-200 text-rose-600 hover:bg-rose-50 transition-colors text-xs font-semibold flex items-center justify-center gap-2 cursor-pointer"
        >
          <LogOut className="h-3.5 w-3.5" />
          <span>Sign Out</span>
        </button>
      </div>
    </aside>
  );
};
