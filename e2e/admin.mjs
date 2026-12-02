import { chromium } from 'playwright';
const b = await chromium.launch();
const p = await b.newPage({ viewport: { width: 1200, height: 900 } });
const errs = [];
p.on('pageerror', e => errs.push('[pageerror] ' + e.message + '\n' + (e.stack || '').split('\n').slice(0, 4).join('\n')));
p.on('console', m => { if (m.type() === 'error') errs.push('[console] ' + m.text()); });
const rows = [
  { kind: 'account_pending', label: 'নতুন অ্যাকাউন্টের আবেদন', enabled: true, mode: 'instant', to_assistants: false, sort: 1 },
  { kind: 'daily_digest', label: 'দৈনিক সারাংশ', enabled: true, mode: 'daily', to_assistants: true, sort: 2 },
];
await p.route('**/auth/v1/**', r => {
  const u = r.request().url();
  if (u.includes('/token')) return r.fulfill({ json: { access_token: 'x.y.z', refresh_token: 'r', expires_in: 3600, user: { id: 'u1', email: 'a@b.co' } } });
  return r.fulfill({ json: { id: 'u1', email: 'a@b.co', factors: [] } });
});
await p.route('**/rest/v1/**', r => {
  const u = r.request().url();
  if (u.includes('/admins')) return r.fulfill({ json: [{ role: 'super', name: 'T' }] });
  if (u.includes('/notify_settings')) return r.fulfill({ json: rows });
  if (u.includes('/members')) return r.fulfill({ json: [
    { id: 'm1', data: { id: 'm1', name: 'আব্দুল করিম', gender: 'Male', role: 'Father', dob: '1960-05-04' }, created_at: '2026-01-01' },
    { id: 'm2', data: { id: 'm2', name: 'রহিমা বেগম', gender: 'Female', role: 'Mother', spouseId: 'm1' }, created_at: '2026-01-01' }] });
  return r.fulfill({ json: [] });
});
await p.route('**/functions/v1/**', r => r.fulfill({ json: {} }));
await p.goto('http://localhost:4173/', { waitUntil: 'networkidle' });
await p.click('text=অ্যাডমিন লগইন');
await p.fill('input[name=adminEmail]', 'a@b.co'); await p.fill('input[name=adminPassword]', 'Passw0rd1');
await p.click('button[type=submit]');
await p.waitForTimeout(2500);
console.log('AFTER LOGIN TEXT:', (await p.innerText('body')).slice(0, 200).replace(/\n/g, ' | '));
const tabs = await p.locator('aside button, nav button').allInnerTexts();
console.log('SIDEBAR:', tabs.map(t => t.trim()).filter(Boolean).join(' / '));
const labels = tabs.map(t => t.trim()).filter(t => t && !/লগআউট|থিম/.test(t));
for (const label of labels) {
  const before = errs.length;
  try {
    await p.locator('aside button, nav button', { hasText: label.split('\n')[0] }).first().click({ timeout: 4000 });
    await p.waitForTimeout(700);
    const txt = (await p.innerText('body')).trim();
    console.log((txt.length > 80 && errs.length === before ? 'PASS ' : 'FAIL ') + 'admin tab ' + label.split('\n')[0] + ' (' + txt.length + ' chars)');
  } catch (e) { console.log('FAIL admin tab ' + label + ' ' + e.message.split('\n')[0]); }
}
console.log('ERRORS:\n' + errs.join('\n'));
await b.close();
