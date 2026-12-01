import { test, expect, Page } from '@playwright/test';

async function resetAppStorage(page: Page) {
  await page.goto('/', { waitUntil: 'domcontentloaded' });
}

async function loginAsGuest(page: Page) {
  const guestBtn = page.getByRole('button', { name: /Continue as Guest/i });
  await expect(guestBtn).toBeVisible({ timeout: 15000 });
  await guestBtn.click();
  await expect(page.getByRole('button', { name: 'Home', exact: true })).toBeVisible({ timeout: 15000 });
}

test.describe('RepKraft Regression Suite', () => {
  let pageErrors: Error[] = [];

  test.beforeEach(async ({ page }) => {
    pageErrors = [];
    page.on('pageerror', (err) => {
      pageErrors.push(err);
    });
    await resetAppStorage(page);
  });

  test.afterEach(async () => {
    expect(pageErrors, `Uncaught page errors: ${pageErrors.map((e) => e.message).join('; ')}`).toHaveLength(0);
  });

  test.describe('Authentication & Privacy', () => {
    test('renders login screen, privacy modal, and authenticates as guest', async ({ page }) => {
      await expect(page.getByText('RepKraft', { exact: false }).first()).toBeVisible();
      await expect(page.getByText(/Privacy Promise/i)).toBeVisible();
      await expect(page.getByRole('button', { name: /Google/i })).toBeVisible();
      await expect(page.locator('input[type="email"]')).toBeVisible();
      await expect(page.locator('input[type="password"]')).toBeVisible();

      // Open and close Privacy Policy modal
      const privacyLink = page.getByRole('button', { name: /Privacy Policy/i }).first();
      await privacyLink.click();
      await expect(page.getByRole('heading', { name: /Privacy Policy/i })).toBeVisible();
      await page.getByRole('button', { name: /Got It|Close/i }).first().click();

      // Continue as Guest
      await loginAsGuest(page);
    });
  });

  test.describe('Home Dashboard', () => {
    test('displays stat cards without overflow and persists body weight check-in', async ({ page }) => {
      await loginAsGuest(page);

      await expect(page.getByText('WORKOUTS', { exact: true })).toBeVisible();
      await expect(page.getByText('VOLUME', { exact: true })).toBeVisible();
      await expect(page.getByText('THIS WEEK', { exact: true })).toBeVisible();

      const hasOverflow = await page.evaluate(() => {
        return document.documentElement.scrollWidth > document.documentElement.clientWidth;
      });
      expect(hasOverflow).toBe(false);

      // Body Weight Check-In persistence
      const weightInput = page.getByPlaceholder(/e\.g\. 65|kg/i).first();
      await weightInput.fill('65.5');
      await page.getByRole('button', { name: /Save/i }).first().click();
      await expect(page.getByText(/Last:\s*65\.5\s*kg/i)).toBeVisible();

      await page.reload({ waitUntil: 'domcontentloaded' });
      await expect(page.getByText(/Last:\s*65\.5\s*kg/i)).toBeVisible({ timeout: 15000 });
    });
  });

  test.describe('Workout & Dual Timers', () => {
    test('verifies 6-day PPL schedule, saved reel persistence, and dual rest timers', async ({ page }) => {
      await loginAsGuest(page);
      await page.getByRole('button', { name: 'Workout', exact: true }).click();

      // Verify 7-day selector pills
      for (const day of ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']) {
        await expect(page.getByRole('button', { name: new RegExp(`^${day}`, 'i') })).toBeVisible();
      }

      // Check Sunday Rest Day
      await page.getByRole('button', { name: /^Sun/i }).click();
      await expect(page.getByText(/Rest & Active Recovery|Rest Day/i).first()).toBeVisible();

      // Check Monday Push (5ex)
      await page.getByRole('button', { name: /^Mon/i }).click();
      await expect(page.getByText(/5 exercises|5ex/i).first()).toBeVisible();

      // Check Tuesday Pull (7ex)
      await page.getByRole('button', { name: /^Tue/i }).click();
      await expect(page.getByText(/7 exercises|7ex/i).first()).toBeVisible();

      // Start Tuesday workout
      await page.getByRole('button', { name: /Start .*Workout/i }).click();

      // Expand first exercise form guide & verify Saved Reel Links
      await page.getByRole('button', { name: /Form/i }).first().click();
      await expect(page.getByText(/Execution|How to Perform/i).first()).toBeVisible();

      // Add & persist a reel link
      await page.getByRole('button', { name: /Saved Reels & YouTube/i }).first().click();
      const reelsTabBtn = page.getByRole('button', { name: /Reels Link/i }).first();
      if (await reelsTabBtn.isVisible()) {
        await reelsTabBtn.click();
      }
      const urlInput = page.getByPlaceholder(/instagram\.com|youtube\.com|Paste/i).first();
      await urlInput.fill('https://www.instagram.com/reel/qa-test');
      await urlInput.press('Enter');
      await expect(page.getByText(/instagram\.com\/reel\/qa-test|Saved Video|Instagram Reel/i).first()).toBeVisible();

      await page.reload({ waitUntil: 'domcontentloaded' });
      await page.getByRole('button', { name: 'Workout', exact: true }).click();
      await page.getByRole('button', { name: /Form/i }).first().click();
      await expect(page.getByText(/instagram\.com\/reel\/qa-test|Instagram Reel/i).first()).toBeVisible();

      // Close Form Guide modal before completing sets
      await page.getByRole('button', { name: /Close|Got It/i }).first().click();

      // Complete Set 1 -> starts Set Rest Timer
      const completeSetBtns = page.locator('button[aria-label="Toggle completed set"]');
      await completeSetBtns.first().click();
      await expect(page.getByText(/Set Rest Timer/i)).toBeVisible();

      // Trigger <30s early-set warning on Set 2
      await completeSetBtns.nth(1).click();
      await expect(page.getByText(/less than 30s/i)).toBeVisible();

      // Test Next Exercise Rest (2m)
      await page.getByRole('button', { name: /Next Exercise Rest/i }).first().click();
      await expect(page.getByText(/Exercise Transition Rest/i)).toBeVisible();

      // Finish workout
      await page.getByRole('button', { name: /Finish & Save Workout/i }).click();
      await expect(page.getByText(/Workout Completed|Start .*Workout/i).first()).toBeVisible({ timeout: 10000 });
    });
  });

  test.describe('Core Feature Tabs', () => {
    test('verifies Exercises, Cardio, Stats, and Food tabs', async ({ page }) => {
      await loginAsGuest(page);

      // Exercises Tab
      await page.getByRole('button', { name: 'Exercises', exact: true }).click();
      const searchInput = page.getByPlaceholder(/Search exercises/i);
      await searchInput.fill('Pulldown');
      await expect(page.getByText(/Wide-Grip Lat Pulldown/i).first()).toBeVisible();

      // Cardio Tab
      await page.getByRole('button', { name: 'Cardio', exact: true }).click();
      await expect(page.getByText(/Walking/i).first()).toBeVisible();
      await expect(page.getByText(/Cycling/i).first()).toBeVisible();
      await expect(page.getByText(/Stair Climber/i).first()).toBeVisible();

      // Stats Tab
      await page.getByRole('button', { name: 'Stats', exact: true }).click();
      await expect(page.getByText(/Monthly Workout Calendar|Workout Calendar/i).first()).toBeVisible();

      // Food / Nutrition Tab
      await page.getByRole('button', { name: 'Food', exact: true }).click();
      await expect(page.getByText(/5:15 AM/i).first()).toBeVisible();
      await expect(page.getByText(/Puttu/i).first()).toBeVisible();
      await expect(page.getByText(/Daily Healthy Habits/i).first()).toBeVisible();
    });
  });

  test.describe('Profile, Integrations & Admin', () => {
    test('verifies AI Coach, WhatsApp links, Profile export/delete guard, and /admin block', async ({ page }) => {
      await loginAsGuest(page);

      // AI Coach
      const aiCoachBtn = page.locator('button[title="RepKraft AI Coach"]');
      await aiCoachBtn.click();
      const aiInput = page.getByPlaceholder(/Ask/i).first();
      await aiInput.fill('How to do Leg Press?');
      await aiInput.press('Enter');
      await expect(page.getByText(/Leg Press/i).last()).toBeVisible({ timeout: 10000 });
      await page.locator('div:has(> div > div > h3:has-text("RepKraft AI Coach")) button').last().click();

      // Profile Tab
      await page.getByRole('button', { name: 'Profile', exact: true }).click();
      await expect(page.locator('a[href^="https://wa.me/"]').first()).toBeVisible();

      // Export Data JSON download
      const downloadPromise = page.waitForEvent('download');
      await page.getByRole('button', { name: 'Export', exact: true }).click();
      const download = await downloadPromise;
      expect(download.suggestedFilename()).toContain('RepKraft_Backup');

      // Delete Account requires typing DELETE
      await page.getByRole('button', { name: /Delete My Account/i }).click();
      const confirmDeleteBtn = page.getByRole('button', { name: /Confirm Delete/i });
      await expect(confirmDeleteBtn).toBeDisabled();
      await page.getByPlaceholder(/DELETE/i).fill('DELETE');
      await expect(confirmDeleteBtn).toBeEnabled();
      await page.getByRole('button', { name: /Cancel/i }).click();

      // Admin route guard
      await page.goto('/admin');
      await expect(page.getByText(/Protected Admin Portal|Admin PIN|Sign In with Admin Google/i).first()).toBeVisible();
    });
  });

  test.describe('Nutrition, Engagement & PWA Shortcuts', () => {
    test('verifies Water Tracker, Grocery List, Body Measurements, Weekly Challenge, and ?tab= deep link', async ({ page }) => {
      // Deep link ?tab=food opens Food/Nutrition tab directly after guest login
      await page.goto('/?tab=food', { waitUntil: 'domcontentloaded' });
      await loginAsGuest(page);
      await expect(page.getByText(/Daily Fuel & Kerala Macro Plan/i)).toBeVisible();

      // Water Intake Counter
      await page.getByRole('button', { name: /250 ml Glass/i }).first().click();
      await expect(page.getByText(/1 \/ 8 glasses/i).first()).toBeVisible();

      // Weekly Kerala Grocery List Generator
      await page.getByRole('button', { name: /Generate Weekly Grocery List/i }).click();
      await expect(page.getByText(/Proteins & Dairy/i)).toBeVisible();
      await expect(page.getByText(/Puttu Podi/i)).toBeVisible();
      await page.getByRole('button', { name: /Close Grocery List/i }).click();

      // Stats Tab -> Body Measurements & BMI
      await page.getByRole('button', { name: 'Stats', exact: true }).click();
      await expect(page.getByText(/Body Measurements & Composition/i)).toBeVisible();
      await page.getByPlaceholder('Chest (cm)').fill('98');
      await page.getByRole('button', { name: /Log Monthly Check-In/i }).click();
      await expect(page.getByText(/Saved Measurements!/i)).toBeVisible();

      // Home Tab -> Weekly Consistency Challenge & Privacy Notice
      await page.getByRole('button', { name: 'Home', exact: true }).click();
      await expect(page.getByText(/Weekly Consistency Challenge/i)).toBeVisible();
      await expect(page.getByText(/Privacy-safe/i)).toBeVisible();
      await expect(page.locator('a[href^="https://wa.me/"]:has-text("Invite Gym Buddy")')).toBeVisible();
    });
  });
});
