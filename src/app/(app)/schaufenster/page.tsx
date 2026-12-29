import { forbidden } from 'next/navigation';
import { requireSession } from '@/auth/session';
import { tenantUrl } from '@/env';
import { getCurrentTenant } from '@/lib/tenant';
import { listFilterChoices, listPermalinks } from '@/lib/permalinks';
import { PermalinkManager } from './_components/PermalinkManager';

export default async function SchaufensterPage() {
  const user = await requireSession();
  if (user.role === 'kunde') forbidden();

  const tenant = await getCurrentTenant();
  const ctx = { tenantId: tenant.id, userId: user.id };
  const [links, choices] = await Promise.all([listPermalinks(ctx), listFilterChoices(ctx)]);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 24, maxWidth: 1100 }}>
      <header className="qr-page-header" style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
        <h1
          style={{
            fontFamily: 'var(--font-display)',
            fontWeight: 700,
            fontSize: 'clamp(20px,3vw,26px)',
            letterSpacing: '-.02em',
            margin: 0,
          }}
        >
          Schaufenster
        </h1>
        <p style={{ color: 'var(--text-2)', fontSize: '15px', margin: 0 }}>
          Öffentliche Listen deines Bestands. Jeder mit dem Link kann sie ohne Anmeldung sehen.
        </p>
      </header>
      <PermalinkManager links={links} choices={choices} baseUrl={`${tenantUrl(tenant.slug)}/s/`} />
    </div>
  );
}
