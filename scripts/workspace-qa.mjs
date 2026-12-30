import {
  chromium,
  webkit,
} from '../../makeprofiles_rest/workers/career-pdf/node_modules/playwright/index.mjs';
import { createServer } from 'node:http';
import { readFile, mkdir } from 'node:fs/promises';
import { resolve, relative, extname } from 'node:path';
import assert from 'node:assert/strict';
const folder = resolve(process.env.MAKEPROFILES_UI_DIST || 'dist/make-profile');
const shots = '../premium-shots';
await mkdir(shots, { recursive: true });
const profile = {
  name: 'Morgan Fixture',
  email: 'morgan@example.invalid',
  mobileNumber: '',
  address: '',
  targetRole: 'Product Designer',
  summary: 'Designing clear experiences with research and prototyping.',
  skills: 'Product design, Figma, UX research',
  careerStage: 'Experienced professional',
  fresher: false,
  experiences: [],
  qualification: [{ department: 'Design', institutionName: 'School of Design' }],
  templateName: 'Uranus',
  maxPages: 2,
};
const data = ['Product Designer', 'UX Researcher', 'Design Lead'].map((title, i) => ({
  id: 'r' + i,
  title,
  revision: 2,
  draft: { ...profile, targetRole: title, templateName: i === 0 ? 'Uranus' : 'Accessible' },
  updated_at: '2026-10-03T00:00:00Z',
}));
const server = createServer(async (req, res) => {
  const path = resolve(folder, '.' + new URL(req.url, 'http://localhost').pathname);
  if (relative(folder, path).startsWith('..')) return res.writeHead(400).end();
  const mime = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2' };
  try {
    res
      .writeHead(200, { 'content-type': mime[extname(path)] || 'text/html' })
      .end(await readFile(path === folder ? resolve(folder, 'index.html') : path));
  } catch {
    res.end();
  }
});
await new Promise((ok) => server.listen(0, '127.0.0.1', ok));
const origin = 'http://127.0.0.1:' + server.address().port;
const sizes = [
  [390, 844],
  [1440, 900],
  [320, 568],
  [360, 800],
  [375, 667],
  [393, 852],
  [412, 915],
  [430, 932],
  [768, 1024],
  [820, 1180],
  [1024, 1366],
  [1280, 720],
  [1366, 768],
  [1920, 1080],
  [2560, 1440],
];
try {
  for (const engine of [chromium, webkit].filter(
    (e) => !process.env.ENGINE || e.name() === process.env.ENGINE,
  )) {
    const browser = await engine.launch();
    try {
      for (const mobile of [true, false]) {
        const ctx = await browser.newContext({ hasTouch: mobile, isMobile: mobile, reducedMotion: 'reduce' });
        await ctx.addInitScript(() => {
          if (window === window.top) {
            sessionStorage.setItem('token', 'fixture');
            sessionStorage.setItem('userName', 'Morgan');
            sessionStorage.setItem('userId', '1');
            localStorage.setItem('mp.mode', 'Light');
          }
        });
        await ctx.route('**/*', async (route) => {
          const req = route.request(),
            u = new URL(req.url()),
            p = u.pathname;
          if (u.origin === origin && !p.startsWith('/profilev2rest/')) return route.continue();
          if (!p.includes('/profilev2rest/'))
            return route.fulfill({
              status: 200,
              contentType: req.resourceType() === 'stylesheet' ? 'text/css' : 'text/javascript',
              body: '',
            });
          let json = [];
          if (p.endsWith('/career/resumes')) json = data;
          if (req.method() === 'PUT' && /resumes\/r\d$/.test(p)) {
            const row = data[Number(p.at(-1))];
            row.draft = req.postDataJSON().profile;
            row.revision++;
          }
          if (p.endsWith('/career/writing')) json = { suggestion: 'Review this suggestion before applying.' };
          if (p.endsWith('/career/visibility')) json = { recruiterVisible: false };
          if (p.endsWith('/career/jobs')) json = [];
          if (p.endsWith('/user/get_user/Morgan'))
            json = {
              name: 'Morgan Fixture',
              userName: 'Morgan',
              email: 'morgan@example.invalid',
              mobileNumber: '5550101',
            };
          if (p.endsWith('/credits/credit-history')) json = { results: [], totalRecords: 0 };
          if (p.endsWith('/career/resumes/download-credits')) json = { available: 4 };
          if (p.endsWith('/templates/get-all'))
            json = [
              { templateHeaderName: 'Professional', template: [{ visible: true, templateName: 'Uranus' }] },
            ];
          if (p.endsWith('/career/resumes/preview')) {
            const t = req.postDataJSON()?.templateName;
            json = {
              html: await readFile(
                '../makeprofiles_rest/target/premium-matrix/' +
                  (t === 'Uranus' ? 'Uranus' : 'Accessible') +
                  '-experienced.html',
                'utf8',
              ),
            };
          }
          if (/resumes\/r\d$/.test(p)) json = data[Number(p.at(-1))];
          if (p.endsWith('r0/versions'))
            json = [{ purchased_at: '2026-10-03', revision: 1, state: 'COMPLETED', job_id: 'job' }];
          return route.fulfill({
            status: 200,
            json,
            headers: {
              'access-control-allow-origin': '*',
              'access-control-allow-methods': 'GET, POST, PUT, DELETE, OPTIONS',
              'access-control-allow-headers': 'authorization,content-type,username,userid',
            },
          });
        });
        const page = await ctx.newPage();
        const errors = [];
        page.on('pageerror', (e) => errors.push(e.message.slice(0, 180)));
        page.on('console', (m) => {
          if (m.type() === 'error' && !m.text().includes('Failed to load resource'))
            errors.push(m.text().slice(0, 140));
        });
        page.setDefaultTimeout(9000);
        await page.goto(origin + '/#/career', { waitUntil: 'domcontentloaded' });
        const click = (sel) => page.locator(sel).first().click();
        await page.locator('.hero').waitFor();
        for (const [width, height] of sizes.filter(([w]) => w <= 1024 === mobile)) {
          await page.setViewportSize({ width, height });
          for (const mode of ['Light', 'Dark']) {
            await page.evaluate(
              (m) => document.querySelector('aside button[title="' + m + '"]').click(),
              mode,
            );
            const check = async (view) => {
              await page.waitForTimeout(80);
              const result = await page.evaluate(() => {
                const invalid = [...document.querySelectorAll('button,input,select,textarea,summary')]
                  .filter((e) => {
                    const r = e.getBoundingClientRect();
                    return r.width > 0 && (r.left < -2 || r.right > innerWidth + 2);
                  })
                  .map((e) => e.outerHTML.slice(0, 65));
                return [document.documentElement.scrollWidth, innerWidth, invalid];
              });
              if (result[0] > result[1] + 1 || result[2].length)
                errors.push('Overflow ' + width + ' ' + view + JSON.stringify(result).slice(0, 205));
              if ([320, 390, 412, 768, 1440].includes(width))
                await page.screenshot({
                  path: shots + '/' + engine.name() + '-' + width + '-' + mode + '-' + view + '.png',
                });
            };
            await page.locator('.hero iframe').waitFor();
            await check('dashboard');
            await click('.hero button.primary');
            await page.locator('.editor-fields').waitFor();
            if (width >= 850) await page.locator('.editor-preview iframe').waitFor();
            await check('edit');
            if ([390, 1440].includes(width)) {
              const summary = page.getByLabel('Summary', { exact: true });
              const original = await summary.inputValue();
              await page
                .locator('.editor-fields details details > summary')
                .filter({ hasText: 'Improve with AI' })
                .click();
              await page.getByText('Write my summary with AI', { exact: true }).click();
              await page.getByText('Use as summary', { exact: true }).waitFor();
              assert.equal(await summary.inputValue(), original);
              await page.getByText('Dismiss', { exact: true }).click();
              assert.equal(await summary.inputValue(), original);
            }
            await click('.bar .segments button:nth-child(2)');
            await check('design');
            await page.locator('.inline-tiles button').first().waitFor();
            const design = page
              .locator('.inline-tiles button')
              .filter({ hasText: /Accessible/ })
              .first();
            await design.click();
            await page.locator('.editor[data-step=design]').waitFor();
            await page
              .locator('.inline-tiles button')
              .filter({ hasText: /Uranus/ })
              .first()
              .click();
            await page.getByRole('switch', { name: 'Include optional personal details' }).check();
            await check('gallery');
            await click('.bar .segments button:last-child');
            await page.locator('.editor-preview iframe').waitFor();
            await check('preview');
            const frame = page.locator('.editor-preview iframe');
            assert.equal(await frame.evaluate((e) => e.clientWidth), 794);
            assert.equal(await frame.evaluate((e) => e.clientHeight), 1123);
            if ([390, 1440].includes(width)) {
              await click('.editor-preview [aria-label="Zoom in"]');
              await click('.editor-preview [aria-label="Reset zoom"]');
              await page.getByText('Full screen', { exact: true }).click();
              await page.keyboard.press('Escape');
              await page.locator('mp-paper.full').waitFor({ state: 'hidden' });
            }
            await click('.bar .mp-row button');
            await page.locator('.collection').waitFor();
            await check('library');
            await click(width < 1024 ? '.dock button' : '.brand');
            await page.locator('.hero').waitFor();
            if ([390, 1440].includes(width)) {
              for (const [i, label] of [
                'Find Jobs',
                'Saved Jobs',
                'My Applications',
                'Cover Letters',
                'Interview Preparation',
                'AI Career Assistant',
                'Payments and Downloads',
                'Settings',
              ].entries()) {
                if (mobile) await click('.dock button:last-child');
                await click((mobile ? 'dialog[open]' : 'aside') + ' nav button[aria-label="' + label + '"]');
                await page.getByRole('heading', { name: label, exact: true }).first().waitFor();
                await page.locator('.waiting').waitFor({ state: 'hidden' });
                await check('tab' + i);
              }
              if (mobile) await click('.dock button');
              else await click('aside .brand');
              await page.locator('.hero').waitFor();
            }
            console.log('OK', engine.name(), width, mode);
          }
          if (process.env.QUICK) break;
        }
        if (errors.length) {
          console.log('ERRORS', errors.length, [...new Set(errors)].slice(0, 4));
          process.exitCode = 1;
        }
        await ctx.close();
      }
    } finally {
      await browser.close();
    }
  }
} finally {
  server.close();
}
