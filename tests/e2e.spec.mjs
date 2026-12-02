import { test, expect } from '@playwright/test';

const BASE_URL = process.env.TEST_URL || 'https://iotaim.com';

test.describe('iotaim.com E2E & Responsive Checks', () => {
  test('desktop layout, TR/EN switch, and no horizontal overflow', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(BASE_URL, { waitUntil: 'networkidle' });

    await expect(page).toHaveTitle(/iotaim/i);
    const hasOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth
    );
    expect(hasOverflow).toBe(false);

    // Switch to EN and back to TR
    await page.locator('[data-lang-btn="en"]').click();
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
    await page.locator('[data-lang-btn="tr"]').click();
    await expect(page.locator('html')).toHaveAttribute('lang', 'tr');
  });

  test('mobile (390x844) layout, hamburger menu, and zero horizontal overflow', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(BASE_URL, { waitUntil: 'networkidle' });

    const hasOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth
    );
    expect(hasOverflow).toBe(false);

    const toggle = page.locator('#nav-toggle');
    await expect(toggle).toBeVisible();
    await toggle.click();
    await expect(page.locator('#primary-nav')).toHaveClass(/is-open/);
  });

  test('contact form client validation blocks empty submission', async ({ page }) => {
    await page.goto(BASE_URL, { waitUntil: 'networkidle' });
    await page.locator('#contact-form button[type="submit"]').click();
    await expect(page.locator('#form-feedback')).toHaveClass(/is-error/);
  });
});
