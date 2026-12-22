import type { PharmacyUser } from '../store/slices/authSlice';

/** One permission per sidebar page. Keep in sync with netro-backend/src/utils/permissions.js */
export type PermissionKey =
  | 'dashboard'
  | 'pos'
  | 'inventory'
  | 'stock_in'
  | 'purchases'
  | 'invoices'
  | 'customers'
  | 'profit_loss'
  | 'expenses'
  | 'suppliers'
  | 'product_settings'
  | 'online_orders'
  | 'staff_sales'
  | 'attendance';

export const PERMISSIONS: { key: PermissionKey; label: string; desc: string; path: string }[] = [
  { key: 'dashboard', label: 'Dashboard', desc: 'Totals, profit and charts', path: '/dashboard' },
  { key: 'pos', label: 'POS Billing Counter', desc: 'Sell medicines and print bills', path: '/pos' },
  { key: 'inventory', label: 'Medicine Stock', desc: 'See stock, add stock, edit medicines', path: '/inventory' },
  { key: 'stock_in', label: 'Add Medicine', desc: 'Add new medicines with buying price', path: '/inventory/stock-in' },
  { key: 'purchases', label: 'Purchase History', desc: 'Everything bought from suppliers', path: '/purchases' },
  { key: 'invoices', label: 'Sales & Invoices', desc: 'All sales bills', path: '/invoices' },
  { key: 'customers', label: 'Customers', desc: 'Customer list, due and settle due', path: '/customers' },
  { key: 'profit_loss', label: 'Profit & Loss', desc: 'Daily profit / loss report', path: '/profit-loss' },
  { key: 'expenses', label: 'Expenses', desc: 'Rent, salary, bills', path: '/expenses' },
  { key: 'suppliers', label: 'Supplier Depots', desc: 'Suppliers, their due and payments', path: '/suppliers' },
  { key: 'product_settings', label: 'Product Settings', desc: 'Units, categories, generics, racks', path: '/product-settings' },
  { key: 'online_orders', label: 'Online Orders', desc: 'Orders from the customer app (main branch)', path: '/online-orders' },
  { key: 'staff_sales', label: 'Staff Sales History', desc: 'Daily sales per staff and cash given to the owner (staff see only their own)', path: '/staff-sales' },
  { key: 'attendance', label: 'Staff Attendance', desc: 'See and fix staff attendance (owner/manager also change attendance settings)', path: '/attendance' },
];

export const ALL_PERMISSION_KEYS = PERMISSIONS.map((p) => p.key);

/** Ready-made sets the owner can pick with one click */
export const PERMISSION_PRESETS: { id: string; label: string; keys: PermissionKey[] }[] = [
  { id: 'pos', label: 'POS only', keys: ['pos', 'online_orders'] },
  { id: 'sales', label: 'Sales counter', keys: ['pos', 'invoices', 'customers', 'online_orders'] },
  { id: 'store', label: 'Store keeper', keys: ['inventory', 'stock_in', 'purchases', 'suppliers', 'online_orders'] },
  { id: 'all', label: 'Everything', keys: ALL_PERMISSION_KEYS },
];

export const isFullAccessRole = (role?: string | null) => role === 'owner' || role === 'manager';

/** Pages this user may open (owner/manager: all; older accounts without a list: all) */
export const userPermissions = (user?: Pick<PharmacyUser, 'role' | 'permissions'> | null): PermissionKey[] => {
  if (!user) return [];
  if (isFullAccessRole(user.role)) return ALL_PERMISSION_KEYS;
  // all pharmacy roles can fulfill online orders
  if (Array.isArray(user.permissions)) {
    const clean = user.permissions.filter((k): k is PermissionKey => ALL_PERMISSION_KEYS.includes(k as PermissionKey));
    return clean.includes('online_orders') ? clean : [...clean, 'online_orders'];
  }
  return ALL_PERMISSION_KEYS;
};

export const canAccess = (user: Pick<PharmacyUser, 'role' | 'permissions'> | null | undefined, key: PermissionKey) =>
  userPermissions(user).includes(key);

/** First page this user may open (where to land after login / when a page is not allowed) */
export const firstAllowedPath = (user: Pick<PharmacyUser, 'role' | 'permissions'> | null | undefined) => {
  const allowed = userPermissions(user);
  return PERMISSIONS.find((p) => allowed.includes(p.key))?.path || '/settings';
};
