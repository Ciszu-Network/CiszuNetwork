'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import MainLayout from '@/components/templates/MainLayout';
import { PublicProfileView, type PublicProfileData } from '@ciszu/ui';
import { supabase } from '@/config/supabase';
import { useDict } from '@/lib/useDict';

interface ProfileRow {
  id: string;
  username: string | null;
  display_name: string | null;
  avatar_url: string | null;
  banner_url?: string | null;
  bio?: string | null;
  country?: string | null;
  languages?: string[] | null;
  role?: string | null;
  created_at?: string | null;
  email_verified?: boolean | null;
  label_skin?: string | null;
  label_skin_animated?: boolean | null;
  profile_frame?: string | null;
  equipped_title?: string | null;
}

export default function ProfilePage() {
  const t = useDict();
  const params = useParams();
  const identifier = params?.identifier;
  const rawIdentifier = Array.isArray(identifier) ? identifier[0] : identifier;
  const [profile, setProfile] = useState<PublicProfileData | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);

  const [isPrivate, setIsPrivate] = useState(false);
  const [creatorContent, setCreatorContent] = useState(false);
  const [accountTags, setAccountTags] = useState<string[]>([]);
  const [userRole, setUserRole] = useState<string | null>(null);
  const [isBot, setIsBot] = useState(false);
  const [accessChecked, setAccessChecked] = useState(false);
  const [unlocked, setUnlocked] = useState(false);
  const [lockPass, setLockPass] = useState('');
  const [lockBusy, setLockBusy] = useState(false);

  useEffect(() => {
    if (!profile?.id) return;
    let alive = true;
    Promise.all([
      supabase.schema('public').from('account_privacy').select('visibility').eq('user_id', profile.id).maybeSingle(),
      supabase.auth.getUser(),
    ])
      .then(([privacy, auth]) => {
        if (!alive) return;
        const visibility = (privacy.data as { visibility?: string } | null)?.visibility;
        setIsPrivate(visibility === 'private' && auth.data.user?.id !== profile.id);
      })
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [profile?.id]);


  const needsLock = (profile?.username ?? '').toLowerCase() === 'ciszukoantony';

  useEffect(() => {
    if (!profile) return;
    if (!needsLock) {
      setAccessChecked(true);
      return;
    }
    let alive = true;
    setAccessChecked(false);
    fetch('/api/profile/access', { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : { unlocked: false }))
      .then((json: { unlocked?: boolean }) => {
        if (!alive) return;
        setUnlocked(Boolean(json.unlocked));
        setAccessChecked(true);
      })
      .catch(() => {
        if (!alive) return;
        setUnlocked(false);
        setAccessChecked(true);
      });
    return () => {
      alive = false;
    };
  }, [profile, needsLock]);

  const submitLock = async (event: React.FormEvent) => {
    event.preventDefault();
    if (lockBusy) return;
    setLockBusy(true);
    try {
      const res = await fetch('/api/profile/access', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password: lockPass }),
      });
      if (!res.ok) {
        // Contraseña incorrecta: se sale del perfil.
        window.location.replace('/');
        return;
      }
      setUnlocked(true);
      setLockPass('');
      setAccessChecked(true);
    } catch {
      window.location.replace('/');
    } finally {
      setLockBusy(false);
    }
  };

  useEffect(() => {
    let alive = true;
    const raw = rawIdentifier;

    if (!raw) {
      setLoading(false);
      setNotFound(true);
      return () => {
        alive = false;
      };
    }

    let decoded = raw;
    try {
      decoded = decodeURIComponent(raw);
    } catch {
      decoded = raw;
    }

    const query = supabase.from('profiles').select('id, username, display_name, avatar_url, banner_url, bio, country, languages, role, created_at, email_verified, label_skin, label_skin_animated, profile_frame, equipped_title');
    const request = decoded.startsWith('@')
      ? query.ilike('username', decoded.slice(1).toLowerCase())
      : query.eq('id', decoded);

    void request.maybeSingle().then(({ data, error }) => {
      if (!alive) return;
      if (error || !data) {
        setProfile(null);
        setNotFound(true);
      } else {
        const row = data as ProfileRow;
        void (async () => {
          try {
            const { data: rolesData } = await supabase.schema('public').from('user_roles').select('role,website').eq('user_id', row.id);
            if (!alive) return;
            const roleRows = (rolesData ?? []) as Array<{ role?: string; website?: string }>;
            const siteRole = roleRows.find((entry) => entry.website === 'ciszunetwork')?.role ?? null;
            const bot = roleRows.some((entry) => String(entry.role ?? '').toLowerCase() === 'bot');
            setIsBot(bot);
            setUserRole(siteRole ?? (bot ? 'bot' : null));
          } catch {
            /* sin roles publicos */
          }
        })();
        fetch(`/api/profile/tags?userId=${encodeURIComponent(row.id)}`, { cache: 'no-store' })
          .then((res) => (res.ok ? res.json() : null))
          .then((payload: unknown) => {
            const tags = (payload as { tags?: Array<{ tag?: string }> } | null)?.tags;
            if (alive && Array.isArray(tags)) {
              const normalized = tags.map((entry) => String(entry.tag ?? '').toLowerCase()).filter(Boolean);
              setAccountTags(normalized);
              setCreatorContent(normalized.includes('cc'));
            }
          })
          .catch(() => undefined);
        setProfile({
          id: row.id,
          username: row.username,
          displayName: row.display_name,
          avatarUrl: row.avatar_url,
          bannerUrl: row.banner_url,
          bio: row.bio,
          country: row.country,
          languages: row.languages,
          role: row.role,
          createdAt: row.created_at,
          emailVerified: row.email_verified,
          labelSkin: row.label_skin,
          labelSkinAnimated: row.label_skin_animated,
          profileFrame: row.profile_frame,
          equippedTitle: row.equipped_title,
        });
        setNotFound(false);
      }
      setLoading(false);
    });

    return () => {
      alive = false;
    };
  }, [rawIdentifier]);

  if (loading) {
    return (
      <MainLayout>
        <div className="flex min-h-[60vh] flex-col items-center justify-center gap-4">
          <div className="h-14 w-14 animate-spin rounded-full border-4 border-neon-blue border-t-transparent" />
          <p className="animate-pulse text-[10px] font-black uppercase tracking-widest text-neon-blue">
            {t.common.loading}
          </p>
        </div>
      </MainLayout>
    );
  }

  if (notFound || !profile) {
    return (
      <MainLayout>
        <div className="flex min-h-[60vh] flex-col items-center justify-center gap-5 px-4 text-center">
          <h1 className="select-none text-8xl font-black text-white/10">404</h1>
          <div>
            <h2 className="text-2xl font-black uppercase tracking-tight text-neon-pink">{t.notFoundPage.profileTitle}</h2>
            <p className="mt-2 text-[10px] font-bold uppercase tracking-widest text-white/40">
              {t.notFoundPage.profileBody}
            </p>
          </div>
          <Link
            href="/"
            className="rounded-xl border border-neon-pink/30 bg-neon-pink/10 px-6 py-3 text-[10px] font-black uppercase tracking-widest text-neon-pink transition hover:bg-neon-pink hover:text-white"
          >
            {t.common.backToHome}
          </Link>
        </div>
      </MainLayout>
    );
  }

  if (profile && (profile.username ?? '').toLowerCase() === 'ciszukoantony' && (!accessChecked || !unlocked)) {
    return (
      <MainLayout>
        <div className="flex min-h-[70vh] items-center justify-center px-4">
          <div className="w-full max-w-md rounded-[2rem] border border-neon-blue/30 bg-[#0a0a14]/90 p-8 text-center shadow-[0_0_50px_-15px_rgba(0,212,255,0.55)]">
            <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full border border-neon-blue/40 bg-neon-blue/10 text-2xl">
              🔒
            </div>
            <h1 className="font-header text-lg font-black uppercase tracking-wider text-white">Perfil restringido</h1>
            <p className="mt-2 text-xs leading-relaxed text-white/55">
              {accessChecked
                ? 'Este perfil está protegido. Introduce la contraseña de acceso (CZP-…) para entrar. Si es incorrecta, saldrás del perfil.'
                : 'Comprobando acceso…'}
            </p>
            {accessChecked && (
              <form onSubmit={(event) => void submitLock(event)} className="mt-5 space-y-3">
                <input
                  type="password"
                  value={lockPass}
                  onChange={(event) => setLockPass(event.target.value)}
                  autoFocus
                  autoComplete="off"
                  placeholder="CZP-…"
                  className="w-full rounded-xl border border-white/15 bg-black/50 px-4 py-3 text-center font-mono text-sm text-white outline-none transition placeholder:text-white/25 focus:border-neon-blue/60"
                />
                <button
                  type="submit"
                  disabled={lockBusy || lockPass.length === 0}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-cyan-400 via-fuchsia-500 to-blue-500 px-5 py-3 font-header text-xs font-black uppercase tracking-widest text-white transition hover:brightness-110 disabled:opacity-40"
                >
                  {lockBusy ? 'Verificando…' : 'Entrar al perfil'}
                </button>
              </form>
            )}
          </div>
        </div>
      </MainLayout>
    );
  }

  return (
    <MainLayout>
      <PublicProfileView
        profile={userRole ? { ...profile, role: userRole } : profile}
        siteName="Ciszu Network"
        isPrivate={isPrivate}
        presenceSite="ciszunetwork"
        creatorContent={creatorContent}
        accountTags={accountTags}
        isBot={isBot}
      />
    </MainLayout>
  );
}
