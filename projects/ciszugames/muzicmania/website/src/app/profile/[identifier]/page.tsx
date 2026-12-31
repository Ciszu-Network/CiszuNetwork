'use client';

import React, { useEffect, useState, type ReactNode } from 'react';
import { dayLabel } from '@/lib/plural';
import { useT } from '@/hooks/useT';
import { useParams, useRouter } from 'next/navigation';
import { motion } from 'framer-motion';
import { supabase } from '@/config/supabase';
import MainLayout from '@/components/templates/MainLayout';
import QuickDocks from '@/components/molecules/QuickDocks';
import { Icon, PresenceBadge, ProfileAvatar, ProfileFrame, ProfileName, SocialIcon, countryByCode, shareContent, useToast } from '@ciszu/ui';
import { useAppStore } from '@/store/useAppStore';
import Link from 'next/link';
import { usePageTitle } from '@/lib/usePageTitle';
import { usePremiumAccess } from '@/lib/premium/client';
import BadgesSection from '@/components/profile/BadgesSection';
import MobileAchievementsSection from '@/components/profile/MobileAchievementsSection';
import InventorySection from '@/components/profile/InventorySection';
import ProfileSeasonSection from '@/components/season/ProfileSeasonSection';
import { CosmeticVisual } from '@/components/cosmetics/CosmeticVisual';
import { RarityBadge } from '@/components/shop/ShopBits';
import { nextRankForLevel, rankForLevel } from '@/lib/ranks';
import { IvoryExpIcon } from '@/components/icons/MuzicBrandIcons';
import { RankIcon } from '@/components/profile/RankIcon';
import ProfileCustomizeModal from '@/components/profile/ProfileCustomizeModal';
import { ExpModal } from '@/components/economy/ExpModal';
import { emitProfileCosmetic, PROFILE_COSMETIC_EVENT } from '@/lib/profileCosmeticSync';



