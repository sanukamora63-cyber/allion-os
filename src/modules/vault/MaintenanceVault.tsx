import React, { useEffect, useState } from 'react';
import { AlertTriangle, CheckCircle, ShieldCheck, Wrench, X } from 'lucide-react';
import { useCarStore } from '../../core/store/useCarStore';

interface ServiceItem {
  id: string;
  label: string;
  dueKm: number;
}

interface DocItem {
  id: string;
  label: string;
  expiryDate: string; // YYYY-MM-DD
}

interface VaultData {
  odometer: number;
  services: ServiceItem[];
  documents: DocItem[];
}

const DEFAULT_VAULT: VaultData = {
  odometer: 143000,
  services: [
    { id: 'oil', label: 'Engine Oil & Filter', dueKm: 148000 },
    { id: 'atf', label: 'Transmission Fluid (ATF)', dueKm: 160000 },
    { id: 'tires', label: 'Tire Rotation & Alignment', dueKm: 150000 },
    { id: 'battery', label: '12V Battery Check', dueKm: 155000 },
  ],
  documents: [
    { id: 'rev', label: 'Revenue License (ආදායම් බලපත්‍රය)', expiryDate: '2027-05-15' },
    { id: 'ins', label: 'Vehicle Insurance', expiryDate: '2027-05-15' },
    { id: 'eco', label: 'Emission Test (Eco Test)', expiryDate: '2027-05-10' },
  ],
};

export function getVaultAlertCount(): number {
  try {
    const raw = localStorage.getItem('allion_vault_v1');
    const data: VaultData = raw ? JSON.parse(raw) : DEFAULT_VAULT;
    let alerts = 0;
    data.services.forEach((s) => {
      if (s.dueKm - data.odometer <= 1000) alerts++;
    });
    const now = Date.now();
    data.documents.forEach((d) => {
      const days = Math.ceil((new Date(d.expiryDate).getTime() - now) / 86400000);
      if (days <= 30) alerts++;
    });
    return alerts;
  } catch {
    return 0;
  }
}

