// GEDCOM 5.5.1 export of the family tree (opens in other family-tree programs).
// Pure function with no imports so the same code also runs in the weekly backup e-mail function.
const MONTHS = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
const PLACEHOLDER_DOB = '1995-01-01';
const DEFAULT_PLACE = 'চট্টগ্রাম';
const DEFAULT_BIO = 'পরিবারের এক আদরের সদস্য।';

const clean = (s) => String(s ?? '').replace(/[\r\n]+/g, ' ').replace(/\s+/g, ' ').replace(/@/g, '@@').trim();
const gedDate = (iso) => {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(iso || ''));
  if (!m) return '';
  return `${Number(m[3])} ${MONTHS[Number(m[2]) - 1]} ${m[1]}`;
};

export function buildGedcom(members, title = 'Family archive') {
  const list = (members || []).filter((m) => m && m.id && m.name);
  const byId = new Map(list.map((m) => [m.id, m]));
  const fathers = new Set(list.map((m) => m.fatherId).filter(Boolean));
  const mothers = new Set(list.map((m) => m.motherId).filter(Boolean));
  const guess = (m, depth = 0) => {
    if (m.gender === 'male' || m.gender === 'female') return m.gender;
    if (m.role === 'Dada' || m.role === 'Father' || fathers.has(m.id)) return 'male';
    if (m.role === 'Dadi' || m.role === 'Mother' || mothers.has(m.id)) return 'female';
    const sp = byId.get(m.spouseId) || list.find((o) => o.spouseId === m.id);
    if (sp && depth === 0) { const g = guess(sp, 1); if (g) return g === 'male' ? 'female' : 'male'; }
    return null;
  };

  const indiNo = new Map(list.map((m, i) => [m.id, i + 1]));
  const fams = new Map(); // key -> { h, w, kids:[], marr }
  const famOf = (h, w) => {
    const key = `${h || ''}|${w || ''}`;
    if (!fams.has(key)) fams.set(key, { h: h || '', w: w || '', kids: [], marr: '' });
    return fams.get(key);
  };
  const asPair = (a, b) => {
    const ga = guess(a), gb = guess(b);
    if (ga === 'female' || gb === 'male') return [b.id, a.id];
    if (ga === 'male' || gb === 'female') return [a.id, b.id];
    return a.id < b.id ? [a.id, b.id] : [b.id, a.id];
  };

  for (const m of list) {
    const sp = byId.get(m.spouseId);
    if (sp) {
      const [h, w] = asPair(m, sp);
      const f = famOf(h, w);
      const d = m.marriageDate || sp.marriageDate;
      if (d && !f.marr) f.marr = d;
    }
  }
  for (const m of list) {
    const f = byId.get(m.fatherId) ? m.fatherId : '';
    const mo = byId.get(m.motherId) ? m.motherId : '';
    if (!f && !mo) continue;
    famOf(f, mo).kids.push(m.id);
  }

  const famNo = new Map([...fams.keys()].map((k, i) => [k, i + 1]));
  const famcOf = new Map(), famsOf = new Map();
  for (const [k, f] of fams) {
    for (const c of f.kids) if (!famcOf.has(c)) famcOf.set(c, famNo.get(k));
    for (const p of [f.h, f.w]) if (p) { if (!famsOf.has(p)) famsOf.set(p, []); famsOf.get(p).push(famNo.get(k)); }
  }

  const out = ['0 HEAD', '1 SOUR FamilyArchive', '2 NAME ' + clean(title), '1 GEDC', '2 VERS 5.5.1', '2 FORM LINEAGE-LINKED', '1 CHAR UTF-8', '1 LANG Bengali'];
  for (const m of list) {
    out.push(`0 @I${indiNo.get(m.id)}@ INDI`, `1 NAME ${clean(m.name)} //`);
    const g = guess(m);
    if (g) out.push(`1 SEX ${g === 'male' ? 'M' : 'F'}`);
    const dob = m.dob && m.dob !== PLACEHOLDER_DOB ? gedDate(m.dob) : '';
    const untouched = m.dob === PLACEHOLDER_DOB && String(m.bio || '').trim() === DEFAULT_BIO;
    const pob = String(m.pob || '').trim();
    const place = pob && !(pob === DEFAULT_PLACE && untouched) ? clean(pob) : '';
    if (dob || place) { out.push('1 BIRT'); if (dob) out.push(`2 DATE ${dob}`); if (place) out.push(`2 PLAC ${place}`); }
    if (m.isDeceased) { const d = gedDate(m.deathDate); out.push(d ? '1 DEAT' : '1 DEAT Y'); if (d) out.push(`2 DATE ${d}`); }
    if (m.profession) out.push(`1 OCCU ${clean(m.profession)}`);
    if (famcOf.has(m.id)) out.push(`1 FAMC @F${famcOf.get(m.id)}@`);
    for (const n of famsOf.get(m.id) || []) out.push(`1 FAMS @F${n}@`);
  }
  for (const [k, f] of fams) {
    out.push(`0 @F${famNo.get(k)}@ FAM`);
    if (f.h) out.push(`1 HUSB @I${indiNo.get(f.h)}@`);
    if (f.w) out.push(`1 WIFE @I${indiNo.get(f.w)}@`);
    for (const c of f.kids) out.push(`1 CHIL @I${indiNo.get(c)}@`);
    const d = gedDate(f.marr);
    if (d) out.push('1 MARR', `2 DATE ${d}`);
  }
  out.push('0 TRLR');
  return out.join('\n') + '\n';
}
