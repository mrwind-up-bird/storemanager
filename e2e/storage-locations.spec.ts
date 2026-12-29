import { expect, test } from '@playwright/test';
import { DEMO_EMAIL, DEMO_PASSWORD, DEMO_URL, dbQuery, demoTenantId, login } from './helpers';

const ROOM = 'E2E-Lager';

async function cleanUp() {
  const tenantId = await demoTenantId();
  await dbQuery(
    `UPDATE purchases SET storage_location_id = NULL
      WHERE storage_location_id IN (SELECT id FROM storage_locations WHERE tenant_id = $1 AND room = $2)`,
    [tenantId, ROOM],
  );
  await dbQuery('DELETE FROM storage_locations WHERE tenant_id = $1 AND room = $2', [tenantId, ROOM]);
}

test.beforeEach(cleanUp);
test.afterEach(cleanUp);

test('a location created in the settings can be assigned in the stock list and filtered', async ({ page }) => {
  await login(page, DEMO_URL, DEMO_EMAIL, DEMO_PASSWORD);

  await page.goto(`${DEMO_URL}/einstellungen?tab=lagerorte`);
  await page.getByLabel('Raum').fill(ROOM);
  await page.getByLabel('Regal (optional)').fill('Regal 1');
  await page.getByRole('button', { name: 'Anlegen' }).click();
  const place = page.getByTestId('storage-location-row').filter({ hasText: `${ROOM} · Regal 1` });
  await expect(place).toContainText('0 Exemplare');

  await page.goto(`${DEMO_URL}/inventar?status=verfuegbar`);
  await page.getByRole('radiogroup', { name: /ansicht wechseln/i }).getByText(/liste/i).click();
  await page.locator('tbody').getByLabel(/auswählen$/).first().check({ force: true });
  await page.getByLabel('Auswahl einlagern').selectOption({ label: `${ROOM} · Regal 1` });
  await expect(page.locator('tbody').getByText(`${ROOM} · Regal 1`)).toHaveCount(1);

  await page.getByLabel('Lagerort filtern').selectOption({ label: `${ROOM} · Regal 1` });
  await expect(page).toHaveURL(/lagerort=\d+/);
  await expect(page.locator('tbody tr')).toHaveCount(1);

  await page.goto(`${DEMO_URL}/einstellungen?tab=lagerorte`);
  await expect(place).toContainText('1 Exemplar');
  await place.getByRole('button', { name: /löschen/ }).click();
  await expect(place.getByRole('alert')).toContainText('Bitte erst umlagern');
});
