import { redirect } from 'next/navigation';

export default async function LegacySettingsAccountRedirect({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const sp = await searchParams;
  const params = new URLSearchParams();
  const base = '/settings?tab=security';
  const [path, query] = base.split('?');
  if (query) params.set('tab', query.replace('tab=', ''));
  for (const key of ['embed', 'launcher', 'next']) {
    const value = Array.isArray(sp[key]) ? sp[key]?.[0] : sp[key];
    if (typeof value === 'string' && value) params.set(key, value);
  }
  const qs = params.toString();
  redirect(qs ? `${path}?${qs}` : path);
}
