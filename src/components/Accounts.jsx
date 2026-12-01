import React, { useState, useEffect, useMemo } from 'react';
import { FAMILY_EMAIL, getSession, signIn, signOut, selectRows, rpc, accountCall } from '../lib/supabase';

// Personal member accounts: sign-up wizard, login form, forgot password, "my account" box and the admin approval list.

const nm = (s) => String(s || '').replace(/\s+/g, ' ').trim();
const toBn = (n) => String(n).replace(/\d/g, (d) => '০১২৩৪৫৬৭৮৯'[Number(d)]);
const fmtDate = (iso) => { try { return new Date(iso).toLocaleDateString('bn-BD', { timeZone: 'Asia/Dhaka' }); } catch { return ''; } };
const btn = 'w-full bg-[#1E3F20] text-white p-3.5 rounded-xl font-bold hover:bg-[#112212] transition-all border border-[#D4AF37] text-sm disabled:opacity-60';
const linkBtn = 'text-[11px] font-bold text-[#D4AF37] underline underline-offset-2';
const label = 'block text-[10px] text-gray-400 font-bold uppercase mb-1';
const PASS_HINT = 'কমপক্ষে ৮ অক্ষর, একটি অক্ষর ও একটি সংখ্যা';
const passOk = (p) => p.length >= 8 && /[A-Za-z]/.test(p) && /\d/.test(p);

function Msg({ text, ok }) {
  if (!text) return null;
  return <p role="alert" className={`text-[11px] font-bold p-2.5 rounded-lg ${ok ? 'bg-emerald-100 text-emerald-800' : 'bg-red-100 text-red-800'}`}>{text}</p>;
}


// ---------- Family-code login: code first, then "who are you?" from the member list ----------
export function FamilyLogin({ inputCls, onEnter }) {
  const [step, setStep] = useState('code'); // code | pick
  const [people, setPeople] = useState([]);
  const [query, setQuery] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const byId = useMemo(() => Object.fromEntries(people.map((m) => [m.id, m])), [people]);
  const results = useMemo(() => {
    const q = nm(query).toLowerCase();
    if (!q) return [];
    return people.filter((m) => nm(m.name).toLowerCase().includes(q)).slice(0, 30);
  }, [people, query]);
  const inp = `w-full border rounded-xl p-3 bg-transparent ${inputCls}`;

  const submitCode = async (e) => {
    e.preventDefault();
    const c = String(new FormData(e.currentTarget).get('familyCode') || '').trim().toLowerCase();
    setBusy(true); setErr('');
    try {
      await signIn(FAMILY_EMAIL, c);
      const rows = await selectRows('members', 'select=id,data');
      setPeople(rows.map((r) => r.data).filter((m) => m && m.name));
      setStep('pick');
    } catch (x) {
      await signOut();
      setErr(x.status === 400 ? 'পারিবারিক কোড সঠিক নয়!' : 'লগইন করা যায়নি, ইন্টারনেট সংযোগ দেখুন।');
    } finally { setBusy(false); }
  };

  if (step === 'code') {
    return (
      <form onSubmit={submitCode} className="space-y-4 text-xs">
        <div>
          <label className={`${label} flex items-center gap-1`}>পারিবারিক কোড</label>
          <input required name="familyCode" type="password" autoComplete="off" placeholder="পরিবারের গোপন কোড" className={inp} />
        </div>
        <Msg text={err} />
        <button type="submit" disabled={busy} className={btn}>{busy ? 'যাচাই করা হচ্ছে...' : 'এগিয়ে যান'}</button>
        <p className="text-[10px] text-gray-400 text-center">কোড ঠিক হলে আপনি তালিকা থেকে নিজের নাম বেছে নেবেন।</p>
      </form>
    );
  }
  return (
    <div className="space-y-3 text-xs">
      <p className="font-bold">আপনি কে?</p>
      <p className="text-[11px] text-gray-500">তালিকায় নিজের নাম খুঁজে বেছে নিন। শুধু পরিবারের সদস্যরাই ঢুকতে পারবেন।</p>
      <input aria-label="আপনি কে? নাম খুঁজুন" autoFocus value={query} onChange={(e) => setQuery(e.target.value)} placeholder="আপনার নাম লিখুন" className={inp} />
      <div className="space-y-1.5 max-h-64 overflow-y-auto">
        {query && results.length === 0 && <p className="text-[11px] text-gray-400 p-2">এই নামে কেউ নেই।</p>}
        {results.map((m) => {
          const father = byId[m.fatherId]?.name;
          return (
            <button key={m.id} type="button" onClick={() => onEnter({ id: m.id, name: nm(m.name) })}
              className={`w-full text-left p-3 rounded-xl border text-xs hover:border-[#D4AF37] ${inputCls}`}>
              <b>{nm(m.name)}</b>{father ? <span className="text-gray-400"> · পিতা: {nm(father)}</span> : null}
            </button>
          );
        })}
      </div>
      <button type="button" onClick={async () => { await signOut(); setStep('code'); setQuery(''); }} className={linkBtn}>← কোড বদলান</button>
    </div>
  );
}

