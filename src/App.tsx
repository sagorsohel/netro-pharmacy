import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { useAppSelector } from './store/hooks';
import { canAccess, firstAllowedPath, type PermissionKey } from './lib/permissions';

// Layout
import { PharmacyLayout } from './components/layout/PharmacyLayout';

// Full Routed Pages (NO MODALS)
import { LoginPage } from './pages/auth/LoginPage';
import { DashboardPage } from './pages/dashboard/DashboardPage';
import { POSPage } from './pages/pos/POSPage';
import { InventoryPage } from './pages/inventory/InventoryPage';
import { StockInPage } from './pages/inventory/StockInPage';
import { EditMedicinePage } from './pages/inventory/EditMedicinePage';
import { MedicineDetailsPage } from './pages/inventory/MedicineDetailsPage';
import { PurchaseHistoryPage } from './pages/purchases/PurchaseHistoryPage';
import { ProfitLossPage } from './pages/reports/ProfitLossPage';
import { ExpensesPage } from './pages/expenses/ExpensesPage';
import { CustomersPage } from './pages/customers/CustomersPage';
import { CustomerDetailsPage } from './pages/customers/CustomerDetailsPage';
import { InvoicesPage } from './pages/invoices/InvoicesPage';
import { InvoiceDetailsPage } from './pages/invoices/InvoiceDetailsPage';
import { StaffPage } from './pages/staff/StaffPage';
import { AddStaffPage } from './pages/staff/AddStaffPage';
import { EditStaffPage } from './pages/staff/EditStaffPage';
import { SuppliersPage } from './pages/suppliers/SuppliersPage';
import { AddSupplierPage } from './pages/suppliers/AddSupplierPage';
import { EditSupplierPage } from './pages/suppliers/EditSupplierPage';
import { SupplierDetailsPage } from './pages/suppliers/SupplierDetailsPage';
import { ProductSettingsPage } from './pages/settings/ProductSettingsPage';
import { SettingsPage } from './pages/settings/SettingsPage';
import { OnlineOrdersPage } from './pages/online-orders/OnlineOrdersPage';
import { StaffSalesPage } from './pages/staff-sales/StaffSalesPage';
import { AttendancePage } from './pages/attendance/AttendancePage';

const ProtectedRoute: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const isAuthenticated = useAppSelector((state) => state.auth.isAuthenticated);
  if (!isAuthenticated) {
    return <Navigate to="/" replace />;
  }
  return <>{children}</>;
};

/** Opens the page only when this staff member has the permission; otherwise goes to a page they may use */
const Allow: React.FC<{ k: PermissionKey; children: React.ReactNode }> = ({ k, children }) => {
  const user = useAppSelector((state) => state.auth.user);
  if (!canAccess(user, k)) return <Navigate to={firstAllowedPath(user)} replace />;
  return <>{children}</>;
};

/** Staff management: owner and manager only */
const OwnerOrManager: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const user = useAppSelector((state) => state.auth.user);
  if (user?.role !== 'owner' && user?.role !== 'manager') return <Navigate to={firstAllowedPath(user)} replace />;
  return <>{children}</>;
};

export const App: React.FC = () => {
  return (
    <BrowserRouter>
      <Routes>
        {/* Public Login Route */}
        <Route path="/" element={<LoginPage />} />

        {/* Protected App Routes with Fixed Navigation Layout */}
        <Route
          element={
            <ProtectedRoute>
              <PharmacyLayout />
            </ProtectedRoute>
          }
        >
          <Route path="/dashboard" element={<Allow k="dashboard"><DashboardPage /></Allow>} />
          <Route path="/pos" element={<Allow k="pos"><POSPage /></Allow>} />
          <Route path="/online-orders" element={<Allow k="online_orders"><OnlineOrdersPage /></Allow>} />
          <Route path="/staff-sales" element={<Allow k="staff_sales"><StaffSalesPage /></Allow>} />
          <Route path="/inventory" element={<Allow k="inventory"><InventoryPage /></Allow>} />
          <Route path="/inventory/stock-in" element={<Allow k="stock_in"><StockInPage /></Allow>} />
          <Route path="/inventory/edit/:id" element={<Allow k="inventory"><EditMedicinePage /></Allow>} />
          <Route path="/inventory/:id" element={<Allow k="inventory"><MedicineDetailsPage /></Allow>} />
          <Route path="/purchases" element={<Allow k="purchases"><PurchaseHistoryPage /></Allow>} />
          <Route path="/profit-loss" element={<Allow k="profit_loss"><ProfitLossPage /></Allow>} />
          <Route path="/expenses" element={<Allow k="expenses"><ExpensesPage /></Allow>} />
          <Route path="/customers" element={<Allow k="customers"><CustomersPage /></Allow>} />
          <Route path="/customers/:id" element={<Allow k="customers"><CustomerDetailsPage /></Allow>} />
          <Route path="/invoices" element={<Allow k="invoices"><InvoicesPage /></Allow>} />
          <Route path="/invoices/:id" element={<Allow k="invoices"><InvoiceDetailsPage /></Allow>} />
          <Route path="/staff" element={<OwnerOrManager><StaffPage /></OwnerOrManager>} />
          <Route path="/staff/new" element={<OwnerOrManager><AddStaffPage /></OwnerOrManager>} />
          <Route path="/staff/edit/:id" element={<OwnerOrManager><EditStaffPage /></OwnerOrManager>} />
          <Route path="/suppliers" element={<Allow k="suppliers"><SuppliersPage /></Allow>} />
          <Route path="/suppliers/new" element={<Allow k="suppliers"><AddSupplierPage /></Allow>} />
          <Route path="/suppliers/edit/:id" element={<Allow k="suppliers"><EditSupplierPage /></Allow>} />
          <Route path="/suppliers/:id" element={<Allow k="suppliers"><SupplierDetailsPage /></Allow>} />
          <Route path="/product-settings" element={<Allow k="product_settings"><ProductSettingsPage /></Allow>} />
          <Route path="/attendance" element={<Allow k="attendance"><AttendancePage /></Allow>} />
          <Route path="/settings" element={<SettingsPage />} />
        </Route>

        {/* Catch-all fallback */}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
};

export default App;
