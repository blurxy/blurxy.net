import { expect, test } from '@playwright/test';

const portfolioTitle = 'Rafiul Bari | Cybersecurity Portfolio · blurxy';

async function checkResumeAction(page) {
  const link = page.locator('.bar').getByRole('link', { name: 'Résumé', exact: true });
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
    await expect(page.getByRole('heading', { level: 1, name: 'rafiul bari' })).toBeInViewport();
    await expect(page.getByText('Cybersecurity student at CUNY City Tech', { exact: true })).toBeInViewport();
    const nav = page.getByRole('navigation', { name: 'Featured projects' });
    await expect(nav).toBeVisible();
    const links = nav.getByRole('link');
    await expect(links).toHaveCount(2);
    expect(await links.evaluateAll(items => items.map(link => new URL(link.href).pathname)))
      .toEqual(['/toolkit/', '/worldcup26/']);
    for (const link of await links.all()) await link.click({ trial: true });
    await checkResumeAction(page);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
  });
});

test('the home camera and list sit directly under the compact top bar', async ({ page }) => {
  for (const viewport of [{ width: 1280, height: 800 }, { width: 320, height: 568 }]) {
    await page.setViewportSize(viewport);
    await page.goto('/');
    await expect(page).toHaveTitle(portfolioTitle);
    await expect(page.locator('#stage')).not.toHaveClass(/pending/);
    for (const [button, section] of [['Board', '#stage'], ['List', '#list']]) {
      await page.getByRole('button', { name: button, exact: true }).click();
      const bar = await page.locator('.bar').boundingBox();
      const view = await page.locator(section).boundingBox();
      expect(view.y).toBeCloseTo(bar.y + bar.height, 0);
      expect(view.height).toBeGreaterThan(viewport.height - 60);
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(viewport.width);
      await expect(page.getByRole('heading', { level: 1 })).toHaveText('rafiul bari');
      await expect(page.locator('h1')).toHaveCount(1);
      await expect(page.locator('#portfolioIntro, .hud, .ruler, .crumb')).toHaveCount(0);
      await checkResumeAction(page);
    }
  }
});

test('only the top bar and camera controls are pinned in the resting board', async ({ page }) => {
  for (const width of [320, 820, 1366, 1920]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto('/');
    await expect(page.locator('#stage')).not.toHaveClass(/pending/);
    await page.getByRole('button', { name: 'Board', exact: true }).click();
    await expect(page.locator('#traces .trace-base')).toHaveCount(13);
    await expect(page.getByRole('group', { name: 'Board camera' })).toBeVisible();
    const pinned = await page.evaluate(() => [...document.body.querySelectorAll('*')]
      .filter(el => !el.closest('.bar, #cameraControls') && el.getClientRects().length)
      .filter(el => ['fixed', 'sticky'].includes(getComputedStyle(el).position))
      .map(el => el.id || el.className || el.tagName));
    expect(pinned).toEqual([]);
    await expect(page.locator('#filterBar')).toBeHidden();
    await expect(page.locator('#fallbackProjects')).toHaveCount(0);
  }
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

for (const [width, height] of [[1280, 720], [1366, 768], [820, 1180], [390, 844]]) {
  test('each view has one name card with readable contact actions at ' + width + '×' + height, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.goto('/');
    await expect(page.locator('#stage')).not.toHaveClass(/pending/);
    const nameCard = page.locator('#nameCard');
    const contact = nameCard.getByRole('group', { name: 'Contact', exact: true });
    const links = contact.getByRole('link');
    const views = width > 760 ? ['Board', 'List'] : ['List', 'Board'];
    for (const view of views) {
      await page.getByRole('button', { name: view, exact: true }).click();
      await expect(page.locator('#nameCard')).toHaveCount(1);
      await expect(page.locator('#' + (view === 'Board' ? 'world' : 'list') + ' #nameCard')).toBeVisible();
      await expect(links).toHaveCount(4);
      for (const [name, href] of [
        [/rafiulbari70@gmail.com/, 'mailto:rafiulbari70@gmail.com'],
        [/LinkedIn/, 'https://linkedin.com/in/rafiul-bari'],
        [/GitHub/, 'https://github.com/blurxy'],
        [/Résumé/, 'https://blurxy.net/resume'],
      ]) {
        await expect(contact.getByRole('link', { name })).toHaveAttribute('href', href);
        await expect(nameCard.locator('[href="' + href + '"]')).toHaveCount(1);
      }
      await expect(contact.getByRole('button', { name: /Copy email/ })).toHaveCount(1);
      const smallPhoneBoard = view === 'Board' && width <= 760;
      for (const action of [...await links.all(), contact.getByRole('button')]) {
        const size = await action.evaluate(el => {
          const box = el.getBoundingClientRect();
          const hit = document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2);
          return {
            font: parseFloat(getComputedStyle(el).fontSize) * box.height / el.offsetHeight,
            fits: box.left >= 0 && box.right <= innerWidth && box.top >= document.querySelector('.bar').getBoundingClientRect().bottom && box.bottom <= innerHeight,
            unobstructed: el === hit || el.contains(hit),
          };
        });
        expect(size.fits && size.unobstructed).toBe(true);
        expect(size.font).toBeGreaterThanOrEqual(smallPhoneBoard ? 12 : 13);
      }
    }
  });
}

