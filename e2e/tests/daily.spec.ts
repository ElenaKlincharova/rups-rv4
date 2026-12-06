import { expect, test } from '@playwright/test';
import { clickMap, newUser, registerViaApi, signInWithToken, stubMapTiles } from './helpers';

test('prijavljen igralec reši dnevni izziv in vidi svoje mesto na dnevni lestvici', async ({ page, request }) => {
  const user = newUser();
  await signInWithToken(page, await registerViaApi(request, user));
  await stubMapTiles(page);

  await page.goto('/daily');
  await expect(page.getByText('NA VOLJO')).toBeVisible();
  await expect(page.getByText('Lestvico vidiš, ko rešiš današnji izziv.')).toBeVisible();
  await page.getByRole('link', { name: 'Začni izziv' }).click();

  // Dnevni izziv meša vprašanja na zemljevidu in vprašanja z vpisom odgovora
  for (let question = 1; question <= 10; question++) {
    const panel = page.locator('section').filter({ hasText: `Vprašanje ${question} od 10` });
    await expect(panel).toBeVisible();

    const skip = panel.getByRole('button', { name: 'Preskoči' });
    if (await skip.isVisible()) {
      await skip.click();
    } else {
      await clickMap(page);
      await panel.getByRole('button', { name: 'Oddaj odgovor' }).click();
    }
    await panel.getByRole('button', { name: 'Naslednje vprašanje' }).click();
  }

  // Po koncu vodi gumb na dnevno lestvico
  await expect(page.getByText('Konec igre')).toBeVisible();
  // Obvestilo o novi ravni ali znački prekrije gumb za lestvico, zato ga zapremo
  const award = page.getByRole('button', { name: 'Zapri obvestilo' });
  for (let i = 0; i < 5 && (await award.first().isVisible()); i++) {
    await award.first().click();
    await page.waitForTimeout(300);
  }
  await page.getByRole('link', { name: 'Dnevna lestvica' }).click();

  await expect(page).toHaveURL(/\/daily/);
  await expect(page.getByText('ŽE ODIGRANO')).toBeVisible();
  await expect(page.getByText(/\d+\. mesto od \d+/)).toBeVisible();
  await expect(page.getByRole('row').filter({ hasText: `${user.username} (Ti)` })).toBeVisible();

  // Drugi poskus istega dne ni mogoč
  await expect(page.getByRole('link', { name: 'Začni izziv' })).toHaveCount(0);
});