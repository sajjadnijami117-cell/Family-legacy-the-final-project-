import React, { useState, useEffect, useMemo } from 'react';
import { selectRows, insertRow, updateRow, deleteRow, rpc, pollMailRun } from '../lib/supabase';

// Family vote: member page and super-admin panel. Secrecy and counting rules live in the database (see the family_polls migration).

const nm = (s) => String(s || '').replace(/\s+/g, ' ').trim();
const toBn = (n) => String(n).replace(/\d/g, (d) => '০১২৩৪৫৬৭৮৯'[Number(d)]);
const fmt = (iso) => {
  try { return new Date(iso).toLocaleString('bn-BD', { timeZone: 'Asia/Dhaka', dateStyle: 'medium', timeStyle: 'short' }); } catch { return iso; }
};
const btn = 'px-4 py-2.5 rounded-xl font-bold text-xs bg-[#1E3F20] text-white border border-[#D4AF37] disabled:opacity-50';
const lbl = 'block text-[10px] text-gray-400 font-bold uppercase mb-1';

const pollState = (p, now = Date.now()) => {
  if (p.results_published) return 'published';
  if (now < new Date(p.opens_at).getTime()) return 'soon';
  if (now >= new Date(p.closes_at).getTime()) return 'closed';
  return 'open';
};
const STATE_LABEL = { soon: '⏳ শিগগিরই শুরু', open: '🟢 চলছে', closed: '🔒 ভোট শেষ, ফল প্রকাশের অপেক্ষায়', published: '✅ ফল প্রকাশিত' };

