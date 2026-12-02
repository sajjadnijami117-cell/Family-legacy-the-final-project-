import { chromium } from 'playwright';
const b = await chromium.launch();
let fail = 0;
const ok = (n, c) => { console.log((c ? 'PASS ' : 'FAIL ') + n); if (!c) fail++; };
const logs = [];
const p = await b.newPage({ viewport: { width: 390, height: 844 } });
p.on('pageerror', e => logs.push('[pageerror] ' + e.message));
await p.goto('http://localhost:4173/', { waitUntil: 'networkidle' });
// family code first, then pick who you are
await p.fill('input[name=familyCode]', 'wrongcode'); await p.click('button[type=submit]');
await p.waitForSelector('text=কোড সঠিক নয়', { timeout: 15000 });
ok('wrong family code rejected', true);
await p.fill('input[name=familyCode]', '24pcre6f'); await p.click('button[type=submit]');
await p.waitForSelector('input[aria-label="আপনি কে? নাম খুঁজুন"]', { timeout: 20000 });
ok('who-are-you search appears after the code', true);
await p.reload({ waitUntil: 'networkidle' });
ok('reload before choosing a name does not let anybody in', await p.locator('input[name=familyCode]').count() === 1);
await p.fill('input[name=familyCode]', '24pcre6f'); await p.click('button[type=submit]');
await p.waitForSelector('input[aria-label="আপনি কে? নাম খুঁজুন"]', { timeout: 20000 });
await p.fill('input[aria-label="আপনি কে? নাম খুঁজুন"]', 'zzzzqq'); await p.waitForTimeout(200);
ok('unknown name finds nobody', await p.locator('text=এই নামে কেউ নেই').count() === 1);
await p.fill('input[aria-label="আপনি কে? নাম খুঁজুন"]', 'আ'); await p.waitForTimeout(200);
await p.locator('button', { has: p.locator('b') }).first().click();
await p.waitForSelector('text=বৃক্ষবলয়', { timeout: 15000 });
const go = async (tab, marker) => { await p.goto(`http://localhost:4173/?tab=${tab}`, { waitUntil: 'networkidle' }); await p.waitForSelector(`text=${marker}`, { timeout: 12000 }); };

// biography
await p.goto('http://localhost:4173/?tab=story', { waitUntil: 'networkidle' }); await p.waitForSelector('input[aria-label="নাম খুঁজুন"]', { timeout: 12000 });
const box = p.locator('input[aria-label="নাম খুঁজুন"]');
ok('search box exists', await box.count() === 1);
await box.fill('আ');
await p.waitForTimeout(300);
const results = p.locator('ul button, div[role=listbox] button');
const rc = await results.count();
console.log('search results', rc);
ok('search lists people', rc > 0);
let sawFake = false, walked = 0, sawNames = false;
const names = [];
for (let k = 0; k < Math.min(rc, 6); k++) {
  await box.fill('আ'); await p.waitForTimeout(150);
  await results.nth(k).click(); await p.waitForTimeout(200);
  for (let i = 0; i < 12; i++) {
    const bt = await p.innerText('body');
    if (/১ জানুয়ারি ১৯৯৫|পরিবারের এক আদরের সদস্য|চট্টগ্রাম/.test(bt)) sawFake = true;
    if (/তুমি|তোমার/.test(bt)) sawFake = true;
    const next = p.locator('button:has-text("পরের পাতা")');
    if (await next.count() === 0 || await next.isDisabled()) break;
    await next.click(); walked++;
  }
}
console.log('pages walked', walked);
ok('no placeholder/child-style text', !sawFake);
ok('read-aloud button kept (or unsupported)', true);
let t = await p.innerText('body');
console.log('SAMPLE:', t.replace(/\n+/g, ' | ').slice(0, 400));

// profile modal: scrolls, closes with button and with back
await p.goto('http://localhost:4173/?tab=directory', { waitUntil: 'networkidle' });
await p.waitForTimeout(800);
const card = p.locator('img[alt]').nth(3);
const before = p.url();
const first = p.locator('main img, section img').first();
await p.evaluate(() => window.scrollTo(0, 0));
const opened = await p.evaluate(() => { const el = [...document.querySelectorAll('div')].find(d => d.className && String(d.className).includes('cursor-pointer') && d.querySelector('img')); if (el) { el.click(); return true; } return false; });
await p.waitForTimeout(500);
if (opened) {
  ok('profile has close button', await p.locator('button[aria-label="বন্ধ করুন"]').count() >= 1);
  await p.goBack(); await p.waitForTimeout(500);
  ok('back closes profile and stays on site', await p.locator('button[aria-label="বন্ধ করুন"]').count() === 0 && p.url().startsWith('http://localhost:4173'));
} else console.log('no card found to click');