test('copy email works from the single name card in both views', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.goto('/');
  await expect(page.locator('#stage')).not.toHaveClass(/pending/);
  for (const view of ['Board', 'List']) {
    await page.getByRole('button', { name: view, exact: true }).click();
    const copy = page.locator('#nameCard .copy-email');
    await copy.click();
    await expect(copy).toHaveText('Copied ✓');
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe('rafiulbari70@gmail.com');
  }
});

test('the filter disclosure keeps one status tab stop and restores focus when closed', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.goto('/');
  const statuses = page.getByRole('toolbar', { name: 'Filter by status' });
  const all = statuses.getByRole('button', { name: 'ALL', exact: true });
  const lab = statuses.getByRole('button', { name: 'LAB', exact: true });
  const archived = statuses.getByRole('button', { name: 'ARCHIVED' });
  const email = page.getByRole('link', { name: 'rafiulbari70@gmail.com' });

  await expect(page.locator('#filterBar')).toBeHidden();
  await expect(page.locator('#fCount')).toBeHidden();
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
  await expect(page.locator('#fCount')).toHaveText(/^\d+ \/ 13$/);
  await expect(page.locator('#fCount')).toBeVisible();
  await expect(page.locator('#vFilter')).toHaveAccessibleName(/^Filter active/);
  await page.keyboard.press('End');
  await expect(archived).toBeFocused();
  await page.keyboard.press('Home');
  await expect(all).toBeFocused();
  await page.keyboard.press('Space');
  await expect(all).toHaveAttribute('aria-pressed', 'true');
  await page.keyboard.press('Tab');
  await expect(email).toBeFocused();

  await page.keyboard.press('/');
  await page.locator('#fQuery').fill('suricata');
  await page.keyboard.press('Escape');
  await expect(page.locator('#vFilter')).toBeFocused();
  await expect(page.locator('#vFilter')).toHaveAccessibleName('Filter active, 2 of 13 projects');
  await expect(page.locator('#fCount')).toBeHidden();
  await page.locator('#vFilter').click();
  await expect(page.locator('#fCount')).toHaveText('2 / 13');
  await page.getByRole('button', { name: 'Reset', exact: true }).click();
  await expect(page.locator('#fMeta')).toBeHidden();
  await expect(page.locator('#vFilter')).toHaveAccessibleName('Filter');
});

test('Experience and the full résumé present the approved employer and claims', async ({ page }) => {
  await page.goto('/#resume');
  const sheet = page.getByRole('dialog', { name: 'Experience' });
  await expect(sheet).toContainText('Share the Health');
  await expect(sheet).not.toContainText(/Plant Powered|Rollout paused|53 links remain unsent/i);
  expect(await page.locator('script[type="application/ld+json"]').textContent().then(JSON.parse))
    .toHaveProperty('author.worksFor.name', 'Share the Health');
  await expect(sheet.getByRole('link', { name: /résumé/i })).toHaveAttribute('href', 'https://blurxy.net/resume');
  await page.goto('/resume');
  await expect(page.getByRole('heading', { name: 'Share the Health' })).toBeVisible();
  await expect(page.locator('main')).not.toContainText(/Plant Powered|Rollout paused|53 links remain unsent/i);
  await expect(page.locator('.identity .handle, .identity .blurxy-wordmark')).toHaveCount(0);
});

for (const [width, height, view] of [[1366, 768, 'Board'], [390, 844, 'List']]) {
  test('closing a project sheet returns focus to its ' + view + ' card', async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.goto('/');
    await expect(page.locator('#stage')).not.toHaveClass(/pending/);
    const card = page.locator((view === 'Board' ? '#world' : '#list') + ' [data-key="ids"].mod');
    await card.click();
    await expect(page.locator('#shTitle')).toBeFocused();
    await expect(page).toHaveURL(/#ids$/);
    await page.keyboard.press('Escape');
    await expect(card).toBeFocused();
    await expect(page).not.toHaveURL(/#ids$/);
  });
}

test('the quiet motion control persists and leaves no running animations while paused', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('/');
  const motion = page.getByRole('button', { name: 'Board motion' });
  await expect(motion).toHaveAttribute('aria-pressed', 'true');
  await motion.click();
  await expect(motion).toHaveAttribute('aria-pressed', 'false');
  await page.reload();
  await expect(page.locator('#stage')).not.toHaveClass(/pending/);
  await expect(motion).toHaveAttribute('aria-pressed', 'false');
  expect(await page.evaluate(() => document.getAnimations().filter(a => a.playState === 'running').length)).toBe(0);
});

test('Experience sits between the name card and the projects in List', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'List', exact: true }).click();
  const y = async text => (await page.locator('#list').getByText(text, { exact: true }).first().boundingBox()).y;
  expect(await y('Experience')).toBeLessThan(await y('IDS Rule Evaluation'));
});
