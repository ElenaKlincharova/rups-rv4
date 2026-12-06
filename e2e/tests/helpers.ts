import { expect, type APIRequestContext, type Page } from '@playwright/test';

export const API_URL = process.env.E2E_API_URL ?? 'http://localhost:8080/api';

export type TestUser = { email: string; username: string; password: string };

// Vsak test dobi svojega uporabnika, da so testi neodvisni in jih lahko poženemo večkrat
export const newUser = (): TestUser => {
  const id = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
  return { email: `e2e_${id}@test.si`, username: `e2e_${id}`, password: 'e2e-geslo-123' };
};

export const stubMapTiles = async (page: Page) => {
  await page.route('https://tiles.openfreemap.org/**', (route) =>
    route.fulfill({
      json: {
        version: 8,
        sources: { empty: { type: 'geojson', data: { type: 'FeatureCollection', features: [] } } },
        layers: [
          { id: 'background', type: 'background', paint: { 'background-color': '#dfe9f3' } },
          { id: 'water', type: 'fill', source: 'empty', paint: { 'fill-color': '#b9ddf0' } },
        ],
      },
    }),
  );
};

export const registerViaApi = async (request: APIRequestContext, user: TestUser) => {
  const response = await request.post(`${API_URL}/auth/register`, { data: user });
  expect(response.status()).toBe(201);
  return ((await response.json()) as { token: string }).token;
};

export const signInWithToken = async (page: Page, token: string) => {
  await page.addInitScript((value) => localStorage.setItem('meridiani.token', value), token);
};

export const clickMap = async (page: Page) => {
  const canvas = page.locator('canvas').first();
  const box = await canvas.boundingBox();
  if (!box) throw new Error('Zemljevid ni prikazan');
  await canvas.click({ position: { x: box.width * 0.62, y: box.height * 0.32 } });
};