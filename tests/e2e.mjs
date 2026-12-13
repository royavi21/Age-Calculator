// End-to-end checks against the production build. Run: npm run build && npm run test:e2e
import { createRequire } from 'node:module';
import { spawn } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
const { chromium, devices } = createRequire(import.meta.url)('playwright');

const PORT = 4321;
const BASE = `http://localhost:${PORT}/`;
const OUT = 'test-results';
mkdirSync(OUT, { recursive: true });
let server;
async function startServer() {
  server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'ignore', detached: true });
  for (let i = 0; i < 50; i++) { try { await fetch(BASE); return; } catch { await new Promise((r) => setTimeout(r, 200)); } }
}
await startServer();

let passed = 0, failed = 0;
const check = (name, ok, extra = '') => { ok ? passed++ : failed++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${ok ? '' : '  ' + extra}`); };

const browser = await chromium.launch();
const context = await browser.newContext({ viewport: { width: 375, height: 812 }, hasTouch: true, timezoneId: 'Asia/Dhaka', acceptDownloads: true, permissions: ['clipboard-read', 'clipboard-write'] });
await context.clock.install({ time: new Date('2026-12-13T21:00:00+06:00') });
const page = await context.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));

const go = async (hash) => { await page.goto(`${BASE}#${hash}`); await page.locator('main h1').waitFor(); };
const id = (t) => page.getByTestId(t);
const text = async (t) => (await id(t).textContent()).trim();
const field = (label) => page.getByRole('textbox', { name: label, exact: true });
const button = (name) => page.getByRole('button', { name, exact: true });
const fill = async (label, value) => { await field(label).fill(value); await field(label).blur(); };
const noOverflow = async (where) => {
  const o = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  check(`no horizontal overflow: ${where}`, o <= 0, `${o}px`);
};
const age = async () => [await text('age-years'), await text('age-months'), await text('age-days')].join('/');

try {
  // ── Home ──
  await go('/');
  await page.screenshot({ path: `${OUT}/m-home-empty.png`, animations: 'disabled' });
  await fill('Date of birth', '15/06/2095');
  check('future birth date rejected', await page.getByText('This date is in the future').isVisible() && (await id('age-years').count()) === 0);
  await fill('Date of birth', '31 02 2000');
  check('impossible date rejected', await page.getByText('Enter a real date').isVisible());
  await field('Date of birth').click();
  await field('Date of birth').fill('');
  await field('Date of birth').pressSequentially('15 Jun 1995');
  await field('Date of birth').blur();
  check('age 15 Jun 1995 = 31/5/28', (await age()) === '31/5/28', await age());
  check('weekday and zodiac', await page.getByText('Born Thursday').isVisible() && await page.getByText('Gemini').isVisible());
  check('next birthday', (await text('next-date')) === '15 Jun 2027' && (await text('days-left')) === '184');
  const secs = () => page.locator('dt:has-text("Total seconds") + dd').textContent();
  const s1 = await secs(); await context.clock.runFor(3000); const s2 = await secs();
  check('age updates live', s1 !== s2, `${s1} ${s2}`);
  await fill('Date of birth', '29 Feb 2000');
  check('leap day: next on 28 Feb 2027', (await text('next-date')) === '28 Feb 2027');
  await fill('Date of birth', '31 Jan 2000');
  check('month-end birthday = 26/10/13', (await age()) === '26/10/13', await age());
  await noOverflow('home');
  await page.screenshot({ path: `${OUT}/m-home.png`, fullPage: true, animations: 'disabled' });
  await button('Share birthday').click();
  await button('Copy message').click();
  check('share message copied', (await page.evaluate(() => navigator.clipboard.readText())).includes('Born: 31 Jan 2000'));
  await button('Close panel').click();

  // ── Editing, picker, birth time, leap rule ──
  await fill('Date of birth', '15 Jun 1995');
  await field('Date of birth').press('End'); await field('Date of birth').press('Backspace');
  check('backspace keeps the typed text', (await field('Date of birth').inputValue()) === '15 Jun 199');
  await field('Date of birth').press('4');
  check('retyped year recalculates', (await age()) === '32/5/28', await age());
  await page.getByLabel('Pick date of birth from calendar').fill('1995-06-15');
  check('native date picker', (await age()) === '31/5/28' && (await field('Date of birth').inputValue()) === '15 Jun 1995');
  const hours = async () => Number((await page.locator('dt:has-text("Total hours") + dd').textContent()).replace(/,/g, ''));
  const fromMidnight = await hours();
  await page.getByLabel('Time of birth (optional)').fill('12:00');
  check('birth time used in hours', fromMidnight - (await hours()) === 12);
  await page.getByLabel('Time of birth (optional)').fill('');
  check('result sits above upcoming list on phones', await page.evaluate(() => document.querySelector('.hero').getBoundingClientRect().top
    < [...document.querySelectorAll('h2')].find((h) => h.textContent === 'Upcoming birthdays').getBoundingClientRect().top));
  await go('/settings');
  await page.getByLabel('29 February birthdays in other years').selectOption('mar1');
  await go('/'); await fill('Date of birth', '29 Feb 2000');
  check('1 March leap rule applies', (await text('next-date')) === '01 Mar 2027');
  await go('/settings');
  await page.getByLabel('29 February birthdays in other years').selectOption('feb28');
  await go('/');

  // ── My Data ──
  await go('/people');
  const addPerson = async (name, dob, opener = 'Add birthday') => {
    await page.getByRole('button', { name: opener, exact: true }).click();
    await page.getByLabel('Name', { exact: true }).fill(name);
    await fill('Date of birth', dob);
    await button('Save birthday').click();
    await page.locator('dialog').waitFor({ state: 'detached' });
  };
  await button('Add first birthday').click();
  await button('Save birthday').click();
  check('empty form explains errors', await page.getByText('Enter a name for this birthday.').isVisible() && await page.getByText('Enter a date to continue.').isVisible());
  await page.waitForFunction(() => document.activeElement.id === 'person-name');
  check('focus moves to first error', true);
  await page.getByLabel('Name', { exact: true }).fill('Photo Test');
  await fill('Date of birth', '01 Jan 1990');
  await page.locator('dialog input[type=file]').setInputFiles('public/icons/icon-512.png');
  await page.locator('dialog img').waitFor();
  await button('Save birthday').click();
  await page.locator('dialog').waitFor({ state: 'detached' });
  check('photo avatar saved', (await page.locator('[data-testid=person-row] img[src^="data:image/jpeg"]').count()) === 1);
  await button('Delete Photo Test').click(); await button('Delete birthday').click();
  await page.getByRole('button', { name: 'Add first birthday', exact: true }).waitFor();
  await addPerson('Rahim Uddin', '29 Feb 2000', 'Add first birthday');
  await addPerson('Nadia Islam', '20 Dec 1998');
  await addPerson('Temp Person', '01 Jan 2010');
  const names = () => page.locator('[data-testid=person-row] h2').allTextContents();
  check('sorted by next birthday', (await names()).join() === 'Nadia Islam,Temp Person,Rahim Uddin', (await names()).join());
  await page.getByLabel('Sort by').selectOption('name');
  check('sorted by name', (await names())[0] === 'Nadia Islam' && (await names())[2] === 'Temp Person');
  await page.getByRole('searchbox').fill('rah');
  check('search filters', (await names()).join() === 'Rahim Uddin');
  await page.getByRole('searchbox').fill('zzz');
  check('search empty state', await page.getByText('No matches').isVisible());
  await button('Clear search').first().click();
  await button('Edit Temp Person').click();
  await page.getByLabel('Name', { exact: true }).fill('Temp Edited');
  await button('Save birthday').click();
  await page.locator('dialog').waitFor({ state: 'detached' });
  check('edit saved', (await names()).includes('Temp Edited'));
  await button('Delete Temp Edited').click();
  check('delete asks with name, Cancel focused', await page.getByRole('heading', { name: "Delete Temp Edited's birthday?" }).isVisible()
    && (await page.evaluate(() => document.activeElement.textContent)) === 'Cancel');
  await page.keyboard.press('Escape');
  check('escape cancels delete', (await names()).length === 3);
  await button('Delete Temp Edited').click();
  await button('Delete birthday').click();
  await page.waitForFunction(() => document.querySelectorAll('[data-testid=person-row]').length === 2);
  await page.reload(); await page.locator('[data-testid=person-row]').first().waitFor();
  check('data and deletion persist after reload', (await names()).length === 2);
  await noOverflow('people');
  await page.screenshot({ path: `${OUT}/m-people.png`, animations: 'disabled' });

  // ── Compare ──
  await go('/compare');
  await page.getByLabel('Person 1: saved person').selectOption({ label: 'Nadia Islam' });
  await page.getByLabel('Person 2: saved person').selectOption({ label: 'Rahim Uddin' });
  check('older person', (await text('verdict')) === 'Nadia Islam is older');
  check('difference', (await text('difference')) === '1 year, 2 months, 9 days', await text('difference'));
  await button('Swap people').click();
  check('swap keeps verdict', (await text('verdict')) === 'Nadia Islam is older');
  await page.screenshot({ path: `${OUT}/m-compare.png`, fullPage: true, animations: 'disabled' });
  await page.getByLabel('Person 1: saved person').selectOption('');
  await page.getByLabel('Person 2: saved person').selectOption('');
  await fill('Person 1: date of birth', '05 May 1990');
  await fill('Person 2: date of birth', '05 May 1990');
  check('identical birthdays', (await text('verdict')) === 'Exactly the same age');
  await noOverflow('compare');

  // ── Planets ──
  await go('/planets');
  await fill('Person: date of birth', '01 Jan 2000');
  const mars = await id('planet-Mars').textContent();
  check('eight planets', (await page.locator('[data-testid^=planet-]').count()) === 8);
  check('Mars age', mars.includes((9843 / 686.98).toFixed(2)), mars);
  await noOverflow('planets');
  await page.screenshot({ path: `${OUT}/m-planets.png`, animations: 'disabled' });

  // ── Add / subtract ──
  await go('/tools/dates');
  await fill('Starting date', '31 Jan 2024');
  await page.getByLabel('months').fill('1');
  check('31 Jan + 1 month', (await text('result-date')) === '29 Feb 2024', await text('result-date'));
  await page.getByLabel('years').fill('1'); await page.getByLabel('weeks').fill('1'); await page.getByLabel('days').fill('2');
  check('combined units', (await text('result-date')) === '09 Mar 2025', await text('result-date'));
  await page.locator('label:has-text("Subtract")').click();
  check('subtract', (await text('result-date')) === '22 Dec 2022', await text('result-date'));
  await noOverflow('dates');
  await page.screenshot({ path: `${OUT}/m-dates.png`, fullPage: true, animations: 'disabled' });
  await button('Reset calculator').click();
  check('reset', (await text('result-date')) === '13 Dec 2026' && (await page.getByLabel('months').inputValue()) === '');

  // ── Working data ──
  await go('/tools/work');
  const addJob = async (company, start, end, opener = 'Add job') => {
    await button(opener).click();
    await page.getByLabel('Company or organisation').fill(company);
    await fill('Joining date', start);
    if (end) await fill('Leaving date (last working day)', end); else await page.getByRole('switch', { name: /I still work here/ }).check();
    await button('Save employment').click();
    await page.locator('dialog').waitFor({ state: 'detached' });
  };
  await addJob('Alpha', '01 Jan 2020', '31 Dec 2020', 'Add first job');
  await addJob('Beta', '01 Jul 2020', '30 Jun 2021');
  check('overlap counted once', (await text('total-exp')) === '1 year, 6 months, 0 days' && await page.getByText('184 overlapping days').isVisible(), await text('total-exp'));
  await addJob('Gamma', '01 Dec 2026', null);
  check('current job and gap', (await text('total-exp')) === '1 year, 6 months, 13 days' && await page.getByText('Present').isVisible(), await text('total-exp'));
  const working = () => page.locator('dt:has-text("Working days") + dd').textContent();
  const before = Number((await working()).replace(/,/g, ''));
  await fill('Holiday date', '02 Dec 2026'); // a Wednesday
  await button('Add holiday').click();
  await id('holiday-row').waitFor();
  check('holiday excluded', Number((await working()).replace(/,/g, '')) === before - 1);
  await page.getByRole('switch', { name: 'Exclude weekends' }).uncheck();
  await page.getByRole('switch', { name: 'Exclude custom holidays' }).uncheck();
  check('exclusions off = calendar days', (await working()) === (await page.locator('dt:has-text("Calendar days") + dd').textContent()));
  await page.getByRole('switch', { name: 'Exclude weekends' }).check();
  await button('Add job').click();
  await page.getByLabel('Company or organisation').fill('Bad');
  await fill('Joining date', '10 Jan 2022');
  await fill('Leaving date (last working day)', '01 Jan 2022');
  await button('Save employment').click();
  check('leaving before joining blocked', await page.getByText('Leaving date is before joining').isVisible() && (await page.locator('dialog').count()) === 1);
  await button('Cancel').click();
  await button('Edit Alpha').click();
  await page.getByLabel('Job title (optional)').fill('Engineer');
  await button('Save employment').click();
  await page.locator('dialog').waitFor({ state: 'detached' });
  check('job edited', await page.getByText('Engineer').isVisible());
  await noOverflow('work');
  await page.screenshot({ path: `${OUT}/m-work.png`, fullPage: true, animations: 'disabled' });
  await addJob('Delta', '01 Jan 2015', '31 Jan 2015');
  await button('Delete Delta').click();
  await button('Delete record').click();
  await page.waitForFunction(() => document.querySelectorAll('[data-testid=job-row]').length === 3);
  check('job deleted', true);

  // ── Settings: formats, theme, share ──
  await go('/settings');
  for (const [format, expected] of [['DD/MM/YYYY', '20/12/1998'], ['MM/DD/YYYY', '12/20/1998'], ['YYYY-MM-DD', '1998-12-20'], ['DD MMM YYYY', '20 Dec 1998']]) {
    await go('/settings'); await page.getByLabel('Date format').selectOption(format);
    await go('/people');
    check(`format ${format}`, await page.getByText(expected, { exact: true }).isVisible());
  }
  await go('/settings'); await page.getByLabel('Date format').selectOption('MM/DD/YYYY');
  await go('/'); await fill('Date of birth', '06/15/1995');
  check('typed input follows format', (await age()) === '31/5/28', await age());
  await go('/settings'); await page.getByLabel('Date format').selectOption('DD MMM YYYY');
  await page.locator('label:has-text("Dark")').click();
  await page.waitForFunction(() => document.documentElement.classList.contains('dark'));
  await page.reload(); await page.locator('main h1').waitFor();
  check('dark theme persists', await page.evaluate(() => document.documentElement.classList.contains('dark')) && await page.getByRole('radio', { name: 'Dark' }).isChecked());
  await page.screenshot({ path: `${OUT}/m-settings-dark.png`, animations: 'disabled' });
  for (const route of ['/', '/people', '/planets', '/tools/work']) { await go(route); await page.screenshot({ path: `${OUT}/m-dark${route.replace(/\//g, '-')}.png`, animations: 'disabled' }); }
  await go('/settings'); await page.locator('label:has-text("Light")').click();
  await page.waitForFunction(() => !document.documentElement.classList.contains('dark'));
  await page.reload(); await page.locator('main h1').waitFor();
  check('light theme persists', await page.evaluate(() => !document.documentElement.classList.contains('dark')));
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.locator('label:has-text("System")').click();
  await page.waitForFunction(() => document.documentElement.classList.contains('dark'));
  await page.emulateMedia({ colorScheme: 'light' });
  await page.waitForFunction(() => !document.documentElement.classList.contains('dark'));
  check('system theme follows device', true);
  await button('Copy link').click();
  check('copy app link', (await page.evaluate(() => navigator.clipboard.readText())) === BASE);
  await noOverflow('settings');
  await page.screenshot({ path: `${OUT}/m-settings.png`, fullPage: true, animations: 'disabled' });

  // ── Backup and restore ──
  const [download] = await Promise.all([page.waitForEvent('download'), button('Download backup').click()]);
  const backupPath = `${OUT}/backup.json`;
  await download.saveAs(backupPath);
  const backup = JSON.parse(readFileSync(backupPath, 'utf8'));
  check('backup contents', backup.data.people.length === 2 && backup.data.jobs.length === 3 && backup.data.holidays.length === 1 && backup.data.settings.theme === 'system' && !!backup.data.drafts.myDob);
  writeFileSync(`${OUT}/corrupt.json`, '{"app":"age-calculator",');
  await id('restore-input').setInputFiles(`${OUT}/corrupt.json`);
  check('corrupt file rejected', await page.getByText('may be damaged').waitFor({ timeout: 3000 }).then(() => true, () => false) && (await page.locator('dialog').count()) === 0);
  writeFileSync(`${OUT}/small.json`, JSON.stringify({ ...backup, data: { ...backup.data, people: [{ id: 'x', name: 'Imported', dob: '2001-01-01', color: 0, updatedAt: 1 }], jobs: [], holidays: [] } }));
  await id('restore-input').setInputFiles(`${OUT}/small.json`);
  await button('Cancel').click();
  check('cancel restore changes nothing', await page.getByText('2 birthdays, 3 jobs').isVisible());
  await id('restore-input').setInputFiles(`${OUT}/small.json`);
  await button('Merge data').click();
  await page.getByText('3 birthdays, 3 jobs, 1 holiday.').waitFor({ timeout: 3000 }).catch(() => {});
  check('merge', await page.getByText('Saved on this device: 3 birthdays, 3 jobs').isVisible());
  await id('restore-input').setInputFiles(`${OUT}/small.json`);
  await button('Replace all data').click();
  await page.getByText('Saved on this device: 1 birthday, 0 jobs').waitFor();
  check('replace', true);
  await id('restore-input').setInputFiles(backupPath);
  await button('Replace all data').click();
  await page.getByText('Saved on this device: 2 birthdays, 3 jobs').waitFor();
  await page.reload(); await page.locator('main h1').waitFor();
  check('restored data persists', await page.getByText('Saved on this device: 2 birthdays, 3 jobs, 1 holiday.').isVisible());

  // ── PWA ──
  const manifest = await (await fetch(`${BASE}manifest.webmanifest`)).json();
  check('manifest', manifest.display === 'standalone' && manifest.icons.some((i) => i.purpose === 'maskable') && manifest.icons.some((i) => i.sizes === '512x512'));
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.reload(); await page.locator('main h1').waitFor();
  const cdp = await context.newCDPSession(page);
  const { installabilityErrors } = await cdp.send('Page.getInstallabilityErrors');
  const real = installabilityErrors.filter((e) => e.errorId !== 'in-incognito');
  check('Chrome installability', real.length === 0, JSON.stringify(real));
  await go('/');
  await page.evaluate(() => {
    const e = new Event('beforeinstallprompt', { cancelable: true });
    e.prompt = async () => { window.__prompted = true; };
    e.userChoice = Promise.resolve({ outcome: 'dismissed' });
    dispatchEvent(e);
  });
  await button('Install').click();
  check('Android install button calls prompt', await page.evaluate(() => window.__prompted === true));

  // ── Offline ──
  await context.setOffline(true);
  check('offline banner appears when connection drops', await page.getByText('You’re offline').waitFor({ timeout: 3000 }).then(() => true, () => false));
  // Stop the web server too, so nothing can come from the network.
  process.kill(-server.pid);
  await new Promise((r) => setTimeout(r, 500));
  check('server is really down', await fetch(BASE).then(() => false, () => true));
  await page.reload(); await page.locator('main h1').waitFor();
  check('reloads with no network and no server', (await page.locator('main h1').textContent()) === 'Age Calculator');
  for (const route of ['/people', '/compare', '/planets', '/tools/dates', '/tools/work', '/settings']) await go(route);
  check('all screens work offline', true);
  await go('/people');
  await addPerson('Offline Friend', '02 Feb 2002');
  await page.reload(); await page.locator('main h1').waitFor();
  check('save works offline', await page.getByText('Offline Friend').isVisible());
  await context.setOffline(false);
  await startServer();

  // ── Desktop + iOS emulation ──
  await page.setViewportSize({ width: 1280, height: 800 });
  for (const [route, name] of [['/', 'home'], ['/people', 'people'], ['/planets', 'planets'], ['/tools/work', 'work'], ['/settings', 'settings']]) {
    await go(route); await noOverflow(`desktop ${name}`); await page.screenshot({ path: `${OUT}/d-${name}.png`, animations: 'disabled' });
  }
  check('desktop uses sidebar', await page.locator('aside.sidebar').isVisible() && !(await page.locator('nav.tabbar').isVisible()));
  await page.setViewportSize({ width: 320, height: 640 });
  for (const route of ['/', '/people', '/compare', '/planets', '/tools/dates', '/tools/work', '/settings']) { await go(route); await noOverflow(`320px ${route}`); }
  const small = await page.evaluate(() => [...document.querySelectorAll('button, a.tab, a.btn, select, input.input')]
    .filter((el) => el.offsetParent && !el.classList.contains('skip-link')).map((el) => el.getBoundingClientRect()).filter((r) => r.width && (r.height < 43.5 || r.width < 43.5)).length);
  check('touch targets ≥44px', small === 0, `${small}`);

  const ios = await browser.newContext({ ...devices['iPhone 14'] });
  const phone = await ios.newPage();
  await phone.goto(BASE);
  await phone.getByTestId('install-banner').waitFor();
  await phone.getByRole('button', { name: 'Show steps' }).click();
  check('iOS shows Safari instructions', await phone.getByRole('heading', { name: 'Install on iPhone or iPad' }).isVisible() && await phone.getByText('Add to Home Screen').first().isVisible());
  await phone.screenshot({ path: `${OUT}/ios-install.png`, animations: 'disabled' });
  await ios.close();
} catch (e) {
  failed++;
  console.log('ERROR', e.message.slice(0, 900));
  await page.screenshot({ path: `${OUT}/failure.png`, animations: 'disabled' });
}
check('no console or page errors', errors.length === 0, errors.slice(0, 4).join(' | '));
console.log(`\n${passed} passed, ${failed} failed`);
await browser.close();
try { process.kill(-server.pid); } catch { /* already stopped */ }
process.exit(failed ? 1 : 0);