const friendly = (e) => {
  const m = String(e?.message || '');
  if (/already voted|poll_voters_pkey|duplicate key value violates unique constraint "poll_voters/i.test(m)) return 'এই সদস্যের ভোট ইতিমধ্যে দেওয়া হয়েছে।';
  if (/poll_proxy_requests_poll_id_target/i.test(m) || /unique constraint/i.test(m)) return 'এই সদস্যের জন্য আবেদন আগেই জমা আছে।';
  if (/not open/i.test(m)) return 'এই ভোট এখন খোলা নেই।';
  if (/no approved account/i.test(m)) return 'ভোট দিতে অনুমোদিত অ্যাকাউন্টে ঢুকতে হবে।';
  if (/pending requests/i.test(m)) return 'আগে অপেক্ষমান "অন্য কারো ভোট" আবেদনগুলো নিষ্পত্তি করুন।';
  if (/still open/i.test(m)) return 'ভোট শেষ না হলে ফল প্রকাশ করা যায় না।';
  if (/already has votes/i.test(m)) return 'ভোট পড়ে গেছে, তাই এটি বদলানো যায় না।';
  return 'কাজটি করা যায়নি, আবার চেষ্টা করুন।';
};

function ResultBars({ poll, rows }) {
  const total = rows.reduce((s, r) => s + Number(r.votes), 0);
  const top = Math.max(0, ...rows.map((r) => Number(r.votes)));
  return (
    <div className="space-y-2">
      <p className="text-[11px] text-gray-500">মোট ভোট: <b>{toBn(total)}</b></p>
      {poll.options.map((o) => {
        const v = Number(rows.find((r) => r.option_id === o.id)?.votes || 0);
        const pct = total ? Math.round((v * 100) / total) : 0;
        return (
          <div key={o.id}>
            <div className="flex justify-between text-xs"><span className={v === top && top > 0 ? 'font-bold' : ''}>{v === top && top > 0 ? '🏆 ' : ''}{o.text}</span><span className="font-bold">{toBn(v)} ({toBn(pct)}%)</span></div>
            <div className="h-2.5 rounded-full bg-black/10 overflow-hidden"><div className="h-full bg-[#D4AF37]" style={{ width: `${pct}%` }} /></div>
          </div>
        );
      })}
    </div>
  );
}

// ---------- Members ----------
export function PollsPage({ account, members, notify, inputCls, cardCls }) {
  const [polls, setPolls] = useState(null);
  const [mine, setMine] = useState({});
  const [results, setResults] = useState({});
  const [busy, setBusy] = useState('');
  const [pick, setPick] = useState({});
  const nameOf = (id) => nm(members.find((m) => m.id === id)?.name) || '—';

  const load = async () => {
    const rows = await selectRows('polls', 'select=*&order=created_at.desc');
    setPolls(rows);
    if (account) {
      const st = await rpc('poll_my_state').catch(() => []);
      setMine(Object.fromEntries((st || []).map((s) => [s.poll_id, s])));
    }
    const res = {};
    for (const p of rows.filter((x) => x.results_published)) res[p.id] = await rpc('poll_results', { p_poll: p.id }).catch(() => []);
    setResults(res);
  };
  useEffect(() => { load().catch(() => setPolls([])); }, [account?.user_id]);

  const vote = async (p) => {
    const opt = pick[p.id]?.own;
    if (!opt) { notify('একটি অপশন বেছে নিন।', 'error'); return; }
    if (!window.confirm('ভোট দিলে আর বদলানো যাবে না। নিশ্চিত?')) return;
    setBusy(p.id);
    try { await rpc('poll_cast', { p_poll: p.id, p_option: opt }); notify('আপনার ভোট জমা হয়েছে। ধন্যবাদ!', 'success'); await load(); }
    catch (e) { notify(friendly(e), 'error'); }
    finally { setBusy(''); }
  };

  const proxy = async (p) => {
    const s = pick[p.id] || {};
    if (!s.target || !s.proxyOpt) { notify('সদস্য ও অপশন বেছে নিন।', 'error'); return; }
    if (!s.ok) { notify('"তাঁর অনুমতি নিয়েছি" টিক দিন।', 'error'); return; }
    setBusy(p.id);
    try {
      await rpc('poll_proxy_request', { p_poll: p.id, p_target: s.target, p_option: s.proxyOpt });
      notify('আবেদন জমা হয়েছে। অ্যাডমিন অনুমোদন করলে ভোটটি গণনায় যাবে।', 'success');
      setPick((x) => ({ ...x, [p.id]: { ...x[p.id], target: '', proxyOpt: '', ok: false, q: '' } }));
      await load();
    } catch (e) { notify(friendly(e), 'error'); }
    finally { setBusy(''); }
  };

  const setP = (id, patch) => setPick((x) => ({ ...x, [id]: { ...(x[id] || {}), ...patch } }));

  if (polls === null) return <p className="text-xs text-gray-400 p-6">লোড হচ্ছে...</p>;
  return (
    <div className="space-y-5">
      <h2 className="font-bold text-lg">🗳️ পারিবারিক ভোট</h2>
      {!account && (
        <div className="p-4 rounded-xl border border-amber-300 bg-amber-50 text-amber-900 text-xs font-bold">
          ভোট দিতে নিজের অ্যাকাউন্টে ঢুকতে হবে। লগআউট করে "আমার অ্যাকাউন্ট" ট্যাব থেকে ঢুকুন, অ্যাকাউন্ট না থাকলে "নতুন অ্যাকাউন্ট খুলুন"।
        </div>
      )}
      {polls.length === 0 && <p className="text-xs text-gray-400">এখন কোনো ভোট নেই।</p>}
      {polls.map((p) => {
        const st = pollState(p);
        const m = mine[p.id];
        const s = pick[p.id] || {};
        const q = nm(s.q).toLowerCase();
        const found = q ? members.filter((x) => nm(x.name).toLowerCase().includes(q) && x.id !== account?.member_id).slice(0, 8) : [];
        return (
          <div key={p.id} className={`p-5 rounded-2xl border space-y-3 ${cardCls}`}>
            <div className="flex flex-wrap justify-between gap-2">
              <h3 className="font-bold text-sm">{p.title}</h3>
              <span className="text-[10px] font-bold px-2 py-1 rounded-full bg-black/5 h-fit">{STATE_LABEL[st]}</span>
            </div>
            {p.description && <p className="text-xs text-gray-500 whitespace-pre-wrap">{p.description}</p>}
            <p className="text-[11px] text-gray-400">{fmt(p.opens_at)} থেকে {fmt(p.closes_at)} পর্যন্ত</p>

            {st === 'published' && <ResultBars poll={p} rows={results[p.id] || []} />}
            {st === 'closed' && <p className="text-xs text-gray-500">ভোট শেষ হয়েছে। ফল প্রকাশ হলে ইমেইলে জানানো হবে।</p>}

            {st === 'open' && account && m?.voted && <p className="text-xs font-bold text-emerald-700">✅ আপনার ভোট দেওয়া হয়ে গেছে।</p>}
            {st === 'open' && account && m && !m.voted && (
              <div className="space-y-2">
                {p.options.map((o) => (
                  <label key={o.id} className="flex items-center gap-2 text-xs p-2.5 rounded-xl border cursor-pointer">
                    <input type="radio" name={`own-${p.id}`} checked={s.own === o.id} onChange={() => setP(p.id, { own: o.id })} /> {o.text}
                  </label>
                ))}
                <button disabled={busy === p.id} onClick={() => vote(p)} className={btn}>ভোট দিন</button>
                <p className="text-[10px] text-gray-400">ভোট গোপন থাকবে। দিয়ে ফেললে বদলানো যাবে না।</p>
              </div>
            )}

            {st === 'open' && account && m && (
              <details className="rounded-xl border p-3">
                <summary className="text-xs font-bold cursor-pointer">অন্য কারো ভোট</summary>
                <div className="space-y-2 mt-3 text-xs">
                  <p className="text-[11px] text-gray-500">যাঁর নিজে ভোট দেওয়ার উপায় নেই, তাঁর অনুমতি নিয়ে তাঁর ভোট এখান থেকে দিন। অ্যাডমিন অনুমোদন করলে ভোটটি গণনায় যাবে।</p>
                  {(m.pending_targets || []).length > 0 && (
                    <p className="p-2 rounded-lg bg-amber-50 text-amber-900 font-bold">অনুমোদনের অপেক্ষায়: {m.pending_targets.map(nameOf).join(', ')}</p>
                  )}
                  <input aria-label="যাঁর ভোট দেবেন তাঁর নাম" value={s.q || ''} onChange={(e) => setP(p.id, { q: e.target.value, target: '' })} placeholder="তাঁর নাম খুঁজুন" className={`w-full border rounded-xl p-3 bg-transparent ${inputCls}`} />
                  {found.map((x) => (
                    <button key={x.id} type="button" onClick={() => setP(p.id, { target: x.id, q: nm(x.name) })} className={`w-full text-left p-2.5 rounded-xl border ${s.target === x.id ? 'border-[#D4AF37] font-bold' : ''}`}>{nm(x.name)}</button>
                  ))}
                  {s.target && (
                    <>
                      <p className="font-bold">{nameOf(s.target)} এর পক্ষে অপশন:</p>
                      {p.options.map((o) => (
                        <label key={o.id} className="flex items-center gap-2 p-2.5 rounded-xl border cursor-pointer">
                          <input type="radio" name={`px-${p.id}`} checked={s.proxyOpt === o.id} onChange={() => setP(p.id, { proxyOpt: o.id })} /> {o.text}
                        </label>
                      ))}
                      <label className="flex items-center gap-2"><input type="checkbox" checked={!!s.ok} onChange={(e) => setP(p.id, { ok: e.target.checked })} /> তাঁর অনুমতি নিয়েছি</label>
                      <button disabled={busy === p.id} onClick={() => proxy(p)} className={btn}>অনুমোদনের জন্য পাঠান</button>
                    </>
                  )}
                </div>
              </details>
            )}
          </div>
        );
      })}
    </div>
  );
}

// ---------- Super admin ----------
const toLocalInput = (d) => { const z = new Date(d.getTime() - d.getTimezoneOffset() * 60000); return z.toISOString().slice(0, 16); };

export function PollsAdmin({ members, notify, inputCls, cardCls }) {
  const [polls, setPolls] = useState([]);
  const [turnout, setTurnout] = useState({});
  const [pending, setPending] = useState({});
  const [form, setForm] = useState({ title: '', description: '', options: '', opens: toLocalInput(new Date(Date.now() + 60000)), closes: toLocalInput(new Date(Date.now() + 3 * 86400000)) });
  const [busy, setBusy] = useState(false);
  const nameOf = (id) => nm(members.find((m) => m.id === id)?.name) || '—';
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const load = async () => {
    const rows = await selectRows('polls', 'select=*&order=created_at.desc');
    setPolls(rows);
    const t = {}, pe = {};
    for (const p of rows) {
      t[p.id] = await rpc('poll_turnout', { p_poll: p.id }).catch(() => []);
      pe[p.id] = await rpc('poll_proxy_pending', { p_poll: p.id }).catch(() => []);
    }
    setTurnout(t); setPending(pe);
  };
  useEffect(() => { load().catch(() => {}); }, []);

  const create = async (e) => {
    e.preventDefault();
    const lines = form.options.split('\n').map((l) => nm(l)).filter(Boolean);
    if (lines.length < 2 || lines.length > 10) { notify('২ থেকে ১০টি অপশন লিখুন (প্রতি লাইনে একটি)।', 'error'); return; }
    const opens = new Date(form.opens), closes = new Date(form.closes);
    if (!(closes > opens)) { notify('শেষের সময় শুরুর পরে হতে হবে।', 'error'); return; }
    setBusy(true);
    try {
      await insertRow('polls', { title: nm(form.title), description: form.description.trim(), options: lines.map((text, i) => ({ id: `o${i + 1}`, text })), opens_at: opens.toISOString(), closes_at: closes.toISOString() });
      notify('ভোট তৈরি হয়েছে। শুরুর সময়ে সবার ইমেইলে খবর যাবে।', 'success');
      setForm((f) => ({ ...f, title: '', description: '', options: '' }));
      await load();
      pollMailRun().catch(() => {});
    } catch (x) { notify(friendly(x), 'error'); }
    finally { setBusy(false); }
  };

  const act = async (fn, okMsg) => {
    try { await fn(); if (okMsg) notify(okMsg, 'success'); await load(); }
    catch (x) { notify(friendly(x), 'error'); }
  };

  const decide = (r, accept) => act(async () => {
    const res = await rpc('poll_proxy_decide', { p_request: r.id, p_accept: accept });
    if (res === 'duplicate') notify('তিনি আগেই ভোট দিয়েছেন, তাই আবেদনটি বাতিল হয়েছে।', 'info');
    else notify(accept ? 'ভোটটি গণনায় যোগ হয়েছে।' : 'আবেদন বাতিল করা হয়েছে।', 'success');
  });

  return (
    <div className="space-y-6">
      <form onSubmit={create} className={`p-5 rounded-2xl border space-y-3 text-xs ${cardCls}`}>
        <h3 className="font-bold text-sm">➕ নতুন ভোট</h3>
        <div><label className={lbl}>বিষয়</label><input required value={form.title} onChange={set('title')} className={`w-full border rounded-xl p-3 bg-transparent ${inputCls}`} /></div>
        <div><label className={lbl}>বিবরণ (ঐচ্ছিক)</label><textarea value={form.description} onChange={set('description')} rows={2} className={`w-full border rounded-xl p-3 bg-transparent ${inputCls}`} /></div>
        <div><label className={lbl}>অপশন (প্রতি লাইনে একটি, ২ থেকে ১০টি)</label><textarea required value={form.options} onChange={set('options')} rows={4} placeholder={'হ্যাঁ\nনা'} className={`w-full border rounded-xl p-3 bg-transparent ${inputCls}`} /></div>
        <div className="grid grid-cols-2 gap-3">
          <div><label className={lbl}>শুরু</label><input required type="datetime-local" value={form.opens} onChange={set('opens')} className={`w-full border rounded-xl p-2.5 bg-transparent ${inputCls}`} /></div>
          <div><label className={lbl}>শেষ</label><input required type="datetime-local" value={form.closes} onChange={set('closes')} className={`w-full border rounded-xl p-2.5 bg-transparent ${inputCls}`} /></div>
        </div>
        <button disabled={busy} className={btn}>{busy ? 'তৈরি হচ্ছে...' : 'ভোট তৈরি করুন'}</button>
        <p className="text-[10px] text-gray-400">ভোট পড়া শুরু হলে অপশন ও শুরুর সময় আর বদলানো যাবে না।</p>
      </form>

      {polls.map((p) => {
        const st = pollState(p);
        const t = turnout[p.id] || [];
        const voted = t.filter((x) => x.voted), notYet = t.filter((x) => !x.voted);
        const reqs = pending[p.id] || [];
        return (
          <div key={p.id} className={`p-5 rounded-2xl border space-y-3 text-xs ${cardCls}`}>
            <div className="flex flex-wrap justify-between gap-2">
              <h3 className="font-bold text-sm">{p.title}</h3>
              <span className="text-[10px] font-bold px-2 py-1 rounded-full bg-black/5 h-fit">{STATE_LABEL[st]}</span>
            </div>
            <p className="text-[11px] text-gray-400">{fmt(p.opens_at)} থেকে {fmt(p.closes_at)}</p>
            <p>ভোট দিয়েছেন <b>{toBn(voted.length)}</b> জন, এখনো দেননি <b>{toBn(notYet.length)}</b> জন (মোট {toBn(t.length)})।</p>
            <details><summary className="cursor-pointer font-bold">কে দিয়েছেন / দেননি</summary>
              <p className="mt-2"><b>দিয়েছেন:</b> {voted.map((x) => nameOf(x.member_id)).join(', ') || '—'}</p>
              <p className="mt-2"><b>দেননি:</b> {notYet.map((x) => nameOf(x.member_id)).join(', ') || '—'}</p>
              <p className="mt-2 text-[10px] text-gray-400">কে কোন অপশনে দিয়েছেন তা কেউ দেখতে পারে না।</p>
            </details>

            {reqs.length > 0 && (
              <div className="space-y-2 p-3 rounded-xl bg-amber-50 text-amber-900">
                <p className="font-bold">"অন্য কারো ভোট" আবেদন ({toBn(reqs.length)})</p>
                {reqs.map((r) => (
                  <div key={r.id} className="flex flex-wrap items-center justify-between gap-2">
                    <span><b>{nameOf(r.cast_by_member_id)}</b>, <b>{nameOf(r.target_member_id)}</b> এর হয়ে ভোট দিতে চান।</span>
                    <span className="flex gap-2">
                      <button onClick={() => decide(r, true)} className="px-3 py-1.5 rounded-lg bg-emerald-700 text-white font-bold">অনুমোদন</button>
                      <button onClick={() => decide(r, false)} className="px-3 py-1.5 rounded-lg bg-red-600 text-white font-bold">বাতিল</button>
                    </span>
                  </div>
                ))}
                <p className="text-[10px]">কোন অপশনে ভোট, তা আপনাকে দেখানো হয় না। অনুমোদনের আগে তাঁর সঙ্গে নিশ্চিত হয়ে নিন।</p>
              </div>
            )}

            <div className="flex flex-wrap gap-2">
              {st === 'open' && <button onClick={() => window.confirm('এখনই ভোট বন্ধ করবেন?') && act(() => updateRow('polls', p.id, { closes_at: new Date().toISOString() }), 'ভোট বন্ধ করা হয়েছে।')} className="px-3 py-2 rounded-lg border font-bold">এখনই বন্ধ করুন</button>}
              {st === 'closed' && <button onClick={() => window.confirm('ফল নিশ্চিত করে সবাইকে ইমেইল করবেন? এরপর আর বদলানো যাবে না।') && act(async () => { await rpc('poll_publish', { p_poll: p.id }); pollMailRun().catch(() => {}); }, 'ফল প্রকাশ হয়েছে, ইমেইল যাচ্ছে।')} className={btn}>ফল নিশ্চিত ও প্রকাশ করুন</button>}
              <button onClick={() => window.confirm('এই ভোট ও এর সব ভোট মুছে যাবে। নিশ্চিত?') && act(() => deleteRow('polls', p.id), 'মুছে ফেলা হয়েছে।')} className="px-3 py-2 rounded-lg text-red-600 font-bold">মুছুন</button>
            </div>
          </div>
        );
      })}
    </div>
  );
}
