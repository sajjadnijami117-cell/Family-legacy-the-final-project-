import { useCallback, useEffect, useRef, useState } from 'react';
import { COMMUNITY_URL, selectRows, updateRow, deleteRow } from '@/lib/supabase';

const TOKEN_KEY = 'family_member_token_v1';
const inputCls = 'w-full border rounded-xl p-3 bg-transparent text-xs border-gray-300 dark:border-white/10';
const REACTIONS = [['love', '❤️'], ['like', '👍'], ['sad', '😢']];
const toBn = (n) => String(n).replace(/\d/g, d => '০১২৩৪৫৬৭৮৯'[d]);
const nm = (s) => String(s || '').replace(/\s+/g, ' ').trim();

const readToken = () => { try { return localStorage.getItem(TOKEN_KEY) || ''; } catch { return ''; } };
const writeToken = (t) => { try { if (t) localStorage.setItem(TOKEN_KEY, t); else localStorage.removeItem(TOKEN_KEY); } catch { /* ignore */ } };

async function call(action, body = {}, token = readToken()) {
  const res = await fetch(COMMUNITY_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...(token ? { 'x-member-token': token } : {}) },
    body: JSON.stringify({ action, ...body }),
  });
  let data = {};
  try { data = await res.json(); } catch { /* ignore */ }
  if (!res.ok) { const e = new Error(data.error || 'ত্রুটি'); e.status = res.status; throw e; }
  return data;
}

function ago(iso) {
  const s = Math.max(0, (Date.now() - new Date(iso).getTime()) / 1000);
  if (s < 60) return 'এইমাত্র';
  if (s < 3600) return `${toBn(Math.floor(s / 60))} মিনিট আগে`;
  if (s < 86400) return `${toBn(Math.floor(s / 3600))} ঘণ্টা আগে`;
  if (s < 86400 * 30) return `${toBn(Math.floor(s / 86400))} দিন আগে`;
  return new Date(iso).toLocaleDateString('bn-BD', { timeZone: 'Asia/Dhaka' });
}

// Shrinks a phone photo to a small JPEG so that it uploads fast and keeps the free storage small.
function shrink(file, max = 1280, quality = 0.78) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const k = Math.min(1, max / Math.max(img.width, img.height));
      const c = document.createElement('canvas');
      c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      resolve(c.toDataURL('image/jpeg', quality));
    };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('ছবি পড়া যায়নি')); };
    img.src = url;
  });
}

const Avatar = ({ who, size = 36, onClick }) => (
  <button type="button" onClick={onClick} className="shrink-0" aria-label={nm(who?.name)}>
    {who?.avatar
      ? <img src={who.avatar} alt="" style={{ width: size, height: size }} className="rounded-full object-cover bg-gray-200" />
      : <span style={{ width: size, height: size }} className="rounded-full bg-[#1E3F20] text-[#D4AF37] flex items-center justify-center text-xs font-bold">{nm(who?.name).slice(0, 1)}</span>}
  </button>
);

function Login({ onDone }) {
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [step, setStep] = useState(1);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const send = async (e) => {
    e.preventDefault(); setBusy(true); setMsg('');
    try { await call('request_code', { email }, ''); setStep(2); setMsg('যদি এই ইমেইল নিবন্ধিত থাকে, ৬ অঙ্কের কোড পাঠানো হয়েছে। স্প্যাম ফোল্ডারও দেখুন।'); }
    catch (err) { setMsg(err.message); } finally { setBusy(false); }
  };
  const verify = async (e) => {
    e.preventDefault(); setBusy(true); setMsg('');
    try { const r = await call('verify_code', { email, code }, ''); writeToken(r.token); onDone(r.member); }
    catch (err) { setMsg(err.message); } finally { setBusy(false); }
  };
  return (
    <div className="max-w-sm mx-auto space-y-3 py-6">
      <div className="text-center">
        <p className="text-3xl">🏠</p>
        <h2 className="text-lg font-bold mt-1">পরিবারের ফিড</h2>
        <p className="text-xs text-gray-400 mt-1">সাইটে যোগ করা আপনার ইমেইল দিয়ে ঢুকুন। পাসওয়ার্ড লাগবে না।</p>
      </div>
      {step === 1 ? (
        <form onSubmit={send} className="space-y-3">
          <input type="email" required value={email} onChange={e => setEmail(e.target.value)} placeholder="আপনার ইমেইল" className={inputCls} />
          <button disabled={busy} className="w-full py-3 rounded-xl bg-[#1E3F20] text-[#D4AF37] text-xs font-bold disabled:opacity-60">{busy ? 'পাঠানো হচ্ছে…' : 'কোড পাঠান'}</button>
        </form>
      ) : (
        <form onSubmit={verify} className="space-y-3">
          <input inputMode="numeric" pattern="[0-9]{6}" maxLength={6} required value={code} onChange={e => setCode(e.target.value.replace(/\D/g, ''))} placeholder="৬ অঙ্কের কোড (ইংরেজি সংখ্যায়)" className={`${inputCls} text-center tracking-widest text-base`} />
          <button disabled={busy} className="w-full py-3 rounded-xl bg-[#1E3F20] text-[#D4AF37] text-xs font-bold disabled:opacity-60">{busy ? 'যাচাই হচ্ছে…' : 'ঢুকুন'}</button>
          <button type="button" onClick={() => { setStep(1); setCode(''); setMsg(''); }} className="w-full text-[11px] text-gray-400 underline">অন্য ইমেইল দিন</button>
        </form>
      )}
      {msg && <p className="text-[11px] text-center break-words text-amber-700 dark:text-amber-300">{msg}</p>}
      <p className="text-[10px] text-gray-400 text-center">ইমেইল সাইটে নিবন্ধিত না থাকলে অ্যাডমিনকে বলুন যোগ করে দিতে।</p>
    </div>
  );
}

