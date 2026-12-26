'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import MainLayout from '@/components/templates/MainLayout';
import { supabase } from '@/config/supabase';
import { useAppStore } from '@/store';
import { useT } from '@/hooks/useT';
import SettingsHeader from '@/components/layout/SettingsHeader';
import { IvoryExpIcon } from '@/components/icons/MuzicBrandIcons';

interface Sanction {
  id?: string;
  type?: string;
  reason?: string | null;
  actor?: string | null;
  scope?: string | null;
  source?: string | null;
  created_at?: string | null;
  expires_at?: string | null;
  active?: boolean | null;
}

interface Appeal {
  id?: string;
  status?: string | null;
  created_at?: string | null;
  reason?: string | null;
}

export default function AccountStatusPage() {
  const t = useT();
  const user = useAppStore((state: { user: { id: string } | null }) => state.user);
  const [profile, setProfile] = useState<{ level?: number; xp?: number; created_at?: string; email_verified?: boolean } | null>(null);
  const [status, setStatus] = useState('active');
  const [sanctions, setSanctions] = useState<Sanction[]>([]);
  const [appeals, setAppeals] = useState<Appeal[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user?.id) {
      setLoading(false);
      return;
    }
    let alive = true;
    (async () => {
      const [{ data: profileRow }, { data: statusRow }, sanctionResult, appealResult] = await Promise.all([
        supabase.from('profiles').select('level,xp,created_at,email_verified').eq('id', user.id).maybeSingle(),
        supabase.schema('public').from('account_public_status').select('status').eq('user_id', user.id).maybeSingle(),
        Promise.all([
          supabase.schema('public').from('sanctions').select('*').eq('user_id', user.id).order('created_at', { ascending: false }).limit(30),
          supabase.schema('anticheat').from('sanctions').select('*').eq('user_id', user.id).order('created_at', { ascending: false }).limit(30),
        ]),
        supabase.schema('public').from('appeals').select('*').eq('user_id', user.id).order('created_at', { ascending: false }).limit(20),
      ]);
      if (!alive) return;
      setProfile((profileRow as typeof profile) ?? null);
      setStatus(((statusRow as { status?: string } | null)?.status) || 'active');
      const publicRows = ((sanctionResult[0]?.data as Sanction[] | null) ?? []).map((row) => ({ ...row, source: row.actor?.includes('automod') ? 'Automod' : 'Moderación' }));
      const anticheatRows = ((sanctionResult[1]?.data as Sanction[] | null) ?? []).map((row) => ({ ...row, source: (row as Sanction & { issued_by?: string }).issued_by?.includes('automod') ? 'Automod' : 'Ciszu Anti-Cheat' }));
      setSanctions([...publicRows, ...anticheatRows].sort((a, b) => String(b.created_at ?? '').localeCompare(String(a.created_at ?? ''))));
      setAppeals(((appealResult as { data?: Appeal[] }).data) ?? []);
      setLoading(false);
    })().catch(() => setLoading(false));
    return () => {
      alive = false;
    };
  }, [user?.id]);

  const active = sanctions.filter((sanction) => {
    if (sanction.active === false) return false;
    if (!sanction.expires_at) return true;
    return Date.parse(sanction.expires_at) > Date.now();
  });
  const strikes = sanctions.filter((sanction) => ['strike', 'warn', 'warning'].includes(String(sanction.type))).length;
  const xp = Number(profile?.xp) || 0;
  const level = Number(profile?.level) || 1;
  const progress = Math.max(0, Math.min(100, xp % 100));

  return (
    <MainLayout>
      <div className="mx-auto max-w-3xl space-y-6 px-4 py-16 relative">
        <SettingsHeader />
        <header>
          <p className="text-[10px] font-black uppercase tracking-[0.35em] text-neon-blue">{t.pages.profileSettings.accountEyebrow}</p>
          <h1 className="mt-2 font-header text-3xl font-black uppercase tracking-widest text-ink">{t.pages.profileSettings.statusTitle}</h1>
          <p className="mt-1 text-sm text-muted">{t.pages.profileSettings.statusDesc}</p>
        </header>

        {!user && <p className="text-sm text-muted">{t.pages.profileSettings.loginToSeeStatus}</p>}
        {loading && user && <p className="text-sm text-muted">{t.pages.profileSettings.loadingText}</p>}

        {user && !loading && (
          <>
            <section className="rounded-2xl border border-border bg-card p-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="text-[10px] font-black uppercase tracking-widest text-muted">{t.pages.profileSettings.karmaLabel}</p>
                  <p className="mt-1 flex items-center justify-center gap-1.5 font-header text-2xl font-black text-ink"><IvoryExpIcon size={18} /> {t.pages.profileSettings.levelWord} {level} · {xp} Ivoryexps</p>
                </div>
                <span className={`rounded-full border px-3 py-1 text-[10px] font-black uppercase tracking-widest ${
                  status === 'active' ? 'border-emerald-400/40 bg-emerald-400/10 text-emerald-300' : 'border-amber-400/40 bg-amber-400/10 text-amber-300'
                }`}>
                  {status === 'active' ? t.pages.profileSettings.accountActive : status}
                </span>
              </div>
              <div className="mt-4 h-2 overflow-hidden rounded-full bg-white/10">
                <div className="h-full rounded-full bg-gradient-to-r from-neon-blue to-neon-pink" style={{ width: `${progress}%` }} />
              </div>
              <p className="mt-2 text-[10px] font-bold uppercase tracking-widest text-muted">
                {strikes} {t.pages.profileSettings.strikesLabel} · {active.length} {t.pages.profileSettings.activeSanctionsLabel}
              </p>
              {profile?.created_at && (
                <p className="mt-1 text-[10px] font-bold uppercase tracking-widest text-muted">
                  {t.pages.profileSettings.memberSince}: {new Date(profile.created_at).toLocaleDateString()}
                </p>
              )}
            </section>

            <section className="rounded-2xl border border-border bg-card p-6">
              <div className="flex items-center justify-between gap-3">
                <h2 className="font-header text-sm font-black uppercase tracking-widest text-ink">{t.pages.profileSettings.sanctionsTitle}</h2>
                <Link href="/appeal" className="rounded-xl border border-neon-blue/40 bg-neon-blue/10 px-3 py-1.5 text-[9px] font-black uppercase tracking-widest text-neon-blue">
                  {t.pages.profileSettings.appealCurrent}
                </Link>
              </div>
              {sanctions.length === 0 ? (
                <p className="mt-3 text-xs text-muted">{t.pages.profileSettings.noSanctions}</p>
              ) : (
                <ul className="mt-3 space-y-2">
                  {sanctions.map((sanction, index) => (
                    <li key={sanction.id ?? index} className="rounded-xl border border-border p-3">
                      <p className="text-xs font-bold text-ink">{sanction.type || t.pages.profileSettings.sanctionWord} · {sanction.reason || t.pages.profileSettings.noReason}</p>
                      <p className="mt-1 text-[10px] uppercase tracking-widest text-muted">
                        {sanction.source ? `${sanction.source} · ` : ''}{sanction.actor ? `por ${sanction.actor.includes('automod') ? 'Automod' : sanction.actor} · ` : ''}
                        {sanction.created_at ? new Date(sanction.created_at).toLocaleString() : '—'}
                        {sanction.expires_at ? `${t.pages.profileSettings.expiresPrefix}${new Date(sanction.expires_at).toLocaleString()}` : t.pages.profileSettings.noExpiry}
                      </p>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section className="rounded-2xl border border-border bg-card p-6">
              <h2 className="font-header text-sm font-black uppercase tracking-widest text-ink">{t.pages.profileSettings.appealsTitle}</h2>
              {appeals.length === 0 ? (
                <p className="mt-3 text-xs text-muted">{t.pages.profileSettings.noAppeals}</p>
              ) : (
                <ul className="mt-3 space-y-2">
                  {appeals.map((appeal, index) => (
                    <li key={appeal.id ?? index} className="rounded-xl border border-border p-3">
                      <p className="text-xs font-bold text-ink">{appeal.status || t.pages.profileSettings.appealPending}</p>
                      <p className="mt-1 text-[10px] uppercase tracking-widest text-muted">
                        {appeal.created_at ? new Date(appeal.created_at).toLocaleString() : '—'}
                      </p>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </>
        )}
      </div>
    </MainLayout>
  );
}
