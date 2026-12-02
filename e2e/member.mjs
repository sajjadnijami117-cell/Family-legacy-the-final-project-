import { chromium } from 'playwright';
const b = await chromium.launch();
const p = await b.newPage({ viewport: { width: 1200, height: 900 } });
const errs = [];
p.on('pageerror', e => errs.push('[pageerror] ' + e.message));
p.on('console', m => { if (m.type() === 'error') errs.push('[console] ' + m.text()); });
await p.route('**/auth/v1/**', r => {
  const u = r.request().url();
  if (u.includes('/token')) return r.fulfill({ json: { access_token: 'x.y.z', refresh_token: 'r', expires_in: 3600, user: { id: 'u1', email: 'm@b.co' } } });
  return r.fulfill({ json: { id: 'u1', email: 'm@b.co', factors: [] } });
});
await p.route('**/rest/v1/**', r => {
  const u = r.request().url();
  if (u.includes('/admins')) return r.fulfill({ json: [] });
  if (u.includes('/member_accounts')) return r.fulfill({ json: [{ user_id: 'u1', member_id: 'm3', email: 'm@b.co', phone: '01711111111', phone_public: false, status: 'approved' }] });
  if (u.includes('/pending_members')) return r.fulfill({ json: [{ id: 'p1' }] });
  if (u.includes('/members')) return r.fulfill({ json: [
    { id: 'm1', data: { id: 'm1', name: 'আব্দুল করিম', gender: 'Male', role: 'Father', dob: '1960-05-04' }, created_at: '2026-01-01' },
    { id: 'm3', data: { id: 'm3', name: 'সাজ্জাদ হোসেন', gender: 'Male', role: 'Son', fatherId: 'm1', dob: '1995-01-01', profession: 'ব্যবসা', educationJson: '[{"level":"এসএসসি","institute":"X","year":"2010"}]' }, created_at: '2026-01-01' }] });
  return r.fulfill({ json: [] });
});
await p.route('**/storage/v1/**', r => r.fulfill({ json: { Key: 'ok' } }));
await p.route('**/functions/v1/**', r => r.fulfill({ json: {} }));
await p.goto('http://localhost:4173/', { waitUntil: 'networkidle' });
await p.click('text=আমার অ্যাকাউন্ট');
await p.fill('input[name=acEmail]', 'm@b.co'); await p.fill('input[name=acPassword]', 'Passw0rd1');
await p.click('button[type=submit]');
await p.waitForTimeout(2500);
console.log('BODY:', (await p.innerText('body')).slice(0,300).replace(/\n/g,' | '));
await p.locator('button[aria-label="আমার প্রোফাইল"]:visible, button:has-text("আমার প্রোফাইল"):visible').first().click({ timeout: 5000 }).catch(e => console.log("NOBTN"));
await p.waitForTimeout(800);
let t = await p.innerText('body');
const ok1 = t.includes('প্রোফাইল এডিট') && t.includes('সাজ্জাদ হোসেন') && t.includes('অনুমোদনের অপেক্ষায়') && t.includes('আব্দুল করিম');
console.log((ok1 ? 'PASS' : 'FAIL') + ' profile page view');
console.log((!(await p.locator('div.z-\\[70\\]').first().innerText()).includes('—') && t.includes('৪ মে ২০০৪') && t.includes('সন্তান') ? 'PASS' : 'FAIL') + ' no empty rows, bengali date, role');
const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');
await p.locator('input[type=file]').first().setInputFiles({ name: 'a.png', mimeType: 'image/png', buffer: png });
await p.waitForTimeout(1500);
t = await p.innerText('body');
console.log((t.includes('ছবি লোড হয়েছে') ? 'PASS' : 'FAIL') + ' photo upload staged');
await p.click('text=বাতিল');
await p.click('text=প্রোফাইল এডিট');
await p.waitForTimeout(500);
t = await p.innerText('body');
console.log((t.includes('অনুরোধ পাঠান') && !t.includes('ভুল জানান') ? 'PASS' : 'FAIL') + ' edit form');
console.log('ERRORS:\n' + errs.join('\n'));
await b.close();
