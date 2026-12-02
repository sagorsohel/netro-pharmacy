import React, { useState, useEffect } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  useGetSupplierByIdQuery,
  useUpdateSupplierMutation,
} from '../../store/api/supplierApi';
import {
  ArrowLeft,
  Building2,
  UserCheck,
  Phone,
  MapPin,
  CheckCircle2,
  AlertCircle,
  Edit2,
} from 'lucide-react';

export const EditSupplierPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();

  const { data: response, isLoading: isFetching } = useGetSupplierByIdQuery(id!, {
    skip: !id,
  });
  const [updateSupplier, { isLoading: isUpdating }] = useUpdateSupplierMutation();

  const [companyName, setCompanyName] = useState('');
  const [contactPerson, setContactPerson] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [isActive, setIsActive] = useState(true);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);

  useEffect(() => {
    if (response?.data) {
      const sup = response.data;
      setCompanyName(sup.companyName || '');
      setContactPerson(sup.contactPerson || '');
      setPhone(sup.phone || '');
      setAddress(sup.address || '');
      setIsActive(Boolean(sup.isActive));
    }
  }, [response]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!id) return;
    setErrorBanner(null);

    if (!companyName.trim()) {
      return setErrorBanner('Company / Manufacturer Name is required.');
    }
    if (!phone.trim()) {
      return setErrorBanner('Phone Number is required.');
    }

    try {
      await updateSupplier({
        id,
        data: {
          companyName: companyName.trim(),
          contactPerson: contactPerson.trim() || undefined,
          phone: phone.trim(),
          address: address.trim() || undefined,
          isActive,
        },
      }).unwrap();

      navigate('/suppliers');
    } catch (err: any) {
      setErrorBanner(err?.data?.message || 'Failed to update supplier depot.');
    }
  };

  return (
    <div className="max-w-2xl mx-auto space-y-6 select-none font-sans text-xs pb-12">
      {/* Top Breadcrumb */}
      <div className="flex items-center justify-between">
        <Link
          to="/suppliers"
          className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-500 hover:text-dark transition-colors cursor-pointer"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Back to Supplier Depots</span>
        </Link>
        <span className="text-[11px] font-bold px-2.5 py-1 rounded-full bg-slate-100 text-slate-700 font-mono">
          #{id}
        </span>
      </div>

      {/* Main Card */}
      <div className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-100 shadow-[0_4px_20px_rgba(0,0,0,0.02)] space-y-6">
        <div className="border-b border-slate-100 pb-4">
          <h1 className="text-xl font-black text-dark tracking-tight flex items-center gap-2">
            <Edit2 className="h-5 w-5 text-emerald-600" />
            <span>Edit Supplier Depot</span>
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Update manufacturer name, ASM / representative contact, phone number, or depot address.
          </p>
        </div>

        {errorBanner && (
          <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 flex items-center gap-2 text-xs font-medium animate-in fade-in">
            <AlertCircle className="h-4 w-4 shrink-0 text-rose-500" />
            <span>{errorBanner}</span>
          </div>
        )}

        {isFetching ? (
          <div className="py-16 text-center text-slate-400">Loading supplier depot details...</div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-5">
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

            <div className="flex items-center gap-2 pt-1">
              <input
                type="checkbox"
                id="supplierIsActive"
                checked={isActive}
                onChange={(e) => setIsActive(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500 cursor-pointer"
              />
              <label htmlFor="supplierIsActive" className="font-bold text-slate-700 cursor-pointer text-xs">
                Active Supplier Depot
              </label>
            </div>

            <div className="pt-5 border-t border-slate-100 flex items-center justify-end gap-3">
              <Link
                to="/suppliers"
                className="h-10 px-4 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50 font-bold transition-colors cursor-pointer flex items-center"
              >
                Cancel
              </Link>
              <button
                type="submit"
                disabled={isUpdating}
                className="h-10 px-6 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs flex items-center gap-2 shadow-sm shadow-emerald-600/25 transition-all disabled:opacity-50 cursor-pointer"
              >
                {isUpdating ? (
                  <>
                    <div className="h-4 w-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                    <span>Saving Changes...</span>
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="h-4 w-4" />
                    <span>Update Supplier Depot</span>
                  </>
                )}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};

export default EditSupplierPage;
