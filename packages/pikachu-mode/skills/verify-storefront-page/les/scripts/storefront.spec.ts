import fs from 'node:fs/promises';
import { test, expect } from '../../themes/e2e/fixtures';
import { ALL_THEMES, type AllThemes } from '../../themes/e2e/constants';

const url = process.env.VERIFY_URL;
if (!url) throw new Error('blocked: VERIFY_URL is required');
const theme = (process.env.VERIFY_THEME ||
  new URL(url).searchParams.get('theme_preview') ||
  'kingsman_v2') as AllThemes;

// Smoke proves the bridge and visible content only. Add mapped feature actions
// in sibling specs for the behavior being changed; smoke alone is not coverage.
test('content-page: real storefront renders local theme on desktop and mobile', async ({
  page,
  themeE2E,
}, testInfo) => {
  const errors: string[] = [];
  const renderResponses: { url: string; status: number }[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('response', (response) => {
    if (response.url() === 'http://localhost:9090/render') {
      renderResponses.push({ url: response.url(), status: response.status() });
    }
  });
  const proof = (name: string) => testInfo.outputPath(name);
  const capture = async (label: string) => {
    const sections = page.locator('.shopline-section');
    for (const section of await sections.all()) {
      if (await section.isVisible()) await section.scrollIntoViewIfNeeded();
    }
    await page.screenshot({
      path: proof(`${label}-bottom.png`),
      animations: 'disabled',
    });
    await page.mouse.wheel(
      0,
      -(await page.evaluate(() => document.body.scrollHeight)),
    );
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);
    await page.screenshot({
      path: proof(`${label}.png`),
      animations: 'disabled',
    });
    await fs.writeFile(
      proof(`${label}.aria.yml`),
      await page.locator('body').ariaSnapshot(),
    );
  };
  try {
    expect(new URL(url).protocol).toBe('https:');
    expect(new URL(url).hostname.endsWith('.shoplinestg.com')).toBe(true);
    expect(ALL_THEMES).toContain(theme);
    const result =
      await test.step('Open staging storefront through local LES bridge', () =>
        themeE2E.goToSlineLocal({
          url,
          theme,
          targetService: '',
          forceSlineLayout:
            new URL(url).searchParams.get('force_sline_layout') === 'true',
        }));
    expect(new URL(page.url()).searchParams.get('theme_preview')).toBe(theme);
    expect((result.renderContext as { theme_key: string }).theme_key).toBe(
      theme,
    );
    await expect(
      page.getByText('sline local dev', { exact: false }),
    ).toBeVisible();
    const localSurface =
      result.bridge?.type === 'body'
        ? page.locator('#sline-dev-placeholder')
        : page.locator('body');
    const renderedSections = localSurface.locator('.shopline-section');
    await expect(renderedSections.first()).toBeVisible();
    await expect(page.locator('body')).not.toContainText(
      'Internal Server Error',
    );

    await test.step('Capture desktop content and local render result', async () => {
      await page.setViewportSize({ width: 1440, height: 1000 });
      expect(page.viewportSize()).toEqual({ width: 1440, height: 1000 });
      await capture('desktop');
      // Render contexts can include customer data; retain keys, never raw payloads.
      await fs.writeFile(
        proof('bridge.json'),
        JSON.stringify(
          {
            url: page.url(),
            theme,
            bridge: result.bridge,
            renderContextKeys: Object.keys(result.renderContext as object),
            renderResponses,
          },
          null,
          2,
        ),
      );
    });
    await test.step('Resize to mobile and verify visible sections', async () => {
      await page.setViewportSize({ width: 390, height: 844 });
      await expect(renderedSections.first()).toBeVisible();
      await capture('mobile');
    });
    // Same noise the LES fixture ignores on this route (inScopePageErrors in
    // themes/e2e/fixtures/ThemeE2E.ts): Shop's Angular bootstrap throws it and
    // it is not a theme regression. The raw list still lands in browser-errors.json.
    expect(
      errors.filter((message) => !message.includes('app is not defined')),
      'Unresolved browser errors; inspect browser-errors.json',
    ).toEqual([]);
  } finally {
    await fs.writeFile(
      proof('browser-errors.json'),
      JSON.stringify(errors, null, 2),
    );
    await fs.writeFile(
      proof('observed-render-responses.json'),
      JSON.stringify(renderResponses, null, 2),
    );
  }
});

// Baseline is the same route and theme with LES off (sline=false), in its own
// test so a Shop-side failure cannot hide the candidate evidence.
test('content-page: Shop baseline for the same route', async ({
  page,
  themeE2E,
}, testInfo) => {
  expect(new URL(url).protocol).toBe('https:');
  expect(new URL(url).hostname.endsWith('.shoplinestg.com')).toBe(true);
  const target = new URL(url);
  await themeE2E.goToLiquid({ url, theme });
  const landed = new URL(page.url());
  if (landed.host !== target.host || landed.pathname !== target.pathname) {
    throw new Error(`blocked: baseline landed on ${landed.href}`);
  }
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.screenshot({
    path: testInfo.outputPath('baseline-desktop.png'),
    animations: 'disabled',
  });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.screenshot({
    path: testInfo.outputPath('baseline-mobile.png'),
    animations: 'disabled',
  });
});
