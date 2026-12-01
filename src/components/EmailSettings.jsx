import React, { useEffect, useState } from 'react';
import { selectRows, upsertRow, notifyTest } from '../lib/supabase';

// Super admin: choose which events send an e-mail, how fast, and whether assistants get it too.
export function EmailSettings({ cardCls = '', notify }) {
  const [rows, setRows] = useState(null);
  const [busy, setBusy] = useState('');

  const load = async () => {
    try { setRows(await selectRows('notify_settings', 'select=*&order=sort')); }
    catch { setRows([]); notify?.('সেটিংস পড়া যায়নি।', 'error'); }
  };
  useEffect(() => { load(); }, []);

  const save = async (row, patch) => {
    const next = { ...row, ...patch };
    setRows((rs) => rs.map((r) => (r.kind === row.kind ? next : r)));
    try { await upsertRow('notify_settings', next); }
    catch { notify?.('সংরক্ষণ করা যায়নি।', 'error'); load(); }
  };

  const test = async () => {
    setBusy('test');
    try { await notifyTest(); notify?.('পরীক্ষামূলক ইমেইল পাঠানো হয়েছে। ইনবক্স (ও স্প্যাম) দেখুন।', 'success'); }
    catch { notify?.('পাঠানো যায়নি। জিমেইল সেটিং দেখুন।', 'error'); }
    setBusy('');
  };

  const sel = 'border rounded-lg px-2 py-1 bg-transparent text-xs';
  return (
    <div className={`p-6 rounded-2xl border space-y-4 text-xs ${cardCls}`}>
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <h3 className="font-bold text-sm">📧 ইমেইল সেটিংস</h3>
        <button onClick={test} disabled={busy === 'test'} className="px-3 py-2 rounded-xl bg-[#1E3F20] text-white font-bold border border-[#D4AF37] disabled:opacity-50">
          {busy === 'test' ? 'পাঠানো হচ্ছে...' : 'পরীক্ষামূলক ইমেইল পাঠান'}
        </button>
      </div>
      <p className="text-gray-500">সুপার অ্যাডমিন সব বিষয়েই ইমেইল পাবেন। "সঙ্গে সঙ্গে" মানে ৫ মিনিটের মধ্যে, একসঙ্গে জমা করে একটি ইমেইলে। নিরাপত্তার ইমেইলে ব্যক্তিগত কিছু থাকে না।</p>
      {rows === null && <p>দেখা হচ্ছে...</p>}
      {rows && rows.map((r) => (
        <div key={r.kind} className="grid grid-cols-[1fr_auto] gap-x-3 gap-y-2 items-center border-t pt-3">
          <label className="flex items-start gap-2 font-bold">
            <input type="checkbox" className="mt-0.5" checked={r.enabled} onChange={(e) => save(r, { enabled: e.target.checked })} />
            <span>{r.label}</span>
          </label>
          <select aria-label="কখন" disabled={!r.enabled || r.kind === 'daily_digest' || r.kind === 'weekly_digest'} value={r.mode} onChange={(e) => save(r, { mode: e.target.value })} className={sel}>
            <option value="instant">সঙ্গে সঙ্গে</option>
            <option value="daily">দৈনিক সারাংশে</option>
          </select>
          <label className="col-span-2 flex items-center gap-2 text-gray-500 pl-6">
            <input type="checkbox" disabled={!r.enabled} checked={r.to_assistants} onChange={(e) => save(r, { to_assistants: e.target.checked })} />
            সহকারী অ্যাডমিনকেও পাঠান
          </label>
        </div>
      ))}
    </div>
  );
}
