import React from 'react';

// Shows a readable message instead of a blank white page if something crashes while drawing the site.
export class AppBoundary extends React.Component {
  constructor(props) { super(props); this.state = { error: null }; }
  static getDerivedStateFromError(error) { return { error }; }
  componentDidCatch(error) { console.error('App crashed:', error); }
  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#f4efe0', padding: 16, fontFamily: "'Noto Sans Bengali','Segoe UI',Arial,sans-serif" }}>
        <div style={{ maxWidth: 420, background: '#fffaf0', border: '3px double #d4af37', borderRadius: 14, padding: 22, textAlign: 'center', color: '#1b2a1c' }}>
          <div style={{ fontSize: 18, fontWeight: 800, color: '#1E3F20' }}>কিছু একটা গোলমাল হয়েছে</div>
          <p style={{ fontSize: 14, lineHeight: 1.7 }}>পাতাটি দেখানো যায়নি। নিচের বোতামে চেপে আবার চেষ্টা করুন। সমস্যা থাকলে নিচের লেখাটি অ্যাডমিনকে পাঠান।</p>
          <button onClick={() => window.location.reload()} style={{ background: '#1E3F20', color: '#D4AF37', border: 'none', borderRadius: 10, padding: '10px 20px', fontWeight: 700, fontSize: 14 }}>আবার চেষ্টা করুন</button>
          <p style={{ fontSize: 11, color: '#777', wordBreak: 'break-word', marginTop: 14 }}>{String(this.state.error && this.state.error.message || this.state.error)}</p>
        </div>
      </div>
    );
  }
}