function Composer({ onPosted }) {
  const [text, setText] = useState('');
  const [photos, setPhotos] = useState([]);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const file = useRef(null);
  const pick = async (e) => {
    const files = [...e.target.files].slice(0, 4 - photos.length);
    e.target.value = '';
    try { const out = []; for (const f of files) out.push(await shrink(f)); setPhotos(p => [...p, ...out].slice(0, 4)); }
    catch (err) { setMsg(err.message); }
  };
  const submit = async (e) => {
    e.preventDefault(); setBusy(true); setMsg('');
    try {
      await call('post', { body: text, photos });
      setText(''); setPhotos([]);
      setMsg('✅ পোস্ট জমা হয়েছে। অ্যাডমিন অনুমোদন দিলে সবাই দেখতে পাবে।');
      onPosted();
    } catch (err) { setMsg('❌ ' + err.message); } finally { setBusy(false); }
  };
  return (
    <form onSubmit={submit} className="p-3 rounded-2xl border border-[#D4AF37]/50 space-y-2">
      <textarea value={text} maxLength={2000} onChange={e => setText(e.target.value)} rows={3} placeholder="পরিবারের সঙ্গে কিছু শেয়ার করুন…" className={inputCls} />
      {photos.length > 0 && (
        <div className="grid grid-cols-4 gap-2">
          {photos.map((p, i) => (
            <div key={i} className="relative">
              <img src={p} alt="" className="w-full aspect-square object-cover rounded-lg" />
              <button type="button" onClick={() => setPhotos(ps => ps.filter((_, j) => j !== i))} className="absolute top-1 right-1 bg-black/70 text-white rounded-full w-5 h-5 text-[10px]" aria-label="ছবি সরান">✕</button>
            </div>
          ))}
        </div>
      )}
      <div className="flex gap-2 items-center">
        <input ref={file} type="file" accept="image/*" multiple className="hidden" onChange={pick} />
        <button type="button" disabled={photos.length >= 4} onClick={() => file.current?.click()} className="text-[11px] font-bold px-3 py-2 rounded-xl bg-black/10 dark:bg-white/10 disabled:opacity-40">📷 ছবি ({toBn(photos.length)}/৪)</button>
        <button disabled={busy || (!text.trim() && photos.length === 0)} className="ml-auto text-[11px] font-bold px-5 py-2 rounded-xl bg-[#1E3F20] text-[#D4AF37] disabled:opacity-50">{busy ? 'জমা হচ্ছে…' : 'পোস্ট করুন'}</button>
      </div>
      {msg && <p className="text-[11px] break-words">{msg}</p>}
    </form>
  );
}