export const MaintenanceVault: React.FC = () => {
  const setActiveModule = useCarStore((s) => s.setActiveModule);
  const [tab, setTab] = useState<'SERVICE' | 'DOCS'>('SERVICE');
  const [vault, setVault] = useState<VaultData>(() => {
    try {
      const raw = localStorage.getItem('allion_vault_v1');
      return raw ? JSON.parse(raw) : DEFAULT_VAULT;
    } catch {
      return DEFAULT_VAULT;
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem('allion_vault_v1', JSON.stringify(vault));
    } catch {}
  }, [vault]);

  const updateOdometer = (km: number) => {
    setVault((v) => ({ ...v, odometer: Math.max(0, km) }));
  };

  const updateServiceDue = (id: string, dueKm: number) => {
    setVault((v) => ({
      ...v,
      services: v.services.map((s) => (s.id === id ? { ...s, dueKm } : s)),
    }));
  };

  const updateDocDate = (id: string, expiryDate: string) => {
    setVault((v) => ({
      ...v,
      documents: v.documents.map((d) => (d.id === id ? { ...d, expiryDate } : d)),
    }));
  };

  return (
    <div className="w-[385px] max-h-[80vh] overflow-y-auto p-5 rounded-3xl bg-[#111419]/92 border border-white/15 backdrop-blur-2xl shadow-2xl text-slate-100 space-y-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2 font-bold text-sm tracking-wide">
          <ShieldCheck size={17} className="text-emerald-400" />
          <span>ALLION 240 VAULT</span>
        </div>
        <button onClick={() => setActiveModule('HOME')} className="p-1 rounded-lg hover:bg-white/10 cursor-pointer">
          <X size={16} />
        </button>
      </div>

      {/* Odometer Editor */}
      <div className="flex items-center justify-between p-3 rounded-2xl bg-white/[0.05] border border-white/10">
        <div>
          <div className="text-[10px] text-slate-400 uppercase tracking-wider">Current Odometer</div>
          <div className="text-xs text-sky-300 font-medium">Toyota Allion 240</div>
        </div>
        <div className="flex items-center gap-1.5">
          <input
            type="number"
            value={vault.odometer}
            onChange={(e) => updateOdometer(Number(e.target.value))}
            className="w-24 px-2.5 py-1 rounded-lg bg-black/50 border border-white/15 text-right font-mono text-sm font-bold text-white outline-none focus:border-sky-400"
          />
          <span className="text-xs text-slate-400">km</span>
        </div>
      </div>

      {/* Tabs */}
      <div className="grid grid-cols-2 gap-1.5 bg-black/40 p-1 rounded-xl border border-white/10 text-xs">
        <button
          onClick={() => setTab('SERVICE')}
          className={`py-1.5 rounded-lg font-semibold flex items-center justify-center gap-1.5 cursor-pointer ${
            tab === 'SERVICE' ? 'bg-sky-500/25 text-sky-300' : 'text-slate-400'
          }`}
        >
          <Wrench size={13} /> Service Tracker
        </button>
        <button
          onClick={() => setTab('DOCS')}
          className={`py-1.5 rounded-lg font-semibold flex items-center justify-center gap-1.5 cursor-pointer ${
            tab === 'DOCS' ? 'bg-emerald-500/25 text-emerald-300' : 'text-slate-400'
          }`}
        >
          <ShieldCheck size={13} /> License & Docs
        </button>
      </div>

      {tab === 'SERVICE' ? (
        <div className="space-y-2.5">
          {vault.services.map((item) => {
            const remaining = item.dueKm - vault.odometer;
            const isUrgent = remaining <= 1000;
            return (
              <div
                key={item.id}
                className={`p-3 rounded-2xl border space-y-1.5 ${
                  isUrgent
                    ? 'bg-red-500/10 border-red-400/40'
                    : 'bg-white/[0.04] border-white/10'
                }`}
              >
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-white">{item.label}</span>
                  <span className={`font-mono font-bold ${isUrgent ? 'text-red-400' : 'text-emerald-400'}`}>
                    {remaining > 0 ? `${remaining.toLocaleString()} km left` : 'OVERDUE!'}
                  </span>
                </div>
                <div className="flex items-center justify-between text-[11px] text-slate-400">
                  <span>Next Due Mileage:</span>
                  <input
                    type="number"
                    value={item.dueKm}
                    onChange={(e) => updateServiceDue(item.id, Number(e.target.value))}
                    className="w-24 px-2 py-0.5 rounded bg-black/40 border border-white/10 text-right font-mono text-slate-200 outline-none"
                  />
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="space-y-2.5">
          {vault.documents.map((doc) => {
            const daysLeft = Math.ceil(
              (new Date(doc.expiryDate).getTime() - Date.now()) / 86400000
            );
            const isSoon = daysLeft <= 30;
            return (
              <div
                key={doc.id}
                className={`p-3 rounded-2xl border space-y-2 ${
                  isSoon ? 'bg-amber-500/15 border-amber-400/50' : 'bg-white/[0.04] border-white/10'
                }`}
              >
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-white">{doc.label}</span>
                  <span
                    className={`flex items-center gap-1 font-mono font-bold ${
                      isSoon ? 'text-amber-300' : 'text-emerald-400'
                    }`}
                  >
                    {isSoon ? <AlertTriangle size={12} /> : <CheckCircle size={12} />}
                    {daysLeft > 0 ? `${daysLeft}d` : 'EXPIRED'}
                  </span>
                </div>
                <div className="flex items-center justify-between text-[11px] text-slate-400">
                  <span>Expiry Date:</span>
                  <input
                    type="date"
                    value={doc.expiryDate}
                    onChange={(e) => updateDocDate(doc.id, e.target.value)}
                    className="px-2 py-0.5 rounded bg-black/50 border border-white/10 text-slate-200 font-mono outline-none"
                  />
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};