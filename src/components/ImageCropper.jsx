import { useEffect, useMemo, useRef, useState } from 'react';

const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

// Drag to move, pinch / wheel / slider to zoom; "ঠিক আছে" returns the visible part as a JPEG blob.
export function ImageCropper({ file, aspect = 1, round = false, outWidth = 900, onDone, onCancel }) {
  const url = useMemo(() => URL.createObjectURL(file), [file]);
  const [nat, setNat] = useState(null);
  const [z, setZ] = useState(1);
  const [pos, setPos] = useState({ x: 0, y: 0 });
  const ptrs = useRef(new Map());
  const last = useRef({ d: 0 });
  const boxW = Math.min(340, (typeof window !== 'undefined' ? window.innerWidth : 360) - 48);
  const boxH = Math.round(boxW / aspect);

  useEffect(() => () => URL.revokeObjectURL(url), [url]);

  const base = nat ? Math.max(boxW / nat.w, boxH / nat.h) : 1;
  const scale = base * z;
  const clamp = (p, zz) => {
    if (!nat) return p;
    const s = base * zz;
    const mx = Math.max(0, (nat.w * s - boxW) / 2), my = Math.max(0, (nat.h * s - boxH) / 2);
    return { x: Math.min(mx, Math.max(-mx, p.x)), y: Math.min(my, Math.max(-my, p.y)) };
  };
  const setZoom = (nz) => { const zz = Math.min(4, Math.max(1, nz)); setZ(zz); setPos(p => clamp(p, zz)); };

  const down = (e) => { e.currentTarget.setPointerCapture?.(e.pointerId); ptrs.current.set(e.pointerId, { x: e.clientX, y: e.clientY }); if (ptrs.current.size === 2) { const [a, b] = [...ptrs.current.values()]; last.current.d = dist(a, b); } };
  const move = (e) => {
    const prev = ptrs.current.get(e.pointerId);
    if (!prev) return;
    const cur = { x: e.clientX, y: e.clientY };
    ptrs.current.set(e.pointerId, cur);
    if (ptrs.current.size === 1) setPos(p => clamp({ x: p.x + cur.x - prev.x, y: p.y + cur.y - prev.y }, z));
    else if (ptrs.current.size === 2) {
      const [a, b] = [...ptrs.current.values()];
      const d = dist(a, b);
      if (last.current.d) setZoom(z * (d / last.current.d));
      last.current.d = d;
    }
  };
  const up = (e) => { ptrs.current.delete(e.pointerId); last.current.d = 0; };

  const done = () => {
    if (!nat) return;
    const img = new Image();
    img.onload = () => {
      const w = boxW / scale, h = boxH / scale;
      const cx = nat.w / 2 - pos.x / scale, cy = nat.h / 2 - pos.y / scale;
      const c = document.createElement('canvas');
      c.width = outWidth; c.height = Math.round(outWidth / aspect);
      const ctx = c.getContext('2d');
      ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, c.width, c.height);
      ctx.drawImage(img, cx - w / 2, cy - h / 2, w, h, 0, 0, c.width, c.height);
      c.toBlob((b) => (b ? onDone(b) : onCancel('error')), 'image/jpeg', 0.85);
    };
    img.onerror = () => onCancel('error');
    img.src = url;
  };

  return (
    <div className="fixed inset-0 z-[95] bg-black/85 flex items-center justify-center p-4" onClick={(e) => e.stopPropagation()}>
      <div className="w-full max-w-sm bg-[#10230f] border border-[#D4AF37]/50 rounded-3xl p-4 text-white space-y-3">
        <p className="text-sm font-extrabold text-center">ছবি ঠিক করুন</p>
        <p className="text-[11px] text-gray-300 text-center">আঙুল দিয়ে ছবি সরান, দুই আঙুলে বা স্লাইডারে ছোট-বড় করুন। মুখটা ফ্রেমের মধ্যে আনুন।</p>
        <div className="mx-auto overflow-hidden bg-black relative select-none" style={{ width: boxW, height: boxH, borderRadius: round ? '50%' : 12, touchAction: 'none', cursor: 'grab' }}
          onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}
          onWheel={(e) => setZoom(z * (e.deltaY < 0 ? 1.08 : 0.92))}>
          {nat === null && <p className="absolute inset-0 flex items-center justify-center text-xs">লোড হচ্ছে...</p>}
          <img src={url} alt="" draggable={false} onLoad={(e) => setNat({ w: e.currentTarget.naturalWidth, h: e.currentTarget.naturalHeight })} onError={() => onCancel('error')}
            style={nat ? { position: 'absolute', left: '50%', top: '50%', width: nat.w * scale, height: nat.h * scale, maxWidth: 'none', transform: `translate(-50%,-50%) translate(${pos.x}px,${pos.y}px)`, pointerEvents: 'none' } : { display: 'none' }} />
        </div>
        <input type="range" min="1" max="4" step="0.01" value={z} onChange={(e) => setZoom(Number(e.target.value))} aria-label="জুম" className="w-full accent-[#D4AF37]" />
        <div className="flex gap-2">
          <button type="button" onClick={() => onCancel()} className="flex-1 py-2.5 rounded-xl bg-white/10 text-xs font-bold">বাতিল</button>
          <button type="button" onClick={done} disabled={!nat} className="flex-1 py-2.5 rounded-xl bg-[#D4AF37] text-[#1E3F20] text-xs font-extrabold disabled:opacity-60">ঠিক আছে</button>
        </div>
      </div>
    </div>
  );
}