function PostCard({ post, me, open, reload, setBig }) {
  const [comment, setComment] = useState('');
  const [busy, setBusy] = useState(false);
  const [showC, setShowC] = useState(false);
  const act = async (fn) => { setBusy(true); try { await fn(); await reload(); } catch (e) { alert(e.message); } finally { setBusy(false); } };
  const total = post.counts.love + post.counts.like + post.counts.sad;
  const pending = post.status === 'pending';
  return (
    <article className="p-3 rounded-2xl border border-gray-200 dark:border-white/10 space-y-2">
      <header className="flex items-center gap-2">
        <Avatar who={post.author} onClick={() => open(post.author.id)} />
        <div className="min-w-0 flex-1">
          <button type="button" onClick={() => open(post.author.id)} className="font-bold text-sm truncate block max-w-full text-left">{nm(post.author.name)}</button>
          <p className="text-[10px] text-gray-400">{ago(post.created_at)}{pending && ' · ⏳ অনুমোদনের অপেক্ষায়, শুধু আপনি দেখছেন'}</p>
        </div>
        {post.author.id === me && <button type="button" onClick={() => window.confirm('পোস্টটি মুছবেন?') && act(() => call('delete_post', { id: post.id }))} className="text-[11px] text-red-500 font-bold">মুছুন</button>}
      </header>
      {post.body && <p className="text-[13px] leading-relaxed whitespace-pre-wrap break-words">{post.body}</p>}
      {post.photos.length > 0 && (
        <div className={`grid gap-1 ${post.photos.length === 1 ? 'grid-cols-1' : 'grid-cols-2'}`}>
          {post.photos.map((u, i) => <img key={i} src={u} alt="" loading="lazy" onClick={() => setBig(u)} className="w-full rounded-lg object-cover cursor-zoom-in max-h-96" />)}
        </div>
      )}
      {!pending && (
        <>
          <div className="flex items-center gap-1.5 flex-wrap pt-1">
            {REACTIONS.map(([k, emo]) => (
              <button key={k} type="button" disabled={busy} onClick={() => act(() => call('react', { postId: post.id, kind: post.mine === k ? null : k }))}
                className={`text-xs px-2.5 py-1 rounded-full border ${post.mine === k ? 'bg-[#D4AF37]/30 border-[#D4AF37]' : 'border-gray-300 dark:border-white/15'}`}>
                {emo} {post.counts[k] > 0 && <span className="font-bold">{toBn(post.counts[k])}</span>}
              </button>
            ))}
            <button type="button" onClick={() => setShowC(v => !v)} className="ml-auto text-[11px] text-gray-500 font-bold">💬 {post.comments.length > 0 ? `${toBn(post.comments.length)}টি মন্তব্য` : 'মন্তব্য'}{total > 0 ? '' : ''}</button>
          </div>
          {(showC || post.comments.length > 0) && (
            <div className="space-y-2 pt-1">
              {(showC ? post.comments : post.comments.slice(-1)).map(c => (
                <div key={c.id} className="flex gap-2 items-start">
                  <Avatar who={c.author} size={26} onClick={() => open(c.author.id)} />
                  <div className="bg-black/5 dark:bg-white/10 rounded-2xl px-3 py-1.5 min-w-0 flex-1">
                    <p className="text-[11px] font-bold">{nm(c.author.name)} <span className="font-normal text-gray-400">· {ago(c.created_at)}</span></p>
                    <p className="text-[12px] whitespace-pre-wrap break-words">{c.body}</p>
                    {c.author.id === me && <button type="button" onClick={() => act(() => call('delete_comment', { id: c.id }))} className="text-[10px] text-red-500 font-bold">মুছুন</button>}
                  </div>
                </div>
              ))}
              {!showC && post.comments.length > 1 && <button type="button" onClick={() => setShowC(true)} className="text-[11px] text-gray-500">সব মন্তব্য দেখুন</button>}
              {showC && (
                <form onSubmit={e => { e.preventDefault(); if (comment.trim()) act(async () => { await call('comment', { postId: post.id, body: comment }); setComment(''); }); }} className="flex gap-2">
                  <input value={comment} maxLength={1000} onChange={e => setComment(e.target.value)} placeholder="মন্তব্য লিখুন…" className={inputCls} />
                  <button disabled={busy || !comment.trim()} className="px-4 text-xs font-bold rounded-xl bg-[#1E3F20] text-[#D4AF37] disabled:opacity-50">পাঠান</button>
                </form>
              )}
            </div>
          )}
        </>
      )}
    </article>
  );
}

