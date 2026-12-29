'use server';

import { revalidatePath } from 'next/cache';
import { forbidden } from 'next/navigation';
import { z } from 'zod';
import { requireSession } from '@/auth/session';
import { isValidOrigin } from '@/lib/csrf';
import {
  PermalinkError,
  createPermalink,
  deletePermalink,
  permalinkSettingsSchema,
  permalinkSlugSchema,
  updatePermalink,
} from '@/lib/permalinks';

export type PermalinkActionResult = { ok: true } | { ok: false; error: string };

const permalinkId = z.number().int().positive();

async function runPermalinkChange(
  change: (ctx: { tenantId: number; userId: number }) => Promise<void>,
): Promise<PermalinkActionResult> {
  const user = await requireSession();
  if (user.role === 'kunde') forbidden();
  if (!(await isValidOrigin())) return { ok: false, error: 'Ungültige Herkunft (Origin).' };

  try {
    await change({ tenantId: user.tenantId, userId: user.id });
  } catch (err) {
    if (err instanceof PermalinkError) return { ok: false, error: err.message };
    if (err instanceof z.ZodError) {
      return { ok: false, error: err.issues[0]?.message ?? 'Ungültige Eingaben.' };
    }
    console.error('[schaufenster] permalink change failed', err);
    return { ok: false, error: 'Speichern fehlgeschlagen.' };
  }
  revalidatePath('/schaufenster');
  return { ok: true };
}

export async function createPermalinkAction(
  slug: unknown,
  settings: unknown,
): Promise<PermalinkActionResult> {
  return runPermalinkChange((ctx) =>
    createPermalink(ctx, permalinkSlugSchema.parse(slug), permalinkSettingsSchema.parse(settings)),
  );
}

export async function updatePermalinkAction(
  id: unknown,
  settings: unknown,
): Promise<PermalinkActionResult> {
  return runPermalinkChange((ctx) =>
    updatePermalink(ctx, permalinkId.parse(id), permalinkSettingsSchema.parse(settings)),
  );
}

export async function deletePermalinkAction(id: unknown): Promise<PermalinkActionResult> {
  return runPermalinkChange((ctx) => deletePermalink(ctx, permalinkId.parse(id)));
}
