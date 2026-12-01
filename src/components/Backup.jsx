import React, { useState } from 'react';
import { backupMailRun } from '../lib/supabase';
import { buildGedcom } from '../lib/gedcom';

// GEDCOM download for every admin; "e-mail a backup now" for the super admin (the weekly e-mail runs by itself).
export function BackupExtras({ members, title, isSuperAdmin, notify, cardCls }) {
  const [busy, setBusy] = useState(false);
  const downloadGed = () => {
    const text = buildGedcom(members, title || 'পারিবারিক ঐতিহ্য আর্কাইভ');
    const url = URL.createObjectURL(new Blob([text], { type: 'text/plain;charset=utf-8' }));
    const a = document.createElement('a');
    a.href = url; a.download = `family-tree-${new Date().toISOString().slice(0, 10)}.ged`;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    notify('GEDCOM ফাইল নামানো হয়েছে।', 'success');
  };
  const mailNow = async () => {
    setBusy(true);
    try { const r = await backupMailRun(); notify(`ব্যাকআপ ইমেইল পাঠানো হয়েছে (${r.sentTo} ঠিকানায়)।`, 'success'); }
    catch { notify('ব্যাকআপ ইমেইল পাঠানো যায়নি। আবার চেষ্টা করুন।', 'error'); }
    finally { setBusy(false); }
  };
  return (
    <div className={`p-5 rounded-2xl border space-y-3 text-xs ${cardCls}`}>
      <h3 className="font-bold text-sm">🌳 GEDCOM ও সাপ্তাহিক ব্যাকআপ</h3>
      <p className="text-gray-500">GEDCOM ফাইল দিয়ে বংশতালিকা অন্য বংশবৃক্ষের অ্যাপে (যেমন Gramps, FamilySearch) ঢোকানো যায়।</p>
      <button onClick={downloadGed} className="px-4 py-2.5 rounded-xl font-bold bg-[#1E3F20] text-white border border-[#D4AF37]">GEDCOM (.ged) নামান</button>
      {isSuperAdmin && (
        <>
          <p className="text-gray-500 pt-2">প্রতি রবিবার ভোরে সব তথ্যের ব্যাকআপ আপনার ইমেইলে আসে (JSON, GEDCOM ও ছবির তালিকা)। এখনই একটি পাঠাতে:</p>
          <button disabled={busy} onClick={mailNow} className="px-4 py-2.5 rounded-xl font-bold border disabled:opacity-50">{busy ? 'পাঠানো হচ্ছে...' : 'এখনই ব্যাকআপ ইমেইল করুন'}</button>
        </>
      )}
    </div>
  );
}