// ---------- Login with e-mail and password ----------
export function AccountLogin({ inputCls, busy, onLogin, onSignup, onForgot }) {
  return (
    <form
      onSubmit={(e) => { e.preventDefault(); const f = new FormData(e.currentTarget); onLogin(String(f.get('acEmail') || '').trim(), String(f.get('acPassword') || '')); }}
      className="space-y-4 text-xs"
    >
      <div>
        <label className={label}>ইমেইল</label>
        <input required name="acEmail" type="email" autoComplete="email" placeholder="আপনার ইমেইল" className={`w-full border rounded-xl p-3 bg-transparent ${inputCls}`} />
      </div>
      <div>
        <label className={label}>পাসওয়ার্ড</label>
        <input required name="acPassword" type="password" autoComplete="current-password" placeholder="••••••••" className={`w-full border rounded-xl p-3 bg-transparent ${inputCls}`} />
      </div>
      <button type="submit" disabled={busy} className={btn}>{busy ? 'যাচাই করা হচ্ছে...' : 'আমার অ্যাকাউন্টে ঢুকুন'}</button>
      <div className="flex justify-between items-center pt-1">
        <button type="button" onClick={onSignup} className={linkBtn}>নতুন অ্যাকাউন্ট খুলুন</button>
        <button type="button" onClick={onForgot} className={linkBtn}>পাসওয়ার্ড ভুলে গেছেন?</button>
      </div>
    </form>
  );
}

