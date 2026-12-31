import { NextResponse } from 'next/server';
import { assetResolver } from '@ciszunetwork/cdn';
import { adminClient } from '../../auth/2fa/_lib';
import { TRACKS_DATA } from '@/data/tracks';
import { resolveAgendaContext } from '@/lib/agendaServer';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const ALBUM_SLUGS: Record<string, string> = {
  'Genesis Neon': 'genesis_neon',
  'Prism Overture': 'prism_overture',
};

const BOT_USERNAMES = new Set(['muzicmania', 'ciszubot', 'ciszunetwork', 'muzicmania_anticheat']);
const TEST_USERNAME_RE = /^(localtest|e2emx|prodmx|promo\.admin|e2e)/i;

function isPublicPlayer(profile: Record<string, unknown>): boolean {
  const username = String(profile.username ?? '').trim();
  const email = String(profile.email ?? '').trim().toLowerCase();
  const role = String(profile.role ?? '').toLowerCase();
  if (!username) return false;
  if (role === 'bot' || BOT_USERNAMES.has(username.toLowerCase()) || email.startsWith('bot+')) return false;
  if (TEST_USERNAME_RE.test(username) || email.endsWith('@example.com')) return false;
  return true;
}

function toNumber(value: unknown): number {
  const n = Number(value ?? 0);
  return Number.isFinite(n) ? n : 0;
}

function albumSlugFor(trackId: string, album: string): string {
  const known = ALBUM_SLUGS[album];
  if (known) return known;
  const track = TRACKS_DATA.find((item) => item.id === trackId);
  if (track && ALBUM_SLUGS[track.album]) return ALBUM_SLUGS[track.album];
  return album.toLowerCase().trim().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '');
}

function assetPath(albumSlug: string, trackId?: string, file = 'cover.png'): string {
  const base = `projects/muzicmania/content/music/albums/${albumSlug}`;
  return trackId ? `${base}/${trackId}/${file}` : `${base}/${file}`;
}

function formatTotal(seconds: number): string {
  const safe = Math.max(0, Math.round(seconds));
  const minutes = Math.floor(safe / 60);
  const rest = safe % 60;
  if (minutes >= 60) {
    const hours = Math.floor(minutes / 60);
    const mins = minutes % 60;
    return `${hours}:${String(mins).padStart(2, '0')}:${String(rest).padStart(2, '0')}`;
  }
  return `${minutes}:${String(rest).padStart(2, '0')}`;
}

/**
 * Resumen público y real de MuzicMania para la página del proyecto en
 * CiszuNetwork: catálogo original + estadísticas persistidas en Supabase +
 * leaderboard real + temporada activa. Solo expone campos públicos.
 */
