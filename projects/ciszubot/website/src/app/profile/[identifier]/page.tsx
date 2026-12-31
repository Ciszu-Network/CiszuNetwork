'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import MainLayout from '@/components/templates/MainLayout';
import { PublicProfileView, type PublicProfileData } from '@ciszu/ui';
import { supabase } from '@/config/supabase';
import { useClientI18n } from '@/hooks/useClientI18n';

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
  const { dict } = useClientI18n();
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
            const siteRole = roleRows.find((entry) => entry.website === 'ciszubot')?.role ?? null;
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
            {dict.common.loading}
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
            <h2 className="text-2xl font-black uppercase tracking-tight text-neon-pink">{dict.notFoundPage.profileTitle}</h2>
            <p className="mt-2 text-[10px] font-bold uppercase tracking-widest text-white/40">
              {dict.notFoundPage.profileBody}
            </p>
          </div>
          <Link
            href="/"
            className="rounded-xl border border-neon-pink/30 bg-neon-pink/10 px-6 py-3 text-[10px] font-black uppercase tracking-widest text-neon-pink transition hover:bg-neon-pink hover:text-white"
          >
            {dict.common.backToHome}
          </Link>
        </div>
      </MainLayout>
    );
  }

  return (
    <MainLayout>
      <PublicProfileView
        profile={userRole ? { ...profile, role: userRole } : profile}
        siteName="CiszuBot"
        isPrivate={isPrivate}
        presenceSite="ciszubot"
        creatorContent={creatorContent}
        accountTags={accountTags}
        isBot={isBot}
      />
    </MainLayout>
  );
}
