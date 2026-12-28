export type MuzicDirection = 'Easy' | 'Normal' | 'Hard' | 'Expert';

export interface MuzicTrack {
  id: string;
  name: string;
  artist: string;
  album: string;
  albumSlug: string;
  duration: string;
  durationSec: number;
  bpm: number;
  difficulty: MuzicDirection;
  stars: number;
  description: string;
  colorKey: string;
  hexColor: string;
  hexColor2: string;
  releaseDate: string;
  cover: string;
  plays: number;
  likes: number;
  bestScore: number | null;
  bestAccuracy: number | null;
  bestUser: string | null;
  bestDifficulty: string | null;
  officialLevels: number;
}

export interface MuzicAlbum {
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
}

export interface MuzicLeaderboardEntry {
  rank: number;
  id: string;
  username: string;
  displayName: string;
  avatarUrl: string;
  level: number;
  highestScore: number;
  accuracy: number;
  xp: number;
  gamesPlayed: number;
}

export interface MuzicmaniaOverview {
  ok: boolean;
  degraded: boolean;
  updatedAt: string;
  season: {
    slug: string;
    name: { en: string; es: string };
    tagline: { en: string; es: string };
    eventTitle: { en: string; es: string };
    colors: { primary: string; secondary: string; accent: string; background: string; gradient?: string; text?: string };
  };
  stats: {
    tracks: number;
    albums: number;
    totalPlays: number;
    totalLikes: number;
    officialLevels: number;
    communityLevels: number;
    activePlayers: number;
  };
  albums: MuzicAlbum[];
  tracks: MuzicTrack[];
  leaderboard: MuzicLeaderboardEntry[];
}
