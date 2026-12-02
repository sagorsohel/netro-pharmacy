import React, { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useAppSelector } from '../../store/hooks';
import { useCreateSupplierMutation } from '../../store/api/supplierApi';
import {
  ArrowLeft,
  Building2,
  UserCheck,
  Phone,
  MapPin,
  CheckCircle2,
  AlertCircle,
  Truck,
} from 'lucide-react';

export const AddSupplierPage: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const returnTo = searchParams.get('returnTo') || '/suppliers';

  const { pharmacy } = useAppSelector((state) => state.auth);
  const pharmacyId = pharmacy?.id || 1001;

  const [createSupplier, { isLoading }] = useCreateSupplierMutation();

  const [companyName, setCompanyName] = useState('');
  const [contactPerson, setContactPerson] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [errorBanner, setErrorBanner] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorBanner(null);

    if (!companyName.trim()) {
      return setErrorBanner('Company / Manufacturer Name is required.');
    }
    if (!phone.trim()) {
      return setErrorBanner('Phone Number is required.');
    }

    try {
      await createSupplier({
        companyName: companyName.trim(),
        contactPerson: contactPerson.trim() || undefined,
        phone: phone.trim(),
        address: address.trim() || undefined,
      }).unwrap();

      navigate(returnTo);
    } catch (err: any) {
      setErrorBanner(err?.data?.message || 'Failed to register new supplier depot.');
    }
  };

  return (
    <div className="max-w-2xl mx-auto space-y-6 select-none font-sans text-xs pb-12">
      {/* Top Breadcrumb */}
      <div className="flex items-center justify-between">
        <Link
          to={returnTo}
          className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-500 hover:text-dark transition-colors cursor-pointer"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>{returnTo === '/inventory/stock-in' ? 'Back to Stock-In Medicine' : 'Back to Supplier Depots'}</span>
        </Link>
        <span className="text-[11px] font-bold px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-800">
          Pharmacy #{pharmacyId}
        </span>
      </div>

      {/* Main Card */}
      <div className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-100 shadow-[0_4px_20px_rgba(0,0,0,0.02)] space-y-6">
        <div className="border-b border-slate-100 pb-4">
          <h1 className="text-xl font-black text-dark tracking-tight flex items-center gap-2">
            <Truck className="h-6 w-6 text-emerald-600" />
            <span>Register New Supplier Depot</span>
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Add a pharmaceutical manufacturer or distributor depot with representative contact details.
          </p>
        </div>

        {errorBanner && (
          <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 flex items-center gap-2 text-xs font-medium animate-in fade-in">
            <AlertCircle className="h-4 w-4 shrink-0 text-rose-500" />
            <span>{errorBanner}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-5">
          {/* Company / Manufacturer Name * */}
          <div className="space-y-1.5">
            <label className="font-bold text-slate-800 block">
              Company / Manufacturer Name <span className="text-rose-500">*</span>
            </label>
            <div className="relative">
              <Building2 className="absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
              <input
                type="text"
                value={companyName}
                onChange={(e) => setCompanyName(e.target.value)}
                placeholder="e.g. ACI Pharmaceuticals Ltd."
                className="w-full h-10.5 pl-10 pr-4 rounded-xl border border-slate-200 text-xs font-semibold focus:outline-none focus:ring-1 focus:ring-emerald-500"
                required
              />
            </div>
          </div>

          {/* Contact Person (ASM / Representative) */}
          <div className="space-y-1.5">
            <label className="font-bold text-slate-800 block">
              Contact Person (ASM / Representative)
            </label>
            <div className="relative">
              <UserCheck className="absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
              <input
                type="text"
                value={contactPerson}
                onChange={(e) => setContactPerson(e.target.value)}
                placeholder="e.g. Mizanur Rahman"
                className="w-full h-10.5 pl-10 pr-4 rounded-xl border border-slate-200 text-xs font-medium focus:outline-none focus:ring-1 focus:ring-emerald-500"
              />
            </div>
          </div>

          {/* Phone Number * */}
          <div className="space-y-1.5">
            <label className="font-bold text-slate-800 block">
              Phone Number <span className="text-rose-500">*</span>
            </label>
            <div className="relative">
              <Phone className="absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
              <input
                type="text"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="e.g. +8801711223344"
                className="w-full h-10.5 pl-10 pr-4 rounded-xl border border-slate-200 text-xs font-mono font-medium focus:outline-none focus:ring-1 focus:ring-emerald-500"
                required
              />
            </div>
          </div>

          {/* Depot Address */}
          <div className="space-y-1.5">
            <label className="font-bold text-slate-800 block">Depot Address</label>
            <div className="relative">
              <MapPin className="absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
              <input
                type="text"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="e.g. Tejgaon Industrial Area, Dhaka"
                className="w-full h-10.5 pl-10 pr-4 rounded-xl border border-slate-200 text-xs font-medium focus:outline-none focus:ring-1 focus:ring-emerald-500"
              />
            </div>
          </div>

          {/* Form Actions */}
          <div className="pt-5 border-t border-slate-100 flex items-center justify-end gap-3">
            <Link
              to={returnTo}
              className="h-10 px-4 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50 font-bold transition-colors cursor-pointer flex items-center"
            >
              Cancel
            </Link>
            <button
              type="submit"
              disabled={isLoading}
              className="h-10 px-6 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs flex items-center gap-2 shadow-sm shadow-emerald-600/25 transition-all disabled:opacity-50 cursor-pointer"
            >
              {isLoading ? (
                <>
                  <div className="h-4 w-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  <span>Registering Depot...</span>
                </>
              ) : (
                <>
                  <CheckCircle2 className="h-4 w-4" />
                  <span>Register Supplier Depot</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default AddSupplierPage;
