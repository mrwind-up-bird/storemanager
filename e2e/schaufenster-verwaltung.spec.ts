import { test, expect } from '@playwright/test';
import { DEMO_EMAIL, DEMO_PASSWORD, DEMO_URL, assertNoPrivateFields, dbQuery, demoTenantId, login } from './helpers';

const SLUG = 'e2e-jazz-mit-preis';

async function removeLink() {
  await dbQuery('DELETE FROM permalinks WHERE slug = $1 AND tenant_id = $2', [SLUG, await demoTenantId()]);
}

test.beforeEach(removeLink);
test.afterEach(removeLink);

test('staff creates a link, publishes prices on purpose, and deletes it', async ({ page, browser }) => {
  await login(page, DEMO_URL, DEMO_EMAIL, DEMO_PASSWORD);
  await page.goto(`${DEMO_URL}/schaufenster`);
  await page.getByRole('button', { name: 'Link anlegen' }).click();

  const sheet = page.getByRole('dialog', { name: 'Link anlegen' });
  await sheet.getByLabel('Name').fill('E2E Jazz mit Preis');
  await expect(sheet.getByLabel('Adresse')).toHaveValue(SLUG);
  await sheet.getByLabel('Genres').selectOption('Jazz');
  await sheet.getByRole('button', { name: 'Link anlegen' }).click();
  await expect(sheet).toBeHidden();
  const card = page.getByTestId(`permalink-${SLUG}`);
  await expect(card).toContainText('Ohne Preis und Zustand');

  const visitorContext = await browser.newContext();
  const visitor = await visitorContext.newPage();
  await visitor.goto(`${DEMO_URL}/s/${SLUG}`);
  await expect(visitor.getByRole('heading', { name: 'E2E Jazz mit Preis' })).toBeVisible();
  await expect(visitor.getByRole('article').first()).toBeVisible();
  await assertNoPrivateFields(visitor);

  await card.getByRole('button', { name: /bearbeiten/ }).click();
  await page.getByRole('dialog').getByText('Preis und Zustand öffentlich zeigen').click();
  await page.getByRole('dialog').getByRole('button', { name: 'Speichern' }).click();
  await expect(card).toContainText('Mit Preis und Zustand');

  await visitor.reload();
  await expect(visitor.getByText('€ 24,90').first()).toBeVisible();

  await card.getByRole('button', { name: /löschen/ }).click();
  await page.getByRole('button', { name: 'Endgültig löschen' }).click();
  await expect(card).toHaveCount(0);
  expect((await visitor.reload())?.status()).toBe(404);
  await visitorContext.close();
});
