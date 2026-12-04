import { useRef, useState, useEffect } from 'react';

const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

// Full-screen photo viewer: pinch / wheel / double-tap to zoom, drag to move.
export function Lightbox({ src, alt = '', onClose }) {
  const [z, setZ] = useState(1);
  const [pos, setPos] = useState({ x: 0, y: 0 });
  const ptrs = useRef(new Map());
  const last = useRef(0);
  const moved = useRef(false);
  useEffect(() => { const k = (e) => e.key === 'Escape' && onClose(); window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k); }, [onClose]);
  const setZoom = (nz) => { const zz = Math.min(5, Math.max(1, nz)); setZ(zz); if (zz === 1) setPos({ x: 0, y: 0 }); };
  const down = (e) => { moved.current = false; ptrs.current.set(e.pointerId, { x: e.clientX, y: e.clientY }); if (ptrs.current.size === 2) { const [a, b] = [...ptrs.current.values()]; last.current = dist(a, b); } };
  const move = (e) => {
    const prev = ptrs.current.get(e.pointerId); if (!prev) return;
    const cur = { x: e.clientX, y: e.clientY }; ptrs.current.set(e.pointerId, cur);
    if (Math.abs(cur.x - prev.x) + Math.abs(cur.y - prev.y) > 1) moved.current = true;
    if (ptrs.current.size === 1 && z > 1) setPos(p => ({ x: p.x + cur.x - prev.x, y: p.y + cur.y - prev.y }));
    else if (ptrs.current.size === 2) { const [a, b] = [...ptrs.current.values()]; const d = dist(a, b); if (last.current) setZoom(z * (d / last.current)); last.current = d; }
  };
  const up = (e) => { ptrs.current.delete(e.pointerId); last.current = 0; };
  return (
    <div className="fixed inset-0 z-[90] bg-black/95 flex items-center justify-center" onClick={() => { if (!moved.current && z === 1) onClose(); }}>
      <button type="button" aria-label="বন্ধ করুন" onClick={(e) => { e.stopPropagation(); onClose(); }} className="absolute top-4 right-4 z-10 bg-white/20 text-white rounded-full px-3 py-1.5 text-xs font-bold">✕ বন্ধ</button>
      <div className="w-full h-full flex items-center justify-center overflow-hidden" style={{ touchAction: 'none' }}
        onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}
        onWheel={(e) => setZoom(z * (e.deltaY < 0 ? 1.15 : 0.87))}
        onDoubleClick={(e) => { e.stopPropagation(); setZoom(z > 1 ? 1 : 2.5); }}>
        <img src={src} alt={alt} draggable={false} className="max-w-full max-h-full object-contain select-none" style={{ transform: `translate(${pos.x}px,${pos.y}px) scale(${z})`, transition: ptrs.current.size ? 'none' : 'transform .15s' }} />
      </div>
    </div>
  );
}
