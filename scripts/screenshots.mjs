// Before/after screenshots of the app, on mobile (390x844) and desktop (1280x800).
//
// Usage: node scripts/screenshots.mjs [--before URL] [--after URL] [--out DIR] [--screens a,b]
//   Defaults: before http://localhost:3001, after http://localhost:3000, out ./screenshots,
//   screens: all of SCREENS below. Pass --before none to shoot only one version.
//
// Start the two versions with scripts/screenshots-setup.sh. Needs Playwright with Chromium
// (in cloud sessions it is preinstalled; elsewhere: npx playwright install chromium).
//
// Speed rules: wait for elements, never fixed sleeps; run all pages in parallel.
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';

const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require('playwright')); } catch {
  console.error('Playwright is missing. Run: npm i --no-save playwright && npx playwright install chromium');
  process.exit(1);
}

const arg = (name, dflt) => {
  const i = process.argv.indexOf(`--${name}`);
  return i > -1 ? process.argv[i + 1] : dflt;
};
const T = { timeout: 20000 };
// Each screen starts from a fresh page and walks to its state. Add new screens here.
async function toBoard(p) {
  await p.getByRole('button', { name: /לא ידוע עדיין/ }).click(T);
  await p.getByRole('button', { name: 'בואו נתחיל!' }).click(T);
  for (let k = 0; k < 2; k++) await p.getByRole('button', { name: /^המשך$/ }).click(T);
  await p.getByRole('button', { name: /^קלף הפוך 1\./ }).waitFor(T);
}
async function flipCards(p, count) {
  for (let k = 1; k <= count; k++) await p.getByRole('button', { name: new RegExp(`^קלף הפוך ${k}\\.`) }).click(T);
  await p.locator('section h2').nth(count - 1).waitFor(T);
}
// Votes through all three rounds of 6 cards. Default: one liked name and three maybes, the rest No.
const MIXED = ['אולי', 'לא', 'אולי', 'מעניין!', 'לא', 'לא', 'לא', 'לא', 'אולי', 'לא', 'לא', 'לא', 'לא', 'לא', 'לא', 'לא', 'לא', 'לא'];
async function toSummary(p, votes = MIXED, done = 'עוד סבב של שמות חדשים') {
  await toBoard(p);
  for (let r = 0; r < 3; r++) {
    if (r > 0) await p.getByRole('button', { name: /^קלף הפוך 1\./ }).waitFor(T);
    await flipCards(p, 6);
    for (let k = 0; k < 6; k++) {
      await p.locator('section').nth(k).getByRole('radio', { name: votes[r * 6 + k], exact: true }).click(T);
    }
    await p.getByRole('button', { name: r < 2 ? 'לסבב הבא' : 'לסיכום', exact: true }).last().click(T);
  }
  await p.getByText(done).first().waitFor(T);
}
const SCREENS = {
  'home': async () => {},
  // Public pages for search engines. אביגיל is in the local 200-name sample.
  'name-page': async (p) => {
    await p.goto(new URL('/names/' + encodeURIComponent('אביגיל'), p.url()).href);
    await p.getByRole('heading', { level: 1 }).waitFor(T);
  },
  'list-page': async (p) => {
    await p.goto(new URL('/lists/girls', p.url()).href);
    await p.getByRole('heading', { level: 1 }).waitFor(T);
  },
  'all-names': async (p) => {
    await p.goto(new URL('/names', p.url()).href);
    await p.getByRole('heading', { level: 1 }).waitFor(T);
  },
  'preferences': async (p) => {
    await p.getByRole('button', { name: /לא ידוע עדיין/ }).click(T);
    await p.getByRole('button', { name: 'בואו נתחיל!' }).click(T);
    await p.getByRole('button', { name: /^המשך$/ }).click(T);
    await p.getByText('מה חשוב לכם בשם?').waitFor(T);
  },
  'preferences-picked': async (p) => {
    await p.getByRole('button', { name: /לא ידוע עדיין/ }).click(T);
    await p.locator('input[type=date]').fill('2027-04-20');
    await p.getByRole('button', { name: 'בואו נתחיל!' }).click(T);
    await p.getByRole('button', { name: /^המשך$/ }).click(T);
    const chip = (label) => p.getByRole('button', { name: new RegExp(`^${label}`) });
    await chip('קל באנגלית').click(T);
    await chip('משמעות עברית ברורה').click(T);
    await chip('משמעות עברית ברורה').click(T);
    await chip('קשור ל').click(T);
    const liked = p.getByLabel(/שם אהוב|שמות אהובים/).first();
    for (const name of ['תמר', 'נועה']) { await liked.pressSequentially(name); await liked.press('Enter'); }
    await p.getByText(/נועה/).first().waitFor(T);
  },
  'round-board': toBoard,
  'round-flipped': async (p) => {
    await toBoard(p);
    await flipCards(p, 3);
    await p.getByRole('radio', { name: 'מעניין!' }).first().click(T);
  },
  'round-options': async (p) => {
    await toBoard(p);
    await p.getByRole('button', { name: /אפשרויות/ }).click(T);
    await p.getByText('מה עכשיו?').waitFor(T);
    await p.waitForTimeout(350); // the sheet's slide-in animation
    return { fullPage: false };
  },
  'why-not': async (p) => {
    await toBoard(p);
    await flipCards(p, 2);
    await p.getByRole('radio', { name: 'לא' }).first().click(T);
    await p.getByText('פשוט לא אוהבים').waitFor(T);
    await p.waitForTimeout(600); // the bar's flip-in animation
    return { fullPage: false };
  },
  // A reason typed in the "why not?" bar, then the bar closed with X: the name's details sheet shows the note.
  'why-not-typed-closed': async (p) => {
    await toBoard(p);
    await flipCards(p, 2);
    await p.getByRole('radio', { name: 'לא' }).first().click(T);
    await p.getByRole('button', { name: 'סיבה אחרת…' }).click(T);
    await p.getByRole('textbox', { name: /^למה לא/ }).fill('דומה מדי לבת הדודה');
    await p.getByRole('button', { name: 'סגירה' }).click(T);
    await p.getByRole('button', { name: /^כל הפרטים על/ }).first().click(T);
    await p.getByText('גרף ונתונים').waitFor(T);
    await p.waitForTimeout(350); // the sheet's slide-in animation
    return { fullPage: false };
  },
  // Every card voted: the round note (and its reason chips) shows above the next-round button.
  'round-voted': async (p) => {
    await toBoard(p);
    await flipCards(p, 6);
    for (let k = 0; k < 6; k++) await p.locator('section').nth(k).getByRole('radio', { name: MIXED[k], exact: true }).click(T);
    await p.getByLabel('הערה על הסבב').waitFor(T);
    await p.getByRole('button', { name: 'סגירה' }).click(T); // the last No's "why not?" bar
    const chip = p.getByRole('button', { name: 'מיושנים מדי' });
    if (await chip.count()) { await chip.click(T); await p.locator('[aria-pressed=true]').waitFor(T); await p.waitForTimeout(250); /* the color transition */ }
  },
  'name-card': async (p) => {
    await toBoard(p);
    await flipCards(p, 1);
    await p.getByRole('button', { name: /^כל הפרטים על/ }).first().click(T);
    await p.getByText('גרף ונתונים').waitFor(T);
    await p.waitForTimeout(350); // the sheet's slide-in animation
    return { fullPage: false };
  },
  // Tapping the name itself opens the same details sheet as ⓘ.
  'name-tap': async (p) => {
    await toBoard(p);
    await flipCards(p, 2);
    await p.locator('section h2 button').first().click(T);
    await p.getByText('גרף ונתונים').waitFor(T);
    await p.waitForTimeout(350); // the sheet's slide-in animation
    return { fullPage: false };
  },
  'graph': async (p) => {
    await SCREENS['name-card'](p);
    await p.getByText('גרף ונתונים').click(T);
    await p.getByText('לאורך השנים').waitFor();
    await p.waitForTimeout(350); // the sheet's slide-in animation
    return { fullPage: false };
  },
  'summary': (p) => toSummary(p),
  'summary-info': async (p) => {
    await toSummary(p);
    await p.getByRole('button', { name: /^כל הפרטים על/ }).nth(1).click(T);
    await p.getByText('גרף ונתונים').waitFor(T);
    await p.waitForTimeout(350); // the sheet's slide-in animation
    return { fullPage: false };
  },
  'summary-maybe-only': (p) => toSummary(p, MIXED.map((v) => (v === 'מעניין!' ? 'לא' : v))),
  'summary-no-match': async (p) => {
    await toSummary(p, MIXED.map(() => 'לא'));
    await p.getByRole('button', { name: /^קלף הפוך\./ }).waitFor(T);
  },

};
const VIEWPORTS = { mobile: [390, 844], desktop: [1280, 800] };

