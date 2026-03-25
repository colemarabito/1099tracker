'use client';
import { useState, useEffect } from 'react';

interface Contractor { id: string; name: string; businessName: string; address: string; phone: string; email: string; tinLast4: string; tinType: 'ssn'|'ein'; w9Received: boolean; active: boolean; }
interface Payment { id: string; contractorId: string; date: string; amount: number; description: string; category: string; method: string; checkNumber: string; propertyId: string; }
interface PayerInfo { businessName: string; address: string; tin: string; phone: string; email: string; }

const CATEGORIES = ['Repairs & Maintenance', 'Professional Services', 'Contract Labor', 'Commissions', 'Other'];
const METHODS = ['Check', 'Cash', 'Venmo/Zelle', 'Bank Transfer', 'Other'];
const C_KEY = 'tt_contractors';
const P_KEY = 'tt_payments';
const PAYER_KEY = 'tt_payer';

function fmt(n: number) { return n.toLocaleString('en-US', { style: 'currency', currency: 'USD' }); }

export default function TrackerApp() {
  const [contractors, setContractors] = useState<Contractor[]>([]);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [payer, setPayer] = useState<PayerInfo>({ businessName: '', address: '', tin: '', phone: '', email: '' });
  const [tab, setTab] = useState<'dashboard'|'contractors'|'payments'|'1099s'|'settings'>('dashboard');
  const [editingC, setEditingC] = useState<Contractor | null>(null);
  const [editingP, setEditingP] = useState<Payment | null>(null);
  const [selectedYear, setSelectedYear] = useState(new Date().getFullYear());
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const c = localStorage.getItem(C_KEY); setContractors(c ? JSON.parse(c) : []);
      const p = localStorage.getItem(P_KEY); setPayments(p ? JSON.parse(p) : []);
      const py = localStorage.getItem(PAYER_KEY); if (py) setPayer(JSON.parse(py));
      setMounted(true);
    }
  }, []);
  useEffect(() => { if (mounted) localStorage.setItem(C_KEY, JSON.stringify(contractors)); }, [contractors, mounted]);
  useEffect(() => { if (mounted) localStorage.setItem(P_KEY, JSON.stringify(payments)); }, [payments, mounted]);

  const savePayer = () => { localStorage.setItem(PAYER_KEY, JSON.stringify(payer)); };

  const contractorTotal = (cId: string) => payments.filter(p => p.contractorId === cId && p.date.startsWith(String(selectedYear))).reduce((s, p) => s + p.amount, 0);
  const cName = (id: string) => { const c = contractors.find(x => x.id === id); return c ? (c.businessName || c.name) : 'Unknown'; };

  const yearPayments = payments.filter(p => p.date.startsWith(String(selectedYear)));
  const totalPaid = yearPayments.reduce((s, p) => s + p.amount, 0);
  const needs1099 = contractors.filter(c => contractorTotal(c.id) >= 600);
  const approaching = contractors.filter(c => { const t = contractorTotal(c.id); return t >= 500 && t < 600; });

  const saveContractor = () => {
    if (!editingC) return;
    setContractors(prev => {
      const idx = prev.findIndex(c => c.id === editingC.id);
      if (idx >= 0) { const n = [...prev]; n[idx] = editingC; return n; }
      return [...prev, editingC];
    });
    setEditingC(null);
  };

  const savePayment = () => {
    if (!editingP) return;
    setPayments(prev => {
      const idx = prev.findIndex(p => p.id === editingP.id);
      if (idx >= 0) { const n = [...prev]; n[idx] = editingP; return n; }
      return [editingP, ...prev];
    });
    setEditingP(null);
  };

  const print1099 = (c: Contractor) => {
    const total = contractorTotal(c.id);
    const html = `<!DOCTYPE html><html><head><title>1099-NEC - ${c.businessName || c.name}</title>
<style>body{font-family:'Courier New',monospace;max-width:700px;margin:40px auto;font-size:13px}@media print{body{margin:20px}}.box{border:2px solid #000;padding:8px;margin:4px 0}.label{font-size:9px;text-transform:uppercase;color:#666}</style></head><body>
<div style="text-align:center;margin-bottom:24px"><p style="font-size:10px;color:#666">DO NOT FILE — FOR INFORMATIONAL PURPOSES</p><h1 style="font-size:20px;margin:4px 0">1099-NEC</h1><p style="font-size:11px">Nonemployee Compensation &middot; ${selectedYear}</p></div>
<div style="display:grid;grid-template-columns:1fr 1fr;gap:0;border:2px solid #000">
<div class="box"><div class="label">Payer's Name, Address, TIN</div><p>${payer.businessName}<br>${payer.address}<br>TIN: ${payer.tin}</p></div>
<div class="box"><div class="label">Payer's TIN</div><p>${payer.tin}</p></div>
<div class="box"><div class="label">Recipient's Name</div><p>${c.businessName || c.name}<br>${c.name}</p></div>
<div class="box"><div class="label">Recipient's TIN</div><p>***-**-${c.tinLast4}</p></div>
<div class="box"><div class="label">Recipient's Address</div><p>${c.address}</p></div>
<div class="box" style="background:#fffbeb"><div class="label">1. Nonemployee Compensation</div><p style="font-size:24px;font-weight:700">${fmt(total)}</p></div>
</div>
<div style="margin-top:24px;padding:12px;border:1px solid #e5e7eb;border-radius:8px">
<p style="font-size:11px"><strong>Filing Requirements:</strong></p>
<ul style="font-size:11px"><li>Copy A → IRS (file by January 31, ${selectedYear + 1})</li><li>Copy B → Contractor (furnish by January 31, ${selectedYear + 1})</li><li>Copy C → Your records</li></ul>
</div>
<p style="font-size:9px;color:#999;margin-top:24px">Generated by 1099Tracker. This is an informational copy — use official IRS forms for actual filing.</p>
</body></html>`;
    const w = window.open('', '_blank');
    if (w) { w.document.write(html); w.document.close(); w.setTimeout(() => w.print(), 300); }
  };

  const exportData = () => {
    const data = JSON.stringify({ contractors, payments, payer }, null, 2);
    const blob = new Blob([data], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a'); a.href = url; a.download = `1099tracker-${selectedYear}.json`; a.click();
    URL.revokeObjectURL(url);
  };

  if (!mounted) return null;

  const years = [...new Set(payments.map(p => Number(p.date.split('-')[0])))].sort((a, b) => b - a);
  if (!years.includes(selectedYear)) years.unshift(selectedYear);

  return (
    <div className="min-h-screen bg-slate-50">
      <div className="max-w-5xl mx-auto p-6">
        <div className="flex items-center justify-between mb-6">
          <div>
            <h1 className="text-2xl font-bold text-slate-900">1099Tracker</h1>
            <p className="text-slate-500 text-sm">Contractor payments & 1099-NEC generator</p>
          </div>
          <div className="flex items-center gap-2">
            <select className="border border-slate-300 rounded-lg px-3 py-1.5 text-sm" value={selectedYear} onChange={e => setSelectedYear(Number(e.target.value))}>
              {years.map(y => <option key={y}>{y}</option>)}
            </select>
            <button onClick={exportData} className="text-sm border border-slate-300 px-3 py-1.5 rounded-lg text-slate-600">Export</button>
          </div>
        </div>

        {/* Tabs */}
        <div className="flex gap-1 mb-6 bg-slate-200 rounded-lg p-1 w-fit">
          {(['dashboard','contractors','payments','1099s','settings'] as const).map(t => (
            <button key={t} onClick={() => setTab(t)} className={`px-4 py-1.5 rounded-md text-sm font-medium capitalize ${tab === t ? 'bg-white shadow-sm text-purple-700' : 'text-slate-600'}`}>{t}</button>
          ))}
        </div>

        {tab === 'dashboard' && (
          <div>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
              <div className="bg-white rounded-xl border border-slate-200 p-4"><p className="text-xs text-slate-500 uppercase">Total Paid ({selectedYear})</p><p className="text-2xl font-bold text-purple-700">{fmt(totalPaid)}</p></div>
              <div className="bg-white rounded-xl border border-slate-200 p-4"><p className="text-xs text-slate-500 uppercase">Contractors</p><p className="text-2xl font-bold">{contractors.filter(c => c.active).length}</p></div>
              <div className="bg-white rounded-xl border border-slate-200 p-4"><p className="text-xs text-slate-500 uppercase">Need 1099</p><p className="text-2xl font-bold text-red-600">{needs1099.length}</p></div>
              <div className="bg-white rounded-xl border border-slate-200 p-4"><p className="text-xs text-slate-500 uppercase">Approaching $600</p><p className="text-2xl font-bold text-amber-600">{approaching.length}</p></div>
            </div>

            <div className="bg-white rounded-xl border border-slate-200 p-4 mb-6">
              <h3 className="font-semibold text-sm mb-3">Contractor Totals ({selectedYear})</h3>
              {contractors.length === 0 ? <p className="text-slate-400 text-sm">Add contractors to get started.</p> : (
                <div className="space-y-2">
                  {contractors.filter(c => c.active).sort((a, b) => contractorTotal(b.id) - contractorTotal(a.id)).map(c => {
                    const total = contractorTotal(c.id);
                    const pct = totalPaid > 0 ? Math.min((total / Math.max(totalPaid, 1)) * 100, 100) : 0;
                    const color = total >= 600 ? 'bg-red-500' : total >= 500 ? 'bg-amber-500' : 'bg-purple-500';
                    const badge = total >= 600 ? 'text-red-700 bg-red-100' : total >= 500 ? 'text-amber-700 bg-amber-100' : 'text-green-700 bg-green-100';
                    return (
                      <div key={c.id} className="flex items-center gap-3">
                        <span className="text-sm w-40 truncate">{c.businessName || c.name}</span>
                        <div className="flex-1 bg-slate-100 rounded-full h-4 overflow-hidden"><div className={`${color} h-full rounded-full`} style={{ width: `${pct}%` }} /></div>
                        <span className="text-sm font-mono w-24 text-right">{fmt(total)}</span>
                        <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${badge}`}>{total >= 600 ? '1099' : total >= 500 ? 'Close' : 'OK'}</span>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}

        {tab === 'contractors' && (
          <div>
            <div className="flex justify-end mb-4">
              <button onClick={() => setEditingC({ id: crypto.randomUUID(), name: '', businessName: '', address: '', phone: '', email: '', tinLast4: '', tinType: 'ssn', w9Received: false, active: true })} className="bg-purple-600 text-white px-4 py-1.5 rounded-lg text-sm font-medium hover:bg-purple-700">+ Add Contractor</button>
            </div>
            {contractors.length === 0 ? <p className="text-center text-slate-400 py-16">No contractors yet.</p> : (
              <div className="space-y-2">
                {contractors.map(c => (
                  <div key={c.id} className={`bg-white rounded-xl border border-slate-200 p-4 flex items-center justify-between cursor-pointer hover:border-purple-300 ${!c.active ? 'opacity-50' : ''}`} onClick={() => setEditingC(c)}>
                    <div>
                      <p className="font-medium text-sm">{c.businessName || c.name} {c.businessName && c.name ? <span className="text-slate-400">({c.name})</span> : null}</p>
                      <p className="text-xs text-slate-500">{c.email} &middot; TIN: ***{c.tinLast4} &middot; {c.w9Received ? 'W-9 ✓' : 'W-9 missing'}</p>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="font-mono text-sm">{fmt(contractorTotal(c.id))}</span>
                      <button onClick={(e) => { e.stopPropagation(); setContractors(prev => prev.filter(x => x.id !== c.id)); }} className="text-slate-400 hover:text-red-500">&times;</button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {tab === 'payments' && (
          <div>
            <div className="flex justify-end mb-4">
              <button onClick={() => setEditingP({ id: crypto.randomUUID(), contractorId: contractors[0]?.id || '', date: new Date().toISOString().split('T')[0], amount: 0, description: '', category: 'Repairs & Maintenance', method: 'Check', checkNumber: '', propertyId: '' })} className="bg-purple-600 text-white px-4 py-1.5 rounded-lg text-sm font-medium hover:bg-purple-700">+ Add Payment</button>
            </div>
            {yearPayments.length === 0 ? <p className="text-center text-slate-400 py-16">No payments for {selectedYear}.</p> : (
              <div className="space-y-2">
                {yearPayments.sort((a, b) => b.date.localeCompare(a.date)).map(p => (
                  <div key={p.id} className="bg-white rounded-xl border border-slate-200 p-4 flex items-center justify-between cursor-pointer hover:border-purple-300" onClick={() => setEditingP(p)}>
                    <div>
                      <p className="font-medium text-sm">{cName(p.contractorId)}</p>
                      <p className="text-xs text-slate-500">{p.date} &middot; {p.category} &middot; {p.description.slice(0, 40)}</p>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="font-mono text-sm font-semibold">{fmt(p.amount)}</span>
                      <button onClick={(e) => { e.stopPropagation(); setPayments(prev => prev.filter(x => x.id !== p.id)); }} className="text-slate-400 hover:text-red-500">&times;</button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {tab === '1099s' && (
          <div>
            <div className="bg-purple-50 border border-purple-200 rounded-lg p-4 mb-6">
              <p className="text-sm text-purple-800"><strong>1099-NEC Filing:</strong> You must file a 1099-NEC for any contractor paid $600 or more in a calendar year. Deadline: January 31, {selectedYear + 1}.</p>
            </div>
            {needs1099.length === 0 ? <p className="text-center text-slate-400 py-16">No contractors have reached the $600 threshold for {selectedYear}.</p> : (
              <div className="space-y-3">
                {needs1099.map(c => (
                  <div key={c.id} className="bg-white rounded-xl border border-red-200 p-4 flex items-center justify-between">
                    <div>
                      <p className="font-medium">{c.businessName || c.name}</p>
                      <p className="text-xs text-slate-500">TIN: ***{c.tinLast4} ({c.tinType.toUpperCase()}) &middot; W-9: {c.w9Received ? '✓' : '✗ MISSING'}</p>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="font-mono font-bold text-red-700">{fmt(contractorTotal(c.id))}</span>
                      <button onClick={() => print1099(c)} className="bg-purple-600 text-white px-3 py-1.5 rounded-lg text-sm font-medium hover:bg-purple-700">Generate 1099</button>
                    </div>
                  </div>
                ))}
              </div>
            )}
            {approaching.length > 0 && (
              <div className="mt-6">
                <h3 className="font-semibold text-sm mb-3 text-amber-700">Approaching $600 Threshold</h3>
                {approaching.map(c => (
                  <div key={c.id} className="bg-amber-50 border border-amber-200 rounded-lg p-3 mb-2 flex justify-between">
                    <span className="text-sm">{c.businessName || c.name}</span>
                    <span className="font-mono text-sm text-amber-700">{fmt(contractorTotal(c.id))} / $600</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {tab === 'settings' && (
          <div className="bg-white rounded-xl border border-slate-200 p-6">
            <h2 className="font-semibold text-lg mb-4">Payer Information (Your Business)</h2>
            <p className="text-sm text-slate-500 mb-4">This information will appear on generated 1099-NEC forms.</p>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div><label className="block text-xs font-medium text-slate-500 mb-1 uppercase">Business Name</label><input className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm" value={payer.businessName} onChange={e => setPayer({...payer, businessName: e.target.value})} /></div>
              <div><label className="block text-xs font-medium text-slate-500 mb-1 uppercase">TIN / EIN</label><input className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm" value={payer.tin} onChange={e => setPayer({...payer, tin: e.target.value})} /></div>
              <div className="col-span-2"><label className="block text-xs font-medium text-slate-500 mb-1 uppercase">Address</label><input className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm" value={payer.address} onChange={e => setPayer({...payer, address: e.target.value})} /></div>
              <div><label className="block text-xs font-medium text-slate-500 mb-1 uppercase">Phone</label><input className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm" value={payer.phone} onChange={e => setPayer({...payer, phone: e.target.value})} /></div>
              <div><label className="block text-xs font-medium text-slate-500 mb-1 uppercase">Email</label><input className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm" value={payer.email} onChange={e => setPayer({...payer, email: e.target.value})} /></div>
            </div>
            <button onClick={savePayer} className="mt-4 bg-purple-600 text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-purple-700">Save Payer Info</button>
          </div>
        )}

        {/* Contractor edit modal */}
        {editingC && (
          <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4" onClick={() => setEditingC(null)}>
            <div className="bg-white rounded-xl p-6 max-w-lg w-full" onClick={e => e.stopPropagation()}>
              <h2 className="font-semibold text-lg mb-4">{contractors.find(c => c.id === editingC.id) ? 'Edit' : 'Add'} Contractor</h2>
              <div className="grid grid-cols-2 gap-4">
                <div><label className="block text-xs font-medium text-slate-500 mb-1 uppercase">Name</label><input className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm" value={editingC.name} onChange={e => setEditingC({...editingC, name: e.target.value})} /></div>
                <div><label className="block text-xs font-medium text-slate-500 mb-1 uppercase">Business Name</label><input className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm" value={editingC.businessName} onChange={e => setEditingC({...editingC, businessName: e.target.value})} /></div>
                <div className="col-span-2"><label className="block text-xs font-medium text-slate-500 mb-1 uppercase">Address</label><input className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm" value={editingC.address} onChange={e => setEditingC({...editingC, address: e.target.value})} /></div>
                <div><label className="block text-xs font-medium text-slate-500 mb-1 uppercase">Phone</label><input className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm" value={editingC.phone} onChange={e => setEditingC({...editingC, phone: e.target.value})} /></div>
                <div><label className="block text-xs font-medium text-slate-500 mb-1 uppercase">Email</label><input className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm" value={editingC.email} onChange={e => setEditingC({...editingC, email: e.target.value})} /></div>
                <div><label className="block text-xs font-medium text-slate-500 mb-1 uppercase">TIN Last 4</label><input className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm" maxLength={4} value={editingC.tinLast4} onChange={e => setEditingC({...editingC, tinLast4: e.target.value})} /></div>
                <div><label className="block text-xs font-medium text-slate-500 mb-1 uppercase">TIN Type</label><select className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm" value={editingC.tinType} onChange={e => setEditingC({...editingC, tinType: e.target.value as 'ssn'|'ein'})}><option value="ssn">SSN</option><option value="ein">EIN</option></select></div>
                <div className="col-span-2 flex items-center gap-4">
                  <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={editingC.w9Received} onChange={e => setEditingC({...editingC, w9Received: e.target.checked})} /> W-9 Received</label>
                  <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={editingC.active} onChange={e => setEditingC({...editingC, active: e.target.checked})} /> Active</label>
                </div>
              </div>
              <div className="flex justify-end gap-3 mt-6">
                <button onClick={() => setEditingC(null)} className="text-slate-500 text-sm">Cancel</button>
                <button onClick={saveContractor} className="bg-purple-600 text-white px-6 py-2 rounded-lg font-medium hover:bg-purple-700">Save</button>
              </div>
            </div>
          </div>
        )}

        {/* Payment edit modal */}
        {editingP && (
          <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4" onClick={() => setEditingP(null)}>
            <div className="bg-white rounded-xl p-6 max-w-lg w-full" onClick={e => e.stopPropagation()}>
              <h2 className="font-semibold text-lg mb-4">{payments.find(p => p.id === editingP.id) ? 'Edit' : 'Add'} Payment</h2>
              <div className="grid grid-cols-2 gap-4">
                <div className="col-span-2"><label className="block text-xs font-medium text-slate-500 mb-1 uppercase">Contractor</label><select className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm" value={editingP.contractorId} onChange={e => setEditingP({...editingP, contractorId: e.target.value})}><option value="">Select...</option>{contractors.filter(c => c.active).map(c => <option key={c.id} value={c.id}>{c.businessName || c.name}</option>)}</select></div>
                <div><label className="block text-xs font-medium text-slate-500 mb-1 uppercase">Date</label><input type="date" className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm" value={editingP.date} onChange={e => setEditingP({...editingP, date: e.target.value})} /></div>
                <div><label className="block text-xs font-medium text-slate-500 mb-1 uppercase">Amount</label><input type="number" className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm" value={editingP.amount || ''} onChange={e => setEditingP({...editingP, amount: Number(e.target.value)})} /></div>
                <div><label className="block text-xs font-medium text-slate-500 mb-1 uppercase">Category</label><select className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm" value={editingP.category} onChange={e => setEditingP({...editingP, category: e.target.value})}>{CATEGORIES.map(c => <option key={c}>{c}</option>)}</select></div>
                <div><label className="block text-xs font-medium text-slate-500 mb-1 uppercase">Method</label><select className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm" value={editingP.method} onChange={e => setEditingP({...editingP, method: e.target.value})}>{METHODS.map(m => <option key={m}>{m}</option>)}</select></div>
                <div className="col-span-2"><label className="block text-xs font-medium text-slate-500 mb-1 uppercase">Description</label><input className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm" value={editingP.description} onChange={e => setEditingP({...editingP, description: e.target.value})} /></div>
                {editingP.method === 'Check' && <div><label className="block text-xs font-medium text-slate-500 mb-1 uppercase">Check #</label><input className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm" value={editingP.checkNumber} onChange={e => setEditingP({...editingP, checkNumber: e.target.value})} /></div>}
              </div>
              <div className="flex justify-end gap-3 mt-6">
                <button onClick={() => setEditingP(null)} className="text-slate-500 text-sm">Cancel</button>
                <button onClick={savePayment} className="bg-purple-600 text-white px-6 py-2 rounded-lg font-medium hover:bg-purple-700">Save</button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