export async function GET() {
  const now = new Date();
  const season = (await resolveAgendaContext(now, null)).season;

  const statsByTrack = new Map<string, { plays: number; likes: number }>();
  const officialLevelsByTrack = new Map<string, number>();
  let officialLevels = 0;
  let communityLevels = 0;
  let profiles: Array<Record<string, unknown>> = [];
  let scores: Array<Record<string, unknown>> = [];
  let degraded = false;

  try {
    const admin = adminClient() as any;
    const [statsRes, levelsRes, scoresRes, profilesRes] = await Promise.all([
      admin.schema('muzicmania').from('track_stats').select('track_id, play_count, like_count'),
      admin.schema('muzicmania').from('custom_levels').select('track_id, official, status, archived').eq('archived', false),
      admin.schema('muzicmania').from('scores').select('track_id, score, accuracy, user_id, difficulty, created_at').order('score', { ascending: false }).limit(500),
      admin
        .schema('muzicmania')
        .from('profiles')
        .select('id, username, display_name, avatar_url, level, highest_score, accuracy, xp, games_played, role, email, deleted_at')
        .is('deleted_at', null)
        .limit(1000),
    ]);

    for (const row of (Array.isArray(statsRes?.data) ? statsRes.data : []) as Array<Record<string, unknown>>) {
      const id = String(row.track_id ?? '');
      if (!id) continue;
      statsByTrack.set(id, {
        plays: Math.max(0, toNumber(row.play_count)),
        likes: Math.max(0, toNumber(row.like_count)),
      });
    }

    for (const row of (Array.isArray(levelsRes?.data) ? levelsRes.data : []) as Array<Record<string, unknown>>) {
      if (row.archived === true) continue;
      const published = row.status === 'published';
      const isOfficial = row.official === true;
      if (published) {
        if (isOfficial) {
          officialLevels += 1;
          const id = String(row.track_id ?? '');
          if (id) officialLevelsByTrack.set(id, (officialLevelsByTrack.get(id) ?? 0) + 1);
        } else {
          communityLevels += 1;
        }
      }
    }

    scores = Array.isArray(scoresRes?.data) ? (scoresRes.data as Array<Record<string, unknown>>) : [];
    profiles = Array.isArray(profilesRes?.data) ? (profilesRes.data as Array<Record<string, unknown>>) : [];
  } catch {
    degraded = true;
  }

  const profileById = new Map<string, Record<string, unknown>>();
  for (const profile of profiles) {
    const id = String(profile.id ?? '');
    if (id) profileById.set(id, profile);
  }

  const bestByTrack = new Map<string, { score: number; accuracy: number; difficulty: string; user: string }>();
  for (const row of scores) {
    const trackId = String(row.track_id ?? '');
    if (!trackId || bestByTrack.has(trackId)) continue;
    const userId = String(row.user_id ?? '');
    const profile = profileById.get(userId);
    if (!profile || !isPublicPlayer(profile)) continue;
    const user = String(profile.display_name ?? profile.username ?? '').trim() || 'MuzicMania';
    bestByTrack.set(trackId, {
      score: toNumber(row.score),
      accuracy: Math.round(toNumber(row.accuracy) * 10) / 10,
      difficulty: String(row.difficulty ?? ''),
      user,
    });
  }

  const tracks = TRACKS_DATA.map((track) => {
    const slug = albumSlugFor(track.id, track.album);
    const stat = statsByTrack.get(track.id) ?? { plays: 0, likes: 0 };
    const best = bestByTrack.get(track.id);
    return {
      id: track.id,
      name: track.name,
      artist: track.artist,
      album: track.album,
      albumSlug: slug,
      duration: track.duration,
      durationSec: track.duration_sec,
      bpm: track.bpm,
      difficulty: track.difficulty,
      stars: track.stars,
      description: track.description,
      colorKey: track.colorKey,
      hexColor: track.hexColor,
      hexColor2: track.hexColor2,
      releaseDate: track.release_date,
      cover: track.cover_url || assetResolver.resolve(assetPath(slug, track.id)),
      plays: stat.plays,
      likes: stat.likes,
      bestScore: best?.score ?? null,
      bestAccuracy: best?.accuracy ?? null,
      bestUser: best?.user ?? null,
      bestDifficulty: best?.difficulty ?? null,
      officialLevels: officialLevelsByTrack.get(track.id) ?? 0,
    };
  });

  const albumMap = new Map<string, {
    slug: string;
    name: string;
    artist: string;
    year: string;
    cover: string;
    trackCount: number;
    totalDurationSec: number;
    totalDuration: string;
    plays: number;
    likes: number;
  }>();
  const albumOrder: string[] = [];
  for (const track of tracks) {
    let album = albumMap.get(track.album);
    if (!album) {
      const releaseYear = (track.releaseDate || '').slice(0, 4) || String(now.getUTCFullYear());
      album = {
        slug: track.albumSlug,
        name: track.album,
        artist: track.artist,
        year: releaseYear,
        cover: assetResolver.resolve(assetPath(track.albumSlug)),
        trackCount: 0,
        totalDurationSec: 0,
        totalDuration: '0:00',
        plays: 0,
        likes: 0,
      };
      albumMap.set(track.album, album);
      albumOrder.push(track.album);
    }
    album.trackCount += 1;
    album.totalDurationSec += track.durationSec;
    album.plays += track.plays;
    album.likes += track.likes;
  }
  const albums = albumOrder.map((name) => {
    const album = albumMap.get(name)!;
    return { ...album, totalDuration: formatTotal(album.totalDurationSec) };
  });

  const leaderboardAll = profiles
    .filter((profile) => isPublicPlayer(profile))
    .filter(
      (profile) =>
        toNumber(profile.highest_score) > 0 ||
        toNumber(profile.xp) > 0 ||
        toNumber(profile.games_played) > 0,
    )
    .map((profile) => ({
      id: String(profile.id ?? ''),
      username: String(profile.username ?? ''),
      displayName: String(profile.display_name ?? profile.username ?? ''),
      avatarUrl: String(profile.avatar_url ?? ''),
      level: Math.max(1, toNumber(profile.level)),
      highestScore: toNumber(profile.highest_score),
      accuracy: Math.round(toNumber(profile.accuracy) * 10) / 10,
      xp: toNumber(profile.xp),
      gamesPlayed: toNumber(profile.games_played),
    }))
    .sort((a, b) => b.highestScore - a.highestScore || b.xp - a.xp || a.username.localeCompare(b.username));

  const leaderboard = leaderboardAll.slice(0, 8).map((entry, index) => ({ rank: index + 1, ...entry }));

  const totalPlays = tracks.reduce((sum, track) => sum + track.plays, 0);
  const totalLikes = tracks.reduce((sum, track) => sum + track.likes, 0);

  return NextResponse.json(
    {
      ok: true,
      degraded,
      updatedAt: now.toISOString(),
      season: {
        slug: season.slug,
        name: season.name,
        tagline: season.tagline,
        eventTitle: season.eventTitle,
        colors: season.colors,
      },
      stats: {
        tracks: tracks.length,
        albums: albums.length,
        totalPlays,
        totalLikes,
        officialLevels,
        communityLevels,
        activePlayers: leaderboardAll.length,
      },
      albums,
      tracks,
      leaderboard,
    },
    {
      headers: {
        'Cache-Control': 'public, s-maxage=60, stale-while-revalidate=300',
      },
    },
  );
}