// ---------- Sign-up wizard ----------
export function SignupFlow({ inputCls, onBack }) {
  const alreadyFamily = getSession()?.user?.email === FAMILY_EMAIL;
  const [step, setStep] = useState(alreadyFamily ? 'loading' : 'code'); // code | loading | pick | form | verify | done
  const [err, setErr] = useState('');
  const [info, setInfo] = useState('');
  const [busy, setBusy] = useState(false);
  const [people, setPeople] = useState([]);
  const [taken, setTaken] = useState(new Set());
  const [query, setQuery] = useState('');
  const [picked, setPicked] = useState(null); // member object or 'none'
  const [form, setForm] = useState({ email: '', phone: '', password: '', password2: '', requestedName: '', note: '' });
  const [code, setCode] = useState('');
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const loadPeople = async () => {
    const [rows, t] = await Promise.all([selectRows('members', 'select=id,data'), rpc('taken_member_ids').catch(() => [])]);
    setPeople(rows.map((r) => r.data).filter((m) => m && m.name));
    setTaken(new Set((t || []).map((x) => x.member_id)));
    setStep('pick');
  };

  useEffect(() => {
    if (step === 'loading') loadPeople().catch(() => { setErr('তালিকা আনা যায়নি। আবার চেষ্টা করুন।'); setStep('code'); });
  }, []);

  const byId = useMemo(() => Object.fromEntries(people.map((m) => [m.id, m])), [people]);
  const results = useMemo(() => {
    const q = nm(query).toLowerCase();
    if (!q) return [];
    return people.filter((m) => nm(m.name).toLowerCase().includes(q)).slice(0, 30);
  }, [people, query]);

  const submitCode = async (e) => {
    e.preventDefault();
    const c = String(new FormData(e.currentTarget).get('familyCode') || '').trim().toLowerCase();
    setBusy(true); setErr('');
    try { await signIn(FAMILY_EMAIL, c); await loadPeople(); }
    catch (x) { setErr(x.status === 400 ? 'পারিবারিক কোড সঠিক নয়।' : 'সংযোগ করা যায়নি, ইন্টারনেট দেখুন।'); }
    finally { setBusy(false); }
  };

  const submitForm = async (e) => {
    e.preventDefault();
    setErr('');
    if (!passOk(form.password)) { setErr(`পাসওয়ার্ডে ${PASS_HINT} থাকতে হবে।`); return; }
    if (form.password !== form.password2) { setErr('দুই জায়গার পাসওয়ার্ড মিলছে না।'); return; }
    setBusy(true);
    try {
      await accountCall('start_signup', {
        email: form.email, phone: form.phone, password: form.password,
        ...(picked === 'none' ? { requestedName: form.requestedName, note: form.note } : { memberId: picked.id }),
      });
      setStep('verify'); setInfo(`${form.email} ঠিকানায় ৬ সংখ্যার কোড পাঠানো হয়েছে।`);
    } catch (x) { setErr(x.message); }
    finally { setBusy(false); }
  };

  const submitVerify = async (e) => {
    e.preventDefault();
    setBusy(true); setErr('');
    try { await accountCall('verify_signup', { email: form.email, code }); setStep('done'); await signOut(); }
    catch (x) { setErr(x.message); }
    finally { setBusy(false); }
  };

  const resend = async () => {
    setErr(''); setInfo('');
    try { await accountCall('resend', { email: form.email }); setInfo('নতুন কোড পাঠানো হয়েছে।'); }
    catch (x) { setErr(x.message); }
  };

  const inp = `w-full border rounded-xl p-3 bg-transparent ${inputCls}`;
  const back = <button type="button" onClick={onBack} className={linkBtn}>← লগইনে ফিরুন</button>;

  if (step === 'loading') return <p className="text-xs text-center text-gray-400 py-6">তালিকা আনা হচ্ছে...</p>;

  if (step === 'code') {
    return (
      <form onSubmit={submitCode} className="space-y-4 text-xs">
        <p className="text-[11px] text-gray-500">নতুন অ্যাকাউন্ট খুলতে প্রথমে পরিবারের গোপন কোড লিখুন।</p>
        <div>
          <label className={label}>পারিবারিক কোড</label>
          <input required name="familyCode" type="password" autoComplete="off" placeholder="পরিবারের গোপন কোড" className={inp} />
        </div>
        <Msg text={err} />
        <button type="submit" disabled={busy} className={btn}>{busy ? 'যাচাই করা হচ্ছে...' : 'এগিয়ে যান'}</button>
        {back}
      </form>
    );
  }

  if (step === 'pick') {
    return (
      <div className="space-y-3 text-xs">
        <p className="font-bold">ধাপ ১: আপনি কে?</p>
        <p className="text-[11px] text-gray-500">তালিকায় নিজের নাম খুঁজে বেছে নিন।</p>
        <input aria-label="নাম খুঁজুন" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="আপনার নাম লিখুন" className={inp} />
        <div className="space-y-1.5 max-h-64 overflow-y-auto">
          {query && results.length === 0 && <p className="text-[11px] text-gray-400 p-2">এই নামে কেউ নেই।</p>}
          {results.map((m) => {
            const isTaken = taken.has(m.id);
            const father = byId[m.fatherId]?.name;
            return (
              <button key={m.id} type="button" disabled={isTaken} onClick={() => { setPicked(m); setStep('form'); setErr(''); }}
                className={`w-full text-left p-3 rounded-xl border text-xs flex items-center justify-between gap-2 ${isTaken ? 'opacity-50 cursor-not-allowed' : 'hover:border-[#D4AF37]'} ${inputCls}`}>
                <span><b>{nm(m.name)}</b>{father ? <span className="text-gray-400"> · পিতা: {nm(father)}</span> : null}</span>
                {isTaken && <span className="text-[10px] text-amber-600 font-bold">অ্যাকাউন্ট আছে</span>}
              </button>
            );
          })}
        </div>
        <button type="button" onClick={() => { setPicked('none'); setStep('form'); setErr(''); }} className={linkBtn}>আমি তালিকায় নেই</button>
        <div>{back}</div>
      </div>
    );
  }

  if (step === 'form') {
    return (
      <form onSubmit={submitForm} className="space-y-3 text-xs">
        <p className="font-bold">ধাপ ২: আপনার তথ্য</p>
        {picked === 'none' ? (
          <>
            <div><label className={label}>আপনার পুরো নাম</label><input required value={form.requestedName} onChange={set('requestedName')} className={inp} /></div>
            <div><label className={label}>পরিবারের সঙ্গে সম্পর্ক (কার সন্তান/স্ত্রী ইত্যাদি)</label><input required value={form.note} onChange={set('note')} placeholder="যেমন: অমুকের ছেলের স্ত্রী" className={inp} /></div>
          </>
        ) : (
          <p className="p-2.5 rounded-lg bg-emerald-50 text-emerald-900 font-bold">আপনি: {nm(picked.name)} <button type="button" onClick={() => setStep('pick')} className={`${linkBtn} ml-2`}>বদলান</button></p>
        )}
        <div><label className={label}>ইমেইল</label><input required type="email" autoComplete="email" value={form.email} onChange={set('email')} className={inp} /></div>
        <div><label className={label}>ফোন নম্বর (বাধ্যতামূলক)</label><input required type="tel" autoComplete="tel" value={form.phone} onChange={set('phone')} placeholder="01XXXXXXXXX" className={inp} /></div>
        <div><label className={label}>পাসওয়ার্ড ({PASS_HINT})</label><input required type="password" autoComplete="new-password" value={form.password} onChange={set('password')} className={inp} /></div>
        <div><label className={label}>আবার পাসওয়ার্ড</label><input required type="password" autoComplete="new-password" value={form.password2} onChange={set('password2')} className={inp} /></div>
        <p className="text-[10px] text-gray-400">আপনার ফোন নম্বর প্রথমে গোপন থাকবে। পরে নিজের অ্যাকাউন্ট থেকে পাবলিক করতে পারবেন।</p>
        <Msg text={err} />
        <button type="submit" disabled={busy} className={btn}>{busy ? 'কোড পাঠানো হচ্ছে...' : 'ইমেইলে কোড পাঠান'}</button>
        {back}
      </form>
    );
  }

  if (step === 'verify') {
    return (
      <form onSubmit={submitVerify} className="space-y-3 text-xs">
        <p className="font-bold">ধাপ ৩: ইমেইল যাচাই</p>
        <Msg text={info} ok />
        <div><label className={label}>৬ সংখ্যার কোড</label>
          <input required inputMode="numeric" maxLength={6} pattern="[0-9]{6}" value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))} placeholder="______" className={`${inp} text-center text-lg tracking-[0.4em]`} />
        </div>
        <Msg text={err} />
        <button type="submit" disabled={busy || code.length !== 6} className={btn}>{busy ? 'যাচাই হচ্ছে...' : 'যাচাই করুন'}</button>
        <div className="flex justify-between"><button type="button" onClick={resend} className={linkBtn}>আবার কোড পাঠান</button>{back}</div>
        <p className="text-[10px] text-gray-400">ইনবক্সে না পেলে স্প্যাম ফোল্ডার দেখুন।</p>
      </form>
    );
  }

  return (
    <div className="space-y-4 text-xs text-center">
      <div className="text-4xl">✅</div>
      <p className="font-bold text-sm">ইমেইল যাচাই হয়েছে</p>
      <p className="text-[11px] text-gray-500">আপনার আবেদন অ্যাডমিনের কাছে গেছে। অনুমোদন হলে ইমেইলে জানানো হবে, তারপর ইমেইল ও পাসওয়ার্ড দিয়ে ঢুকতে পারবেন।</p>
      <button type="button" onClick={onBack} className={btn}>লগইন পাতায় ফিরুন</button>
    </div>
  );
}