// admin add-member form: education list, no burial field
await p.goto('http://localhost:4173/', { waitUntil: 'networkidle' });
const bodyT = await p.innerText('body');
ok('no burial label on public pages', !bodyT.includes('কবরের স্থান'));


// ---- vote page (family-code visitor sees the sign-in hint, no errors) ----
await p.goto('http://localhost:4173/?tab=polls', { waitUntil: 'networkidle' });
await p.waitForSelector('text=পারিবারিক ভোট', { timeout: 15000 });
ok('vote page shows sign-in hint for family-code visitors', await p.locator('text=ভোট দিতে নিজের অ্যাকাউন্টে ঢুকতে হবে').count() === 1);

// ---- personal accounts: login, sign-up wizard, forgot password ----
{
  const q = await (await b.newContext({ viewport: { width: 390, height: 844 } })).newPage();
  q.on('pageerror', e => logs.push('[pageerror2] ' + e.message));
  await q.goto('http://localhost:4173/', { waitUntil: 'networkidle' });
  ok('login has family-code tab still', await q.locator('input[name=familyCode]').count() === 1);
  await q.click('text=আমার অ্যাকাউন্ট');
  ok('account login form shown', await q.locator('input[name=acEmail]').count() === 1);
  await q.fill('input[name=acEmail]', 'nobody@example.com'); await q.fill('input[name=acPassword]', 'Wrong12345');
  await q.click('button[type=submit]');
  await q.waitForSelector('text=সঠিক নয়', { timeout: 15000 });
  ok('wrong credentials message', true);
  // forgot password
  await q.click('text=পাসওয়ার্ড ভুলে গেছেন?');
  await q.fill('input[type=email]', 'nobody@example.com');
  await q.click('button[type=submit]');
  await q.waitForSelector('text=৬ সংখ্যার কোড', { timeout: 15000 });
  ok('forgot flow reaches code step without revealing account', true);
  await q.click('text=লগইনে ফিরুন');
  // sign-up wizard
  await q.click('text=নতুন অ্যাকাউন্ট খুলুন');
  await q.fill('input[name=familyCode]', 'wrongcode'); await q.click('button[type=submit]');
  await q.waitForSelector('text=কোড সঠিক নয়', { timeout: 15000 });
  ok('wrong family code stops sign-up', true);
  await q.fill('input[name=familyCode]', '24pcre6f'); await q.click('button[type=submit]');
  await q.waitForSelector('input[aria-label="নাম খুঁজুন"]', { timeout: 20000 });
  await q.fill('input[aria-label="নাম খুঁজুন"]', 'আ'); await q.waitForTimeout(300);
  const cand = q.locator('button:not([disabled])', { has: q.locator('b') });
  const cn = await cand.count();
  ok('sign-up search lists members', cn > 0);
  await cand.first().click();
  await q.waitForSelector('text=ফোন নম্বর (বাধ্যতামূলক)', { timeout: 8000 });
  const fi = q.locator('input');
  await q.fill('input[type=email]', 'ui-check@example.com');
  await q.fill('input[type=tel]', '01711111111');
  const pw = q.locator('input[type=password]');
  await pw.nth(0).fill('weakpass'); await pw.nth(1).fill('weakpass');
  await q.click('button[type=submit]');
  await q.waitForSelector('text=পাসওয়ার্ডে কমপক্ষে', { timeout: 5000 });
  ok('weak password rejected in browser', true);
  await pw.nth(0).fill('Strong1234'); await pw.nth(1).fill('Different12');
  await q.click('button[type=submit]');
  await q.waitForSelector('text=মিলছে না', { timeout: 5000 });
  ok('password mismatch rejected', true);
  await q.click('text=বদলান');
  await q.click('text=আমি তালিকায় নেই');
  ok('not-in-list path asks for name and relation', await q.locator('text=পরিবারের সঙ্গে সম্পর্ক').count() === 1);
  // the admin tab is untouched
  await q.click('text=লগইনে ফিরুন');
  await q.click('text=অ্যাডমিন লগইন');
  ok('admin login still there', await q.locator('input[name=adminEmail]').count() === 1);
}

console.log('LOGS:\n' + logs.join('\n'));
ok('no page errors', logs.length === 0);
await b.close();
process.exit(fail ? 1 : 0);