export default function DynamicProfilePage() {
  const t = useT();
  usePageTitle('PROFILE');
  const { identifier } = useParams();
  const router = useRouter();
  const { user: currentUser,  setUser } = useAppStore();
  const { hasPremium: viewerHasPremium } = usePremiumAccess();
  const { toast } = useToast();
  const [profile, setProfile] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  // Posición global real (calculada por /api/profile/global-rank con la lógica del leaderboard).
  const [globalRank, setGlobalRank] = useState<number | null>(null);
  // Rol global (tags), marca pública de eliminación y ban activo (con autor).
  const [userRole, setUserRole] = useState<string | null>(null);
  const [accountTags, setAccountTags] = useState<string[]>([]);
  const [streakInfo, setStreakInfo] = useState<{ current_days: number; longest_days: number; state: string; active_today?: boolean; played_today?: boolean } | null>(null);
  const [accountStatus, setAccountStatus] = useState<string | null>(null);
  const [banInfo, setBanInfo] = useState<{ actor: string } | null>(null);
  // Privacidad del perfil (public | friends | private).
  const [visibility, setVisibility] = useState<'public' | 'friends' | 'private'>('public');
  // Vista de staff: rango del VISITANTE en esta web + toggle persistido.
  const [viewerRank, setViewerRank] = useState<string | null>(null);
  const [staffViewOn, setStaffViewOn] = useState(false);
  const [modReason, setModReason] = useState('');
  const [modHours, setModHours] = useState('24');
  const [modScope, setModScope] = useState('global');
  const [modMsg, setModMsg] = useState<string | null>(null);
  const [modBusy, setModBusy] = useState(false);
  const [friendBusy, setFriendBusy] = useState(false);
  const [friendStatus, setFriendStatus] = useState('');
  const [friendRelation, setFriendRelation] = useState<'none' | 'pending_out' | 'pending_in' | 'friends'>('none');
  const [friendRequestId, setFriendRequestId] = useState<string | null>(null);
  const [followState, setFollowState] = useState({ followers: 0, following: 0, isFollowing: false, canMessage: true });
  const [followBusy, setFollowBusy] = useState(false);
  const [customizeOpen, setCustomizeOpen] = useState(false);
  const [expOpen, setExpOpen] = useState(false);
  const [verifiedAccount, setVerifiedAccount] = useState(false);
  const [bestSongs, setBestSongs] = useState<Array<{ rank: number; trackId: string; levelId?: string | null; title: string; difficulty: string; score: number; accuracy: number; createdAt?: string | null }>>([]);
  const [favoriteItems, setFavoriteItems] = useState<Array<Record<string, any>>>([]);
  const [bestSongsLoading, setBestSongsLoading] = useState(true);
  const [previewMode, setPreviewMode] = useState(false);
  const [isBotAccount, setIsBotAccount] = useState(false);

  useEffect(() => {
    const fetchProfile = async () => {
      setLoading(true);
      try {
        let query = supabase.from('profiles').select('id,username,display_name,avatar_url,banner_url,bio,country,languages,role,created_at,updated_at,email_verified,high_score,games_played,accuracy,level,xp,label_skin,label_skin_animated,profile_frame,equipped_title,social_links,dm_privacy');
        const idStr = decodeURIComponent(Array.isArray(identifier) ? identifier[0] : identifier);

        if (idStr.startsWith('@')) {
          // Buscar por username (case-insensitive ya que en la BD está en minúsculas)
          const username = idStr.substring(1).toLowerCase();
          // Usar ilike para mayor seguridad o eq ya que sabemos que en la bd está en minuscula
          query = query.ilike('username', username);
        } else {
          // Buscar por UUID
          query = query.eq('id', idStr);
        }

        const queryPromise = query.maybeSingle();
        const timeoutPromise = new Promise((_, reject) => 
          setTimeout(() => reject(new Error('Tiempo de espera agotado conectando con el servidor')), 8000)
        );

        const { data, error: pgError } = await Promise.race([queryPromise, timeoutPromise]) as any;

        if (pgError || !data) {
          setError(true);
        } else {
          setProfile(data);
          // Rol global (tags), marca pública de eliminación y ban activo.
          try {
            const publicDb = supabase.schema('public');
            const [roleRes, statusRes, banRes, privacyRes] = await Promise.all([
              publicDb.from('user_roles').select('role,website').eq('user_id', data.id),
              publicDb.from('account_public_status').select('status').eq('user_id', data.id).maybeSingle(),
              publicDb.from('sanctions').select('type, expires_at').eq('user_id', data.id).eq('type', 'ban'),
              publicDb.from('account_privacy').select('visibility').eq('user_id', data.id).maybeSingle(),
            ]);
            const privacy = ((privacyRes.data as { visibility?: string } | null)?.visibility) ?? 'public';
            if (privacy === 'friends' || privacy === 'private') setVisibility(privacy);
            // Vista de staff: rol del visitante en esta web + toggle persistido.
            if (currentUser?.id && currentUser.id !== data.id) {
              const ownRoleRes = await publicDb
                .from('user_roles')
                .select('role')
                .eq('user_id', currentUser.id)
                .eq('website', 'muzicmania')
                .maybeSingle();
              const ownRole = (ownRoleRes.data as { role?: string } | null)?.role ?? null;
              setViewerRank(
                ownRole && ['owner', 'admin', 'mod', 'bot'].includes(ownRole) ? ownRole : null,
              );
              setStaffViewOn(
                window.localStorage.getItem(`ciszu-staff-view:muzicmania:${currentUser.id}`) === 'on',
              );
            }
            const roleRows = ((roleRes.data ?? []) as Array<{ role?: string; website?: string }>);
            const siteRole = roleRows.find((entry) => entry.website === 'muzicmania')?.role ?? null;
            const anyBotRole = roleRows.some((entry) => String(entry.role ?? '').toLowerCase() === 'bot');
            setUserRole(siteRole ?? (anyBotRole ? 'bot' : null));
            setIsBotAccount(anyBotRole || String(siteRole ?? '').toLowerCase() === 'bot');
            setAccountStatus(((statusRes.data as { status?: string } | null)?.status) ?? null);
            fetch(`/api/profile/streak?userId=${encodeURIComponent(data.id)}`, { cache: 'no-store' })
              .then((res) => (res.ok ? res.json() : null))
              .then((payload: unknown) => {
                const streak = (payload as { streak?: { current_days?: number; longest_days?: number; state?: string; active_today?: boolean; played_today?: boolean } } | null)?.streak;
                if (streak) {
                  setStreakInfo({
                    current_days: Number(streak.current_days ?? 0),
                    longest_days: Number(streak.longest_days ?? 0),
                    state: String(streak.state ?? 'inactive'),
                    active_today: Boolean(streak.active_today),
                    played_today: Boolean(streak.played_today),
                  });
                }
              })
              .catch(() => undefined);
            fetch(`/api/profile/tags?userId=${encodeURIComponent(data.id)}`, { cache: 'no-store' })
              .then((res) => (res.ok ? res.json() : null))
              .then((payload: unknown) => {
                const tags = (payload as { tags?: Array<{ tag?: string }> } | null)?.tags;
                if (Array.isArray(tags)) {
                  setAccountTags(tags.map((entry) => String(entry.tag ?? '').toLowerCase()).filter(Boolean));
                }
              })
              .catch(() => undefined);
            fetch(`/api/profile/verification?userId=${encodeURIComponent(data.id)}`, { cache: 'no-store' })
              .then((res) => (res.ok ? res.json() : null))
              .then((payload: unknown) => {
                const body = payload as { verified?: boolean } | null;
                setVerifiedAccount(Boolean(body?.verified));
              })
              .catch(() => undefined);
            fetch(`/api/profile/best-songs?userId=${encodeURIComponent(data.id)}`, { cache: 'no-store' })
              .then((res) => (res.ok ? res.json() : null))
              .then((payload: unknown) => {
                const songs = (payload as { songs?: typeof bestSongs } | null)?.songs;
                setBestSongs(Array.isArray(songs) ? songs : []);
              })
              .catch(() => undefined)
              .finally(() => setBestSongsLoading(false));
            fetch(`/api/shop/profile-favorites?userId=${encodeURIComponent(data.id)}`, { cache: 'no-store' })
              .then((res) => (res.ok ? res.json() : null))
              .then((payload: unknown) => {
                const dataPayload = payload as { visible?: boolean; items?: Array<Record<string, any>> } | null;
                setFavoriteItems(dataPayload?.visible && Array.isArray(dataPayload.items) ? dataPayload.items : []);
              })
              .catch(() => undefined);
            const bans = (banRes.data as Array<{ expires_at?: string | null }> | null) ?? [];
            const activeBan = bans.find((b) => !b.expires_at || Date.parse(b.expires_at) > Date.now());
            setBanInfo(activeBan ? { actor: 'staff' } : null);
          } catch {
            /* sin filas públicas */
          }
        }
      } catch (err) {
        setError(true);
      } finally {
        setLoading(false);
      }
    };

    if (identifier) fetchProfile();
  }, [identifier, currentUser?.id]);

  useEffect(() => {
    const userId = profile?.id;
    if (!userId) {
      setGlobalRank(null);
      return;
    }
    let alive = true;
    setGlobalRank(null);
    fetch(`/api/profile/global-rank?userId=${encodeURIComponent(userId)}`, { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .then((payload: unknown) => {
        if (!alive) return;
        const rank = Number((payload as { rank?: unknown } | null)?.rank);
        setGlobalRank(Number.isFinite(rank) && rank > 0 ? rank : null);
      })
      .catch(() => {
        if (alive) setGlobalRank(null);
      });
    return () => {
      alive = false;
    };
  }, [profile?.id]);

  useEffect(() => {
    if (!profile?.id || isBotAccount) {
      setFollowState({ followers: 0, following: 0, isFollowing: false, canMessage: false });
      setFriendRelation('none');
      setFriendRequestId(null);
      return;
    }
    let alive = true;
    const loadSocial = async () => {
      const { data: sessionData } = await supabase.auth.getSession();
      const token = sessionData.session?.access_token;
      const headers: Record<string, string> = token ? { Authorization: `Bearer ${token}` } : {};
      const [followRes, friendRes] = await Promise.all([
        fetch(`/api/follow?user=${encodeURIComponent(profile.id)}`, { headers, cache: 'no-store' }).catch(() => null),
        currentUser && currentUser.id !== profile.id
          ? fetch(`/api/friends?with=${encodeURIComponent(profile.id)}`, { headers, cache: 'no-store' }).catch(() => null)
          : Promise.resolve(null),
      ]);
      if (!alive) return;
      if (followRes?.ok) {
        const follow = (await followRes.json().catch(() => ({}))) as {
          followers?: number;
          following?: number;
          isFollowing?: boolean;
          canMessage?: boolean;
        };
        setFollowState({
          followers: Number(follow.followers ?? 0),
          following: Number(follow.following ?? 0),
          isFollowing: Boolean(follow.isFollowing),
          canMessage: follow.canMessage !== false,
        });
      }
      if (friendRes?.ok) {
        const friend = (await friendRes.json().catch(() => ({}))) as { relation?: typeof friendRelation; requestId?: string };
        setFriendRelation(friend.relation ?? 'none');
        setFriendRequestId(friend.requestId ?? null);
      }
    };
    void loadSocial();
    return () => {
      alive = false;
    };
  }, [profile?.id, currentUser?.id, isBotAccount]);

  const isOwnProfile = currentUser?.id === profile?.id;
  const accountRank = rankForLevel(profile?.level);
  const nextAccountRank = nextRankForLevel(profile?.level);
  const isNewAccount = Boolean(profile?.created_at) && Date.now() - Date.parse(profile.created_at) < 3 * 24 * 60 * 60 * 1000;
  const roleKey = (userRole || profile?.role || '').toLowerCase();
  const isBot = isBotAccount || roleKey === 'bot';
  const publicTagStyles: Record<string, { label: string; className: string }> = {
    official: { label: 'OFICIAL', className: 'border-sky-400/40 bg-sky-400/10 text-sky-200' },
    anticheat: { label: 'ANTICHEAT', className: 'border-orange-400/40 bg-orange-500/10 text-orange-200' },
    automod: { label: 'AUTOMOD', className: 'border-violet-400/45 bg-violet-500/15 text-violet-200' },
  };
  const publicTagKeys = Array.from(new Set(accountTags)).filter((tag) => Boolean(publicTagStyles[tag]));
  const roleStyles: Record<string, string> = {
    owner: 'border-purple-400/50 bg-purple-500/15 text-purple-200',
    admin: 'border-fuchsia-400/50 bg-fuchsia-400/10 text-fuchsia-200',
    mod: 'border-orange-400/50 bg-orange-400/10 text-orange-200',
    modder: 'border-orange-400/50 bg-orange-400/10 text-orange-200',
    bot: 'border-violet-400/50 bg-violet-400/10 text-violet-200',
    staff: 'border-emerald-400/50 bg-emerald-400/10 text-emerald-300',
  };

  // Privacidad: 'friends' y 'private' limitan los datos detallados (records,
  // historial, logros, amistades, comentarios). El sistema de amigos aún no
  // existe: por ahora solo el dueño ve el detalle completo.
  // Equipado desde el inventario o la tienda en la misma sesión: refleja el
  // marco/título al instante en la cabecera del perfil sin recargar.
  useEffect(() => {
    const onCosmetic = (event: Event) => {
      const detail = (event as CustomEvent<{ category?: string; profile_frame?: string; equipped_title?: string | null; label_skin?: string | null; label_skin_animated?: boolean }>).detail;
      if (!detail) return;
      setProfile((current: any) => {
        if (!current) return current;
        const patch: Record<string, unknown> = {};
        if (detail.profile_frame !== undefined) patch.profile_frame = detail.profile_frame || 'default';
        if (detail.category === 'title' || detail.category === 'profile_cosmetics' || detail.equipped_title !== undefined) {
          patch.equipped_title = detail.equipped_title ?? null;
        }
        if (detail.label_skin !== undefined) patch.label_skin = detail.label_skin ?? null;
        if (detail.label_skin_animated !== undefined) patch.label_skin_animated = Boolean(detail.label_skin_animated);
        return Object.keys(patch).length > 0 ? { ...current, ...patch } : current;
      });
    };
    window.addEventListener(PROFILE_COSMETIC_EVENT, onCosmetic as EventListener);
    return () => window.removeEventListener(PROFILE_COSMETIC_EVENT, onCosmetic as EventListener);
  }, []);

  const restricted = !!profile && !isOwnProfile && (visibility === 'private' || visibility === 'friends');

  // Moderación (vista de staff): requiere rango en esta web + toggle activado.
  const canModerate = !!viewerRank && staffViewOn && !isOwnProfile && !!profile;
  const isStaff = ['owner', 'admin', 'mod', 'staff'].includes(roleKey);
  const isVip = ['owner', 'admin', 'vip', 'premium', 'business'].includes(roleKey) || (Boolean(viewerHasPremium) && profile?.id === currentUser?.id);
  const country = countryByCode(profile?.country);
  const languages = Array.isArray(profile?.languages) ? (profile.languages as string[]) : [];
  const languageLabels: Record<string, string> = {
    es: 'Español', en: 'English', pt: 'Português', fr: 'Français', de: 'Deutsch', it: 'Italiano',
    ja: '日本語', ko: '한국어', zh: '中文', ru: 'Русский', ar: 'العربية', hi: 'हिन्दी',
  };
  const labelAnimated = !isBot && (Boolean(profile?.label_skin_animated) || (profile?.label_skin === 'rainbow' && roleKey === 'owner'));
  const socialLinks = (profile?.social_links && typeof profile.social_links === 'object'
    ? Object.entries(profile.social_links as Record<string, unknown>).filter(([, value]) => typeof value === 'string' && value.length > 0)
    : []) as Array<[string, string]>;
  const socialMeta: Record<string, { label: string; platform?: 'youtube' | 'x' | 'twitch' | 'instagram' | 'github' | 'discord'; color: string; className: string }> = {
    website: { label: 'Web', color: '#38bdf8', className: 'border-sky-400/40 bg-sky-400/10 text-sky-200' },
    x: { label: 'X', platform: 'x', color: '#e2e8f0', className: 'border-white/25 bg-white/10 text-white' },
    youtube: { label: 'YouTube', platform: 'youtube', color: '#ff0000', className: 'border-red-500/40 bg-red-500/10 text-red-300' },
    twitch: { label: 'Twitch', platform: 'twitch', color: '#9146ff', className: 'border-violet-500/40 bg-violet-500/10 text-violet-300' },
    instagram: { label: 'Instagram', platform: 'instagram', color: '#e1306c', className: 'border-pink-500/40 bg-pink-500/10 text-pink-300' },
    github: { label: 'GitHub', platform: 'github', color: '#cbd5e1', className: 'border-slate-400/35 bg-slate-400/10 text-slate-200' },
    discord: { label: 'Discord', platform: 'discord', color: '#5865f2', className: 'border-indigo-400/40 bg-indigo-500/10 text-indigo-300' },
  };
  const ownActions = isOwnProfile && !previewMode && !isBot;
  const visitorActions = (!isOwnProfile || previewMode) && !isBot;
  const bioText = profile?.bio?.trim() || (isBot ? 'Cuenta bot oficial.' : "I'm using MuzicMania");

  if (profile && !isOwnProfile && visibility === 'private') {
    return (
      <MainLayout>
        <main className="min-h-[70vh] flex items-center justify-center px-6 py-24">
          <div className="w-full max-w-md rounded-[2rem] border border-white/10 bg-white/5 p-10 text-center space-y-4">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full border border-neon-cyan/40 bg-neon-cyan/10 text-neon-cyan">
              <Icon name="lock" size={24} />
            </div>
            <h1 className="font-header text-xl font-black uppercase tracking-widest text-white">Perfil privado</h1>
            <p className="text-sm text-gray-400 leading-relaxed">
              Este usuario decidió mantener su perfil privado. No puedes ver su información, actividad ni logros.
            </p>
            <button
              type="button"
              onClick={() => router.back()}
              className="inline-flex items-center justify-center rounded-xl border border-white/15 px-5 py-2.5 font-header text-[10px] font-black uppercase tracking-widest text-white hover:border-neon-cyan/60"
            >
              Volver
            </button>
          </div>
          <QuickDocks />
        </main>
      </MainLayout>
    );
  }

  const runModeration = async (action: string, extra: Record<string, unknown> = {}) => {
    if (!profile?.id) return;
    setModBusy(true);
    setModMsg(null);
    try {
      const { data: sess } = await supabase.auth.getSession();
      const token = sess.session?.access_token;
      const res = await fetch('/api/moderation/action', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
          'x-staff-elevation':
            window.sessionStorage.getItem('ciszu-staff-elevation:muzicmania') ?? '',
        },
        body: JSON.stringify({
          action,
          targetId: profile.id,
          reason: modReason.trim(),
          hours: modHours ? Number(modHours) : 0,
          ...extra,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as { success?: boolean; error?: string; message?: string };
      if (res.status === 401 && data.error === 'step_up_required') {
        setModMsg('Necesitas una sesión step-up: genera una clave en la devcon y verifícala en tu configuración de cuenta.');
        return;
      }
      if (!res.ok || data.success !== true) {
        setModMsg(data.error ?? 'La acción falló.');
        return;
      }
      toast(`Moderación aplicada: ${action}. Queda registrada con tu identidad.`, 'success');
      setModReason('');
      setTimeout(() => window.location.reload(), 700);
    } catch {
      setModMsg('No pudimos aplicar la acción.');
    } finally {
      setModBusy(false);
    }
  };

  const sendFriendRequest = async () => {
    if (!profile?.username || friendBusy || isOwnProfile || !currentUser) return;
    setFriendBusy(true);
    try {
      const { data: sessionData } = await supabase.auth.getSession();
      const token = sessionData.session?.access_token;
      const response = await fetch('/api/friends', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({ username: profile.username }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error ?? 'friend_request_failed');
      setFriendRelation('pending_out');
      setFriendRequestId(data.request?.id ?? null);
      setFriendStatus('Solicitud enviada');
      toast('Solicitud de amistad enviada.', 'success');
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : 'No se pudo enviar la solicitud.';
      setFriendStatus(message);
      toast(message, 'error');
    } finally {
      setFriendBusy(false);
    }
  };

  const friendAction = async (action: 'accept' | 'remove') => {
    if (!profile?.id || friendBusy || !currentUser) return;
    setFriendBusy(true);
    try {
      const { data: sessionData } = await supabase.auth.getSession();
      const token = sessionData.session?.access_token;
      const response = await fetch('/api/friends', {
        method: action === 'remove' ? 'DELETE' : 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify(action === 'remove' ? { userId: profile.id } : { id: friendRequestId, action: 'accept' }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error ?? 'friend_action_failed');
      setFriendRelation(action === 'remove' ? 'none' : 'friends');
      setFriendStatus('');
      toast(action === 'remove' ? 'Amistad cancelada.' : 'Ahora son amigos.', 'success');
    } catch (cause) {
      toast(cause instanceof Error ? cause.message : 'No se pudo completar la acción.', 'error');
    } finally {
      setFriendBusy(false);
    }
  };

  const toggleFollow = async () => {
    if (!profile?.id || followBusy || !currentUser) return;
    setFollowBusy(true);
    try {
      const { data: sessionData } = await supabase.auth.getSession();
      const token = sessionData.session?.access_token;
      if (!token) throw new Error('Inicia sesión para seguir a este usuario.');
      const response = await fetch('/api/follow', {
        method: followState.isFollowing ? 'DELETE' : 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ userId: profile.id }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error ?? 'follow_failed');
      setFollowState((current) => ({
        ...current,
        isFollowing: !current.isFollowing,
        followers: Math.max(0, current.followers + (current.isFollowing ? -1 : 1)),
      }));
    } catch (cause) {
      toast(cause instanceof Error ? cause.message : 'No se pudo seguir al usuario.', 'error');
    } finally {
      setFollowBusy(false);
    }
  };

  const openChat = () => {
    if (!profile || !followState.canMessage) return;
    window.dispatchEvent(new CustomEvent('muzic-open-dm', {
      detail: {
        id: profile.id,
        username: profile.username,
        display_name: profile.display_name,
        avatar_url: profile.avatar_url,
      },
    }));
  };

  const copyUsername = async () => {
    if (!profile?.username) return;
    try {
      await navigator.clipboard.writeText(profile.username);
      toast('Usuario copiado.', 'success');
    } catch {
      toast('No se pudo copiar el usuario.', 'error');
    }
  };

  const shareProfile = async () => {
    if (!profile) return;
    const url = profile.username
      ? `${window.location.origin}/profile/@${encodeURIComponent(profile.username)}`
      : `${window.location.origin}/profile/${encodeURIComponent(profile.id)}`;
    const result = await shareContent({
      title: `${profile.display_name || profile.username || 'MuzicMania'} · MuzicMania`,
      text: `Mira mi perfil de MuzicMania: @${profile.username || profile.display_name || 'jugador'}`,
      url,
    });
    if (result === 'copied') toast('Enlace del perfil copiado.', 'success');
    else if (result === 'failed') toast('No se pudo compartir el perfil.', 'error');
    else toast('Perfil listo para compartir.', 'success');
  };

  const handleProfileSaved = (patch: Record<string, unknown>) => {
    setProfile((current: any) => ({ ...current, ...patch }));
    if ('label_skin' in patch || 'label_skin_animated' in patch || 'profile_frame' in patch || 'equipped_title' in patch) {
      emitProfileCosmetic({
        ...('label_skin' in patch ? { label_skin: (patch.label_skin as string | null | undefined) ?? null } : {}),
        ...('label_skin_animated' in patch ? { label_skin_animated: Boolean(patch.label_skin_animated) } : {}),
        ...('profile_frame' in patch ? { profile_frame: (patch.profile_frame as string | undefined) ?? 'default' } : {}),
        ...('equipped_title' in patch ? { equipped_title: (patch.equipped_title as string | null | undefined) ?? null } : {}),
      }, profile?.id ?? null);
    }
    if (isOwnProfile && currentUser) {
      if (typeof patch.display_name === 'string' || typeof patch.avatar_url === 'string') {
        setUser({ ...currentUser, ...(patch.display_name ? { display_name: String(patch.display_name) } : {}), ...(patch.avatar_url ? { avatar_url: String(patch.avatar_url) } : {}) });
      }
    }
  };

  if (loading) {
    return (
      <MainLayout>
        <div className="flex flex-col items-center justify-center min-h-[60vh] space-y-4">
          <div className="w-16 h-16 border-4 border-neon-cyan border-t-transparent rounded-full animate-spin shadow-neon-blue" />
          <p className="text-neon-cyan font-header font-black uppercase tracking-widest text-xs animate-pulse">
            {t.pages.profile.syncingIdentity}
          </p>
        </div>
      </MainLayout>
    );
  }

  if (error) {
    return (
      <MainLayout>
        <div className="flex flex-col items-center justify-center min-h-[60vh] space-y-6">
          <h1 className="text-8xl font-header font-black text-white/10 select-none">404</h1>
          <div className="text-center space-y-2">
            <h2 className="text-2xl font-header font-black text-neon-pink uppercase italic">{t.pages.profile.notFoundTitle}</h2>
            <p className="text-gray-500 text-xs font-bold uppercase tracking-widest">{t.pages.profile.notFoundDesc}</p>
          </div>
          <button 
            onClick={() => router.push('/')}
            className="px-8 py-3 bg-neon-pink/10 border border-neon-pink/30 text-neon-pink rounded-xl font-header font-bold hover:bg-neon-pink hover:text-white transition-all active:scale-95 shadow-lg"
          >
            {t.pages.profile.backHome}
          </button>
        </div>
      </MainLayout>
    );
  }

  return (
    <MainLayout>
      <main className="flex-grow pt-0 pb-20 container mx-auto px-4 max-w-5xl space-y-12">
        
        {/* Profile Header Card */}
        <section className="relative p-8 md:p-12 rounded-[3.5rem] border border-white/10 bg-white/5 overflow-hidden backdrop-blur-xl mb-12 shadow-2xl">
          {profile.banner_url && !isBot && <img src={profile.banner_url} alt="" className="absolute inset-0 h-full w-full object-cover opacity-30" />}
          <div className="absolute top-0 right-0 w-96 h-96 bg-neon-blue/10 blur-[120px] rounded-full -translate-y-1/2 translate-x-1/2" />
          <div className="absolute bottom-0 left-0 w-96 h-96 bg-neon-purple/10 blur-[120px] rounded-full translate-y-1/2 -translate-x-1/2" />

          {previewMode && (
            <div className="relative z-20 mb-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-400/30 bg-amber-400/10 px-4 py-3">
              <span className="text-[9px] font-black uppercase tracking-widest text-amber-200">Vista previa como otro usuario · acciones desactivadas</span>
              <button type="button" onClick={() => setPreviewMode(false)} className="rounded-xl border border-amber-300/40 bg-amber-300/10 px-4 py-2 text-[8px] font-black uppercase tracking-widest text-amber-100 hover:bg-amber-300 hover:text-black">
                Volver a mi perfil
              </button>
            </div>
          )}

          <div className="relative flex flex-col md:flex-row items-center gap-10 text-center md:text-left">
            <div className="relative group">
              <ProfileFrame frame={isBot ? 'default' : (profile.profile_frame || 'default')} padding={5} className="shadow-2xl">
                <div className="relative w-40 h-40 md:w-44 md:h-44 rounded-full bg-black flex items-center justify-center overflow-hidden shadow-inner">
                  {!accountStatus && profile.avatar_url ? (
                    <ProfileAvatar src={profile.avatar_url} alt={profile.display_name} className="absolute inset-0 h-full w-full object-cover transition-transform group-hover:scale-110 duration-500 text-neon-cyan" />
                  ) : (
                    <div className="w-full h-full bg-gradient-to-tr from-neon-blue/20 to-neon-purple/20 flex items-center justify-center text-7xl font-header font-black text-neon-cyan drop-shadow-neon-blue">
                      {accountStatus ? '?' : profile.display_name?.charAt(0).toUpperCase()}
                    </div>
                  )}
                </div>
              </ProfileFrame>
              {!isBot && (
                <PresenceBadge
                  userId={profile.id}
                  website="muzicmania"
                  size={26}
                  className="pointer-events-none absolute bottom-0 right-0 z-20"
                />
              )}
            </div>

            <div className="flex-1 space-y-4">
              <div className="space-y-1">
                <ProfileName
                  name={profile.display_name}
                  skin={isBot ? null : profile.label_skin}
                  title={isBot ? null : profile.equipped_title}
                  animated={!isBot && labelAnimated}
                  as="h2"
                  className="text-5xl md:text-6xl font-header font-black tracking-tighter italic drop-shadow-sm"
                />
                <div className="flex items-center justify-center gap-2 md:justify-start">
                  <p className="text-neon-cyan font-black tracking-widest text-sm opacity-80 italic normal-case">
                    @{profile.username}
                  </p>
                  {profile.username && (
                    <button
                      type="button"
                      onClick={() => void copyUsername()}
                      className="rounded-lg border border-white/10 bg-white/5 p-1.5 text-white/45 transition hover:border-neon-cyan/40 hover:text-neon-cyan"
                      aria-label="Copiar nombre de usuario"
                      title="Copiar usuario"
                    >
                      <Icon name="copy" size={13} />
                    </button>
                  )}
                  {!isBot && (
                    <button
                      type="button"
                      onClick={() => void shareProfile()}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/5 px-2 py-1.5 text-[8px] font-black uppercase tracking-widest text-white/55 transition hover:border-neon-cyan/40 hover:text-neon-cyan"
                      aria-label="Compartir perfil"
                      title="Compartir perfil"
                    >
                      <svg viewBox="0 0 24 24" width={13} height={13} fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                        <circle cx="18" cy="5" r="3" /><circle cx="6" cy="12" r="3" /><circle cx="18" cy="19" r="3" /><path d="m8.6 13.5 6.8 4M15.4 6.5l-6.8 4" />
                      </svg>
                      Compartir
                    </button>
                  )}
                </div>
              </div>

              {!isBot && (
              <div className="flex flex-wrap items-center justify-center gap-2 md:justify-start">
                <button
                  type="button"
                  onClick={() => setExpOpen(true)}
                  title="Ver experiencia y rango"
                  className={`inline-flex items-center gap-1 rounded-full border px-3 py-1 text-[9px] font-black uppercase tracking-widest transition hover:scale-[1.03] ${accountRank.border} ${accountRank.color} bg-black/30`}
                >
                  <RankIcon name={accountRank.name} size={14} />
                  {accountRank.name} · LV {profile.level || 1}
                </button>
                <button
                  type="button"
                  onClick={() => setExpOpen(true)}
                  title="Ver experiencia y rango"
                  className="inline-flex items-center gap-1 rounded-full border border-yellow-300/35 bg-yellow-400/10 px-3 py-1 text-[9px] font-black uppercase tracking-widest text-yellow-200 transition hover:border-yellow-200 hover:bg-yellow-400/20"
                >
                  <IvoryExpIcon size={12} /> {profile.xp || 0} Ivoryexps{nextAccountRank ? ` · siguiente ${nextAccountRank.name}` : ' · rango máximo'}
                </button>
                {streakInfo && (() => {
                  const activeToday = Boolean(streakInfo.active_today ?? (streakInfo.state === 'active' && streakInfo.played_today));
                  const frozen = streakInfo.state === 'frozen';
                  return (
                    <span
                      title={`Racha de misiones · récord: ${dayLabel(streakInfo.longest_days)}${activeToday ? '' : ' · aún no jugaste hoy'}`}
                      className={`inline-flex items-center gap-1 rounded-full border px-3 py-1 text-[9px] font-black uppercase tracking-widest ${
                        activeToday
                          ? 'border-orange-400/40 bg-orange-500/10 text-orange-200'
                          : frozen
                            ? 'border-sky-400/40 bg-sky-500/10 text-sky-200'
                            : 'border-white/15 bg-white/5 text-white/45'
                      }`}
                    >
                      <svg viewBox="0 0 24 24" width={12} height={12} fill={activeToday ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                        <path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.5 4 6.5 2 2 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.153.433-2.294 1-3a2.5 2.5 0 0 0 2.5 2.5z" />
                      </svg>
                      {dayLabel(streakInfo.current_days)} de racha
                      {frozen ? ' · congelada' : activeToday ? ' · activa hoy' : ' · apagada hoy'}
                    </span>
                  );
                })()}
              </div>
              )}

              <div className="flex flex-wrap items-center justify-center gap-2 md:justify-start">
                {accountStatus && (
                  <span className="rounded-full border border-red-500/40 bg-red-500/10 px-3 py-1 text-[9px] font-black uppercase tracking-widest text-red-400">{t.pages.profile.accountDeleted}</span>
                )}
                {banInfo && (
                  <span className="rounded-full border border-orange-500/40 bg-orange-500/10 px-3 py-1 text-[9px] font-black uppercase tracking-widest text-orange-400">Baneado por {banInfo.actor}</span>
                )}
                {['owner', 'admin', 'mod', 'bot', 'staff'].includes(roleKey) && (
                  <span className={`inline-flex items-center gap-1 rounded-full border px-3 py-1 text-[9px] font-black uppercase tracking-widest ${roleStyles[roleKey] ?? roleStyles.staff}`}>
                    <Icon name={roleKey === 'owner' ? 'crown' : 'shield'} size={12} />
                    {roleKey.toUpperCase()}
                  </span>
                )}
                {!isBot && accountTags.includes('cc') && (
                  <span className="inline-flex items-center gap-1 rounded-full border border-amber-300/50 bg-gradient-to-r from-amber-300/20 via-yellow-300/15 to-purple-400/20 px-3 py-1 text-[9px] font-black uppercase tracking-widest text-amber-100 shadow-[0_0_14px_rgba(251,191,36,0.2)]">
                    <Icon name="star" size={12} />
                    CREATOR CONTENT (CC)
                  </span>
                )}
                {publicTagKeys.map((key) => (
                  <span key={key} className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[9px] font-black uppercase tracking-widest ${publicTagStyles[key].className}`}>
                    <Icon name="shield" size={12} />
                    {publicTagStyles[key].label}
                  </span>
                ))}
                {isStaff && (
                  <span className="inline-flex items-center gap-1 rounded-full border border-emerald-400/45 bg-emerald-400/10 px-3 py-1 text-[9px] font-black uppercase tracking-widest text-emerald-300">
                    <Icon name="shield" size={12} />
                    STAFF
                  </span>
                )}
                {isVip && (
                  <span className="inline-flex items-center gap-1 rounded-full border border-amber-300/50 bg-gradient-to-r from-amber-300 via-yellow-400 to-orange-500 px-3 py-1 text-[9px] font-black uppercase tracking-widest text-black shadow-[0_0_14px_rgba(251,191,36,0.25)]">
                    <Icon name="star" size={12} />
                    VIP ACCESS
                  </span>
                )}
                {!isBot && verifiedAccount && (
                  <span
                    title="Cuenta verificada: email confirmado y 2FA activo"
                    className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/40 bg-emerald-400/10 px-3 py-1 text-[9px] font-black uppercase tracking-widest text-emerald-300"
                  >
                    <Icon name="verified" size={12} />
                    VERIFICADO
                  </span>
                )}
                {!isBot && isNewAccount && (
                  <span className="rounded-full border border-lime-400/40 bg-lime-400/10 px-3 py-1 text-[9px] font-black uppercase tracking-widest text-lime-300">NUEVO</span>
                )}
                {!isBot && country && (
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/5 px-3 py-1 text-[9px] font-black uppercase tracking-widest text-white/60">
                    <img src={`/flags/${country.code}.png`} alt="" width={16} height={11} className="h-3 w-4 rounded-[2px] object-cover" />
                    {country.name}
                  </span>
                )}
              </div>

              {!isBot && languages.length > 0 && (
                <div className="flex flex-wrap items-center justify-center gap-1.5 md:justify-start">
                  <span className="inline-flex items-center gap-1 text-[8px] font-black uppercase tracking-widest text-sky-300/70">
                    <Icon name="globe" size={11} /> IDIOMAS
                  </span>
                  {languages.map((language) => (
                    <span key={language} className="rounded-full border border-sky-400/30 bg-sky-400/10 px-2.5 py-0.5 text-[8px] font-black uppercase tracking-widest text-sky-200">
                      {languageLabels[language] ?? language}
                    </span>
                  ))}
                </div>
              )}

              <p className="max-w-lg whitespace-pre-line rounded-xl border border-white/10 bg-white/5 p-4 text-sm font-bold leading-relaxed text-gray-300">
                {accountStatus ? t.pages.profile.accountDeletedDesc : bioText}
              </p>

              {isBot ? (
                <p className="max-w-lg rounded-xl border border-violet-400/30 bg-violet-500/10 p-4 text-[9px] font-black uppercase tracking-widest leading-relaxed text-violet-200">
                  Cuenta bot oficial · perfil básico sin seguidores, logros, récords ni denuncias
                </p>
              ) : (
                <>
                  <div className="flex flex-wrap items-center justify-center gap-3 text-[9px] font-bold uppercase tracking-widest text-gray-400 md:justify-start">
                    <div className="flex items-center gap-2 rounded-full border border-white/5 bg-white/5 px-4 py-2">
                      <Icon name="calendar" size={14} className="text-neon-blue" />
                      Miembro desde {profile.created_at ? new Date(profile.created_at).getFullYear() : '-'}
                    </div>
                    <div className="flex items-center gap-2 rounded-full border border-white/5 bg-white/5 px-4 py-2">
                      <Icon name="users" size={14} className="text-neon-cyan" />
                      {followState.followers} seguidores · {followState.following} siguiendo
                    </div>
                  </div>

                  <div className="rounded-2xl border border-white/10 bg-black/20 p-3">
                    <p className="mb-2 text-[8px] font-black uppercase tracking-[0.25em] text-white/30">Redes sociales</p>
                    {socialLinks.length > 0 ? (
                      <div className="flex flex-wrap gap-1.5">
                        {socialLinks.map(([key, url]) => {
                          const meta = socialMeta[key] ?? { label: key, color: '#94a3b8', className: 'border-white/15 bg-white/5 text-white/65' };
                          return (
                            <a
                              key={key}
                              href={url}
                              target="_blank"
                              rel="noreferrer noopener"
                              className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[8px] font-black uppercase tracking-widest transition hover:brightness-125 ${meta.className}`}
                              title={meta.label}
                            >
                              {meta.platform ? (
                                <SocialIcon platform={meta.platform} size={12} colored={false} className="shrink-0" />
                              ) : (
                                <Icon name="globe" size={12} />
                              )}
                              {meta.label}
                            </a>
                          );
                        })}
                      </div>
                    ) : (
                      <p className="text-[9px] font-bold uppercase tracking-widest text-white/25">Sin redes vinculadas.</p>
                    )}
                  </div>
                </>
              )}

              <div className="flex flex-wrap gap-3 pt-1">
                {isBot && (
                  <p className="rounded-2xl border border-violet-400/30 bg-violet-500/10 px-4 py-2.5 text-[9px] font-black uppercase tracking-widest text-violet-200">
                    Cuenta bot oficial · no se puede seguir, denunciar ni interactuar con esta cuenta
                  </p>
                )}
                {ownActions && (
                  <>
                    <button
                      type="button"
                      onClick={() => setCustomizeOpen(true)}
                      className="flex items-center gap-2 rounded-2xl border border-neon-cyan/40 bg-neon-cyan/10 px-5 py-3 text-[10px] font-black uppercase tracking-widest text-neon-cyan transition hover:bg-neon-cyan hover:text-black active:scale-95"
                    >
                      <Icon name="edit" size={15} />
                      Modificar perfil
                    </button>
                    <button
                      type="button"
                      onClick={() => router.push('/settings')}
                      className="flex items-center gap-2 rounded-2xl border border-neon-purple/40 bg-neon-purple/20 px-5 py-3 text-[10px] font-black uppercase tracking-widest text-white transition hover:bg-neon-purple active:scale-95"
                    >
                      <Icon name="settings" size={15} />
                      {t.pages.profile.configureAccount}
                    </button>
                    <button
                      type="button"
                      onClick={() => setPreviewMode(true)}
                      className="flex items-center gap-2 rounded-2xl border border-white/15 bg-white/5 px-5 py-3 text-[10px] font-black uppercase tracking-widest text-white/70 transition hover:border-white/30 hover:text-white active:scale-95"
                    >
                      <Icon name="eye" size={15} />
                      Vista previa
                    </button>
                  </>
                )}

                {visitorActions && (
                  <div className={`flex flex-wrap gap-2 ${previewMode ? 'pointer-events-none opacity-50' : ''}`}>
                    {currentUser ? (
                      friendRelation === 'friends' ? (
                        <>
                          <span className="inline-flex items-center gap-2 rounded-2xl border border-emerald-400/40 bg-emerald-400/10 px-4 py-2.5 text-[9px] font-black uppercase tracking-widest text-emerald-300">
                            <ActionIcon name="check" /> Amigos
                          </span>
                          <button type="button" onClick={() => void friendAction('remove')} disabled={friendBusy} className="rounded-2xl border border-white/15 bg-white/5 px-4 py-2.5 text-[9px] font-black uppercase tracking-widest text-white/60 hover:border-red-400/40 hover:text-red-300 disabled:opacity-50">
                            <ActionIcon name="user-minus" /> Cancelar amistad
                          </button>
                        </>
                      ) : friendRelation === 'pending_in' ? (
                        <button type="button" onClick={() => void friendAction('accept')} disabled={friendBusy} className="rounded-2xl border border-neon-cyan/40 bg-neon-cyan/10 px-4 py-2.5 text-[9px] font-black uppercase tracking-widest text-neon-cyan hover:bg-neon-cyan hover:text-black disabled:opacity-50">
                          <ActionIcon name="user-plus" /> {friendBusy ? 'Aceptando…' : 'Aceptar solicitud'}
                        </button>
                      ) : (
                        <button type="button" onClick={() => void sendFriendRequest()} disabled={friendBusy || friendRelation === 'pending_out'} className="rounded-2xl border border-neon-cyan/35 bg-neon-cyan/10 px-4 py-2.5 text-[9px] font-black uppercase tracking-widest text-neon-cyan hover:bg-neon-cyan hover:text-black disabled:opacity-50">
                          <ActionIcon name="user-plus" /> {friendRelation === 'pending_out' ? 'Solicitud enviada' : friendBusy ? 'Enviando…' : 'Añadir amigo'}
                        </button>
                      )
                    ) : (
                      <Link href="/login" className="rounded-2xl border border-white/15 bg-white/5 px-4 py-2.5 text-[9px] font-black uppercase tracking-widest text-white/60 hover:text-white">
                        Inicia sesión para conectar
                      </Link>
                    )}

                    {currentUser && (
                      <button type="button" onClick={() => void toggleFollow()} disabled={followBusy} className={`inline-flex items-center gap-2 rounded-2xl border px-4 py-2.5 text-[9px] font-black uppercase tracking-widest transition disabled:opacity-50 ${followState.isFollowing ? 'border-neon-purple/40 bg-neon-purple/15 text-neon-purple' : 'border-white/15 bg-white/5 text-white/60 hover:border-neon-purple/40 hover:text-neon-purple'}`}>
                        <ActionIcon name={followState.isFollowing ? 'check' : 'user-plus'} />
                        {followState.isFollowing ? 'Siguiendo' : 'Seguir'}
                      </button>
                    )}

                    {currentUser && followState.canMessage && (
                      <button type="button" onClick={openChat} className="inline-flex items-center gap-2 rounded-2xl border border-white/15 bg-white/5 px-4 py-2.5 text-[9px] font-black uppercase tracking-widest text-white/60 transition hover:border-neon-cyan/40 hover:text-neon-cyan">
                        <ActionIcon name="message" /> Mensaje
                      </button>
                    )}

                    {!previewMode && profile.username && (
                      <Link href={`/support?tab=reports&report=${encodeURIComponent(profile.username)}`} className="inline-flex items-center gap-2 rounded-2xl border border-neon-pink/30 bg-neon-pink/10 px-4 py-2.5 text-[9px] font-black uppercase tracking-widest text-neon-pink transition hover:bg-neon-pink hover:text-black">
                        <ActionIcon name="flag" /> Denunciar
                      </Link>
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>
        </section>

        {canModerate && (
          <section className="rounded-[2rem] border border-orange-500/30 bg-orange-500/5 p-6 space-y-4" data-testid="staff-moderation">
            <h3 className="font-header text-sm font-black uppercase tracking-widest text-orange-400">
              Moderación — {viewerRank} (visible solo para staff; toda acción queda auditada)
            </h3>
            <div className="flex flex-wrap gap-2 items-center">
              <input
                value={modReason}
                onChange={(e) => setModReason(e.target.value)}
                placeholder={t.pages.profile.phReason}
                className="rounded-xl border border-white/10 bg-black/40 px-3 py-2 text-xs text-white min-w-[240px] outline-none focus:border-orange-400/60"
              />
              <select
                value={modHours}
                onChange={(e) => setModHours(e.target.value)}
                className="rounded-xl border border-white/10 bg-black/40 px-3 py-2 text-xs text-white outline-none"
              >
                <option value="1">{t.pages.profile.dur1h}</option>
                <option value="24">{t.pages.profile.dur24h}</option>
                <option value="168">{t.pages.profile.dur7d}</option>
                <option value="720">{t.pages.profile.dur30d}</option>
                <option value="">Permanente</option>
              </select>
              <select
                value={modScope}
                onChange={(e) => setModScope(e.target.value)}
                className="rounded-xl border border-white/10 bg-black/40 px-3 py-2 text-xs text-white outline-none"
                title="Chat para mute_chat"
              >
                <option value="global">Chat global</option>
                <option value="blog">Blog</option>
                <option value="room">Salas</option>
                <option value="group">Grupos</option>
                <option value="dm">Mensajes directos</option>
                <option value="all">Todos los chats</option>
              </select>
            </div>
            <div className="flex flex-wrap gap-2">
              <button type="button" disabled={modBusy} onClick={() => void runModeration('ban')} className="rounded-xl bg-red-500/90 px-4 py-2 font-header text-[11px] font-black uppercase tracking-widest text-white hover:bg-red-500 disabled:opacity-50">
                Banear
              </button>
              <button type="button" disabled={modBusy} onClick={() => void runModeration('mute')} className="rounded-xl bg-orange-500/90 px-4 py-2 font-header text-[11px] font-black uppercase tracking-widest text-white hover:bg-orange-500 disabled:opacity-50">
                Mutear
              </button>
              <button type="button" disabled={modBusy} onClick={() => void runModeration('warn')} className="rounded-xl border border-amber-400/40 px-4 py-2 font-header text-[11px] font-black uppercase tracking-widest text-amber-300 hover:text-amber-200 disabled:opacity-50">
                Aviso
              </button>
              <button type="button" disabled={modBusy} onClick={() => void runModeration('mute_chat', { scope: modScope })} className="rounded-xl border border-orange-400/40 px-4 py-2 font-header text-[11px] font-black uppercase tracking-widest text-orange-300 hover:text-orange-200 disabled:opacity-50">
                Mutear chat
              </button>
              <button type="button" disabled={modBusy} onClick={() => void runModeration('room_kick')} className="rounded-xl border border-neon-pink/40 px-4 py-2 font-header text-[11px] font-black uppercase tracking-widest text-neon-pink hover:text-white disabled:opacity-50">
                Expulsar de sala
              </button>
              <button type="button" disabled={modBusy} onClick={() => void runModeration('unban')} className="rounded-xl border border-white/15 px-4 py-2 font-header text-[11px] font-black uppercase tracking-widest text-white/80 hover:text-white disabled:opacity-50">
                {t.pages.profile.liftBan}
              </button>
              <button type="button" disabled={modBusy} onClick={() => void runModeration('unmute')} className="rounded-xl border border-white/15 px-4 py-2 font-header text-[11px] font-black uppercase tracking-widest text-white/80 hover:text-white disabled:opacity-50">
                {t.pages.profile.liftMute}
              </button>
              <button
                type="button"
                disabled={modBusy}
                onClick={() => {
                  if (window.confirm('¿Cerrar TODAS las sesiones de este usuario? (contención por seguridad)')) {
                    void runModeration('revoke_sessions');
                  }
                }}
                className="rounded-xl border border-red-400/40 px-4 py-2 font-header text-[11px] font-black uppercase tracking-widest text-red-300 hover:text-red-200 disabled:opacity-50"
              >
                {t.pages.profile.closeSessions}
              </button>
              <button
                type="button"
                disabled={modBusy}
                onClick={() => {
                  if (window.confirm('¿Eliminar TODAS las reviews de este usuario en MuzicMania?')) {
                    void runModeration('delete_review');
                  }
                }}
                className="rounded-xl border border-white/15 px-4 py-2 font-header text-[11px] font-black uppercase tracking-widest text-white/80 hover:text-white disabled:opacity-50"
              >
                {t.pages.profile.deleteReviews}
              </button>
              {(viewerRank === 'owner' || viewerRank === 'admin') && (
                <button
                  type="button"
                  disabled={modBusy}
                  onClick={() => {
                    const text = window.prompt('Nueva bio (vacío para borrarla):', '');
                    if (text !== null) void runModeration('edit_bio', { text });
                  }}
                  className="rounded-xl border border-white/15 px-4 py-2 font-header text-[11px] font-black uppercase tracking-widest text-white/80 hover:text-white disabled:opacity-50"
                >
                  {t.pages.profile.editBio}
                </button>
              )}
            </div>
            {modMsg && <p className="text-[11px] font-bold text-orange-300">{modMsg}</p>}
          </section>
        )}

        {!restricted && !isBot ? (
          <>
        {/* Stats Grid */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-6 mb-12">
          <StatCard label={t.pages.profile.maxScore} value={(profile.high_score || 0).toLocaleString()} color="text-neon-blue" icon={<Icon name="trophy" size={16} />} />
          <StatCard label="Partidas" value={profile.games_played || 0} color="text-neon-purple" icon={<Icon name="gamepad" size={16} />} />
          <StatCard label={t.pages.profile.avgAccuracy} value={`${profile.accuracy || 0}%`} color="text-neon-cyan" icon={<Icon name="target" size={16} />} />
          <StatCard label={t.pages.profile.globalRank} value={`#${globalRank ?? '--'}`} color="text-neon-pink" icon={<Icon name="star" size={16} />} />
        </div>

        {favoriteItems.length > 0 && (
          <section className="mb-12 rounded-[2.5rem] border border-white/10 bg-white/[0.03] p-6 sm:p-8">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-[8px] font-black uppercase tracking-[0.3em] text-rose-300">Twangies · Perfil público</p>
                <h2 className="mt-1 flex items-center gap-2 font-header text-2xl font-black uppercase italic tracking-tighter text-white">
                  <Icon name="heart" size={22} className="text-rose-300" /> Artículos favoritos
                </h2>
              </div>
              <span className="rounded-full border border-white/10 bg-black/30 px-3 py-1 text-[8px] font-black uppercase tracking-widest text-white/45">{favoriteItems.length} favorito(s)</span>
            </div>
            <div className="grid gap-3 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-4">
              {favoriteItems.map((item) => (
                <Link
                  key={String(item.id)}
                  href={`/shop?item=${encodeURIComponent(String(item.slug))}`}
                  prefetch={false}
                  className="group overflow-hidden rounded-2xl border border-white/10 bg-black/40 transition hover:border-rose-300/45 hover:shadow-[0_0_25px_-10px_rgba(244,63,94,0.7)]"
                >
                  <div className="relative h-24 overflow-hidden border-b border-white/5 bg-gradient-to-br from-white/[0.05] to-fuchsia-500/10 p-2">
                    <CosmeticVisual item={{ id: String(item.id), slug: String(item.slug), name: String(item.name), category: String(item.category), asset_key: String(item.asset_key), metadata: item.metadata ?? null }} compact />
                    <span className="absolute right-2 top-2"><RarityBadge rarity={String(item.rarity)} /></span>
                  </div>
                  <div className="p-3">
                    <p className="truncate font-header text-sm font-black uppercase text-white group-hover:text-rose-200">{String(item.name)}</p>
                    <p className="mt-1 text-[8px] font-black uppercase tracking-widest text-white/35">Ver en tienda →</p>
                  </div>
                </Link>
              ))}
            </div>
          </section>
        )}

        {/* Achievements & Activity */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-10">
          <div className="lg:col-span-2 space-y-12">
            <ProfileSeasonSection userId={profile.id} isOwnProfile={isOwnProfile} />
            <InventorySection userId={profile.id} profileName={profile.display_name || profile.username} isOwnProfile={isOwnProfile} />
            <BadgesSection userId={profile.id} isOwnProfile={isOwnProfile} />
            <MobileAchievementsSection userId={profile.id} />

            <section className="space-y-8">
              <div className="flex items-center justify-between">
                <h2 className="text-3xl font-header font-black italic tracking-tighter text-neon-purple flex items-center gap-3 uppercase">
                  <Icon name="message-square" size={32} />
                  {t.pages.profile.reviewsFeedback}
                </h2>
                <div className="h-px flex-1 bg-white/5 mx-6 hidden md:block" />
              </div>
              <div className="rounded-[3rem] border border-white/10 bg-white/5 p-16 text-center space-y-4">
                <p className="text-gray-500 font-black uppercase tracking-[0.3em] italic text-xs">{t.pages.profile.noActivity}</p>
                {isOwnProfile && (
                  <p className="text-gray-600 text-[10px] font-bold uppercase tracking-widest">{t.pages.profile.noActivityDesc}</p>
                )}
              </div>
            </section>
          </div>

          <aside className="space-y-8">
            <div className="p-10 rounded-[3rem] bg-[#050505] border-2 border-white/5 shadow-2xl relative overflow-hidden group">
               <div className="absolute top-0 right-0 w-40 h-40 bg-neon-blue/5 blur-[50px] group-hover:bg-neon-blue/10 transition-all" />
               <h3 className="font-header font-black tracking-tighter text-2xl mb-8 text-neon-blue italic uppercase">{t.pages.profile.bestSongs}</h3>
               <div className="space-y-4">
                 {bestSongsLoading ? (
                   <p className="py-6 text-center text-[9px] font-black uppercase tracking-widest text-gray-600">Cargando mejores canciones…</p>
                 ) : bestSongs.length === 0 ? (
                   <p className="py-6 text-center text-[9px] font-black uppercase tracking-widest text-gray-600">Aún no hay canciones jugadas.</p>
                 ) : bestSongs.map((song) => (
                   <div key={song.trackId} className="flex justify-between items-center gap-3 p-4 rounded-2xl hover:bg-white/5 border border-transparent hover:border-white/5 transition-all group">
                     <div className="flex gap-4 items-center min-w-0">
                       <div className="w-10 h-10 shrink-0 rounded-xl bg-white/5 border border-white/10 flex items-center justify-center font-header font-black text-xs text-gray-500 group-hover:text-neon-cyan transition-colors">
                         {song.rank}
                       </div>
                       <div className="min-w-0">
                         <div className="text-sm font-black uppercase tracking-tight text-white group-hover:text-neon-cyan transition-colors truncate">{song.title}</div>
                         <div className="text-[9px] text-gray-600 uppercase font-black tracking-widest truncate">{song.difficulty} · {Number(song.accuracy).toFixed(1)}%</div>
                       </div>
                     </div>
                     <div className="text-right shrink-0">
                        <div className="text-base font-header font-black text-neon-purple italic">{Number(song.score).toLocaleString('es-VE')}</div>
                        <div className="text-[9px] text-gray-600 font-black uppercase tracking-widest">{t.pages.profile.highScoreLabel}</div>
                     </div>
                   </div>
                 ))}
               </div>
            </div>
          </aside>
        </div>
          </>
        ) : isBot ? (
          <div className="rounded-[3rem] border border-violet-400/30 bg-violet-500/5 p-12 text-center space-y-3">
            <p className="text-violet-200 font-header font-black uppercase tracking-widest text-xs">
              Cuenta bot oficial
            </p>
            <p className="text-gray-500 text-xs font-bold uppercase tracking-widest leading-relaxed">
              Los bots oficiales no tienen logros, récords, inventario, seguidores, amistades ni denuncias.
            </p>
          </div>
        ) : (
          <div className="rounded-[3rem] border border-white/10 bg-white/5 p-12 text-center space-y-3">
            <p className="text-neon-cyan font-header font-black uppercase tracking-widest text-xs">
              {visibility === 'private' ? 'Perfil privado' : 'Perfil para amigos'}
            </p>
            <p className="text-gray-500 text-xs font-bold uppercase tracking-widest leading-relaxed">
              {visibility === 'private'
                ? 'Este usuario limita su información detallada (records, historial, logros, amistades y comentarios).'
                : 'La información detallada (records, historial, logros, amistades y comentarios) es solo para amigos de este usuario.'}
            </p>
          </div>
        )}

        <ExpModal
          open={expOpen}
          onClose={() => setExpOpen(false)}
          name={profile.display_name}
          username={profile.username}
          level={profile.level}
          xp={profile.xp}
        />
        <ProfileCustomizeModal
          open={customizeOpen && ownActions}
          profile={profile}
          onClose={() => setCustomizeOpen(false)}
          onSaved={handleProfileSaved}
        />
        <QuickDocks />
      </main>
    </MainLayout>
  );
}

function ActionIcon({ name, size = 14 }: { name: 'user-plus' | 'user-minus' | 'check' | 'message' | 'flag'; size?: number }) {
  const paths: Record<string, ReactNode> = {
    'user-plus': <><circle cx="9" cy="8" r="4" /><path d="M3 21a6 6 0 0 1 12 0" /><path d="M19 8v6M16 11h6" /></>,
    'user-minus': <><circle cx="9" cy="8" r="4" /><path d="M3 21a6 6 0 0 1 12 0" /><path d="M16 11h6" /></>,
    check: <path d="m5 12 4 4L19 6" />,
    message: <><path d="M21 15a4 4 0 0 1-4 4H8l-5 3V7a4 4 0 0 1 4-4h10a4 4 0 0 1 4 4Z" /></>,
    flag: <><path d="M5 21V4" /><path d="M5 4h11l-2 4 2 4H5" /></>,
  };
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {paths[name]}
    </svg>
  );
}

function StatCard({ label, value, color, icon }: { label: string, value: string | number, color: string, icon: ReactNode }) {
  return (
    <motion.div 
      whileHover={{ y: -5 }}
      className="p-8 rounded-[2.5rem] bg-white/5 border border-white/5 group hover:border-white/10 transition-all shadow-xl backdrop-blur-sm"
    >
      <div className="flex items-center gap-3 text-gray-500 mb-4">
        <div className="p-2 bg-black/50 rounded-xl border border-white/5 group-hover:text-white transition-colors">
          {icon}
        </div>
        <span className="text-[9px] uppercase font-black tracking-[0.2em]">{label}</span>
      </div>
      <div className={`text-4xl font-header font-black tracking-tighter italic ${color} group-hover:scale-110 transition-transform origin-left drop-shadow-sm`}>
        {value}
      </div>
    </motion.div>
  );
}