// ---------- Forgot password ----------
export function ForgotFlow({ inputCls, onBack }) {
  const [step, setStep] = useState('email'); // email | reset | done
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [pw, setPw] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const inp = `w-full border rounded-xl p-3 bg-transparent ${inputCls}`;
  const back = <button type="button" onClick={onBack} className={linkBtn}>← লগইনে ফিরুন</button>;

  const sendCode = async (e) => {
    e.preventDefault(); setBusy(true); setErr('');
    try { await accountCall('forgot', { email }, false); setStep('reset'); }
    catch (x) { setErr(x.message); }
    finally { setBusy(false); }
  };
  const reset = async (e) => {
    e.preventDefault(); setErr('');
    if (!passOk(pw)) { setErr(`পাসওয়ার্ডে ${PASS_HINT} থাকতে হবে।`); return; }
    setBusy(true);
    try { await accountCall('reset_password', { email, code, password: pw }, false); setStep('done'); }
    catch (x) { setErr(x.message); }
    finally { setBusy(false); }
  };

  if (step === 'email') {
    return (
      <form onSubmit={sendCode} className="space-y-4 text-xs">
        <p className="font-bold">পাসওয়ার্ড বদল</p>
        <div><label className={label}>অ্যাকাউন্টের ইমেইল</label><input required type="email" value={email} onChange={(e) => setEmail(e.target.value)} className={inp} /></div>
        <Msg text={err} />
        <button type="submit" disabled={busy} className={btn}>{busy ? 'পাঠানো হচ্ছে...' : 'কোড পাঠান'}</button>
        {back}
      </form>
    );
  }
  if (step === 'reset') {
    return (
      <form onSubmit={reset} className="space-y-3 text-xs">
        <Msg ok text="ইমেইলটি আমাদের অনুমোদিত অ্যাকাউন্টের হলে ৬ সংখ্যার কোড গেছে।" />
        <div><label className={label}>কোড</label><input required inputMode="numeric" maxLength={6} value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))} className={`${inp} text-center text-lg tracking-[0.4em]`} /></div>
        <div><label className={label}>নতুন পাসওয়ার্ড ({PASS_HINT})</label><input required type="password" autoComplete="new-password" value={pw} onChange={(e) => setPw(e.target.value)} className={inp} /></div>
        <Msg text={err} />
        <button type="submit" disabled={busy || code.length !== 6} className={btn}>{busy ? 'বদলানো হচ্ছে...' : 'পাসওয়ার্ড বদলান'}</button>
        {back}
      </form>
    );
  }
  return (
    <div className="space-y-4 text-xs text-center">
      <div className="text-4xl">✅</div>
      <p className="font-bold">পাসওয়ার্ড বদলানো হয়েছে</p>
      <button type="button" onClick={onBack} className={btn}>লগইন করুন</button>
    </div>
  );
}

