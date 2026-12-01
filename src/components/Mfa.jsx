import React, { useEffect, useState } from 'react';
import { mfaFactors, mfaEnroll, mfaVerify, mfaRemove } from '../lib/supabase.js';

const field = 'w-full border rounded-xl p-3 bg-transparent text-center tracking-[0.4em] text-lg';

// Asks for the 6 digit code after the password was accepted.
export function MfaCodeForm({ factorId, busy, onDone, onCancel, inputCls = '' }) {
  const [code, setCode] = useState('');
  const [err, setErr] = useState('');
  const [wait, setWait] = useState(false);
  const submit = async (e) => {
    e.preventDefault();
    setWait(true); setErr('');
    try {
      await mfaVerify(factorId, code);
      await onDone();
    } catch (ex) {
      setErr(ex.status === 400 || ex.status === 422 ? 'কোডটি সঠিক নয় বা সময় শেষ। অ্যাপের নতুন কোড দিন।' : 'যাচাই করা যায়নি, আবার চেষ্টা করুন।');
      setCode('');
    } finally { setWait(false); }
  };
  return (
    <form onSubmit={submit} className="space-y-4 text-xs">
      <div className="p-3 bg-amber-50 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-800 rounded-xl">
        <p className="font-bold text-amber-800 dark:text-[#D4AF37] mb-1">🔐 ২-ধাপ যাচাই</p>
        <p className="text-[11px] text-gray-600 dark:text-gray-400">ফোনের অথেন্টিকেটর অ্যাপে দেখানো ৬ সংখ্যার কোডটি লিখুন।</p>
      </div>
      <input name="mfaCode" aria-label="৬ সংখ্যার কোড" inputMode="numeric" autoComplete="one-time-code" maxLength={6} required autoFocus
        value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))} className={`${field} ${inputCls}`} placeholder="••••••" />
      {err && <p className="text-red-500 font-bold">{err}</p>}
      <button type="submit" disabled={wait || busy || code.length !== 6} className="w-full bg-[#1E3F20] text-white p-3.5 rounded-xl font-bold border border-[#D4AF37] text-sm disabled:opacity-50">
        {wait ? 'যাচাই হচ্ছে...' : 'যাচাই করে প্রবেশ করুন'}
      </button>
      <button type="button" onClick={onCancel} className="w-full text-[11px] text-gray-500 underline">← ফিরে যান</button>
    </form>
  );
}

// Admin tab: turn two-step verification on or off.
export function SecurityPanel({ cardCls = '', onLog }) {
  const [factors, setFactors] = useState(null);
  const [enroll, setEnroll] = useState(null);
  const [code, setCode] = useState('');
  const [msg, setMsg] = useState('');
  const [wait, setWait] = useState(false);

  const load = async () => {
    try { setFactors(await mfaFactors()); } catch { setFactors([]); setMsg('অবস্থা জানা যায়নি।'); }
  };
  useEffect(() => { load(); }, []);

  const start = async () => {
    setWait(true); setMsg('');
    try { setEnroll(await mfaEnroll()); } catch { setMsg('শুরু করা যায়নি, আবার চেষ্টা করুন।'); }
    setWait(false);
  };
  const confirm = async (e) => {
    e.preventDefault();
    setWait(true); setMsg('');
    try {
      await mfaVerify(enroll.id, code);
      setEnroll(null); setCode('');
      onLog?.('২-ধাপ যাচাই চালু করা হয়েছে'); setMsg('✅ ২-ধাপ যাচাই চালু হয়েছে। এরপর থেকে লগইনে কোড লাগবে।');
      await load();
    } catch { setMsg('কোডটি সঠিক নয়। অ্যাপের বর্তমান কোড দিন।'); setCode(''); }
    setWait(false);
  };
  const off = async () => {
    if (!window.confirm('২-ধাপ যাচাই বন্ধ করবেন? অ্যাকাউন্টের নিরাপত্তা কমে যাবে।')) return;
    setWait(true); setMsg('');
    try { for (const f of factors) await mfaRemove(f.id); onLog?.('২-ধাপ যাচাই বন্ধ করা হয়েছে'); setMsg('২-ধাপ যাচাই বন্ধ করা হয়েছে।'); await load(); }
    catch { setMsg('বন্ধ করা যায়নি।'); }
    setWait(false);
  };

  const on = factors && factors.length > 0;
  return (
    <div className={`p-6 rounded-2xl border space-y-4 text-xs ${cardCls}`}>
      <h3 className="font-bold text-sm">🔐 ২-ধাপ যাচাই (অথেন্টিকেটর অ্যাপ)</h3>
      {factors === null && <p>দেখা হচ্ছে...</p>}
      {factors && !on && !enroll && (
        <>
          <p className="text-gray-500">চালু করলে পাসওয়ার্ডের পরে ফোনের অ্যাপের ৬ সংখ্যার কোডও লাগবে। পাসওয়ার্ড ফাঁস হলেও কেউ ঢুকতে পারবে না।</p>
          <button disabled={wait} onClick={start} className="px-4 py-2.5 rounded-xl bg-[#1E3F20] text-white font-bold border border-[#D4AF37]">চালু করুন</button>
        </>
      )}
      {enroll && (
        <form onSubmit={confirm} className="space-y-3">
          <ol className="list-decimal pl-4 space-y-1 text-gray-600 dark:text-gray-300">
            <li>ফোনে Google Authenticator (বা অনুরূপ অ্যাপ) খুলুন।</li>
            <li>"+" চেপে নিচের QR কোড স্ক্যান করুন।</li>
            <li>অ্যাপে দেখানো ৬ সংখ্যার কোডটি নিচে লিখুন।</li>
          </ol>
          <div className="bg-white p-2 rounded-xl inline-block w-44 h-44" dangerouslySetInnerHTML={{ __html: enroll.qr }} />
          <p className="text-[11px] text-gray-500">স্ক্যান না হলে অ্যাপে এই কী হাতে লিখুন: <b className="font-mono select-all break-all">{enroll.secret}</b></p>
          <input aria-label="৬ সংখ্যার কোড" inputMode="numeric" maxLength={6} value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))} className={`${field} max-w-xs`} placeholder="••••••" />
          <div className="flex gap-2">
            <button type="submit" disabled={wait || code.length !== 6} className="px-4 py-2.5 rounded-xl bg-[#1E3F20] text-white font-bold border border-[#D4AF37] disabled:opacity-50">নিশ্চিত করুন</button>
            <button type="button" onClick={() => { setEnroll(null); setCode(''); }} className="px-4 py-2.5 rounded-xl border">বাতিল</button>
          </div>
        </form>
      )}
      {on && (
        <>
          <p className="font-bold text-green-700 dark:text-green-400">✅ ২-ধাপ যাচাই চালু আছে।</p>
          <p className="text-gray-500">ফোন হারালে: Supabase ড্যাশবোর্ড → Authentication → Users → আপনার ইউজার → MFA factor মুছুন। তারপর শুধু পাসওয়ার্ডে ঢুকে আবার চালু করুন।</p>
          <button disabled={wait} onClick={off} className="px-4 py-2.5 rounded-xl border border-red-400 text-red-600 font-bold">বন্ধ করুন</button>
        </>
      )}
      {msg && <p className="font-bold">{msg}</p>}
    </div>
  );
}
