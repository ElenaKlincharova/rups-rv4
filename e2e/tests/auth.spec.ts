import { expect, test } from '@playwright/test';
import { newUser, registerViaApi } from './helpers';

test('registracija, odjava in ponovna prijava', async ({ page }) => {
  const user = newUser();

  await page.goto('/profile');
  await expect(page.getByRole('heading', { name: 'Nisi prijavljen' })).toBeVisible();

  // Registracija
  await page.getByRole('button', { name: 'Prijava' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByRole('button', { name: 'Ustvari ga' }).click();
  await dialog.getByLabel('E-pošta').fill(user.email);
  await dialog.getByLabel('Uporabniško ime').fill(user.username);
  await dialog.getByLabel('Geslo', { exact: true }).fill(user.password);
  await dialog.getByRole('button', { name: 'Ustvari račun' }).click();

  await expect(dialog).toBeHidden();
  await expect(page.getByRole('heading', { name: user.username })).toBeVisible();

  // Odjava
  await page.getByRole('button', { name: 'Odjava' }).click();
  await expect(page.getByRole('heading', { name: 'Nisi prijavljen' })).toBeVisible();

  // Prijava z istim računom
  await page.getByRole('button', { name: 'Prijava' }).click();
  await dialog.getByLabel('E-pošta').fill(user.email);
  await dialog.getByLabel('Geslo', { exact: true }).fill(user.password);
  await dialog.getByRole('button', { name: 'Prijavi se' }).click();

  await expect(dialog).toBeHidden();
  await expect(page.getByRole('heading', { name: user.username })).toBeVisible();

  // Prijava ostane po osvežitvi strani
  await page.reload();
  await expect(page.getByRole('heading', { name: user.username })).toBeVisible();
});

test('napačno geslo pokaže napako in ne prijavi', async ({ page, request }) => {
  const user = newUser();
  await registerViaApi(request, user);

  await page.goto('/profile');
  await page.getByRole('button', { name: 'Prijava' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('E-pošta').fill(user.email);
  await dialog.getByLabel('Geslo', { exact: true }).fill('napacno-geslo-123');
  await dialog.getByRole('button', { name: 'Prijavi se' }).click();

  await expect(dialog.getByRole('alert')).toBeVisible();
  await expect(dialog).toBeVisible();
});