// ---------- "My account" box for a signed-in member ----------
export function MyAccountModal({ account, name, inputCls, onClose, onSaved, onLogout }) {
  const [phone, setPhone] = useState(account.phone || '');
  const [isPublic, setIsPublic] = useState(!!account.phone_public);
  const [msg, setMsg] = useState(null);
  const [busy, setBusy] = useState(false);
  const save = async () => {
    setBusy(true); setMsg(null);
    try {
      await rpc('set_my_phone', { p_phone: phone, p_public: isPublic });
      onSaved({ ...account, phone: phone.replace(/[^0-9+]/g, ''), phone_public: isPublic });
      setMsg({ ok: true, text: 'সংরক্ষিত হয়েছে।' });
    } catch { setMsg({ ok: false, text: 'সংরক্ষণ করা যায়নি। ফোন নম্বর সঠিক কি না দেখুন।' }); }
    finally { setBusy(false); }
  };
  return (
    <div className="fixed inset-0 z-[70] bg-black/60 flex overflow-y-auto p-4" onClick={onClose}>
      <div className="m-auto w-full max-w-sm rounded-2xl bg-white dark:bg-[#163018] text-gray-900 dark:text-white p-5 space-y-4 text-xs border-2 border-[#D4AF37]/50" onClick={(e) => e.stopPropagation()}>
        <div className="flex justify-between items-center">
          <h3 className="font-bold text-sm">👤 আমার অ্যাকাউন্ট</h3>
          <button onClick={onClose} aria-label="বন্ধ করুন" className="px-2 py-1 rounded-lg bg-black/10 font-bold">✕ বন্ধ</button>
        </div>
        <p><b>{name}</b><br /><span className="text-gray-500">{account.email}</span></p>
        <div>
          <label className={label}>ফোন নম্বর</label>
          <div className="flex gap-2 items-center">
            <input type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} className={`flex-1 border rounded-xl p-3 bg-transparent ${inputCls}`} />
            <select aria-label="ফোন নম্বর দেখানোর ধরন" value={isPublic ? 'public' : 'private'} onChange={(e) => setIsPublic(e.target.value === 'public')} className={`border rounded-xl p-3 bg-transparent ${inputCls}`}>
              <option value="private">🔒 প্রাইভেট</option>
              <option value="public">🌐 পাবলিক</option>
            </select>
          </div>
          <p className="text-[10px] text-gray-400 mt-1">প্রাইভেট হলে শুধু অ্যাডমিন দেখবেন। পাবলিক হলে সব সদস্য আপনার প্রোফাইলে নম্বর দেখবেন।</p>
        </div>
        <Msg text={msg?.text} ok={msg?.ok} />
        <button onClick={save} disabled={busy} className={btn}>{busy ? 'সংরক্ষণ হচ্ছে...' : 'সংরক্ষণ করুন'}</button>
        <button onClick={onLogout} className="w-full text-red-500 font-bold p-2">লগআউট</button>
      </div>
    </div>
  );
}

