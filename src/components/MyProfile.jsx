import { useState, useEffect, useRef } from 'react';
import { rpc, selectRows, uploadOwnPhoto, uploadFamilyPhoto } from '@/lib/supabase';
import { Lightbox } from './Lightbox';
import { ImageCropper } from './ImageCropper';
import { knownDob, knownPob, knownBio } from '@/lib/placeholders';
import { EduFields, cleanEdu, eduText } from './Extras6';

const FIELDS = [
  ['profession', 'পেশা', 'text'], ['address', 'ঠিকানা', 'text'], ['pob', 'জন্মস্থান / জেলা', 'text'],
  ['dob', 'জন্ম তারিখ', 'date'], ['marriageDate', 'বিবাহের তারিখ', 'date'],
];
const LONG = [
  ['bio', 'জীবনকথা'], ['personalLife', 'ব্যক্তিগত জীবন'], ['achievements', 'অর্জন'],
  ['values', 'ব্যক্তিত্ব ও মূল্যবোধ'], ['contributions', 'অবদান'], ['legacy', 'রেখে যাওয়া স্মৃতি'],
];
const startValue = (m, k) => (k === 'dob' ? knownDob(m) || '' : k === 'pob' ? knownPob(m) || '' : k === 'bio' ? knownBio(m) : m[k] || '');
const eduOf = (m) => {
  try { const v = typeof m.educationJson === 'string' ? JSON.parse(m.educationJson || '[]') : m.educationJson; return Array.isArray(v) ? v : []; } catch { return []; }
};

const toBn = (n) => String(n).replace(/\d/g, d => '০১২৩৪৫৬৭৮৯'[d]);
const MONTHS = ['জানুয়ারি', 'ফেব্রুয়ারি', 'মার্চ', 'এপ্রিল', 'মে', 'জুন', 'জুলাই', 'আগস্ট', 'সেপ্টেম্বর', 'অক্টোবর', 'নভেম্বর', 'ডিসেম্বর'];
const bnDate = (v) => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(v || ''); return m ? `${toBn(Number(m[3]))} ${MONTHS[Number(m[2]) - 1]} ${toBn(m[1])}` : (v || ''); };
const ROLES = { Father: 'পিতা', Mother: 'মাতা', Child: 'সন্তান', Son: 'পুত্র', Daughter: 'কন্যা', Spouse: 'সঙ্গী', Husband: 'স্বামী', Wife: 'স্ত্রী', Grandfather: 'দাদা/নানা', Grandmother: 'দাদি/নানি', Sibling: 'ভাই/বোন', Brother: 'ভাই', Sister: 'বোন' };
const roleBn = (r) => ROLES[r] || r;

