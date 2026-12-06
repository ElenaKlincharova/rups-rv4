import { expect, test } from '@playwright/test';
import { clickMap, newUser, registerViaApi, signInWithToken, stubMapTiles } from './helpers';

test('prijavljen igralec odigra igro in se pojavi na lestvici', async ({ page, request }) => {
  const user = newUser();
  await signInWithToken(page, await registerViaApi(request, user));
  await stubMapTiles(page);

  await page.goto('/');
  // Gumb za začetek je omogočen, ko se zemljevid naloži
  await page.getByRole('button', { name: 'Začni igro' }).click();
  await page.getByRole('button', { name: /Glavna mesta/ }).click();

  for (let question = 1; question <= 10; question++) {
    await expect(page.getByText(`VPRAŠANJE ${question} OD 10`, { exact: false })).toBeVisible();
    await clickMap(page);
    // Enter odda izbrani odgovor, drugi Enter gre na naslednje vprašanje
    const answer = page.waitForResponse((response) => response.url().includes('/questions/check'));
    await page.keyboard.press('Enter');
    expect((await answer).status()).toBe(200);
    // Počakamo, da se prikaže pravilni odgovor, šele nato gremo naprej
    await expect(page.getByText('ALI VEŠ?')).toBeVisible();
    await page.keyboard.press('Enter');
  }

  // Rezultat igre
  await expect(page.getByText('Konec igre')).toBeVisible();
  await expect(page.getByText(/Pravilno si odgovoril na \d+ od 10 vprašanj|100 % pravilnih/)).toBeVisible();

  // Igra je shranjena v profil
  await page.goto('/profile');
  await expect(page.locator('#zgodovina')).toContainText('Glavna mesta');

  // Igralec je na lestvici za Glavna mesta
  await page.goto('/leaderboard');
  await page.getByRole('tab', { name: 'Glavna mesta' }).click();
  await expect(page.getByRole('main').getByText(user.username)).toBeVisible();
});