// ---------- Admin: approve / reject / disable ----------
const STATUS = { pending_email: 'ইমেইল যাচাই বাকি', pending_approval: 'অনুমোদনের অপেক্ষায়', approved: 'সক্রিয়', disabled: 'বন্ধ' };

export function AccountsAdmin({ rows, members, reload, notify, inputCls, cardCls , onLog }) {
  const [choice, setChoice] = useState({});
  const [busyId, setBusyId] = useState('');
  const [tempPw, setTempPw] = useState(null);
  const nameOf = (id) => nm(members.find((m) => m.id === id)?.name) || '—';
  const sorted = (st) => rows.filter((r) => r.status === st);

  const act = async (action, row, extra = {}) => {
    if (action === 'reject' && !window.confirm('এই আবেদন বাতিল করবেন?')) return;
    if (action === 'disable' && !window.confirm('এই অ্যাকাউন্ট বন্ধ করবেন?')) return;
    setBusyId(row.user_id);
    try {
      const r = await accountCall(action, { userId: row.user_id, ...extra });
      if (action === 'admin_reset') { setTempPw({ id: row.user_id, pw: r.password }); onLog?.('সদস্যের পাসওয়ার্ড অ্যাডমিন রিসেট করেছেন'); }
      else notify(action === 'approve' ? 'অনুমোদন করা হয়েছে।' : 'সম্পন্ন হয়েছে।', 'success');
      await reload();
    } catch (x) { notify(x.message, 'error'); }
    finally { setBusyId(''); }
  };

  const Row = ({ r, children }) => (
    <div className={`p-3 rounded-xl border text-xs space-y-2 ${cardCls}`}>
      <div className="flex flex-wrap justify-between gap-2">
        <div>
          <p className="font-bold">{r.member_id ? nameOf(r.member_id) : `${r.requested_name} (তালিকায় নেই)`}</p>
          <p className="text-gray-500 break-all">{r.email} · {r.phone} · {r.phone_public ? '🌐 পাবলিক' : '🔒 প্রাইভেট'}</p>
          {r.note && <p className="text-gray-500">সম্পর্ক: {r.note}</p>}
          <p className="text-[10px] text-gray-400">আবেদন: {fmtDate(r.created_at)}</p>
        </div>
        <span className="text-[10px] font-bold px-2 py-1 rounded-full bg-black/5 h-fit">{STATUS[r.status] || r.status}</span>
      </div>
      {children}
    </div>
  );

  const pending = sorted('pending_approval');
  return (
    <div className="space-y-5">
      <div>
        <h3 className="font-bold text-sm mb-2">⏳ অনুমোদনের অপেক্ষায় ({toBn(pending.length)})</h3>
        {pending.length === 0 && <p className="text-xs text-gray-400 p-3">কোনো নতুন আবেদন নেই।</p>}
        <div className="space-y-2">
          {pending.map((r) => (
            <Row key={r.user_id} r={r}>
              {!r.member_id && (
                <div>
                  <label className={label}>কোন সদস্যের সঙ্গে যুক্ত হবে?</label>
                  <select value={choice[r.user_id] || ''} onChange={(e) => setChoice((c) => ({ ...c, [r.user_id]: e.target.value }))} className={`w-full border rounded-xl p-2.5 bg-transparent ${inputCls}`}>
                    <option value="">— বেছে নিন —</option>
                    {members.map((m) => <option key={m.id} value={m.id}>{nm(m.name)}</option>)}
                  </select>
                  <p className="text-[10px] text-gray-400 mt-1">তালিকায় না থাকলে আগে "নতুন সদস্য যোগ করুন" থেকে যোগ করুন।</p>
                </div>
              )}
              <div className="flex gap-2">
                <button disabled={busyId === r.user_id || (!r.member_id && !choice[r.user_id])} onClick={() => act('approve', r, { memberId: r.member_id || choice[r.user_id] })} className="px-4 py-2 rounded-lg bg-emerald-700 text-white font-bold disabled:opacity-50">অনুমোদন</button>
                <button disabled={busyId === r.user_id} onClick={() => act('reject', r)} className="px-4 py-2 rounded-lg bg-red-600 text-white font-bold disabled:opacity-50">বাতিল</button>
              </div>
            </Row>
          ))}
        </div>
      </div>

      <div>
        <h3 className="font-bold text-sm mb-2">✅ সক্রিয় ও বন্ধ অ্যাকাউন্ট ({toBn(sorted('approved').length + sorted('disabled').length)})</h3>
        <div className="space-y-2">
          {[...sorted('approved'), ...sorted('disabled')].map((r) => (
            <Row key={r.user_id} r={r}>
              <div className="flex flex-wrap gap-2">
                {r.status === 'approved'
                  ? <button disabled={busyId === r.user_id} onClick={() => act('disable', r)} className="px-3 py-1.5 rounded-lg bg-amber-600 text-white font-bold">বন্ধ করুন</button>
                  : <button disabled={busyId === r.user_id} onClick={() => act('enable', r)} className="px-3 py-1.5 rounded-lg bg-emerald-700 text-white font-bold">চালু করুন</button>}
                <button disabled={busyId === r.user_id} onClick={() => { if (window.confirm('একটি অস্থায়ী পাসওয়ার্ড তৈরি হবে, আগের পাসওয়ার্ড আর চলবে না। এগোবেন?')) act('admin_reset', r); }} className="px-3 py-1.5 rounded-lg border font-bold">নতুন অস্থায়ী পাসওয়ার্ড</button>
              </div>
              {tempPw?.id === r.user_id && (
                <p className="p-2 rounded-lg bg-amber-50 text-amber-900 font-bold">অস্থায়ী পাসওয়ার্ড: <span className="font-mono select-all">{tempPw.pw}</span> — সদস্যকে জানান, এটি আর দেখানো হবে না।</p>
              )}
            </Row>
          ))}
        </div>
      </div>

      {sorted('pending_email').length > 0 && (
        <p className="text-[11px] text-gray-400">ইমেইল যাচাই বাকি: {toBn(sorted('pending_email').length)} জন (২৪ ঘণ্টা পরে নিজে থেকে মুছে যাবে)।</p>
      )}
    </div>
  );
}