const out = arg('out', 'screenshots');
const versions = [['before', arg('before', 'http://localhost:3001')], ['after', arg('after', 'http://localhost:3000')]]
  .filter(([, url]) => url !== 'none');
const screens = arg('screens', Object.keys(SCREENS).join(',')).split(',');
for (const s of screens) if (!SCREENS[s]) { console.error(`Unknown screen "${s}". Known: ${Object.keys(SCREENS)}`); process.exit(1); }
mkdirSync(out, { recursive: true });

const t0 = Date.now();
const browser = await chromium.launch();
const jobs = versions.flatMap(([tag, base]) => Object.entries(VIEWPORTS).flatMap(([vp, [width, height]]) =>
  screens.map(async (screen) => {
    const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 2 });
    await page.goto(base, { waitUntil: 'domcontentloaded' });
    await page.addStyleTag({ content: 'nextjs-portal { display: none !important; }' }); // the dev-mode badge
    const opts = (await SCREENS[screen](page)) ?? {};
    const path = join(out, `${tag}-${vp}-${screen}.png`);
    await page.screenshot({ path, fullPage: opts.fullPage ?? true });
    await page.close();
    console.log(path);
  })));
const results = await Promise.allSettled(jobs);
await browser.close();
const failed = results.filter((r) => r.status === 'rejected');
for (const f of failed) console.error(f.reason?.message ?? f.reason);
console.log(`${results.length - failed.length} screenshots in ${((Date.now() - t0) / 1000).toFixed(1)}s`);
process.exit(failed.length ? 1 : 0);
