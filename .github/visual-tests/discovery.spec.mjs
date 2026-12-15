import { expect, test } from '@playwright/test';

const featuredUrls = ['/toolkit/', '/worldcup26/']
  .map(path => 'https://blurxy.net' + path);
const portfolioTitle = 'Rafiul Bari | Cybersecurity Portfolio · blurxy';
const portfolioHeading = 'Rafiul Bari — Cybersecurity Portfolio';

async function checkLinks(nav) {
  await expect(nav).toBeVisible();
  const links = nav.getByRole('link');
  await expect(links).toHaveCount(featuredUrls.length);
  expect(await links.evaluateAll(items => items.map(link => link.getAttribute('href'))))
    .toEqual(featuredUrls);
}

async function checkResumeAction(page) {
  const link = page.getByRole('link', { name: 'Résumé', exact: true });
  await expect(link).toHaveCount(1);
  await expect(link).toBeInViewport({ ratio: 1 });
  await expect(link).toHaveAttribute('href', 'https://blurxy.net/resume');
  await expect(page.locator('a[href$="/resume.pdf"]')).toHaveCount(0);
  return link;
}

test.describe('featured links without JavaScript', () => {
  test.use({ javaScriptEnabled: false, viewport: { width: 320, height: 568 } });

  test('public pages are reachable from the initial HTML', async ({ page }) => {
    await page.goto('/');
    await expect(page).toHaveTitle(portfolioTitle);
    await expect(page.getByRole('heading', { level: 1, name: portfolioHeading })).toBeInViewport();
    await expect(page.getByText(/building tools for open-source investigations/)).toBeInViewport();
    await checkLinks(page.getByRole('navigation', { name: 'Featured pages' }));
    await checkResumeAction(page);
  });
});

test('the static introduction fits above both project views', async ({ page }) => {
  for (const viewport of [{ width: 1280, height: 800 }, { width: 320, height: 568 }]) {
    await page.setViewportSize(viewport);
    await page.goto('/');
    await expect(page).toHaveTitle(portfolioTitle);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(portfolioHeading);
    await expect(page.locator('.portfolio-intro')).toBeInViewport({ ratio: 1 });
    for (const [button, section] of [['Board', '#stage'], ['List', '#list']]) {
      await page.getByRole('button', { name: button, exact: true }).click();
      const intro = await page.locator('.portfolio-intro').boundingBox();
      const view = await page.locator(section).boundingBox();
      expect(view.y).toBeGreaterThanOrEqual(intro.y + intro.height - 1);
      expect(view.height).toBeGreaterThan(0);
      await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1);
      await checkResumeAction(page);
    }
  }
});

test('featured links fit on the small board and are available in List', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await page.goto('/');
  const listNav = page.locator('#list .featured-links');
  await checkLinks(listNav);
  await expect(page.locator('#stage')).toBeHidden();
  await expect(page.locator('#traces .trace-base')).toHaveCount(0);
  await expect(listNav).toBeInViewport({ ratio: 1 });
  await page.getByRole('button', { name: 'Board', exact: true }).click();
  await expect(page.locator('#traces .trace-base')).toHaveCount(13);
  const boardNav = page.locator('.hud .featured-links');
  await checkLinks(boardNav);
  const links = await boardNav.getByRole('link').all();
  for (const link of links) {
    const box = await link.boundingBox();
    expect(box).not.toBeNull();
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(320);
    expect(box.height).toBeGreaterThanOrEqual(24);
    await link.click({ trial: true });
  }

  await page.getByRole('button', { name: 'List', exact: true }).click();
  await checkLinks(page.locator('#list .featured-links'));
  await expect(boardNav).toBeHidden();
});

test('the primary résumé action opens HTML with PDF and Print actions', async ({ page }) => {
  await page.goto('/');
  await checkResumeAction(page);
  await page.goto('/resume');
  await expect(page).toHaveURL(/\/resume$/);
  const canonical = page.locator('head link[rel="canonical"]');
  await expect(canonical).toHaveCount(1);
  await expect(canonical).toHaveAttribute('href', 'https://blurxy.net/resume');
  const toolbar = page.getByRole('navigation', { name: 'Resume navigation' });
  await expect(toolbar.getByRole('link', { name: /PDF/ })).toHaveAttribute('href', '/resume.pdf');
  await expect(toolbar.getByRole('button', { name: 'Print' })).toBeVisible();
  await expect(toolbar.locator('[aria-current="page"]')).toHaveText('Résumé');
  await toolbar.getByRole('link', { name: 'blurxy home', exact: true }).click();
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByRole('dialog', { name: 'Experience' })).toHaveCount(0);
});