// A Facebook-style page for the signed-in member's own profile. Every change is a request the super admin approves.
export function MyProfile({ member, account = null, family = false, readOnly = false, phoneText = '', extra = null, members, inputCls, notify, onClose, onSaved, onLogout }) {
  const [edit, setEdit] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const [photos, setPhotos] = useState({ avatar: '', cover: '' });
  const [waiting, setWaiting] = useState(false);
  const [phone, setPhone] = useState(account?.phone || '');
  const [isPublic, setIsPublic] = useState(!!account?.phone_public);
  const [phoneMsg, setPhoneMsg] = useState(null);
  const [crop, setCrop] = useState(null);
  const [zoomSrc, setZoomSrc] = useState('');
  const avatarInput = useRef(null);
  const coverInput = useRef(null);

  useEffect(() => {
    if (family || readOnly) return;
    selectRows('pending_members', 'select=id&data->>kind=eq.correction').then(r => setWaiting(r.length > 0)).catch(() => {});
  }, []);

  const name = member?.name || '';
  const nameOf = (id) => members.find(m => m.id === id)?.name || 'অনির্ধারিত';
  const kids = member ? members.filter(m => m.fatherId === member.id || m.motherId === member.id) : [];
  const avatar = photos.avatar || member?.avatar;
  const cover = photos.cover || member?.cover;

  const pick = (key) => (e) => {
    const input = e.target;
    const file = input.files && input.files[0];
    if (!file) return;
    if (!/^image\//.test(file.type)) { setMsg('❌ শুধু ছবি বেছে নিন।'); input.value = ''; return; }
    setCrop({ key, file });
    input.value = '';
  };

  const uploadCropped = async (blob) => {
    const key = crop.key;
    setCrop(null); setBusy(true); setMsg('ছবি আপলোড হচ্ছে...'); setEdit(true);
    try {
      const url = await (family ? uploadFamilyPhoto : uploadOwnPhoto)(blob);
      setPhotos(p => ({ ...p, [key]: url }));
      setMsg('✅ ছবি লোড হয়েছে। নিচে "অনুরোধ পাঠান" চাপুন।');
    } catch { setMsg('❌ ছবি আপলোড করা যায়নি। অন্য ছবি দিয়ে চেষ্টা করুন।'); notify?.('ছবি আপলোড করা যায়নি।', 'error'); }
    finally { setBusy(false); }
  };

  const submit = async (e) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const p = { targetId: member.id, avatar: photos.avatar, cover: photos.cover };
    for (const [k] of [...FIELDS, ...LONG]) {
      const v = String(f.get(k) || '').trim();
      p[k] = v !== String(startValue(member, k)).trim() ? v : '';
    }
    p.education = '';
    if (family) { p.phone = String(f.get('famPhone') || '').trim(); p.phonePublic = f.get('famPhonePublic') === 'public'; }
    try {
      const l = cleanEdu(JSON.parse(f.get('eduJson') || '[]'));
      if (JSON.stringify(l) !== JSON.stringify(cleanEdu(eduOf(member))) && l.length) p.educationJson = JSON.stringify(l);
    } catch { /* unchanged */ }
    setBusy(true); setMsg('');
    try {
      await rpc(family ? 'submit_family_edit' : 'submit_correction_request', { p });
      setPhotos({ avatar: '', cover: '' }); setWaiting(true); setEdit(false);
      setMsg('✅ অনুরোধ পাঠানো হয়েছে। সুপার অ্যাডমিন অনুমোদন দিলে তথ্য বদলাবে।');
      notify?.('অনুরোধ পাঠানো হয়েছে।', 'success');
    } catch (err) {
      const m = String(err.message || '');
      setMsg('❌ ' + (m.includes('nothing to change') ? 'কোনো তথ্য বদলানো হয়নি।' : m.includes('only your own') ? 'শুধু নিজের প্রোফাইল বদলানো যায়।' : m.includes('bad phone') ? 'ফোন নম্বর সঠিক নয়।' : 'পাঠানো যায়নি, আবার চেষ্টা করুন।'));
    } finally { setBusy(false); }
  };

  const savePhone = async () => {
    setBusy(true); setPhoneMsg(null);
    try {
      await rpc('set_my_phone', { p_phone: phone, p_public: isPublic });
      onSaved({ ...account, phone: phone.replace(/[^0-9+]/g, ''), phone_public: isPublic });
      setPhoneMsg({ ok: true, text: 'সংরক্ষিত হয়েছে।' });
    } catch { setPhoneMsg({ ok: false, text: 'সংরক্ষণ করা যায়নি। ফোন নম্বর সঠিক কি না দেখুন।' }); }
    finally { setBusy(false); }
  };

  const camera = (key, cls) => (
    <button type="button" disabled={busy} onClick={(e) => { e.stopPropagation(); (key === 'avatar' ? avatarInput : coverInput).current?.click(); }}
      className={`absolute z-10 bg-black/60 hover:bg-black/80 disabled:opacity-60 text-white rounded-full px-3 py-2 text-xs font-bold ${cls}`} aria-label={key === 'avatar' ? 'প্রোফাইল ছবি বদলান' : 'কভার ছবি বদলান'}>
      📷{key === 'cover' ? ' কভার' : ''}
    </button>
  );
  const info = (icon, label, value) => (value ? (
    <div className="flex gap-3 items-start py-2.5 border-b border-black/5 dark:border-white/10 last:border-0">
      <span className="text-base leading-6">{icon}</span>
      <div className="min-w-0"><p className="text-[10px] text-gray-400 font-bold">{label}</p><p className="text-[13px] font-semibold break-words leading-relaxed">{value}</p></div>
    </div>
  ) : null);

  return (
    <div className="fixed inset-0 z-[70] bg-black/60 flex overflow-y-auto sm:p-4" onClick={onClose}>
      <div className="m-auto w-full max-w-xl sm:rounded-3xl overflow-hidden bg-white dark:bg-[#163018] text-gray-900 dark:text-white border-2 border-[#D4AF37]/50 min-h-full sm:min-h-0" onClick={(e) => e.stopPropagation()}>
        <div className={`relative h-36 sm:h-44 bg-[#1E3F20] bg-cover bg-center ${cover ? 'cursor-zoom-in' : ''}`} style={cover ? { backgroundImage: `url(${cover})` } : undefined} onClick={() => cover && setZoomSrc(cover)}>
          <button onClick={(e) => { e.stopPropagation(); onClose(); }} aria-label="বন্ধ করুন" className="absolute top-3 right-3 px-3 py-1.5 rounded-full bg-black/60 text-white text-xs font-bold">✕ বন্ধ</button>
          {member && !readOnly && camera('cover', 'bottom-3 right-3')}
          <input ref={coverInput} type="file" accept="image/*" className="sr-only" tabIndex={-1} onChange={pick('cover')} />
          <input ref={avatarInput} type="file" accept="image/*" className="sr-only" tabIndex={-1} onChange={pick('avatar')} />
        </div>
        <div className="px-5 pb-6 -mt-12 relative space-y-4">
          <div className="relative w-24 h-24">
            {avatar
              ? <img src={avatar} alt={name} onClick={() => setZoomSrc(avatar)} className="cursor-zoom-in w-24 h-24 rounded-full object-cover border-4 border-white dark:border-[#163018] shadow-xl bg-white" />
              : <div className="w-24 h-24 rounded-full border-4 border-white dark:border-[#163018] shadow-xl bg-[#1E3F20] text-[#D4AF37] flex items-center justify-center text-3xl font-extrabold">{(name || '?').slice(0, 1)}</div>}
            {member && !readOnly && camera('avatar', '-bottom-1 -right-1')}
          </div>
          <div>
            <h2 className="text-xl font-extrabold">{name || 'আমার প্রোফাইল'}</h2>
            {member?.role && <span className="inline-block bg-[#D4AF37]/20 text-[#8a6d1d] dark:text-[#D4AF37] font-bold text-[10px] px-3 py-1 rounded-full mt-1">{member.isDeceased ? 'মরহুম' : roleBn(member.role)}</span>}
            <p className="text-[11px] text-gray-500 mt-1 break-all">{account?.email || ''}</p>
          </div>

          {waiting && !readOnly && <p className="text-[11px] font-bold text-amber-600 p-2.5 rounded-xl bg-amber-500/10">⏳ আপনার একটি অনুরোধ অনুমোদনের অপেক্ষায় আছে। নতুন পাঠালে সেটি বদলে যাবে।</p>}
          {msg && <p className="text-xs font-bold break-words">{msg}</p>}

          {!member && <p className="text-xs text-gray-500">আপনার অ্যাকাউন্ট এখনো কোনো সদস্যের সঙ্গে যুক্ত হয়নি।</p>}

          {member && (!edit || readOnly) && (
            <div className="space-y-3">
              {!readOnly && <button type="button" onClick={() => { setEdit(true); setMsg(''); }} className="w-full text-xs font-bold px-3 py-2.5 rounded-xl bg-emerald-700 text-white">✏️ প্রোফাইল এডিট</button>}
              {knownBio(member) && <p className="text-[13px] italic leading-relaxed text-gray-600 dark:text-gray-300 p-3 rounded-xl bg-[#D4AF37]/10">“{knownBio(member)}”</p>}
              <div className="rounded-2xl border border-black/10 dark:border-white/10 px-4">
                {info('🎂', 'জন্ম', bnDate(startValue(member, 'dob')))}
                {info('📍', 'জন্মস্থান', startValue(member, 'pob'))}
                {info('💼', 'পেশা', member.profession)}
                {info('🎓', 'শিক্ষা', eduText(eduOf(member)) || member.education)}
                {info('🏠', 'ঠিকানা', member.address)}
                {readOnly
                  ? (!member.isDeceased && info('📞', 'ফোন', phoneText ? toBn(phoneText) : 'গোপন'))
                  : info('📞', 'ফোন', account?.phone ? toBn(account.phone) + (account.phone_public ? ' (পাবলিক)' : ' (প্রাইভেট)') : '')}
                {member.isDeceased && info('🕊️', 'মৃত্যু', bnDate(member.deathDate))}
                {info('💒', 'বিবাহের তারিখ', bnDate(member.marriageDate))}
              </div>
              {(member.fatherId || member.motherId || member.spouseId || kids.length > 0) && (
                <div className="rounded-2xl border border-black/10 dark:border-white/10 px-4">
                  {info('👨', 'পিতা', member.fatherId && nameOf(member.fatherId))}
                  {info('👩', 'মাতা', member.motherId && nameOf(member.motherId))}
                  {info('💍', 'সঙ্গী', member.spouseId && nameOf(member.spouseId))}
                  {info('👶', 'সন্তান', kids.length ? kids.map(k => k.name).join(', ') : '')}
                </div>
              )}
              {LONG.slice(1).filter(([k]) => member[k]).map(([k, l]) => (
                <div key={k} className="rounded-2xl border border-black/10 dark:border-white/10 p-4"><p className="text-[10px] text-gray-400 font-bold mb-1">{l}</p><p className="text-[13px] leading-relaxed whitespace-pre-line">{member[k]}</p></div>
              ))}
              {!readOnly && <p className="text-[10px] text-gray-400 text-center">বাবা-মা, সঙ্গী ও সন্তানের সম্পর্ক শুধু সুপার অ্যাডমিন বদলাতে পারেন।</p>}
              {extra}
            </div>
          )}

          {member && edit && !readOnly && (
            <form onSubmit={submit} className="space-y-2">
              <p className="text-[11px] text-gray-400">যা বদলাতে চান বদলান। সুপার অ্যাডমিন অনুমোদন দিলে চালু হবে। ছবি বদলাতে ছবির ওপরের 📷 চাপুন।</p>
              <div className="grid grid-cols-2 gap-2">
                {FIELDS.map(([k, l, t]) => (
                  <div key={k}><label className="block text-[10px] text-gray-400 font-bold uppercase mb-1">{l}</label>
                    <input name={k} type={t} defaultValue={startValue(member, k)} className={inputCls} /></div>
                ))}
              </div>
              {family && (
                <div>
                  <label className="block text-[10px] text-gray-400 font-bold uppercase mb-1">ফোন নম্বর (অনুমোদনের পর চালু হবে)</label>
                  <div className="flex gap-2">
                    <input name="famPhone" type="tel" placeholder="নতুন নম্বর দিলে লিখুন" className={`flex-1 ${inputCls}`} />
                    <select name="famPhonePublic" defaultValue="private" aria-label="ফোন নম্বর দেখানোর ধরন" className={inputCls + ' !w-auto'}>
                      <option value="private">🔒 প্রাইভেট</option>
                      <option value="public">🌐 পাবলিক</option>
                    </select>
                  </div>
                  <p className="text-[10px] text-gray-400 mt-1">প্রাইভেট হলে শুধু সুপার অ্যাডমিন দেখবেন। পাবলিক হলে সব সদস্য দেখবেন।</p>
                </div>
              )}
              <EduFields cls={inputCls} initial={eduOf(member)} />
              {LONG.map(([k, l]) => (
                <div key={k}><label className="block text-[10px] text-gray-400 font-bold uppercase mb-1">{l}</label>
                  <textarea name={k} rows="2" defaultValue={member[k] || ''} className={inputCls} /></div>
              ))}
              <div className="flex gap-2 sticky bottom-0 py-2 bg-white/95 dark:bg-[#163018]/95">
                <button disabled={busy} className="flex-1 bg-emerald-600 disabled:opacity-60 text-white font-bold text-xs py-2.5 rounded-xl">{busy ? 'অপেক্ষা করুন...' : 'অনুরোধ পাঠান'}</button>
                <button type="button" onClick={() => { setEdit(false); setPhotos({ avatar: '', cover: '' }); setMsg(''); }} className="px-4 text-xs font-bold rounded-xl bg-black/10 dark:bg-white/10">বাতিল</button>
              </div>
            </form>
          )}

          {!readOnly && !family && account && (
          <div className="pt-3 border-t border-black/10 dark:border-white/10 space-y-2">
            <label className="block text-[10px] text-gray-400 font-bold uppercase">ফোন নম্বর (এটি সঙ্গে সঙ্গে সংরক্ষণ হয়)</label>
            <div className="flex gap-2 items-center">
              <input type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} className={`flex-1 ${inputCls}`} />
              <select aria-label="ফোন নম্বর দেখানোর ধরন" value={isPublic ? 'public' : 'private'} onChange={(e) => setIsPublic(e.target.value === 'public')} className={inputCls + ' !w-auto'}>
                <option value="private">🔒 প্রাইভেট</option>
                <option value="public">🌐 পাবলিক</option>
              </select>
            </div>
            <p className="text-[10px] text-gray-400">প্রাইভেট হলে শুধু অ্যাডমিন দেখবেন। পাবলিক হলে সব সদস্য আপনার প্রোফাইলে নম্বর দেখবেন।</p>
            {phoneMsg && <p className={`text-xs font-bold ${phoneMsg.ok ? 'text-emerald-600' : 'text-red-500'}`}>{phoneMsg.text}</p>}
            <button type="button" onClick={savePhone} disabled={busy} className="w-full bg-[#1E3F20] text-[#D4AF37] font-bold text-xs py-2.5 rounded-xl disabled:opacity-60">ফোন সংরক্ষণ করুন</button>
          </div>
          )}
          {!readOnly && <button type="button" onClick={onLogout} className="w-full text-red-500 font-bold p-2 text-xs">লগআউট</button>}
          {zoomSrc && <Lightbox src={zoomSrc} alt={name} onClose={() => setZoomSrc('')} />}
          {crop && <ImageCropper file={crop.file} aspect={crop.key === 'avatar' ? 1 : 3} round={crop.key === 'avatar'} outWidth={crop.key === 'avatar' ? 800 : 1600} onDone={uploadCropped} onCancel={(why) => { setCrop(null); if (why === 'error') setMsg('❌ এই ছবিটি খোলা যায়নি। অন্য ছবি বেছে নিন।'); }} />}
        </div>
      </div>
    </div>
  );
}
