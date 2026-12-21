import React, { useState } from 'react';
import {
  AlertCircle,
  Bike,
  CheckCircle2,
  KeyRound,
  Loader2,
  Pencil,
  Phone,
  Plus,
  Power,
  X,
} from 'lucide-react';
import {
  useCreateRiderMutation,
  useGetRidersQuery,
  useResetRiderPasswordMutation,
  useUpdateRiderMutation,
  type DeliveryRider,
} from '../../store/api/onlineOrderApi';

const tk = (n: number | undefined) => `৳${Number(n || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const errText = (e: unknown, fallback: string) => (e as { data?: { message?: string } })?.data?.message || fallback;

export const RidersPanel: React.FC = () => {
  const { data: riders = [], isLoading } = useGetRidersQuery();
  const [createRider, { isLoading: creating }] = useCreateRiderMutation();
  const [updateRider, { isLoading: updating }] = useUpdateRiderMutation();
  const [resetPassword, { isLoading: resetting }] = useResetRiderPasswordMutation();

  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const [resetTarget, setResetTarget] = useState<DeliveryRider | null>(null);
  const [newPass, setNewPass] = useState('');
  const [editTarget, setEditTarget] = useState<DeliveryRider | null>(null);
  const [editName, setEditName] = useState('');
  const [editPhone, setEditPhone] = useState('');

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg(null);
    try {
      const res = await createRider({ name: name.trim(), phone: phone.trim(), password }).unwrap();
      setMsg({ ok: true, text: res.message || 'Rider created.' });
      setName('');
      setPhone('');
      setPassword('');
    } catch (err) {
      setMsg({ ok: false, text: errText(err, 'Could not create rider.') });
    }
  };

  const handleReset = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resetTarget) return;
    setMsg(null);
    try {
      const res = await resetPassword({ riderId: resetTarget.id, password: newPass }).unwrap();
      setMsg({ ok: true, text: res.message || 'Password reset.' });
      setResetTarget(null);
      setNewPass('');
    } catch (err) {
      setMsg({ ok: false, text: errText(err, 'Could not reset password.') });
    }
  };

  const handleEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editTarget) return;
    setMsg(null);
    try {
      const res = await updateRider({ riderId: editTarget.id, name: editName.trim(), phone: editPhone.trim() }).unwrap();
      setMsg({ ok: true, text: res.message || 'Rider updated.' });
      setEditTarget(null);
    } catch (err) {
      setMsg({ ok: false, text: errText(err, 'Could not update rider.') });
    }
  };

  const toggleActive = async (r: DeliveryRider) => {
    setMsg(null);
    try {
      const res = await updateRider({ riderId: r.id, isActive: !r.isActive }).unwrap();
      setMsg({ ok: true, text: res.message });
    } catch (err) {
      setMsg({ ok: false, text: errText(err, 'Could not update status.') });
    }
  };

  return (
    <div className="space-y-4">
      {/* create rider */}
      <form onSubmit={handleCreate} className="bg-white rounded-3xl border border-emerald-100 p-5 space-y-3">
        <div className="text-sm font-black flex items-center gap-2">
          <Plus className="h-4 w-4 text-emerald-600" /> Add new delivery rider
        </div>
        <p className="text-xs text-slate-500">The rider logs in to the Netro app using this mobile number and password.</p>
        <div className="grid grid-cols-1 md:grid-cols-4 gap-3 items-end">
          <label className="block">
            <span className="text-[11px] font-bold text-slate-600">Rider name</span>
            <input
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Rahim Mia"
              className="mt-1 w-full h-10 px-3 rounded-xl border border-slate-200 bg-slate-50 text-xs focus:outline-none focus:ring-1 focus:ring-emerald-500 focus:bg-white"
            />
          </label>
          <label className="block">
            <span className="text-[11px] font-bold text-slate-600">Mobile number</span>
            <input
              required
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="01XXXXXXXXX"
              className="mt-1 w-full h-10 px-3 rounded-xl border border-slate-200 bg-slate-50 text-xs font-mono focus:outline-none focus:ring-1 focus:ring-emerald-500 focus:bg-white"
            />
          </label>
          <label className="block">
            <span className="text-[11px] font-bold text-slate-600">Password (min 6 chars)</span>
            <input
              required
              type="text"
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter password"
              className="mt-1 w-full h-10 px-3 rounded-xl border border-slate-200 bg-slate-50 text-xs font-mono focus:outline-none focus:ring-1 focus:ring-emerald-500 focus:bg-white"
            />
          </label>
          <button
            type="submit"
            disabled={creating}
            className="h-10 px-5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            {creating ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />} Create rider
          </button>
        </div>
        {msg && (
          <div className={`p-2.5 rounded-xl text-xs font-semibold flex items-center gap-2 ${msg.ok ? 'bg-emerald-50 text-emerald-800' : 'bg-rose-50 text-rose-700'}`}>
            {msg.ok ? <CheckCircle2 className="h-4 w-4 shrink-0" /> : <AlertCircle className="h-4 w-4 shrink-0" />}
            {msg.text}
          </div>
        )}
      </form>

      {/* riders list */}
      <div className="bg-white rounded-3xl border border-slate-100 p-5 space-y-3">
        <div className="text-sm font-black flex items-center gap-2">
          <Bike className="h-4 w-4 text-emerald-600" /> Riders ({riders.length})
        </div>
        {isLoading ? (
          <div className="h-32 flex items-center justify-center text-slate-400">
            <Loader2 className="h-6 w-6 animate-spin" />
          </div>
        ) : riders.length === 0 ? (
          <div className="p-8 text-center text-xs text-slate-400 border border-dashed border-slate-200 rounded-2xl">
            No riders yet. Create one above so they can log in to the app and deliver orders.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {riders.map((r) => (
              <div
                key={r.id}
                className={`p-4 rounded-2xl border space-y-3 ${r.isActive ? 'border-slate-100 bg-slate-50/40' : 'border-rose-100 bg-rose-50/30 opacity-80'}`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-sm font-black truncate text-dark">{r.name}</div>
                    <a href={`tel:${r.phone}`} className="text-xs font-mono text-emerald-700 inline-flex items-center gap-1 hover:underline">
                      <Phone className="h-3 w-3" /> {r.phone}
                    </a>
                  </div>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                      r.isActive ? 'bg-emerald-50 text-emerald-700 border-emerald-200' : 'bg-rose-50 text-rose-700 border-rose-200'
                    }`}
                  >
                    {r.isActive ? 'Active' : 'Off'}
                  </span>
                </div>

                <div className="grid grid-cols-3 gap-2 text-center">
                  <div className="p-2 rounded-xl bg-white border border-slate-100">
                    <div className="text-[9.5px] font-bold uppercase text-slate-400">Active</div>
                    <div className="text-sm font-black font-mono text-sky-700">{r.activeOrders || 0}</div>
                  </div>
                  <div className="p-2 rounded-xl bg-white border border-slate-100">
                    <div className="text-[9.5px] font-bold uppercase text-slate-400">In hand</div>
                    <div className="text-xs font-black font-mono text-amber-700">{tk(r.cashWithRider)}</div>
                  </div>
                  <div className="p-2 rounded-xl bg-white border border-slate-100">
                    <div className="text-[9.5px] font-bold uppercase text-slate-400">Pending</div>
                    <div className="text-xs font-black font-mono text-slate-700">{tk(r.cashSubmitted)}</div>
                  </div>
                </div>

                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      setResetTarget(r);
                      setNewPass('');
                    }}
                    className="flex-1 h-8 px-2.5 rounded-lg bg-white border border-slate-200 text-[11px] font-bold text-slate-700 hover:bg-slate-100 inline-flex items-center justify-center gap-1 cursor-pointer"
                  >
                    <KeyRound className="h-3 w-3" /> Reset pass
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setEditTarget(r);
                      setEditName(r.name);
                      setEditPhone(r.phone);
                    }}
                    className="h-8 px-2.5 rounded-lg bg-white border border-slate-200 text-[11px] font-bold text-slate-700 hover:bg-slate-100 inline-flex items-center gap-1 cursor-pointer"
                    title="Edit rider"
                  >
                    <Pencil className="h-3 w-3" />
                  </button>
                  <button
                    type="button"
                    disabled={updating}
                    onClick={() => toggleActive(r)}
                    className={`h-8 px-2.5 rounded-lg border text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer disabled:opacity-50 ${
                      r.isActive ? 'bg-white border-rose-200 text-rose-600 hover:bg-rose-50' : 'bg-emerald-600 border-emerald-600 text-white hover:bg-emerald-700'
                    }`}
                    title={r.isActive ? 'Turn off login' : 'Turn on login'}
                  >
                    <Power className="h-3 w-3" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* reset password modal */}
      {resetTarget && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-slate-900/50" role="dialog" aria-modal="true">
          <form onSubmit={handleReset} className="relative w-full max-w-sm bg-white rounded-3xl shadow-2xl p-6 space-y-4">
            <button type="button" onClick={() => setResetTarget(null)} className="absolute right-4 top-4 h-8 w-8 rounded-full text-slate-400 hover:bg-slate-100 flex items-center justify-center cursor-pointer">
              <X className="h-4 w-4" />
            </button>
            <div>
              <h3 className="text-base font-black">Reset password</h3>
              <p className="text-xs text-slate-500">{resetTarget.name} · {resetTarget.phone}</p>
            </div>
            <label className="block">
              <span className="text-[11px] font-bold text-slate-600">New password</span>
              <input
                required
                minLength={6}
                type="text"
                value={newPass}
                onChange={(e) => setNewPass(e.target.value)}
                placeholder="At least 6 characters"
                className="mt-1 w-full h-10 px-3 rounded-xl border border-slate-200 bg-slate-50 text-xs font-mono focus:outline-none focus:ring-1 focus:ring-emerald-500"
              />
            </label>
            <div className="flex gap-2">
              <button type="button" onClick={() => setResetTarget(null)} className="flex-1 h-10 rounded-xl border border-slate-200 text-xs font-bold text-slate-600 cursor-pointer">
                Cancel
              </button>
              <button type="submit" disabled={resetting} className="flex-1 h-10 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer disabled:opacity-50">
                {resetting ? 'Saving…' : 'Set password'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* edit modal */}
      {editTarget && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-slate-900/50" role="dialog" aria-modal="true">
          <form onSubmit={handleEdit} className="relative w-full max-w-sm bg-white rounded-3xl shadow-2xl p-6 space-y-4">
            <button type="button" onClick={() => setEditTarget(null)} className="absolute right-4 top-4 h-8 w-8 rounded-full text-slate-400 hover:bg-slate-100 flex items-center justify-center cursor-pointer">
              <X className="h-4 w-4" />
            </button>
            <h3 className="text-base font-black">Edit rider</h3>
            <label className="block">
              <span className="text-[11px] font-bold text-slate-600">Name</span>
              <input
                required
                value={editName}
                onChange={(e) => setEditName(e.target.value)}
                className="mt-1 w-full h-10 px-3 rounded-xl border border-slate-200 bg-slate-50 text-xs focus:outline-none focus:ring-1 focus:ring-emerald-500"
              />
            </label>
            <label className="block">
              <span className="text-[11px] font-bold text-slate-600">Mobile number</span>
              <input
                required
                value={editPhone}
                onChange={(e) => setEditPhone(e.target.value)}
                className="mt-1 w-full h-10 px-3 rounded-xl border border-slate-200 bg-slate-50 text-xs font-mono focus:outline-none focus:ring-1 focus:ring-emerald-500"
              />
            </label>
            <div className="flex gap-2">
              <button type="button" onClick={() => setEditTarget(null)} className="flex-1 h-10 rounded-xl border border-slate-200 text-xs font-bold text-slate-600 cursor-pointer">
                Cancel
              </button>
              <button type="submit" disabled={updating} className="flex-1 h-10 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer disabled:opacity-50">
                {updating ? 'Saving…' : 'Save changes'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