export function FeedPage({ members, onOpenMember }) {
  const [me, setMe] = useState(null);
  const [state, setState] = useState(readToken() ? 'loading' : 'login');
  const [posts, setPosts] = useState([]);
  const [big, setBig] = useState('');
  const [err, setErr] = useState('');

  const load = useCallback(async () => {
    try { const r = await call('feed'); setPosts(r.posts); setMe(r.me); setState('feed'); setErr(''); }
    catch (e) { if (e.status === 401) { writeToken(''); setState('login'); } else { setErr(e.message); setState('feed'); } }
  }, []);
  useEffect(() => { if (readToken()) load(); }, [load]);
  useEffect(() => {
    if (state !== 'feed') return undefined;
    const t = setInterval(load, 60000);
    return () => clearInterval(t);
  }, [state, load]);

  const open = (id) => { const m = members.find(x => x.id === id); if (m) onOpenMember(m); };
  const logout = async () => { try { await call('logout'); } catch { /* ignore */ } writeToken(''); setPosts([]); setMe(null); setState('login'); };

  if (state === 'loading') return <p className="text-center text-xs text-gray-400 py-10">লোড হচ্ছে…</p>;
  if (state === 'login') return <Login onDone={() => { setState('loading'); load(); }} />;
  return (
    <div className="max-w-xl mx-auto space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-bold">🏠 পরিবারের ফিড</h2>
        <button type="button" onClick={logout} className="text-[11px] text-gray-400 underline">বের হোন</button>
      </div>
      <Composer onPosted={load} />
      {err && <p className="text-xs text-red-500 break-words">{err}</p>}
      {posts.length === 0 && !err && <p className="text-center text-xs text-gray-400 py-8">এখনো কোনো পোস্ট নেই। প্রথম পোস্টটি আপনিই করুন।</p>}
      {posts.map(p => <PostCard key={p.id} post={p} me={me} open={open} reload={load} setBig={setBig} />)}
      {big && (
        <div className="fixed inset-0 z-[70] bg-black/95 flex items-center justify-center p-3" onClick={() => setBig('')}>
          <button type="button" aria-label="বন্ধ করুন" onClick={() => setBig('')} className="fixed top-4 right-4 bg-white/20 text-white rounded-full px-3 py-1.5 text-xs font-bold">✕ বন্ধ</button>
          <img src={big} alt="" className="max-w-full max-h-[90vh] object-contain" onClick={e => e.stopPropagation()} />
        </div>
      )}
    </div>
  );
}

// ---- Super admin: approve or remove posts ----
export function PostModeration({ members }) {
  const [rows, setRows] = useState([]);
  const [msg, setMsg] = useState('');
  const name = (id) => nm((members.find(m => m.id === id) || {}).name) || id;
  const load = useCallback(() => {
    selectRows('posts', 'select=*&order=created_at.desc&limit=100').then(setRows).catch(e => setMsg('লোড হয়নি: ' + (e.message || e)));
  }, []);
  useEffect(() => { load(); }, [load]);
  const approve = async (id) => { try { await updateRow('posts', id, { status: 'approved' }); load(); } catch (e) { setMsg('অনুমোদন হয়নি: ' + (e.message || e)); } };
  const remove = async (id) => { if (!window.confirm('পোস্টটি মুছে ফেলবেন?')) return; try { await deleteRow('posts', id); load(); } catch (e) { setMsg('মোছা হয়নি: ' + (e.message || e)); } };
  const pending = rows.filter(r => r.status === 'pending');
  const done = rows.filter(r => r.status === 'approved');
  const Card = ({ r }) => (
    <div className="p-3 rounded-xl border border-gray-200 dark:border-white/10 space-y-2 text-xs">
      <p className="font-bold">{name(r.member_id)} <span className="font-normal text-gray-400">· {ago(r.created_at)}</span></p>
      {r.body && <p className="whitespace-pre-wrap break-words">{r.body}</p>}
      {r.photos?.length > 0 && <div className="grid grid-cols-4 gap-1">{r.photos.map((u, i) => <img key={i} src={u} alt="" className="w-full aspect-square object-cover rounded" />)}</div>}
      <div className="flex gap-2">
        {r.status === 'pending' && <button type="button" onClick={() => approve(r.id)} className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white font-bold">✅ অনুমোদন</button>}
        <button type="button" onClick={() => remove(r.id)} className="px-3 py-1.5 rounded-lg bg-red-500/10 text-red-500 font-bold">{r.status === 'pending' ? 'প্রত্যাখ্যান' : 'মুছুন'}</button>
      </div>
    </div>
  );
  return (
    <div className="space-y-4">
      {msg && <p className="text-xs text-red-500 break-words">{msg}</p>}
      <h3 className="font-bold text-sm">⏳ অনুমোদনের অপেক্ষায় ({toBn(pending.length)})</h3>
      {pending.length === 0 && <p className="text-xs text-gray-400">কোনো নতুন পোস্ট নেই।</p>}
      {pending.map(r => <Card key={r.id} r={r} />)}
      <h3 className="font-bold text-sm pt-2">প্রকাশিত পোস্ট</h3>
      {done.length === 0 && <p className="text-xs text-gray-400">এখনো কিছু নেই।</p>}
      {done.map(r => <Card key={r.id} r={r} />)}
    </div>
  );
}