test('the résumé wordmark matches the portfolio lettering', async ({ page }) => {
  const typography = wordmark => wordmark.evaluate(el => {
    const { fontFamily, fontSize, fontWeight, fontStretch, letterSpacing, lineHeight, columnGap } = getComputedStyle(el);
    return { text: el.textContent.trim(), fontFamily, fontSize, fontWeight, fontStretch, letterSpacing, lineHeight, columnGap };
  });
  for (const width of [320, 1280]) {
    await page.setViewportSize({ width, height: 800 });
    await page.goto('/');
    const homepage = await typography(page.locator('.bar .blurxy-wordmark'));
    await page.goto('/resume');
    const wordmark = page.getByRole('link', { name: 'blurxy home', exact: true });
    await expect(wordmark).toBeVisible();
    await expect(wordmark).toHaveAttribute('href', '/');
    expect(await typography(wordmark)).toEqual(homepage);
    expect((await wordmark.boundingBox()).height).toBeGreaterThanOrEqual(28);
  }
});

test('portfolio project pages open in the same tab as their notes', async ({ page }) => {
  for (const [key, title, label, path] of [
    ['toolkit', 'Security Toolkit', 'Open Security Toolkit', '/toolkit/'],
    ['osint', 'Security Toolkit', 'Open Security Toolkit', '/toolkit/'],   // old deep links open the merged card
    ['kev', 'Security Toolkit', 'Open Security Toolkit', '/toolkit/'],
    ['worldcup', 'World Cup 2026', 'View World Cup archive', '/worldcup26/'],
  ]) {
    await page.goto('/#' + key);
    const sheet = page.getByRole('dialog', { name: title });
    const project = sheet.getByRole('link', { name: label });
    await expect(project).toHaveAttribute('href', path);
    expect(await project.getAttribute('target')).toBeNull();
    await expect(sheet.getByRole('link', { name: /Source/ })).toHaveAttribute('target', '_blank');
  }
});

for (const [width, height] of [[1280, 720], [1366, 768], [390, 844]]) {
  test(`contact actions stay readable at ${width}×${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.goto('/');
    const contact = page.getByRole('group', { name: 'Contact', exact: true });
    const links = contact.getByRole('link');
    await expect(links).toHaveCount(3);
    for (const action of [...await links.all(), contact.getByRole('button')]) {
      await expect(action).toBeInViewport({ ratio: 1 });
      const renderedFontSize = await action.evaluate(el => {
        const box = el.getBoundingClientRect();
        return parseFloat(getComputedStyle(el).fontSize) * box.width / el.offsetWidth;
      });
      expect(renderedFontSize).toBeGreaterThanOrEqual(13);
    }
  });
}

test('status filters use one tab stop and contact follows the filter controls', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.goto('/');
  const statuses = page.getByRole('toolbar', { name: 'Filter by status' });
  const all = statuses.getByRole('button', { name: 'ALL', exact: true });
  const lab = statuses.getByRole('button', { name: 'LAB', exact: true });
  const archived = statuses.getByRole('button', { name: 'ARCHIVED' });
  const email = page.getByRole('link', { name: 'rafiulbari70@gmail.com' });

  await page.keyboard.press('/');
  await expect(page.locator('#fQuery')).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(page.locator('#fZone')).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(all).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(email).toBeFocused();

  await page.keyboard.press('Shift+Tab');
  await expect(all).toBeFocused();
  await page.keyboard.press('ArrowRight');
  await expect(lab).toBeFocused();
  await expect(all).toHaveAttribute('aria-pressed', 'true');
  await page.keyboard.press('Enter');
  await expect(lab).toHaveAttribute('aria-pressed', 'true');
  await page.keyboard.press('End');
  await expect(archived).toBeFocused();
  await page.keyboard.press('Home');
  await expect(all).toBeFocused();
  await page.keyboard.press('Space');
  await expect(all).toHaveAttribute('aria-pressed', 'true');
  await page.keyboard.press('Tab');
  await expect(email).toBeFocused();
});
