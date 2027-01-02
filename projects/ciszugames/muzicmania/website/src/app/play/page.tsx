'use client';

import React, { useRef, useState, useEffect, useCallback, useMemo } from 'react';
import Link from 'next/link';
import { useQueryState } from 'nuqs';
import AfterGameAd from '@/components/ads/AfterGameAd';
import { BeatzIcon } from '@/components/icons/MuzicBrandIcons';
import { difficultyLabel, MUZIC_DIFFICULTIES } from '@/lib/muzicTerms';
import { COMPLEXITY_SPEEDS, clampChartSpeed, clampTrackSpeed, formatSpeedMultiplier } from '@/lib/levels/speed';
import { trackBanner, trackCover, trackDisc } from '@/utils/musicAssets';
import { motion, AnimatePresence } from 'framer-motion';
import { useGameEngine, GAME_CONFIG, getComboColor, getKpsColor, getMistakesColor, getAccuracyColor, getScoreGradient, GameNote } from '@/hooks/useGameEngine';
import { usePixiGameEngine } from '@/hooks/usePixiGameEngine';
import { usePhaserGameEngine } from '@/hooks/usePhaserGameEngine';
import { useAppStore } from '@/store/useAppStore';
import { getLevel, getChartSummary, CHART_COMPLEXITIES, LoadedLevel, type ChartComplexity } from '@/data/levels';
import { themeForPhase, themeForMode, PAUSE_THEME, OPTIONS_THEME } from '@/lib/stageThemes';
import { StageBackdrop, GradientLogo } from '@/components/play/StageBackdrop';
import { TRACKS_DATA, Track } from '@/data/tracks';
import { isArrowSkinOwned, ArrowSkinColorType } from '@/lib/arrowSkins';
import { FREE_PARTICLE_SKINS } from '@/lib/particleSkins';
import { defaultSkinLoadout, sanitizeLoadout, sanitizePalettes, type SkinLoadout, type SkinPalette } from '@/lib/skinPalettes';
import { getGrade, GradeRank } from '@/lib/grades';
import { ArrowSkinId, ChartNote, LevelConfig, LevelDifficulty, LevelEvent } from '@/types/level';
import MainLayout from '@/components/templates/MainLayout';
import AuthWarningModal from '@/components/shared/AuthWarningModal';
import MultiplayerLobby from '@/components/play/MultiplayerLobby';
import MultiplayerGameChat from '@/components/play/MultiplayerGameChat';
import LevelStudio, { type CustomLevelDetail, type CustomLevelSummary } from '@/components/play/LevelStudio';
import PlayPublicProfileModal, { type PublicProfileLookup } from '@/components/play/PlayPublicProfileModal';
import StageLoadingOverlay, { type StageLoadingInfo } from '@/components/play/StageLoadingOverlay';
import { dayLabel } from '@/lib/plural';
import RhythmorConfigModal from '@/components/play/editor/RhythmorConfigModal';
import StorePanel from '@/components/shop/StorePanel';
import InventorySection from '@/components/profile/InventorySection';
import { extractAccentColor } from '@/lib/colorUtils';
import { useNetworkStatus } from '@/hooks/useNetworkStatus';
import { Button } from '@/components/atoms/Button';
import { MusicVisualizer } from '@/components/atoms/MusicVisualizer';
import { VinylDisc } from '@/components/atoms/VinylDisc';
import { supabase } from '@/config/supabase';
import { CHANGELOG_DATA } from '@/data/changelog';
import { TAG_CONFIG as CHANGELOG_TAGS, I as CHANGELOG_I } from '@/config/changelogIcons';
import { usePageTitle } from '@/lib/usePageTitle';
import { useT } from '@/hooks/useT';
import { useSeason } from '@/components/season/SeasonProvider';
import { useSeasonT } from '@/lib/seasonI18n';
import SeasonHubPanel from '@/components/season/SeasonHubPanel';
import SeasonIsotipo from '@/components/brand/SeasonIsotipo';
import SeasonLogotype from '@/components/brand/SeasonLogotype';
import SeasonNewsModal, { isSeasonNewsPending, markSeasonNewsSeen } from '@/components/season/SeasonNewsModal';
import SeasonPassClient from '@/components/season/SeasonPassClient';
import EventsClient from '@/components/season/EventsClient';
import GameplayHud from '@/components/play/GameplayHud';
import { getSeasonEventLevel } from '@/data/seasonEvents';
import { SEASON_CONFIGS, getSeasonByEventKey, getSeasonForDate } from '@/lib/seasons';
import { getGuestId, getGuestName } from '@/lib/guest';
import { isTauri } from '@/lib/isTauri';
import { setLauncherVip } from '@/lib/launcherVip';
import { usePremiumAccess } from '@/lib/premium/client';
import { isTrustedImageUrl } from '@/lib/trustedImageHosts';
import { fetchEconomy, fetchSkinStyle } from '@/lib/economy/client';
import { requestEconomyRefresh, useMissionSummary, useStreak, useWalletBalance } from '@/lib/economy/useEconomy';
import { announceItemsGranted } from '@/lib/economy/itemGrantEvents';
import { PROFILE_COSMETIC_EVENT, readCachedProfileCosmetics, type ProfileCosmeticPatch } from '@/lib/profileCosmeticSync';
import NotificationBell from '@/components/layout/NotificationBell';
import { BeatzCounter } from '@/components/economy/BeatzCounter';
import { SeasonCurrencyCounter } from '@/components/season/SeasonUi';
import { MissionsModal } from '@/components/economy/MissionsPanel';
import AchievementsModal from '@/components/profile/AchievementsModal';
import LevelMiniPlayer from '@/components/play/LevelMiniPlayer';
import AlbumSelectorModal from '@/components/play/AlbumSelectorModal';
import AlbumDetailPanel from '@/components/play/AlbumDetailPanel';
import AlbumInfoModal from '@/components/play/AlbumInfoModal';
import RankedResultModal, { type RankedUiResult } from '@/components/ranked/RankedResultModal';
import RankedProgressModal from '@/components/ranked/RankedProgressModal';
import ThreeDotMenu, { type MenuAction } from '@/components/play/ThreeDotMenu';
import ReportModal, { type ReportTargetType } from '@/components/play/ReportModal';
import ShareModal, { type ShareTarget } from '@/components/share/ShareModal';
import {
  albumEntryKey,
  albumSanityStatus,
  albumStats,
  buildAlbumEntries,
  buildAlbumQueue,
  checkUnlockInstruction,
  checkUnlockRequirements,
  combineUnlockChecks,
  loadAlbumConfig,
  sanitizeAlbumConfig,
  type AlbumEntry,
  type AlbumGauntletConfig,
  type AlbumQueueItem,
  type AlbumTrack,
  type UnlockCheck,
  type UnlockContext,
} from '@/lib/albums/albumMode';
import { preloadLevelAssets } from '@/lib/play/preload';
import { formatForMode } from '@/lib/ranked/rankedSystem';
import { loadPreferences, updatePreferences, isLangAvailable, reloadAfterPrefChange } from '@/lib/preferences';
import { useToast, useActivityGuard, useDebugMode, Icon, LANGUAGE_OPTIONS, PresenceBadge, ProfileAvatar, ProfileFrame, ProfileName, SettingsDashboard, isLauncherRuntime, isInternalMuzicmaniaUrl, getMobileAppRuntime, openInAppBrowser } from '@ciszu/ui';

const DIFFICULTY_LABEL: Record<string, string> = {
  Easy: 'Fácil',
  Normal: 'Normal',
  Hard: 'Difícil',
  Convert: 'Muy difícil',
  Expert: 'Experto',
  Unclassified: 'Sin clasificar',
};

const COMPLEXITY_META: Record<string, { color: string; icon: string }> = {
  easy: { color: '#34d399', icon: 'sparkles' },
  normal: { color: '#38bdf8', icon: 'target' },
  hard: { color: '#f97316', icon: 'flame' },
  expert: { color: '#f43f5e', icon: 'star' },
};

// --- Icons Library ---
const I = {
  play: <svg viewBox="0 0 24 24" className="w-full h-full" fill="currentColor"><polygon points="5 3 19 12 5 21 5 3"/></svg>,
  missions: <svg viewBox="0 0 24 24" className="w-full h-full" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="9"/><path d="m8.5 12 2.4 2.4 4.6-5"/></svg>,
  zap: <svg viewBox="0 0 24 24" className="w-full h-full" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><path d="M13 2 3 14h9l-1 8 10-12h-9l1-8z"/></svg>,
  refresh: <svg viewBox="0 0 24 24" className="w-full h-full" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><path d="M23 4v6h-6"/><path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"/></svg>,
  stop: <svg viewBox="0 0 24 24" className="w-full h-full" fill="currentColor"><rect x="6" y="6" width="12" height="12" rx="2"/></svg>,
  info: <svg viewBox="0 0 24 24" className="w-full h-full" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/></svg>,
  trophy: <svg viewBox="0 0 24 24" className="w-full h-full" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6"/><path d="M18 9h1.5a2.5 2.5 0 0 0 0-5H18"/><path d="M4 22h16"/><path d="M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22"/><path d="M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22"/><path d="M18 2H6v7a6 6 0 0 0 12 0V2z"/></svg>,
  stats: <svg viewBox="0 0 24 24" className="w-full h-full" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><line x1="18" y1="20" x2="18" y2="10"/><line x1="12" y1="20" x2="12" y2="4"/><line x1="6" y1="20" x2="6" y2="14"/></svg>,
  star: <svg viewBox="0 0 24 24" className="w-full h-full" fill="currentColor"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>,
  pause: <svg viewBox="0 0 24 24" className="w-full h-full" fill="currentColor"><rect x="6" y="4" width="4" height="16"/><rect x="14" y="4" width="4" height="16"/></svg>,
  maximize: <svg viewBox="0 0 24 24" className="w-full h-full" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><path d="M8 3H5a2 2 0 0 0-2 2v3m18 0V5a2 2 0 0 0-2-2h-3m0 18h3a2 2 0 0 0 2-2v-3M3 16v3a2 2 0 0 0 2 2h3"/></svg>,
  album: <svg viewBox="0 0 24 24" className="w-full h-full" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="3" width="18" height="18" rx="2"/><path d="M12 8v8"/><path d="M8 12h8"/></svg>,
  settings: <svg viewBox="0 0 24 24" className="w-full h-full" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>,
  volume: <svg viewBox="0 0 24 24" className="w-full h-full" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14"/></svg>,
  x: <svg viewBox="0 0 24 24" className="w-full h-full" fill="currentColor"><path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"/></svg>,
  music: <svg viewBox="0 0 24 24" className="w-full h-full" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/></svg>,
  flame: <svg viewBox="0 0 24 24" className="w-full h-full" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.5 4 6.5 2 2 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.153.433-2.294 1-3a2.5 2.5 0 0 0 2.5 2.5z"/></svg>,
  disc: <svg viewBox="0 0 24 24" className="w-full h-full" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="3"/></svg>,
  terminal: <svg viewBox="0 0 24 24" className="w-full h-full" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><polyline points="4 17 10 11 4 5"/><line x1="12" y1="19" x2="20" y2="19"/></svg>,
  cpu: <svg viewBox="0 0 24 24" className="w-full h-full" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><rect x="4" y="4" width="16" height="16" rx="2"/><rect x="9" y="9" width="6" height="6"/><path d="M15 2v2"/><path d="M15 20v2"/><path d="M2 15h2"/><path d="M2 9h2"/><path d="M20 15h2"/><path d="M20 9h2"/><path d="M9 2v2"/><path d="M9 20v2"/></svg>,
  gamepad: <svg viewBox="0 0 24 24" className="w-full h-full" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><line x1="6" y1="12" x2="10" y2="12"/><line x1="8" y1="10" x2="8" y2="14"/><line x1="15" y1="13" x2="15.01" y2="13"/><line x1="18" y1="11" x2="18.01" y2="11"/><rect x="2" y="6" width="20" height="12" rx="2"/></svg>,
  search: <svg viewBox="0 0 24 24" className="w-full h-full" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>,
  filter: <svg viewBox="0 0 24 24" className="w-full h-full" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3"/></svg>,
  heart: <svg viewBox="0 0 24 24" className="w-full h-full" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/></svg>,
  store: <svg viewBox="0 0 24 24" className="w-full h-full" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><path d="M6 2L3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z"/><line x1="3" y1="6" x2="21" y2="6"/><path d="M16 10a4 4 0 0 1-8 0"/></svg>,
  chevronUp: <svg viewBox="0 0 24 24" className="w-full h-full" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><polyline points="18 15 12 9 6 15"/></svg>,
   chevronDown: <svg viewBox="0 0 24 24" className="w-full h-full" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><polyline points="6 9 12 15 18 9"/></svg>,
   chevronRight: <svg viewBox="0 0 24 24" className="w-full h-full" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><polyline points="9 18 15 12 9 6"/></svg>,
  history: <svg viewBox="0 0 24 24" className="w-full h-full" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/><path d="M12 7v5l4 2"/></svg>,
  sun: <svg viewBox="0 0 24 24" className="w-full h-full" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="5"/><line x1="12" y1="1" x2="12" y2="3"/><line x1="12" y1="21" x2="12" y2="23"/><line x1="4.22" y1="4.22" x2="5.64" y2="5.64"/><line x1="18.36" y1="18.36" x2="19.78" y2="19.78"/><line x1="1" y1="12" x2="3" y2="12"/><line x1="21" y1="12" x2="23" y2="12"/><line x1="4.22" y1="19.78" x2="5.64" y2="18.36"/><line x1="18.36" y1="5.64" x2="19.78" y2="4.22"/></svg>,
  calendar: <svg viewBox="0 0 24 24" className="w-full h-full" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="4" width="18" height="18" rx="2" ry="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>,
  keyboard: <svg viewBox="0 0 24 24" className="w-full h-full" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><rect x="2" y="4" width="20" height="16" rx="2" ry="2"/><line x1="6" y1="8" x2="6" y2="8"/><line x1="10" y1="8" x2="10" y2="8"/><line x1="14" y1="8" x2="14" y2="8"/><line x1="18" y1="8" x2="18" y2="8"/><line x1="6" y1="12" x2="6" y2="12"/><line x1="10" y1="12" x2="10" y2="12"/><line x1="14" y1="12" x2="14" y2="12"/><line x1="18" y1="12" x2="18" y2="12"/><line x1="7" y1="16" x2="17" y2="16"/></svg>,
  target: <svg viewBox="0 0 24 24" className="w-full h-full" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="6"/><circle cx="12" cy="12" r="2"/></svg>,
  fileText: <svg viewBox="0 0 24 24" className="w-full h-full" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10"/><path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>,
  arrowRight: <svg viewBox="0 0 24 24" className="w-full h-full" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><line x1="5" y1="12" x2="19" y2="12"/><polyline points="12 5 19 12 12 19"/></svg>,
  help: <svg viewBox="0 0 24 24" className="w-full h-full" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10"/><path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>,
  discord: <svg viewBox="0 0 24 24" className="w-full h-full" fill="currentColor"><path d="M20.317 4.37a19.791 19.791 0 0 0-4.885-1.515.074.074 0 0 0-.079.037c-.21.375-.444.864-.608 1.25a18.27 18.27 0 0 0-5.487 0 11.721 11.721 0 0 0-.617-1.25.077.077 0 0 0-.079-.037 19.736 19.736 0 0 0-4.885 1.515.069.069 0 0 0-.032.027C.533 9.048-.32 13.58.099 18.057a.082.082 0 0 0 .031.057 19.9 19.9 0 0 0 5.993 3.03.078.078 0 0 0 .084-.028 14.09 14.09 0 0 0 1.226-1.994.076.076 0 0 0-.041-.106 13.107 13.107 0 0 1-1.872-.892.077.077 0 0 1-.008-.128 10.23 10.23 0 0 0 .372-.292.074.074 0 0 1 .077-.01c3.928 1.793 8.18 1.793 12.062 0a.074.074 0 0 1 .078.01c.12.098.246.198.373.292a.077.077 0 0 1-.006.127 12.299 12.299 0 0 1-1.873.892.077.077 0 0 0-.041.107c.36.698.772 1.362 1.225 1.993a.076.076 0 0 0 .084.028 19.839 19.839 0 0 0 6.002-3.03.077.077 0 0 0 .032-.054c.5-5.177-.838-9.674-3.549-13.66a.061.061 0 0 0-.031-.03z"/></svg>,
  instagram: <svg viewBox="0 0 24 24" className="w-full h-full" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><rect x="2" y="2" width="20" height="20" rx="5" ry="5"/><path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z"/><line x1="17.5" y1="6.5" x2="17.51" y2="6.5"/></svg>,
  whatsapp: <svg viewBox="0 0 24 24" className="w-full h-full" fill="currentColor"><path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z"/></svg>,
  tiktok: <svg viewBox="0 0 24 24" className="w-full h-full" fill="currentColor"><path d="M12.525.02c1.31-.02 2.61-.01 3.91-.02.08 1.53.63 3.09 1.75 4.17 1.12 1.11 2.7 1.62 4.24 1.79v4.03c-1.44-.05-2.89-.35-4.2-.97-.57-.26-1.1-.59-1.62-.93-.01 2.92.01 5.84-.02 8.75-.08 1.4-.54 2.79-1.35 3.94-1.31 1.92-3.58 3.17-5.91 3.21-1.43.08-2.86-.31-4.08-1.03-2.02-1.19-3.44-3.37-3.65-5.71-.02-.5-.03-1-.01-1.49.18-1.9 1.12-3.72 2.58-4.96 1.66-1.44 3.98-2.13 6.15-1.72.02 1.48-.04 2.96-.04 4.44-.99-.32-2.15-.23-3.02.37-.63.41-1.11 1.04-1.36 1.75-.21.51-.15 1.07-.14 1.61.24 1.64 1.82 2.89 3.5 2.53 1.53-.3 2.7-1.67 2.68-3.23.03-4.32.01-8.64.02-12.96z"/></svg>,
  youtube: <svg viewBox="0 0 24 24" className="w-full h-full" fill="currentColor"><path d="M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z"/></svg>,
  arrowLeft: <svg viewBox="0 0 24 24" className="w-full h-full" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><line x1="19" y1="12" x2="5" y2="12"/><polyline points="12 19 5 12 12 5"/></svg>,
  user: <svg viewBox="0 0 24 24" className="w-full h-full" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>,
  menu: <svg viewBox="0 0 24 24" className="w-full h-full" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><line x1="3" y1="6" x2="21" y2="6"/><line x1="3" y1="12" x2="21" y2="12"/><line x1="3" y1="18" x2="21" y2="18"/></svg>,
  clock: <svg viewBox="0 0 24 24" className="w-full h-full" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>,
  eye: <svg viewBox="0 0 24 24" className="w-full h-full" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>,
  circleX: <svg viewBox="0 0 24 24" className="w-full h-full" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10"/><line x1="15" y1="9" x2="9" y2="15"/><line x1="9" y1="9" x2="15" y2="15"/></svg>,
  sort: <svg viewBox="0 0 24 24" className="w-full h-full" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><path d="M11 5h10"/><path d="M11 9h7"/><path d="M11 13h4"/><path d="M3 17l3 3 3-3"/><path d="M6 14v6"/></svg>,
  about: <svg viewBox="0 0 24 24" className="w-full h-full" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/></svg>,
   verified: <svg viewBox="0 0 24 24" className="w-full h-full" fill="currentColor"><path d="M12 1L3 5v6c0 5.55 3.84 10.74 9 12 5.16-1.26 9-6.45 9-12V5l-9-4zm-2 16l-4-4 1.41-1.41L10 14.17l6.59-6.59L18 9l-8 8z"/></svg>,
   news: <svg viewBox="0 0 24 24" className="w-full h-full" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><path d="M4 22h16a2 2 0 0 0 2-2V4a2 2 0 0 0-2-2H8a2 2 0 0 0-2 2v16a2 2 0 0 1-2 2Zm0 0a2 2 0 0 1-2-2v-9h4"/><path d="M10 6h8v4h-8V6ZM18 14h-8M15 18h-5"/></svg>,
   ticket: <svg viewBox="0 0 24 24" className="w-full h-full" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><path d="M3 9a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v1.5a2.5 2.5 0 0 0 0 5V17a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-1.5a2.5 2.5 0 0 0 0-5V9z"/><path d="M13 7v10" strokeDasharray="2 3"/></svg>,
   premium: <svg viewBox="0 0 24 24" className="w-full h-full" fill="currentColor"><path d="M3 18h18l1-11-5.5 4L12 4 7.5 11 2 7l1 11Zm0 2h18v2H3v-2Z"/></svg>,
   close: <svg viewBox="0 0 24 24" className="w-full h-full" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>,
    upload: <svg viewBox="0 0 24 24" className="w-full h-full" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/></svg>,
    lock: <svg viewBox="0 0 24 24" className="w-full h-full" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="11" width="18" height="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>,
   headphones: <svg viewBox="0 0 24 24" className="w-full h-full" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><path d="M3 18v-6a9 9 0 0 1 18 0v6"/><path d="M21 19a2 2 0 0 1-2 2h-1a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2h3zM3 19a2 2 0 0 0 2 2h1a2 2 0 0 0 2-2v-3a2 2 0 0 0-2-2H3z"/></svg>,
   radio: <svg viewBox="0 0 24 24" className="w-full h-full" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="2"/><path d="M16.24 7.76a6 6 0 0 1 0 8.49m-8.48-.01a6 6 0 0 1 0-8.49m11.31-2.82a10 10 0 0 1 0 14.14m-14.14 0a10 10 0 0 1 0-14.14"/></svg>,
   circle: <svg viewBox="0 0 24 24" className="w-full h-full" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10"/></svg>,
   eyeOff: <svg viewBox="0 0 24 24" className="w-full h-full" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"/><line x1="1" y1="1" x2="23" y2="23"/></svg>,
   minimize: <svg viewBox="0 0 24 24" className="w-full h-full" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><path d="M8 3v3a2 2 0 0 1-2 2H3m18 0h-3a2 2 0 0 1-2-2V3m0 18v-3a2 2 0 0 1 2-2h3M3 16h3a2 2 0 0 1 2 2v3"/></svg>,
   sliders: <svg viewBox="0 0 24 24" className="w-full h-full" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><line x1="4" y1="21" x2="4" y2="14"/><line x1="4" y1="10" x2="4" y2="3"/><line x1="12" y1="21" x2="12" y2="12"/><line x1="12" y1="8" x2="12" y2="3"/><line x1="20" y1="21" x2="20" y2="16"/><line x1="20" y1="12" x2="20" y2="3"/><line x1="1" y1="14" x2="7" y2="14"/><line x1="9" y1="8" x2="15" y2="8"/><line x1="17" y1="16" x2="23" y2="16"/></svg>,
   monitor: <svg viewBox="0 0 24 24" className="w-full h-full" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><rect x="2" y="3" width="20" height="14" rx="2" ry="2"/><line x1="8" y1="21" x2="16" y2="21"/><line x1="12" y1="17" x2="12" y2="21"/></svg>,
   contrast: <svg viewBox="0 0 24 24" className="w-full h-full" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10"/><path d="M12 2a10 10 0 0 1 0 20V2z"/></svg>,
   moon: <svg viewBox="0 0 24 24" className="w-full h-full" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>,
   smartphone: <svg viewBox="0 0 24 24" className="w-full h-full" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><rect x="5" y="2" width="14" height="20" rx="2" ry="2"/><line x1="12" y1="18" x2="12.01" y2="18"/></svg>,
   sparkles: <svg viewBox="0 0 24 24" className="w-full h-full" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><path d="M12 2l1.5 4.5L18 8l-4.5 1.5L12 14l-1.5-4.5L6 8l4.5-1.5L12 2z"/><path d="M18 14l1.5 2.5L22 18l-2.5 1.5L18 22l-1.5-2.5L14 18l2.5-1.5L18 14z"/><path d="M6 14l-1.5 2.5L2 18l2.5 1.5L6 22l1.5-2.5L10 18l-2.5-1.5L6 14z"/></svg>,
   palette: <svg viewBox="0 0 24 24" className="w-full h-full" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><circle cx="13.5" cy="6.5" r="0.5" fill="currentColor"/><circle cx="17.5" cy="10.5" r="0.5" fill="currentColor"/><circle cx="8.5" cy="7.5" r="0.5" fill="currentColor"/><circle cx="6.5" cy="12.5" r="0.5" fill="currentColor"/><path d="M12 2C6.5 2 2 6.5 2 12s4.5 10 10 10c.93 0 1.5-.5 1.5-1.5 0-.4-.15-.75-.4-1.02-.25-.27-.4-.62-.4-1.02 0-.93.62-1.5 1.5-1.5H17c3.31 0 6-2.69 6-6 0-5.5-4.5-10-11-10z"/></svg>,
    accessibility: <svg viewBox="0 0 24 24" className="w-full h-full" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="4" r="2"/><path d="M21 10h-4l-2 12-3-6-3 6-2-12H3"/></svg>,
   check: <svg viewBox="0 0 24 24" className="w-full h-full" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12"/></svg>,
   book: <svg viewBox="0 0 24 24" className="w-full h-full" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/></svg>,
   customize: <svg viewBox="0 0 24 24" className="w-full h-full" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/><line x1="12" y1="8" x2="12" y2="16"/><line x1="8" y1="12" x2="16" y2="12"/></svg>,
   starOutline: <svg viewBox="0 0 24 24" className="w-full h-full" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>,
    backpack: <svg viewBox="0 0 24 24" className="w-full h-full" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><path d="M4 11a3 3 0 0 1 3-3h10a3 3 0 0 1 3 3v8a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-8z"/><path d="M7 8V6a2 2 0 0 1 2-2h6a2 2 0 0 1 2 2v2"/><path d="M8 14h8"/><path d="M8 17h4"/></svg>,
   globe: <svg viewBox="0 0 24 24" className="w-full h-full" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10"/><ellipse cx="12" cy="12" rx="4" ry="10"/><path d="M2 12h20"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/></svg>,
   forum: <svg viewBox="0 0 24 24" className="w-full h-full" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>,
   contact: <svg viewBox="0 0 24 24" className="w-full h-full" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"/><polyline points="22,6 12,13 2,6"/></svg>,
   mic: <svg viewBox="0 0 24 24" className="w-full h-full" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z"/><path d="M19 10v2a7 7 0 0 1-14 0v-2"/><line x1="12" y1="19" x2="12" y2="23"/><line x1="8" y1="23" x2="16" y2="23"/></svg>,
   toggleLeft: <svg viewBox="0 0 24 24" className="w-full h-full" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><rect x="1" y="5" width="22" height="14" rx="7"/><circle cx="8" cy="12" r="3"/></svg>,
   toggleRight: <svg viewBox="0 0 24 24" className="w-full h-full" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><rect x="1" y="5" width="22" height="14" rx="7"/><circle cx="16" cy="12" r="3"/></svg>,
   activity: <svg viewBox="0 0 24 24" className="w-full h-full" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><polyline points="22 12 18 12 15 21 9 3 6 12 2 12"/></svg>,
   layers: <svg viewBox="0 0 24 24" className="w-full h-full" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><polygon points="12 2 2 7 12 12 22 7 12 2"/><polyline points="2 17 12 22 22 17"/><polyline points="2 12 12 17 22 12"/></svg>,
   grid: <svg viewBox="0 0 24 24" className="w-full h-full" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="14" y="14" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/></svg>,
   wifi: <svg viewBox="0 0 24 24" className="w-full h-full" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><path d="M5 12.55a11 11 0 0 1 14.08 0"/><path d="M1.42 9a16 16 0 0 1 21.16 0"/><path d="M8.53 16.11a6 6 0 0 1 6.95 0"/><circle cx="12" cy="20" r="1"/></svg>,
   monitorSpeaker: <svg viewBox="0 0 24 24" className="w-full h-full" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><rect x="2" y="3" width="20" height="14" rx="2"/><path d="M8 21h8"/><path d="M12 17v4"/><path d="M17 10l-3 3-3-3"/></svg>,
   bug: <svg viewBox="0 0 24 24" className="w-full h-full" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><rect x="8" y="2" width="8" height="4" rx="1"/><path d="M4 8h16"/><path d="M4 12h16"/><path d="M6 8v8a2 2 0 0 0 2 2h8a2 2 0 0 0 2-2V8"/><path d="M8 16v2"/><path d="M16 16v2"/></svg>,
   fingerprint: <svg viewBox="0 0 24 24" className="w-full h-full" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><path d="M12 10a2 2 0 0 0-2 2c0 1.02-.1 2.51-.26 4"/><path d="M14 13.12c0 2.38 0 6.38-1 8.88"/><path d="M17.29 21.02c.12-.6.43-2.3.5-3.02"/><path d="M2 12a10 10 0 0 1 18-6"/><path d="M2 16h.01"/><path d="M21.8 16c.2-2 .13-4.07-.43-6"/></svg>,
   disc3: <svg viewBox="0 0 24 24" className="w-full h-full" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="2" fill="currentColor"/><path d="M12 8a4 4 0 0 0-4 4"/><path d="M12 4a8 8 0 0 0-8 8"/></svg>,
   gauge: <svg viewBox="0 0 24 24" className="w-full h-full" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><path d="M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33"/><path d="M18.2 9.2l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06"/><path d="M4.6 19.4l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06"/><path d="M6.2 9.2l-.06-.06a2 2 0 0 0-2.83 2.83l.06.06"/><path d="M12 2v4"/><path d="M2 12h4"/><path d="M18 12h4"/><path d="M12 18v4"/></svg>,
    refreshCw: <svg viewBox="0 0 24 24" className="w-full h-full" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><polyline points="23 4 23 10 17 10"/><polyline points="1 20 1 14 7 14"/><path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15"/></svg>,
   trash: <svg viewBox="0 0 24 24" className="w-full h-full" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/><line x1="10" y1="11" x2="10" y2="17"/><line x1="14" y1="11" x2="14" y2="17"/></svg>,
   shield: <svg viewBox="0 0 24 24" className="w-full h-full" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>,
   sad: <svg viewBox="0 0 24 24" className="w-full h-full" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10"/><path d="M8 16c1-1.5 2.4-2 4-2s3 .5 4 2"/><line x1="9" y1="9" x2="9.01" y2="9"/><line x1="15" y1="9" x2="15.01" y2="9"/></svg>,
   swords: <svg viewBox="0 0 24 24" className="w-full h-full" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><polyline points="14.5 17.5 3 6 3 3 6 3 17.5 14.5"/><line x1="13" y1="19" x2="19" y2="13"/><line x1="16" y1="16" x2="20" y2="20"/><line x1="19" y1="21" x2="21" y2="19"/><polyline points="14.5 6.5 18 3 21 3 21 6 17.5 9.5"/><line x1="5" y1="14" x2="9" y2="18"/><line x1="7" y1="17" x2="4" y2="20"/><line x1="3" y1="19" x2="5" y2="21"/></svg>,
};

type GraphicsPresetId = 'very_low' | 'low' | 'medium' | 'high' | 'ultra';

const PHONE_UA_PATTERN = /Mobi|Android|iPhone|iPad|iPod/i;

function detectPhoneGraphicsRuntime(): boolean {
  if (typeof window === 'undefined') return false;
  const ua = navigator.userAgent || '';
  if (PHONE_UA_PATTERN.test(ua)) return true;
  try {
    return window.matchMedia('(pointer: coarse)').matches && window.innerWidth <= 1024 && (navigator.maxTouchPoints || 0) > 0;
  } catch {
    return false;
  }
}

const GRAPHICS_PRESETS: Record<GraphicsPresetId, {
  glow: boolean; bg: boolean; floating: boolean; blur: boolean; vignette: boolean;
  gradients: boolean; flashes: boolean; animations: boolean; pulse: boolean; particles: boolean; fx: boolean;
}> = {
  very_low: { glow: false, bg: false, floating: false, blur: false, vignette: false, gradients: false, flashes: false, animations: false, pulse: false, particles: false, fx: false },
  low: { glow: false, bg: false, floating: false, blur: false, vignette: false, gradients: true, flashes: false, animations: true, pulse: false, particles: true, fx: false },
  medium: { glow: true, bg: true, floating: true, blur: true, vignette: true, gradients: true, flashes: true, animations: true, pulse: true, particles: true, fx: true },
  high: { glow: true, bg: true, floating: true, blur: true, vignette: true, gradients: true, flashes: true, animations: true, pulse: true, particles: true, fx: true },
  ultra: { glow: true, bg: true, floating: true, blur: true, vignette: true, gradients: true, flashes: true, animations: true, pulse: true, particles: true, fx: true },
};

function storedGraphicsFlag(key: string, fallback: boolean): boolean {
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    if (raw === 'true') return true;
    if (raw === 'false') return false;
    return fallback;
  } catch {
    return fallback;
  }
}

type PlayPhase = 'loading' | 'welcome' | 'disclaimer' | 'intro' | 'hub' | 'local' | 'solo' | 'multijugador' | 'crear' | 'tienda' | 'eventos' | 'historia' | 'config' | 'inventario' | 'game' | 'results' | 'gameover';

type StageLoaderCopy = {
  title: string;
  subtitle: string;
  accent: string;
  variant: StageLoadingInfo['variant'];
};

const STAGE_LOADER_COPY: Partial<Record<PlayPhase, StageLoaderCopy>> = {
  hub: { title: 'Volviendo al hub', subtitle: 'Cargando selección de modos…', accent: '#22d3ee', variant: 'stage' },
  local: { title: 'Modo Local', subtitle: 'Preparando Solo y Versus 1v1…', accent: '#22d3ee', variant: 'mode' },
  solo: { title: 'Modo Solo', subtitle: 'Cargando pistas y niveles…', accent: '#38bdf8', variant: 'mode' },
  multijugador: { title: 'Multijugador', subtitle: 'Conectando con salas online…', accent: '#ff33cc', variant: 'mode' },
  crear: { title: 'RHYTHMOR', subtitle: 'Cargando biblioteca de Melodevyls…', accent: '#34d399', variant: 'mode' },
  tienda: { title: 'Twangies', subtitle: 'Abriendo tienda de cosméticos…', accent: '#fbbf24', variant: 'stage' },
  eventos: { title: 'Eventos', subtitle: 'Cargando temporada y eventos…', accent: '#fb923c', variant: 'stage' },
  historia: { title: 'Historia', subtitle: 'Cargando modo historia…', accent: '#a855f7', variant: 'stage' },
  config: { title: 'Configuración', subtitle: 'Preparando opciones del juego…', accent: '#22d3ee', variant: 'stage' },
  inventario: { title: 'Inventario', subtitle: 'Abriendo tus cosméticos…', accent: '#facc15', variant: 'stage' },
  game: { title: 'Iniciando partida', subtitle: 'Preparando chart y audio…', accent: '#ff33cc', variant: 'game' },
  results: { title: 'Resultados', subtitle: 'Calculando puntuación y recompensas…', accent: '#22d3ee', variant: 'results' },
  gameover: { title: 'Fin de la partida', subtitle: 'Guardando progreso…', accent: '#f87171', variant: 'results' },
};

interface LocalDuelAttempt {
  score: number;
  accuracy: number;
  maxCombo: number;
  grade: string;
}

interface AlbumRunState {
  album: AlbumEntry;
  config: AlbumGauntletConfig;
  queue: AlbumQueueItem[];
  position: number;
  results: Array<{ trackId: string; title: string; score: number; accuracy: number; grade: string; failed: boolean }>;
  sane: boolean;
  startedAt: number;
  completedNotified?: boolean;
}

interface LocalDuelState {
  track: Track;
  turn: 1 | 2;
  p1: LocalDuelAttempt | null;
  p2: LocalDuelAttempt | null;
  finished: boolean;
}

/**
 * Acciones del launcher desde el webview del juego. El script inyectado por
 * Tauri expone __muzicLauncherAction y escribe la acción en el hash; el
 * watcher del launcher la ejecuta sin navegar (evita páginas de error HTTP).
 */
function sendLauncherAction(kind: string, arg?: string): boolean {
  if (typeof window === 'undefined') return false;
  const bridge = (window as unknown as {
    __muzicLauncherAction?: (actionKind: string, actionArg?: string) => boolean;
  }).__muzicLauncherAction;
  if (typeof bridge !== 'function') return false;
  try {
    return bridge(kind, arg) === true;
  } catch {
    return false;
  }
}

type InventoryRow = {
  item_id?: string | null;
  equipped_slot?: string | null;
  shop_items?: { category?: string | null; asset_key?: string | null } | null;
};

const formatTime = (time: number) => {
  const m = Math.floor(time / 60);
  const s = Math.floor(time % 60);
  return `${m}:${s.toString().padStart(2, '0')}`;
};

async function fetchProfileLookup(params: { userId?: string; q?: string }): Promise<PublicProfileLookup | null> {
  try {
    const search = new URLSearchParams();
    if (params.userId) search.set('userId', params.userId);
    else if (params.q) search.set('q', params.q);
    else return null;
    const response = await fetch(`/api/profile/lookup?${search.toString()}`, { cache: 'no-store' });
    if (!response.ok) return null;
    const data = (await response.json().catch(() => null)) as { profile?: PublicProfileLookup | null } | null;
    return data?.profile ?? null;
  } catch {
    return null;
  }
}

function PersonNameButton({
  name,
  verified,
  onClick,
  colorClass = 'text-white',
}: {
  name: string;
  verified?: boolean;
  onClick: () => void;
  colorClass?: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      title={`Ver perfil de ${name}`}
      className={`inline-flex min-w-0 max-w-full cursor-pointer items-center gap-0.5 rounded-sm font-bold underline decoration-dotted underline-offset-2 transition hover:brightness-125 hover:decoration-solid ${colorClass}`}
    >
      <span className="truncate">{name}</span>
      {verified && (
        <svg viewBox="0 0 24 24" className="h-2.5 w-2.5 shrink-0 text-blue-400" fill="currentColor" aria-label="Cuenta verificada">
          <path d="M12 1L3 5v6c0 5.55 3.84 10.74 9 12 5.16-1.26 9-6.45 9-12V5l-9-4zm-2 16l-4-4 1.41-1.41L10 14.17l6.59-6.59L18 9l-8 8z" />
        </svg>
      )}
    </button>
  );
}

function speedForTrack(track: Track, complexity: ChartComplexity): number {
  const speeds = (track as Track & { speeds?: Partial<Record<ChartComplexity, number>> }).speeds;
  return clampChartSpeed(speeds?.[complexity], COMPLEXITY_SPEEDS[complexity] ?? 1);
}

function PlayPageContent() {
  const [trackParam] = useQueryState('track');
  const [levelParam] = useQueryState('level');
  const [studioParam] = useQueryState('studio');
  const [eventParam] = useQueryState('event');
  const [albumParam] = useQueryState('album');
  const initialTrackParam = trackParam;
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const pixiContainerRef = useRef<HTMLDivElement | null>(null);
  const phaserContainerRef = useRef<HTMLDivElement | null>(null);
  const gameContainerRef = useRef<HTMLDivElement | null>(null);
  const filtersRef = useRef<HTMLDivElement | null>(null);
  const difficultyRef = useRef<HTMLDivElement | null>(null);
  const originRef = useRef<HTMLDivElement | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);
  const albumsRef = useRef<HTMLDivElement | null>(null);
  const loadingTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const countdownIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const gameFinishedTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const gameActiveRef = useRef(false);
  const scoreSessionPromiseRef = useRef<Promise<string | null> | null>(null);
  const skipSaveRef = useRef(false);
  const officialOverridesRef = useRef<Record<string, LoadedLevel>>({});
  const multiplayerRoomRef = useRef<string | null>(null);
  const onlineResultRoomRef = useRef<string | null>(null);
  const handleGameFinishedRef = useRef<() => void>(() => {});
  const activeEventKeyRef = useRef<string | null>(null);
  const eventStartedForRef = useRef<string | null>(null);
  const playtestTrackIdRef = useRef<string | null>(null);
  const playtestRestartRef = useRef<{ track: Track; level: LoadedLevel } | null>(null);
  const localDuelRef = useRef<LocalDuelState | null>(null);
  const returnPhaseRef = useRef<'solo' | 'local'>('solo');
  const levelStartedForRef = useRef<string | null>(null);
  const newsAutoOpenedRef = useRef(false);
  const titleTrack = TRACKS_DATA.find((track) => track.id === 'prism_overture') ?? TRACKS_DATA[3]; // Prism Overture - tema principal del menú
  const [hubHoveredMode, setHubHoveredMode] = useState<string | null>(null);
  const [hubError, setHubError] = useState<{title:string,desc:string} | null>(null);
  const [hubSidebarView, setHubSidebarView] = useState<'main' | 'lang'>('main');
  const [multiplayerChatRoom, setMultiplayerChatRoom] = useState<string | null>(null);
  const [showRightPanel, setShowRightPanel] = useState(false);
  const [hubSelectedOption, setHubSelectedOption] = useState<string | null>(null);
  const [phase, setPhase] = useState<PlayPhase>('welcome');
  const [isMounted, setIsMounted] = useState(false);
  const [isBooting, setIsBooting] = useState(true);
  const [bootProgress, setBootProgress] = useState(0);
  const [stageLoader, setStageLoader] = useState<StageLoadingInfo | null>(null);
  const stageLoaderIdRef = useRef(0);
  const stageLoaderTimerRef = useRef<number | null>(null);
  const previousPhaseRef = useRef<PlayPhase | null>(null);
  const pendingStageMetaRef = useRef<Partial<StageLoaderCopy> | null>(null);

  const triggerStageLoader = useCallback((copy: Partial<StageLoaderCopy> & { title: string }, duration = 720) => {
    const id = ++stageLoaderIdRef.current;
    if (stageLoaderTimerRef.current) {
      window.clearTimeout(stageLoaderTimerRef.current);
      stageLoaderTimerRef.current = null;
    }
    setStageLoader({
      id,
      title: copy.title,
      subtitle: copy.subtitle || '',
      accent: copy.accent || '#22d3ee',
      variant: copy.variant || 'stage',
    });
    stageLoaderTimerRef.current = window.setTimeout(() => {
      setStageLoader((current) => (current?.id === id ? null : current));
      stageLoaderTimerRef.current = null;
    }, duration);
  }, []);

  const withStageLoader = useCallback(async <T,>(
    title: string,
    subtitle: string,
    task: () => Promise<T>,
    accent = '#22d3ee',
    variant: StageLoadingInfo['variant'] = 'room',
  ): Promise<T> => {
    const id = ++stageLoaderIdRef.current;
    if (stageLoaderTimerRef.current) {
      window.clearTimeout(stageLoaderTimerRef.current);
      stageLoaderTimerRef.current = null;
    }
    setStageLoader({ id, title, subtitle, accent, variant });
    const startedAt = Date.now();
    try {
      return await task();
    } finally {
      const wait = Math.max(0, 720 - (Date.now() - startedAt));
      const timer = window.setTimeout(() => {
        setStageLoader((current) => (current?.id === id ? null : current));
        if (stageLoaderTimerRef.current === timer) stageLoaderTimerRef.current = null;
      }, wait);
      stageLoaderTimerRef.current = timer;
    }
  }, []);

  // Cada cambio de stage muestra su propio stage de carga (modo, sala, juego,
  // resultados...). Solo se omite el paso inicial del boot a welcome/disclaimer/
  // intro/hub para no duplicar el loader de arranque; cualquier modo o partida
  // abierta directo (por URL, evento o launcher) sí muestra su stage.
  useEffect(() => {
    const previous = previousPhaseRef.current;
    previousPhaseRef.current = phase;
    if (!previous || previous === phase) return;
    if (phase === 'loading' || phase === 'welcome' || phase === 'disclaimer' || phase === 'intro') return;
    const bootPhases: PlayPhase[] = ['loading', 'welcome', 'disclaimer', 'intro'];
    if (phase === 'hub' && bootPhases.includes(previous)) return;
    const base = STAGE_LOADER_COPY[phase];
    if (!base) return;
    const custom = pendingStageMetaRef.current;
    pendingStageMetaRef.current = null;
    triggerStageLoader({ ...base, ...(custom || {}) }, phase === 'game' ? 900 : phase === 'results' || phase === 'gameover' ? 520 : 720);
  }, [phase, triggerStageLoader]);

  useEffect(() => () => {
    if (stageLoaderTimerRef.current) window.clearTimeout(stageLoaderTimerRef.current);
  }, []);
  const noteData = useMemo(() => {
    const symbols = ['♪','♫','♩','♬','♭','♮','♯','𝄞','𝄢','𝄐','⏺','▶','◀','▲','▼','◆','●','★','✦','✧'];
    const colors = ['#00d4ff','#bd00ff','#ff0088','#00ffa3'];
    const sizes = [12,16,20,24,28,32,36,40];
    const types: ('up' | 'down' | 'drift' | 'pulse')[] = ['up','up','up','up','down','down','drift','drift','pulse','pulse'];
    const speeds = [6,8,10,12,14,16,18,20,22,25];
    return Array.from({length:100},(_,i)=>({
      left: (i * 3.7 + 0.5) % 100,
      top: (i * 7.3 + 1.2) % 100,
      dur: speeds[i % speeds.length],
      delay: (i * 0.83) % 18,
      size: sizes[i % sizes.length],
      color: colors[i % colors.length],
      symbol: symbols[i % symbols.length],
      opacity: 0.1 + (i % 5) * 0.08,
      type: types[i % types.length],
      rotate: (i * 53) % 360,
    }));
  }, []);
  const { 
    isMusicPlaying, 
    currentTrack,
    playGlobalMusic, 
    pauseGlobalMusic, 
    audioInfo,
    isAudioInitialized,
    lang,
    setLang,
    darkMode,
    setDarkMode
  } = useAppStore();
  const t = useT();
  const isEsLocale = lang === 'es-latam' || lang === 'es-es' || lang === 'es';
  const tx = (esText: string, enText: string) => (isEsLocale ? esText : enText);
  const debugMode = useDebugMode();
  const [selectedTrack, setSelectedTrack] = useState<Track | null>(null);
  const [selectedComplexity, setSelectedComplexity] = useState<ChartComplexity>('normal');
  const [selectedCommunityDetail, setSelectedCommunityDetail] = useState<CustomLevelDetail | null>(null);
  const [profileModal, setProfileModal] = useState<{ open: boolean; loading: boolean; profile: PublicProfileLookup | null; fallbackName: string }>({
    open: false, loading: false, profile: null, fallbackName: '',
  });
  const [resolvedTrackProfiles, setResolvedTrackProfiles] = useState<{ uploader: PublicProfileLookup | null; author: PublicProfileLookup | null }>({
    uploader: null, author: null,
  });
  const communityBackgroundFor = (track: Track | null) => {
    if (!track || !track.id.startsWith('community_') || !selectedCommunityDetail) return '';
    if (selectedCommunityDetail.id !== track.id.slice('community_'.length)) return '';
    const value = selectedCommunityDetail.chart?.meta?.backgroundUrl;
    return typeof value === 'string' ? value.trim() : '';
  };
  const coverArtFor = (track: Track) => track.cover_url || (track.id.startsWith('community_') ? trackCover(track.id.replace(/^community_/, '')) : trackCover(track.id));
  const discArtFor = (track: Track) => track.disc_url || track.cover_url || (track.id.startsWith('community_') ? trackDisc(track.id.replace(/^community_/, '')) : trackDisc(track.id));
  const bannerArtFor = (track: Track) => communityBackgroundFor(track) || track.cover_url || (track.id.startsWith('community_') ? trackBanner(track.id.replace(/^community_/, '')) : trackBanner(track.id));
  const hubTheme = themeForMode(hubHoveredMode);
  const customSummaryFor = (detail: CustomLevelDetail | null, complexity: ChartComplexity) => {
    if (!detail?.chart) return null;
    const variants = detail.chart.variants;
    const variant = variants?.[complexity];
    const notes = Array.isArray(variant?.notes) && variant.notes.length > 0
      ? variant.notes
      : (Array.isArray(detail.chart.notes) ? detail.chart.notes : []);
    if (notes.length === 0) return null;
    return {
      complexity,
      noteCount: notes.length,
      holdCount: notes.filter((note) => note.type === 'hold').length,
      chordCount: 0,
      durationSec: Number(detail.duration_sec) || 0,
      speed: clampChartSpeed(variant?.speed ?? detail.chart.meta?.speed, COMPLEXITY_SPEEDS[complexity] ?? 1),
    };
  };
  const selectedIsCommunityTrack = Boolean(selectedTrack?.id.startsWith('community_'));
  const selectedCommunityDetailForTrack = selectedIsCommunityTrack && selectedCommunityDetail && selectedTrack && selectedCommunityDetail.id === selectedTrack.id.slice('community_'.length)
    ? selectedCommunityDetail
    : null;
  const selectedChartSummary = selectedTrack
    ? (selectedIsCommunityTrack
        ? customSummaryFor(selectedCommunityDetailForTrack, selectedComplexity)
        : getChartSummary(selectedTrack.id, selectedComplexity))
    : null;
  const selectedBaseChartSummary = selectedTrack && selectedIsCommunityTrack && selectedCommunityDetailForTrack
    ? customSummaryFor(selectedCommunityDetailForTrack, 'normal')
    : null;

  const availableComplexities = useMemo<Record<ChartComplexity, boolean>>(() => {
    if (!selectedTrack) return { easy: false, normal: false, hard: false };
    if (!selectedIsCommunityTrack) return { easy: true, normal: true, hard: true };
    const chart = selectedCommunityDetailForTrack?.chart;
    if (!chart) return { easy: false, normal: true, hard: false };
    const variants = chart.variants && typeof chart.variants === 'object' ? chart.variants : null;
    if (!variants) return { easy: false, normal: (Array.isArray(chart.notes) && chart.notes.length > 0), hard: false };
    return {
      easy: Array.isArray(variants.easy?.notes) && variants.easy.notes.length > 0,
      normal: Array.isArray(variants.normal?.notes) && variants.normal.notes.length > 0,
      hard: Array.isArray(variants.hard?.notes) && variants.hard.notes.length > 0,
    };
  }, [selectedTrack?.id, selectedIsCommunityTrack, selectedCommunityDetailForTrack]);

  useEffect(() => {
    if (!selectedTrack) return;
    if (!availableComplexities[selectedComplexity]) setSelectedComplexity('normal');
  }, [selectedTrack?.id, selectedComplexity, availableComplexities]);

  useEffect(() => {
    if (!selectedTrack || !selectedTrack.id.startsWith('community_')) {
      setSelectedCommunityDetail(null);
      return;
    }
    let alive = true;
    const levelId = selectedTrack.id.slice('community_'.length);
    fetch(`/api/levels/${encodeURIComponent(levelId)}`, { cache: 'no-store' })
      .then((response) => (response.ok ? response.json() : null))
      .then((data: { level?: CustomLevelDetail } | null) => {
        if (!alive) return;
        setSelectedCommunityDetail(data?.level ?? null);
      })
      .catch(() => undefined);
    return () => { alive = false; };
  }, [selectedTrack?.id]);
  const [multiplayerStandings, setMultiplayerStandings] = useState<{ status: string; players: { user_id: string; score: number; finished: boolean; profile?: { username: string | null; display_name: string | null } | null }[] } | null>(null);
  const [accentColors, setAccentColors] = useState<Record<string, string>>({});
  const [countdown, setCountdown] = useState<number | null>(null);
  const [globalRecord, setGlobalRecord] = useState<{ score: number; user: string } | null>(null);
  const [onlineRecord, setOnlineRecord] = useState<number | null>(null);
  const [originFilter, setOriginFilter] = useState<'all' | 'official' | 'community'>('all');
  const [unlockFilter, setUnlockFilter] = useState<'all' | 'unlocked' | 'locked'>('all');
  const [communityAlbums, setCommunityAlbums] = useState<Array<{ id: string; user_id?: string; name: string; description?: string; cover_url?: string | null; owner?: { display_name?: string | null; username?: string | null } | null; explicit_order?: boolean; unlock_by_order?: boolean; unlock_requirements?: unknown; unlock_by_instruction?: unknown; created_at?: string; updated_at?: string }>>([]);
  const { isOnline: isNetworkOnline, checkConnection, startRetry, stopRetry } = useNetworkStatus();
  const [isDisconnected, setIsDisconnected] = useState(false);
  const [disconnectRetryCount, setDisconnectRetryCount] = useState(0);
  const disconnectRetryRef = useRef(0);
  const disconnectTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const disconnectMaxRetries = 10;
  const [resumeCountdown, setResumeCountdown] = useState<number | null>(null);
  const resumeCountdownTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // Cargar récord global de Supabase cuando cambia la canción
  useEffect(() => {
    if (!selectedTrack) return;
    const fetchStats = async () => {
      try {
        const { data } = await supabase
          .from('scores')
          .select('score, user_id')
          .eq('track_id', selectedTrack.id)
          .order('score', { ascending: false })
          .limit(1);
        const topScore = data?.[0];

        if (topScore) {
          const { data: profile } = await supabase
            .from('profiles')
            .select('username, display_name')
            .eq('id', topScore.user_id)
            .maybeSingle();
          setGlobalRecord({
            score: topScore.score,
            user: profile?.display_name || profile?.username || 'Leyenda'
          });
        } else {
          setGlobalRecord(null);
        }
      } catch (e) {
        setGlobalRecord(null);
      }
    };
    fetchStats();
  }, [selectedTrack?.id]);

  
  useEffect(() => {
    if (!selectedTrack || accentColors[selectedTrack.id]) return;
    extractAccentColor(bannerArtFor(selectedTrack) || coverArtFor(selectedTrack)).then(color => {
      setAccentColors(prev => ({ ...prev, [selectedTrack.id]: color }));
    });
  }, [selectedTrack?.id, accentColors]);

  // Overrides oficiales publicados desde el editor de staff. Se cargan una vez
  // y se aplican al iniciar cualquier canción oficial; si falla, queda el chart
  // estático como fallback.
  useEffect(() => {
    let alive = true;
    fetch('/api/levels/official', { cache: 'no-store' })
      .then((response) => (response.ok ? response.json() : null))
      .then((data: { levels?: Record<string, { chart?: { formatVersion?: string; offset?: number; notes?: ChartNote[]; events?: LevelEvent[] }; chart_offset?: number; bpm?: number; difficulty?: LevelDifficulty; title?: string; description?: string }> } | null) => {
        if (!alive || !data?.levels) return;
        const overrides: Record<string, LoadedLevel> = {};
        for (const [slot, row] of Object.entries(data.levels)) {
          const base = getLevel(slot);
          if (!base) continue;
          overrides[slot] = {
            config: {
              ...base.config,
              title: row.title || base.config.title,
              description: row.description || base.config.description,
              difficulty: row.difficulty || base.config.difficulty,
              bpm: Number(row.bpm ?? base.config.bpm),
              offset: Number(row.chart_offset ?? 0),
              verified: true,
            },
            chart: {
              formatVersion: row.chart?.formatVersion ?? '1.0',
              offset: Number(row.chart_offset ?? row.chart?.offset ?? 0),
              notes: Array.isArray(row.chart?.notes) && row.chart.notes.length > 0 ? row.chart.notes : base.chart.notes,
            },
            events: {
              formatVersion: '1.0',
              events: Array.isArray(row.chart?.events) && row.chart.events.length > 0
                ? row.chart.events
                : base.events.events,
            },
          };
        }
        officialOverridesRef.current = overrides;
      })
      .catch(() => undefined);
    return () => { alive = false; };
  }, []);

  // Niveles comunitarios publicados: se listan también en el selector online
  // (MODO SOLO) para que un nivel recién publicado aparezca sin recargar.
  const [communityLevels, setCommunityLevels] = useState<CustomLevelSummary[]>([]);
  useEffect(() => {
    let alive = true;
    const loadCommunity = () => {
      fetch('/api/levels?scope=public', { cache: 'no-store' })
        .then((response) => (response.ok ? response.json() : null))
        .then((data: { levels?: CustomLevelSummary[] } | null) => {
          if (!alive) return;
          setCommunityLevels(Array.isArray(data?.levels) ? data.levels : []);
        })
        .catch(() => undefined);
    };
    loadCommunity();
    const onPublished = () => loadCommunity();
    const onVisible = () => { if (document.visibilityState === 'visible') loadCommunity(); };
    window.addEventListener('muzic-level-published', onPublished);
    window.addEventListener('focus', onPublished);
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      alive = false;
      window.removeEventListener('muzic-level-published', onPublished);
      window.removeEventListener('focus', onPublished);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, []);

  useEffect(() => {
    let alive = true;
    const loadAlbums = () => {
      fetch('/api/albums', { cache: 'no-store' })
        .then((response) => (response.ok ? response.json() : null))
        .then((data: { albums?: Array<{ id: string; name: string; cover_url?: string | null }> } | null) => {
          if (!alive) return;
          setCommunityAlbums(Array.isArray(data?.albums) ? data!.albums as typeof communityAlbums : []);
        })
        .catch(() => undefined);
    };
    loadAlbums();
    const onPublished = () => loadAlbums();
    window.addEventListener('muzic-level-published', onPublished);
    return () => {
      alive = false;
      window.removeEventListener('muzic-level-published', onPublished);
    };
  }, []);

  const communitySelectorTracks = useMemo<Array<Track & { official?: boolean; uploadedBy?: string; albumCover?: string | null; publisher?: CustomLevelSummary['publisher']; publisherVerified?: boolean; speeds?: Partial<Record<ChartComplexity, number>> }>>(() => communityLevels.map((level) => {
    const base = level.track_id ? TRACKS_DATA.find((item) => item.id === level.track_id) : undefined;
    const durationSec = Number(level.duration_sec) > 0 ? Number(level.duration_sec) : (base?.duration_sec ?? 180);
    const uploadedBy = level.official ? 'MuzicMania' : (level.uploaded_by || level.publisher?.display_name || level.publisher?.username || 'Sin declarar');
    const artist = level.official
      ? 'MuzicMania'
      : (level.author || level.artist || (uploadedBy !== 'Sin declarar' ? uploadedBy : '') || 'Sin autor declarado');
    const albumName = level.album?.name?.trim() || 'Álbum no declarado';
    const cover = level.cover_url || level.album?.cover_url || base?.cover_url;
    return {
      ...(base ?? {
        id: `community_${level.id}`,
        name: level.title,
        artist,
        album: albumName,
        duration: `${Math.floor(durationSec / 60)}:${String(Math.floor(durationSec % 60)).padStart(2, '0')}`,
        duration_sec: durationSec,
        bpm: Number(level.bpm) || 120,
        difficulty: level.difficulty,
        stars: 0,
        plays: Number(level.plays ?? 0),
        downloads: 0,
        likes: Number(level.likes ?? 0),
        colorKey: 'cyan' as const,
        bgColor: '#05021a',
        hexColor: '#00e5ff',
        hexColor2: '#a855f7',
        grad: 'from-cyan-500 to-fuchsia-500',
        url: String(level.audio_url ?? ''),
        on_soundcloud: false,
        description: level.description || '',
        copyright: level.license ? `Licencia: ${level.license}` : 'Contenido comunitario',
        release_date: (level.created_at || '').slice(0, 10),
      }),
      id: `community_${level.id}`,
      name: level.title,
      artist,
      album: albumName,
      duration: `${Math.floor(durationSec / 60)}:${String(Math.floor(durationSec % 60)).padStart(2, '0')}`,
      duration_sec: durationSec,
      bpm: Number(level.bpm) || base?.bpm || 120,
      difficulty: level.difficulty,
      stars: Number(level.difficultyRating) || base?.stars || 0,
      plays: Number(level.plays ?? 0),
      likes: Number(level.likes ?? 0),
      url: String(level.audio_url ?? base?.url ?? ''),
      cover_url: cover || undefined,
      disc_url: level.disc_url || undefined,
      description: level.description || base?.description || '',
      copyright: level.license ? `Licencia: ${level.license}` : 'Contenido comunitario',
      release_date: (level.created_at || base?.release_date || '').slice(0, 10),
      official: Boolean(level.official),
      uploadedBy,
      albumId: level.album_id ?? level.album?.id ?? null,
      albumCover: level.album?.cover_url || level.cover_url || null,
      publisher: level.publisher ?? null,
      publisherVerified: Boolean((level as unknown as Record<string, unknown>).publisher_verified),
      availableComplexities: {
        easy: Boolean(Number(level.easy_speed) > 0),
        normal: true,
        hard: Boolean(Number(level.hard_speed) > 0),
      },
      unlockByOrder: Boolean((level as unknown as Record<string, unknown>).unlock_by_order),
      unlockRequirements: (level as unknown as Record<string, unknown>).unlock_requirements as never,
      unlockByInstruction: (level as unknown as Record<string, unknown>).unlock_by_instruction as never,
      speeds: {
        easy: clampChartSpeed(level.easy_speed, COMPLEXITY_SPEEDS.easy),
        normal: clampChartSpeed(level.normal_speed, COMPLEXITY_SPEEDS.normal),
        hard: clampChartSpeed(level.hard_speed, COMPLEXITY_SPEEDS.hard),
      },
    };
  }), [communityLevels]);

  const selectorTracks = useMemo<AlbumTrack[]>(
    () => [
      ...TRACKS_DATA.map((track) => ({
        ...track,
        official: true,
        uploadedBy: 'MuzicMania',
        albumKey: `official:${track.album}`,
        albumCover: track.cover_url || null,
        availableComplexities: { easy: true, normal: true, hard: true },
        speeds: COMPLEXITY_SPEEDS,
      })),
      ...communitySelectorTracks,
    ],
    [communitySelectorTracks],
  );
  const selectorAlbums = useMemo(() => buildAlbumEntries(selectorTracks, communityAlbums), [selectorTracks, communityAlbums]);

  const albumOptions = useMemo(
    () => selectorAlbums.map((album) => ({ name: album.name, cover: album.cover, group: album.group })),
    [selectorAlbums],
  );

  const [isConfigOpen, setIsConfigOpen] = useState(false);
  const [rhythmorConfigOpen, setRhythmorConfigOpen] = useState(false);
  const [configTab, setConfigTab] = useState<'general' | 'audio' | 'controls' | 'visuals' | 'offset' | 'accessibility' | 'debug'>('general');
  const [isHelpOpen, setIsHelpOpen] = useState(false);
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [isRedesOpen, setIsRedesOpen] = useState(false);
  const [isCreditsOpen, setIsCreditsOpen] = useState(false);
  const [isInfoOpen, setIsInfoOpen] = useState(false);
  const [isInventarioOpen, setIsInventarioOpen] = useState(false);
  const [inventoryInitialCategory, setInventoryInitialCategory] = useState<string | null>(null);
  const [isMissionsOpen, setIsMissionsOpen] = useState(false);
  const [isAchievementsOpen, setIsAchievementsOpen] = useState(false);
  const [pendingAchievements, setPendingAchievements] = useState(0);
  const [editorPreviewActive, setEditorPreviewActive] = useState(false);
  const [isPassOpen, setIsPassOpen] = useState(false);
  const [passFocusLevel, setPassFocusLevel] = useState<number | null>(null);
  const [isAccountOpen, setIsAccountOpen] = useState(false);
  const [isPremiumOpen, setIsPremiumOpen] = useState(false);
  const [isChangelogOpen, setIsChangelogOpen] = useState(false);
  const [isNewsOpen, setIsNewsOpen] = useState(false);
  const [completedEvent, setCompletedEvent] = useState<{
    eventKey: string;
    title: string;
    songTitle: string;
    xp: number;
    beatz: number;
    coins: number;
    items: Array<{ name: string; category?: string; rarity?: string; asset_key?: string }>;
    score: number;
    accuracy: number;
  } | null>(null);
  const seasonCtx = useSeason();
  const { t: st } = useSeasonT();
  const [isFiltersOpen, setIsFiltersOpen] = useState(false);
  const [isDifficultyOpen, setIsDifficultyOpen] = useState(false);
  const { musicVol, setMusicVol, sfxVol, setSfxVol, syncGlobalVolume, hitSound, setHitSound } = useAppStore();
  const [inputMode, setInputMode] = useState<'arrows' | 'wasd' | 'custom' | 'touch'>('arrows');
  const [isTouchDevice, setIsTouchDevice] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia('(pointer: coarse)');
    setIsTouchDevice(mq.matches);
    const onChange = (e: MediaQueryListEvent) => setIsTouchDevice(e.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);
  // Movil: los controles son SIEMPRE tactiles (segun pide el onboarding).
  useEffect(() => {
    if (isTouchDevice) setInputMode('touch');
  }, [isTouchDevice]);
  const [customKeys, setCustomKeys] = useState<[string, string, string, string]>(['KeyA', 'KeyS', 'KeyW', 'KeyD']);
  const [editingKeyIndex, setEditingKeyIndex] = useState<number | null>(null);
  const [showHitZoneVisuals, setShowHitZoneVisuals] = useState(false);
  const [showAlbums, setShowAlbums] = useState(false);
  const [deathCounts, setDeathCounts] = useState<Record<string, number>>({});
  const [isAuthWarningOpen, setIsAuthWarningOpen] = useState(false);
  const [isLeaderboardOpen, setIsLeaderboardOpen] = useState(false);
  const [leaderboardData, setLeaderboardData] = useState<{ score: number; user: string; date: string }[]>([]);
  const [following, setFollowing] = useState<string[]>(() => {
    if (typeof window === 'undefined') return [];
    const saved = localStorage.getItem('play_following');
    return saved ? JSON.parse(saved) : [];
  });
  const [externalLinkUrl, setExternalLinkUrl] = useState<string | null>(null);
  const [logoClicks, setLogoClicks] = useState(0);
  const [catMode, setCatMode] = useState(false);


  // Cargar datos reales y estados
  useEffect(() => {
    const savedDeaths = localStorage.getItem('play_deaths');
    if (savedDeaths) setDeathCounts(JSON.parse(savedDeaths));
  }, []);

  // Sincronizar volumen global cuando cambia musicVol
  useEffect(() => {
    syncGlobalVolume();
  }, [musicVol, syncGlobalVolume]);

  // Cargar plays/likes reales y favoritos (likes) del usuario desde la API.
  useEffect(() => {
    let alive = true;
    const fetchTrackStats = async () => {
      try {
        const { data } = await supabase.auth.getSession();
        const token = data.session?.access_token;
        const res = await fetch('/api/tracks/stats', {
          cache: 'no-store',
          headers: token ? { Authorization: `Bearer ${token}` } : undefined,
        });
        const json = (await res.json().catch(() => ({}))) as {
          stats?: Record<string, { plays: number; likes: number }>;
          liked?: string[];
        };
        if (!alive || !json.stats) return;
        const plays: Record<string, number> = {};
        const likes: Record<string, number> = {};
        for (const [id, stat] of Object.entries(json.stats)) {
          plays[id] = Number(stat.plays) || 0;
          likes[id] = Number(stat.likes) || 0;
        }
        setRealPlays(plays);
        setRealLikes(likes);
        setFavorites(Array.isArray(json.liked) ? json.liked : []);
      } catch {
        /* mantiene contadores base */
      }
    };
    void fetchTrackStats();
    return () => {
      alive = false;
    };
  }, []);

  // Estados de Filtros y Preferencias
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedDifficulties, setSelectedDifficulties] = useState<string[]>([]);
  const [filterCategory, setFilterCategory] = useState<'all' | 'favorites' | 'recent' | 'recommended' | 'top_likes' | 'most_played' | 'popular_day' | 'popular_week' | 'popular_month' | 'popular_year' | 'playlist' | 'speed'>('all');
  const [speedFilter, setSpeedFilter] = useState<'all' | 'slow' | 'normal' | 'fast' | 'custom'>('all');
  const [customSpeedFilter, setCustomSpeedFilter] = useState('1.2');
  const [selectorMode, setSelectorMode] = useState<'tracks' | 'albums'>('tracks');
  const [selectedAlbumId, setSelectedAlbumId] = useState<string | null>(null);
  const [selectedAlbumKeys, setSelectedAlbumKeys] = useState<string[]>([]);
  const [favoriteAlbums, setFavoriteAlbums] = useState<string[]>(() => {
    if (typeof window === 'undefined') return [];
    try { return JSON.parse(window.localStorage.getItem('muzic_favorite_albums') || '[]') as string[]; } catch { return []; }
  });
  const [albumLikesCounts, setAlbumLikesCounts] = useState<Record<string, number>>({});
  const [unlockContext, setUnlockContext] = useState<UnlockContext>({ completedAlbums: [], completedTracks: [], profile: null });
  const [albumInfoAlbum, setAlbumInfoAlbum] = useState<AlbumEntry | null>(null);
  const [miniPlayerPlaying, setMiniPlayerPlaying] = useState(false);
  const [rankedResult, setRankedResult] = useState<RankedUiResult | null>(null);
  const [rankedRoadmapOpen, setRankedRoadmapOpen] = useState(false);
  const [editorSeedTrack, setEditorSeedTrack] = useState<Track | null>(null);
  const [editorSeedNonce, setEditorSeedNonce] = useState(0);
  const [editorSeedLevelId, setEditorSeedLevelId] = useState<string | null>(null);
  const [editorSeedLevelNonce, setEditorSeedLevelNonce] = useState(0);
  const [reportModal, setReportModal] = useState<{ targetType: ReportTargetType; target: string; label: string; targetRef?: string } | null>(null);
  const [shareTarget, setShareTarget] = useState<ShareTarget | null>(null);
  const [albumRun, setAlbumRun] = useState<AlbumRunState | null>(null);
  const albumRunRef = useRef<AlbumRunState | null>(null);
  const albumRunCompletionRef = useRef<string | null>(null);
  const [selectedAlbums, setSelectedAlbums] = useState<string[]>([]);
  const [isAlbumsOpen, setIsAlbumsOpen] = useState(false);
  const [isOriginOpen, setIsOriginOpen] = useState(false);
  const [albumSearch, setAlbumSearch] = useState('');
  const [showPopularSub, setShowPopularSub] = useState(false);
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');
  const [favorites, setFavorites] = useState<string[]>([]);
  const [recentTracks, setRecentTracks] = useState<string[]>([]);
  const [playlists, setPlaylists] = useState<{ name: string; tracks: string[] }[]>(() => {
    if (typeof window === 'undefined') return [];
    const saved = localStorage.getItem('play_playlists');
    return saved ? JSON.parse(saved) : [];
  });
  const [selectedPlaylist, setSelectedPlaylist] = useState<string | null>(null);
  const [isPlaylistModalOpen, setIsPlaylistModalOpen] = useState(false);
  const [newPlaylistName, setNewPlaylistName] = useState('');
  const [guestName, setGuestName] = useState<string>('');
  const [guestId, setGuestId] = useState<string>('');
  const [launcherVip, setLauncherVipState] = useState(false);
  const [launcherAvatar, setLauncherAvatar] = useState('');
  // Solo HTTPS: corta cualquier `javascript:`, `data:` o esquema raro que
  // llegue por la URL del launcher (CodeQL: XSS/redirección en el avatar).
  const safeLauncherAvatar = (() => {
    try {
      const url = new URL(launcherAvatar);
      return url.protocol === 'https:' ? url.toString() : '';
    } catch {
      return '';
    }
  })();  const [launcherSession, setLauncherSession] = useState(false);
  const [points, setPoints] = useState<number | null>(null);
  const { user, isHydrated: storeHydrated } = useAppStore();

  // Récord personal online (fuente de verdad para niveles comunitarios).
  useEffect(() => {
    setOnlineRecord(null);
    if (!selectedTrack?.id || !user?.id) return;
    let alive = true;
    supabase
      .from('scores')
      .select('score')
      .eq('track_id', selectedTrack.id)
      .eq('user_id', user.id)
      .order('score', { ascending: false })
      .limit(1)
      .maybeSingle()
      .then(({ data }: { data: { score?: number } | null }) => {
        if (alive) setOnlineRecord(data ? Number(data.score ?? 0) : 0);
      })
      .catch(() => undefined);
    return () => { alive = false; };
  }, [selectedTrack?.id, user?.id]);
  const { points: walletPoints, refresh: refreshWallet } = useWalletBalance(user?.id ?? null);
  const { streak: playStreak } = useStreak(user?.id ?? null);
  const { pendingCount: pendingMissions } = useMissionSummary(user?.id ?? null);
  useEffect(() => {
    if (!user?.id) { setPendingAchievements(0); return; }
    let alive = true;
    const loadPending = async () => {
      try {
        const { data } = await supabase.auth.getSession();
        const token = data.session?.access_token;
        const response = await fetch('/api/achievements/summary', { cache: 'no-store', headers: token ? { Authorization: `Bearer ${token}` } : undefined });
        if (!response.ok) return;
        const body = (await response.json().catch(() => ({}))) as { pendingTotal?: number };
        if (alive) setPendingAchievements(Number(body.pendingTotal ?? 0));
      } catch { /* noop */ }
    };
    void loadPending();
    const onRefresh = () => { void loadPending(); };
    window.addEventListener('muzic:achievements-refresh', onRefresh);
    window.addEventListener('muzic:notifications-refresh', onRefresh);
    return () => {
      alive = false;
      window.removeEventListener('muzic:achievements-refresh', onRefresh);
      window.removeEventListener('muzic:notifications-refresh', onRefresh);
    };
  }, [user?.id]);
  const { hasPremium: hasDynamicPremium } = usePremiumAccess();
  const { toast } = useToast();
  const [profileMeta, setProfileMeta] = useState<{ label_skin?: string | null; label_skin_animated?: boolean | null; profile_frame?: string | null; equipped_title?: string | null }>({});
  const [accountVerified, setAccountVerified] = useState(false);
  const [launcherRuntime, setLauncherRuntime] = useState(false);
  const [presentationMode, setPresentationMode] = useState<'game' | 'web'>('game');
  const [mobileApp, setMobileApp] = useState(false);
  const [mobilePlatform, setMobilePlatform] = useState<'android' | 'ios' | 'unknown'>('unknown');
  const [phoneWebMode, setPhoneWebMode] = useState(false);
  const [playtestActive, setPlaytestActive] = useState(false);
  const [playtestEnteredFromEditor, setPlaytestEnteredFromEditor] = useState(false);
  const [playtestUnsaved, setPlaytestUnsaved] = useState(false);
  const [playtestExitConfirm, setPlaytestExitConfirm] = useState(false);
  const [studioMounted, setStudioMounted] = useState(false);
  const [localPlayMode, setLocalPlayMode] = useState<'solo' | 'versus'>('solo');
  const [localDuel, setLocalDuel] = useState<LocalDuelState | null>(null);
  const [touchLayout, setTouchLayout] = useState<'split' | 'right' | 'left'>(() => {
    if (typeof window === 'undefined') return 'split';
    try {
      const saved = window.localStorage.getItem('touch_layout');
      return saved === 'right' || saved === 'left' ? saved : 'split';
    } catch {
      return 'split';
    }
  });
  const [showTouchSetup, setShowTouchSetup] = useState(false);
  const [gameViewer, setGameViewer] = useState<{ url: string; title: string } | null>(null);
  const [playConfirm, setPlayConfirm] = useState<{ title: string; message: string; confirmLabel?: string; onConfirm: () => void } | null>(null);
  const [launcherMenuOpen, setLauncherMenuOpen] = useState(false);
  const [unsavedChanges, setUnsavedChanges] = useState(false);
  useEffect(() => {
    setLauncherRuntime(isLauncherRuntime());
    const hash = new URLSearchParams(window.location.hash.replace(/^#/, '')).get('muzic');
    if (hash === 'web' || hash === 'game') setPresentationMode(hash);
  }, []);
  useEffect(() => {
    if (!user?.id) {
      setProfileMeta({});
      setAccountVerified(false);
      return;
    }
    let alive = true;
    const cached = readCachedProfileCosmetics(user.id);
    if (cached) setProfileMeta((current) => ({ ...current, ...cached }));
    supabase.from('profiles').select('label_skin,label_skin_animated,profile_frame,equipped_title').eq('id', user.id).maybeSingle()
      .then((result: { data: any }) => {
        if (alive && result.data) setProfileMeta((current) => ({ ...current, ...(result.data as typeof profileMeta) }));
      })
      .catch(() => undefined);
    const onCosmetic = (event: Event) => {
      const detail = (event as CustomEvent<ProfileCosmeticPatch>).detail;
      if (!detail) return;
      setProfileMeta((current) => ({
        ...current,
        ...(detail.profile_frame !== undefined ? { profile_frame: detail.profile_frame } : {}),
        ...(detail.equipped_title !== undefined ? { equipped_title: detail.equipped_title } : {}),
        ...(detail.label_skin !== undefined ? { label_skin: detail.label_skin } : {}),
        ...(detail.label_skin_animated !== undefined ? { label_skin_animated: detail.label_skin_animated } : {}),
      }));
    };
    window.addEventListener(PROFILE_COSMETIC_EVENT, onCosmetic as EventListener);
    fetch(`/api/profile/verification?userId=${encodeURIComponent(user.id)}`, { cache: 'no-store' })
      .then((response) => (response.ok ? response.json() : null))
      .then((payload: { verified?: boolean } | null) => {
        if (alive) setAccountVerified(Boolean(payload?.verified));
      })
      .catch(() => undefined);
    return () => {
      alive = false;
      window.removeEventListener(PROFILE_COSMETIC_EVENT, onCosmetic as EventListener);
    };
  }, [user?.id]);

  const openExternalUrl = useCallback((url: string) => {
    if (mobileApp) {
      openInAppBrowser(url);
      return;
    }
    if (launcherRuntime) {
      if (sendLauncherAction('open', url)) return;
      window.location.assign(`${window.location.origin}/launcher/open?url=${encodeURIComponent(url)}`);
      return;
    }
    window.open(url, '_blank', 'noopener,noreferrer');
  }, [launcherRuntime, mobileApp]);

  const navigateApp = useCallback((url: string, title = 'MuzicMania') => {
    if (!isInternalMuzicmaniaUrl(url)) {
      openExternalUrl(url);
      return;
    }
    setUnsavedChanges(false);
    setGameViewer({ url, title });
  }, [openExternalUrl]);

  const openProfileInPlay = useCallback(() => {
    if (!user) return;
    const url = user.username
      ? `/profile/@${encodeURIComponent(user.username)}`
      : `/profile/${encodeURIComponent(user.id)}`;
    setUnsavedChanges(false);
    setGameViewer({ url, title: 'Perfil' });
  }, [user]);

  const closeGameViewer = useCallback(() => {
    if (unsavedChanges) {
      setPlayConfirm({
        title: 'Cerrar visor',
        message: 'Hay cambios sin guardar en este visor. ¿Cerrarlo y descartarlos?',
        confirmLabel: 'Cerrar y descartar',
        onConfirm: () => {
          setGameViewer(null);
          setUnsavedChanges(false);
        },
      });
      return;
    }
    setGameViewer(null);
    setUnsavedChanges(false);
  }, [unsavedChanges]);

  const applyPresentation = useCallback((mode: 'game' | 'web') => {
    if (mode === presentationMode) return true;
    if (unsavedChanges) {
      setPlayConfirm({
        title: 'Cambiar de modo',
        message: 'Hay cambios sin guardar. ¿Cambiar de modo y descartarlos?',
        confirmLabel: 'Cambiar y descartar',
        onConfirm: () => {
          setGameViewer(null);
          setLauncherMenuOpen(false);
          setPresentationMode(mode);
        },
      });
      return false;
    }
    setGameViewer(null);
    setLauncherMenuOpen(false);
    setPresentationMode(mode);
    return true;
  }, [presentationMode, unsavedChanges]);

  // Fase real de /play: permite ocultar navbar/footer y TODOS los disclaimers
  // (estacionales, globales, avisos y flotantes) mientras se juega, también
  // fuera del launcher y en partidas online.
  useEffect(() => {
    document.body.dataset.muzicPlayPhase = phase;
    return () => {
      delete document.body.dataset.muzicPlayPhase;
    };
  }, [phase]);

  // Mantener el editor montado mientras se prueba un nivel (volver al editor
  // conserva el proyecto y su historial) y desmontarlo al salir del estudio.
  useEffect(() => {
    if (phase === 'crear') {
      setStudioMounted(true);
    } else if (phase === 'hub' || phase === 'solo' || phase === 'local' || phase === 'multijugador' || phase === 'tienda' || phase === 'eventos' || phase === 'historia') {
      setStudioMounted(false);
      setPlaytestActive(false);
      playtestTrackIdRef.current = null;
    }
  }, [phase]);

  // Estado de cambios sin guardar del editor (lo publica LevelEditor para
  // confirmar con modal propio antes de salir de una prueba).
  useEffect(() => {
    const onEditorState = (event: Event) => {
      const detail = (event as CustomEvent<{ unsaved?: boolean }>).detail;
      if (detail && typeof detail.unsaved === 'boolean') setPlaytestUnsaved(detail.unsaved);
    };
    window.addEventListener('muzic-editor-state', onEditorState as EventListener);
    return () => window.removeEventListener('muzic-editor-state', onEditorState as EventListener);
  }, []);

  useEffect(() => {
    if (!launcherRuntime) {
      delete document.body.dataset.muzicPresentation;
      return;
    }
    document.body.dataset.muzicPresentation = presentationMode;
    const url = new URL(window.location.href);
    url.hash = `muzic=${presentationMode}`;
    window.history.replaceState(null, '', url.toString());
    return () => {
      delete document.body.dataset.muzicPresentation;
    };
  }, [launcherRuntime, presentationMode]);

  useEffect(() => {
    (window as unknown as { __muzicOpenViewer?: (url: string, title?: string) => void }).__muzicOpenViewer = (url, title) => {
      if (isInternalMuzicmaniaUrl(url)) setGameViewer({ url, title: title || 'MuzicMania' });
    };
    const onOpenInventory = () => {
      setInventoryInitialCategory(null);
      setIsInventarioOpen(true);
    };
    const onOpenShop = () => {
      setIsPassOpen(false);
      setIsPremiumOpen(false);
      setIsMissionsOpen(false);
      setIsAchievementsOpen(false);
      setIsInventarioOpen(false);
      setIsAccountOpen(false);
      setPhase('tienda');
    };
    window.addEventListener('muzic-open-inventory', onOpenInventory);
    window.addEventListener('muzic-open-shop', onOpenShop);
    return () => {
      delete (window as unknown as { __muzicOpenViewer?: (url: string, title?: string) => void }).__muzicOpenViewer;
      window.removeEventListener('muzic-open-inventory', onOpenInventory);
      window.removeEventListener('muzic-open-shop', onOpenShop);
    };
  }, []);

  useEffect(() => {
    if (!launcherRuntime) return;
    (window as unknown as { __muzicSetPresentation?: (mode: string) => void }).__muzicSetPresentation = (mode) => {
      if (mode === 'web' || mode === 'game') applyPresentation(mode);
    };
    (window as unknown as { __muzicSetPresence?: (status: string) => Promise<void> }).__muzicSetPresence = async (status) => {
      if (!['active', 'dnd', 'offline'].includes(status)) return;
      const { data } = await supabase.auth.getSession();
      const token = data.session?.access_token;
      if (!token) return;
      const response = await fetch('/api/account/presence', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ website: 'muzicmania', client: 'launcher', status, device: 'desktop' }),
      }).catch(() => undefined);
      if (response?.ok) {
        window.dispatchEvent(new CustomEvent('muzic:presence-changed', {
          detail: { website: 'muzicmania', client: 'launcher', status, device: 'desktop' },
        }));
      }
    };
    return () => {
      delete (window as unknown as { __muzicSetPresentation?: (mode: string) => void }).__muzicSetPresentation;
      delete (window as unknown as { __muzicSetPresence?: (status: string) => Promise<void> }).__muzicSetPresence;
    };
  }, [applyPresentation, launcherRuntime]);

  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      if (event.origin !== window.location.origin) return;
      if (event.data?.type === 'muzic-dirty') setUnsavedChanges(Boolean(event.data.dirty));
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, []);

  useEffect(() => {
    if (!launcherRuntime) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      if (phase === 'game' && !event.shiftKey && !event.altKey) return;
      const target = event.target as HTMLElement | null;
      if (target?.closest('input, textarea, select, [contenteditable="true"]')) return;
      event.preventDefault();
      setLauncherMenuOpen(true);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [launcherRuntime, phase]);

  // Si se cierra la pestaña/app durante una partida multijugador, abandonar la
  // sala con keepalive para no dejarla abierta hasta el timeout del servidor.
  useEffect(() => {
    const leaveOnHide = () => {
      const roomId = multiplayerRoomRef.current;
      if (!roomId) return;
      void supabase.auth.getSession().then(({ data }: { data: { session?: { access_token?: string } | null } }) => {
        const token = data.session?.access_token;
        if (!token) return;
        void fetch(`/api/multiplayer/rooms/${roomId}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
          body: JSON.stringify({ action: 'leave' }),
          keepalive: true,
        }).catch(() => undefined);
      }).catch(() => undefined);
    };
    window.addEventListener('pagehide', leaveOnHide);
    return () => window.removeEventListener('pagehide', leaveOnHide);
  }, []);

  useEffect(() => {
    if (!launcherRuntime || phase !== 'game') return;
    try {
      if (localStorage.getItem('muzic_launcher_esc_tip_v1') === '1') return;
      localStorage.setItem('muzic_launcher_esc_tip_v1', '1');
    } catch {
      return;
    }
    toast('Pulsa ESC en el menú para cambiar a Modo Web o salir de MuzicMania.', 'info');
  }, [launcherRuntime, phase, toast]);

  const [searchUser, setSearchUser] = useState('');
  const [searchUserError, setSearchUserError] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [showLastMatchDetail, setShowLastMatchDetail] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [isHydrated, setIsHydrated] = useState(false);
  useEffect(() => { setIsHydrated(true); }, []);
  useEffect(() => {
    const prefs = loadPreferences();
    setDarkMode(prefs.theme !== 'light');
  }, [setDarkMode]);
  const [realPlays, setRealPlays] = useState<Record<string, number>>({});
  const [realLikes, setRealLikes] = useState<Record<string, number>>({});
  const ITEMS_PER_PAGE = 50;
  const MAX_VISIBLE_PAGES = 7;

  const [currentLevel, setCurrentLevel] = useState<LoadedLevel | null>(null);
  const [currentArrowSkin, setCurrentArrowSkin] = useState<ArrowSkinId>('default');
  const [currentParticleSkin, setCurrentParticleSkin] = useState<string>('default');
  const [skinStyle, setSkinStyle] = useState<{ loadout: SkinLoadout; palettes: SkinPalette[] }>(() => ({ loadout: defaultSkinLoadout(), palettes: [] }));
  const [ownedSkinKeys, setOwnedSkinKeys] = useState<string[]>([]);
  const [debugAllSkins, setDebugAllSkins] = useState(false);
  const [economyLoaded, setEconomyLoaded] = useState(false);
  const [scrollSpeed, activeSetScrollSpeedState] = useState(() => {
    if (typeof window === 'undefined') return 480;
    const saved = localStorage.getItem('display_scroll_speed');
    return saved ? Number(saved) : 480;
  });
  const [audioOffset, activeSetAudioOffsetState] = useState(() => {
    if (typeof window === 'undefined') return 0;
    const saved = localStorage.getItem('display_audio_offset');
    return saved ? Number(saved) : 0;
  });
  const [showEarlyLate, setShowEarlyLateState] = useState(() => {
    if (typeof window === 'undefined') return true;
    const saved = localStorage.getItem('display_show_early_late');
    return saved ? saved === 'true' : true;
  });
  const [showPrecisionMS, setShowPrecisionMSState] = useState(() => {
    if (typeof window === 'undefined') return false;
    const saved = localStorage.getItem('display_precision_ms');
    return saved ? saved === 'true' : false;
  });
  const [isCalibrating, setIsCalibrating] = useState(false);
  const [calibrationHits, setCalibrationHits] = useState(0);
  const [calibrationOffsets, setCalibrationOffsets] = useState<number[]>([]);
  const [detectedOffset, setDetectedOffset] = useState<number | null>(null);
  const [audioOutput, setAudioOutput] = useState(() => {
    if (typeof window === 'undefined') return 'stereo';
    const saved = localStorage.getItem('audio_output');
    return saved ? saved : 'stereo';
  });
  const [showAudioDeviceMenu, setShowAudioDeviceMenu] = useState(false);
  const [audioDevice, setAudioDevice] = useState<string | null>(null);
  const [micVolume, setMicVolume] = useState(() => { if (typeof window !== 'undefined') return Number(localStorage.getItem('audio_mic_vol')) || 80; return 80; });
  const [renderer, setRenderer] = useState<'canvas2d' | 'pixi' | 'phaser'>(() => { if (typeof window !== 'undefined') return (localStorage.getItem('renderer') as any) || 'canvas2d'; return 'canvas2d'; });

  const { gameState, startGame, stopGame, togglePause, handleInput, handleRelease, setShowHitZones, setShowEarlyLate: setShowEarlyLateEngine, setMsPrecision, setArrowSkin, setSkinLoadout, setParticleSkin, setScrollSpeed, setAudioOffset, setInvincible, setDebugScore } = useGameEngine(
    canvasRef,
    currentLevel?.config ?? null,
    currentLevel?.chart ?? null,
    currentLevel?.events?.events ?? [],
    musicVol / 100
  );

  const pixiGame = usePixiGameEngine(
    pixiContainerRef,
    currentLevel?.config ?? null,
    currentLevel?.chart ?? null,
    currentLevel?.events?.events ?? [],
    musicVol / 100
  );

  const phaserGame = usePhaserGameEngine({
    containerRef: phaserContainerRef,
    levelConfig: currentLevel?.config ?? null,
    chart: currentLevel?.chart ?? null,
    events: currentLevel?.events?.events ?? [],
    sfxVol: musicVol / 100,
  });

  const activeGameState = renderer === 'pixi' ? pixiGame.gameState : renderer === 'phaser' ? phaserGame.gameState : gameState;
  const activeStartGame = renderer === 'pixi' ? pixiGame.startGame : renderer === 'phaser' ? phaserGame.startGame : startGame;
  const activeStopGame = renderer === 'pixi' ? pixiGame.stopGame : renderer === 'phaser' ? phaserGame.stopGame : stopGame;
  const activeTogglePause = renderer === 'pixi' ? pixiGame.togglePause : renderer === 'phaser' ? phaserGame.togglePause : togglePause;
  const activeHandleInput = renderer === 'pixi' ? pixiGame.handleInput : renderer === 'phaser' ? phaserGame.handleInput : handleInput;
  const activeHandleRelease = renderer === 'pixi' ? pixiGame.handleRelease : renderer === 'phaser' ? phaserGame.handleRelease : handleRelease;
  const activeSetShowHitZones = renderer === 'pixi' ? pixiGame.setShowHitZones : renderer === 'phaser' ? phaserGame.setShowHitZones : setShowHitZones;
  const activeSetArrowSkin = renderer === 'pixi' ? pixiGame.setArrowSkin : renderer === 'phaser' ? phaserGame.setArrowSkin : setArrowSkin;
  const activeSetSkinLoadout = renderer === 'pixi' ? pixiGame.setSkinLoadout : renderer === 'phaser' ? phaserGame.setSkinLoadout : setSkinLoadout;
  const activeSetParticleSkin = renderer === 'pixi' ? pixiGame.setParticleSkin : renderer === 'phaser' ? phaserGame.setParticleSkin : setParticleSkin;
  const activeSetScrollSpeed = renderer === 'pixi' ? pixiGame.setScrollSpeed : renderer === 'phaser' ? phaserGame.setScrollSpeed : setScrollSpeed;
  const activeSetAudioOffset = renderer === 'pixi' ? pixiGame.setAudioOffset : renderer === 'phaser' ? phaserGame.setAudioOffset : setAudioOffset;
  const activeSetInvincible = renderer === 'pixi' ? pixiGame.setInvincible : renderer === 'phaser' ? phaserGame.setInvincible : setInvincible;
  const activeSetDebugScore = renderer === 'pixi' ? pixiGame.setDebugScore : renderer === 'phaser' ? phaserGame.setDebugScore : setDebugScore;

  useEffect(() => {
    activeSetSkinLoadout(skinStyle.loadout, skinStyle.palettes);
  }, [activeSetSkinLoadout, skinStyle]);

  useEffect(() => {
    setOwnedSkinKeys([]);
    setEconomyLoaded(false);
    setCurrentArrowSkin('default');
    activeSetArrowSkin('default');
    if (!user?.id) { setEconomyLoaded(true); return; }
    let alive = true;
    fetchSkinStyle()
      .then((style) => {
        if (!alive) return;
        setSkinStyle({ loadout: sanitizeLoadout(style.loadout), palettes: sanitizePalettes(style.palettes) });
      })
      .catch(() => {});
    fetchEconomy()
      .then((snapshot) => {
        if (!alive) return;
        const rows = snapshot.inventory as InventoryRow[];
        const keys = rows
          .map((row) => row.shop_items?.category === 'arrow_skin' ? row.shop_items?.asset_key : null)
          .filter((key): key is string => typeof key === 'string');
        setOwnedSkinKeys(keys);
        const equipped = rows.find((row) => Boolean(row.equipped_slot) && row.shop_items?.category === 'arrow_skin');
        const equippedKey = equipped?.shop_items?.asset_key;
        if (typeof equippedKey === 'string' && equippedKey.length > 0) {
          setCurrentArrowSkin(equippedKey);
          activeSetArrowSkin(equippedKey);
        } else {
          // Si no hay equipado en la DB, conservar el elegido localmente.
          try {
            const saved = window.localStorage.getItem('muzic_arrow_skin');
            if (saved && (saved === 'default' || keys.includes(saved))) {
              setCurrentArrowSkin(saved);
              activeSetArrowSkin(saved);
            }
          } catch {}
        }
        const particleKeys = rows
          .map((row) => row.shop_items?.category === 'particle_skin' ? row.shop_items?.asset_key : null)
          .filter((key): key is string => typeof key === 'string');
        const equippedParticle = rows.find((row) => Boolean(row.equipped_slot) && row.shop_items?.category === 'particle_skin');
        const equippedParticleKey = equippedParticle?.shop_items?.asset_key;
        if (typeof equippedParticleKey === 'string' && equippedParticleKey.length > 0) {
          setCurrentParticleSkin(equippedParticleKey);
          activeSetParticleSkin(equippedParticleKey);
        } else {
          try {
            const savedParticle = window.localStorage.getItem('muzic_particle_skin');
            if (savedParticle && (savedParticle === 'default' || FREE_PARTICLE_SKINS.has(savedParticle) || particleKeys.includes(savedParticle))) {
              setCurrentParticleSkin(savedParticle);
              activeSetParticleSkin(savedParticle);
            } else {
              setCurrentParticleSkin('default');
              activeSetParticleSkin('default');
              window.localStorage.setItem('muzic_particle_skin', 'default');
            }
          } catch {}
        }
      })
      .catch(() => { if (alive) setOwnedSkinKeys([]); })
      .finally(() => { if (alive) setEconomyLoaded(true); });
    return () => { alive = false; };
  }, [user?.id]);

  useEffect(() => {
    if (!economyLoaded) return;
    if (currentArrowSkin !== 'default' && !isArrowSkinOwned(currentArrowSkin, ownedSkinKeys)) {
      setCurrentArrowSkin('default');
      activeSetArrowSkin('default');
    }
  }, [activeSetArrowSkin, currentArrowSkin, economyLoaded, ownedSkinKeys]);

  // La tienda web y el inventario del perfil emiten estos eventos al equipar
  // una skin; el juego la aplica al instante sin recargar.
  useEffect(() => {
    const handler = (event: Event) => {
      const key = (event as CustomEvent<string>).detail;
      if (typeof key === 'string' && key.length > 0) {
        setCurrentArrowSkin(key as ArrowSkinId);
        setOwnedSkinKeys((keys) => (keys.includes(key) ? keys : [...keys, key]));
        activeSetArrowSkin(key);
      }
    };
    const particleHandler = (event: Event) => {
      const key = (event as CustomEvent<string>).detail;
      if (typeof key === 'string' && key.length > 0) {
        setCurrentParticleSkin(key);
        activeSetParticleSkin(key);
      }
    };
    const skinStyleHandler = (event: Event) => {
      const detail = (event as CustomEvent<{ loadout?: unknown; palettes?: unknown }>).detail;
      if (!detail) return;
      setSkinStyle({
        loadout: sanitizeLoadout(detail.loadout),
        palettes: sanitizePalettes(detail.palettes),
      });
    };
    window.addEventListener('muzic-arrow-skin', handler as EventListener);
    window.addEventListener('muzic-particle-skin', particleHandler as EventListener);
    window.addEventListener('muzic-skin-style', skinStyleHandler as EventListener);
    return () => {
      window.removeEventListener('muzic-arrow-skin', handler as EventListener);
      window.removeEventListener('muzic-particle-skin', particleHandler as EventListener);
      window.removeEventListener('muzic-skin-style', skinStyleHandler as EventListener);
    };
  }, [activeSetArrowSkin, activeSetParticleSkin]);

  // Guard de actividad no recuperable: jugando un nivel no se puede navegar
  // sin aviso (ActivityGuard rojo). begin al empezar partida, end al terminar.
  const { begin: beginActivity, end: endActivity } = useActivityGuard();

  // Visual & Accessibility settings
  const [audioInputDevice, setAudioInputDevice] = useState<string | null>(() => typeof window !== 'undefined' ? localStorage.getItem('audio_input_device') : null);
  const [audioDeviceList, setAudioDeviceList] = useState<MediaDeviceInfo[]>([]);
  const [inputDeviceList, setInputDeviceList] = useState<MediaDeviceInfo[]>([]);
  const [showAudioDeviceDropdown, setShowAudioDeviceDropdown] = useState(false);
  const [showInputDeviceDropdown, setShowInputDeviceDropdown] = useState(false);
  const [scanningDevices, setScanningDevices] = useState(false);
  const rescanDevices = async (kind: 'input' | 'output') => {
    setScanningDevices(true);
    try {
      if (kind === 'input') await navigator.mediaDevices.getUserMedia({ audio: true }).catch(() => undefined);
      const devices = await navigator.mediaDevices.enumerateDevices();
      if (kind === 'input') setInputDeviceList(devices.filter(d => d.kind === 'audioinput'));
      else setAudioDeviceList(devices.filter(d => d.kind === 'audiooutput'));
    } catch {
      /* ignore */
    } finally {
      setScanningDevices(false);
    }
  };
  // hitSound moved to useAppStore
  const phoneGraphicsInitial = detectPhoneGraphicsRuntime();
  const initialGraphicsQuality = (): GraphicsPresetId => {
    if (phoneGraphicsInitial) return 'very_low';
    if (typeof window === 'undefined') return 'high';
    const saved = window.localStorage.getItem('graphics_quality') as GraphicsPresetId | null;
    return saved && saved in GRAPHICS_PRESETS ? saved : 'high';
  };
  const [graphicsQuality, setGraphicsQuality] = useState<GraphicsPresetId>(initialGraphicsQuality);
  const [graphicsLocked, setGraphicsLocked] = useState(phoneGraphicsInitial);
  const [disableGlow, setDisableGlow] = useState(() => storedGraphicsFlag('graphics_disable_glow', !phoneGraphicsInitial ? false : true));
  const [disableBgEffects, setDisableBgEffects] = useState(() => storedGraphicsFlag('graphics_disable_bg', !phoneGraphicsInitial ? false : true));
  const [disableFloatingIcons, setDisableFloatingIcons] = useState(() => storedGraphicsFlag('graphics_disable_floating', !phoneGraphicsInitial ? false : true));
  const [gfxBlur, setGfxBlur] = useState(() => storedGraphicsFlag('graphics_blur', !phoneGraphicsInitial));
  const [gfxVignette, setGfxVignette] = useState(() => storedGraphicsFlag('graphics_vignette', !phoneGraphicsInitial));
  const [gfxGradients, setGfxGradients] = useState(() => storedGraphicsFlag('graphics_gradients', !phoneGraphicsInitial));
  const [gfxFlashes, setGfxFlashes] = useState(() => storedGraphicsFlag('graphics_flashes', !phoneGraphicsInitial));
  const [gfxAnimations, setGfxAnimations] = useState(() => storedGraphicsFlag('graphics_animations', !phoneGraphicsInitial));
  const [gfxPulse, setGfxPulse] = useState(() => storedGraphicsFlag('graphics_pulse', !phoneGraphicsInitial));
  const [gfxParticles, setGfxParticles] = useState(() => storedGraphicsFlag('graphics_particles', !phoneGraphicsInitial));
  const [gfxFx, setGfxFx] = useState(() => storedGraphicsFlag('graphics_fx', !phoneGraphicsInitial));
  const [showDebug, setShowDebug] = useState(() => { if (typeof window !== 'undefined') return localStorage.getItem('debug_enabled') === 'true'; return false; });
  const [debugInvincible, setDebugInvincible] = useState(false);
  const [debugShowFps, setDebugShowFps] = useState(() => { if (typeof window !== 'undefined') return localStorage.getItem('debug_show_fps') === 'true'; return true; });
  const [debugShowPing, setDebugShowPing] = useState(() => { if (typeof window !== 'undefined') return localStorage.getItem('debug_show_ping') === 'true'; return true; });
  const [debugShowLatency, setDebugShowLatency] = useState(() => { if (typeof window !== 'undefined') return localStorage.getItem('debug_show_latency') === 'true'; return true; });
  const [debugShowInfoPanel, setDebugShowInfoPanel] = useState(false);
  const [debugFps, setDebugFps] = useState(0);
  const [debugPing, setDebugPing] = useState(0);
  const [debugLatency, setDebugLatency] = useState(0);
  const debugFrameRef = useRef<number>(0);
  const debugFrameCount = useRef(0);
  const debugLastTime = useRef(performance.now());
  const debugPanelRef = useRef<HTMLDivElement | null>(null);
  const [debugPanelPos, setDebugPanelPos] = useState({ x: 20, y: 20 });
  const [draggingDebug, setDraggingDebug] = useState(false);
  const dragOffset = useRef({ x: 0, y: 0 });
  const [graphicsAutoDetecting, setGraphicsAutoDetecting] = useState(false);

  const [colorblindMode, setColorblindMode] = useState(() => {
    if (typeof window === 'undefined') return 'none';
    return localStorage.getItem('display_colorblind_mode') || 'none';
  });
  const [highContrast, setHighContrast] = useState(() => {
    if (typeof window === 'undefined') return false;
    return localStorage.getItem('display_high_contrast') === 'true';
  });
  const [tactileControls, setTactileControls] = useState(() => {
    if (typeof window === 'undefined') return false;
    return localStorage.getItem('display_tactile') === 'true';
  });
  const [touchSize, setTouchSize] = useState(() => {
    if (typeof window === 'undefined') return 64;
    return Math.min(96, Math.max(44, Number(localStorage.getItem('touch_size')) || 64));
  });
  const [touchBottom, setTouchBottom] = useState(() => {
    if (typeof window === 'undefined') return 24;
    return Math.min(96, Math.max(8, Number(localStorage.getItem('touch_bottom')) || 24));
  });

  const applyGraphicsPreset = (id: GraphicsPresetId, persist = true) => {
    const p = GRAPHICS_PRESETS[id];
    setGraphicsQuality(id);
    setDisableGlow(!p.glow);
    setDisableBgEffects(!p.bg);
    setDisableFloatingIcons(!p.floating);
    setGfxBlur(p.blur);
    setGfxVignette(p.vignette);
    setGfxGradients(p.gradients);
    setGfxFlashes(p.flashes);
    setGfxAnimations(p.animations);
    setGfxPulse(p.pulse);
    setGfxParticles(p.particles);
    setGfxFx(p.fx);
    if (persist) {
      try {
        localStorage.setItem('graphics_quality', id);
        localStorage.setItem('graphics_disable_glow', String(!p.glow));
        localStorage.setItem('graphics_disable_bg', String(!p.bg));
        localStorage.setItem('graphics_disable_floating', String(!p.floating));
        localStorage.setItem('graphics_blur', String(p.blur));
        localStorage.setItem('graphics_vignette', String(p.vignette));
        localStorage.setItem('graphics_gradients', String(p.gradients));
        localStorage.setItem('graphics_flashes', String(p.flashes));
        localStorage.setItem('graphics_animations', String(p.animations));
        localStorage.setItem('graphics_pulse', String(p.pulse));
        localStorage.setItem('graphics_particles', String(p.particles));
        localStorage.setItem('graphics_fx', String(p.fx));
      } catch {
        /* almacenamiento no disponible */
      }
    }
  };

  const phoneMode = mobileApp || phoneWebMode;
  const phoneGraphicsActive = mobileApp || detectPhoneGraphicsRuntime();
  useEffect(() => {
    if (phoneGraphicsActive) {
      setGraphicsLocked(true);
      applyGraphicsPreset('very_low', true);
      setRenderer('canvas2d');
      try { localStorage.setItem('renderer', 'canvas2d'); } catch { /* noop */ }
    } else {
      setGraphicsLocked(false);
    }
  }, [phoneGraphicsActive]);

  useEffect(() => {
    if (!isTouchDevice) return;
    setInputMode('touch');
    setTactileControls(true);
    try {
      localStorage.setItem('display_tactile', 'true');
    } catch {
      /* noop */
    }
  }, [isTouchDevice]);

  useEffect(() => {
    if (!isTouchDevice) return;
    const lock = () => {
      const orientation = (screen as Screen & { orientation?: { lock?: (mode: string) => Promise<void>; unlock?: () => void } }).orientation;
      const playing = Boolean((gameState as { isPlaying?: boolean } | null)?.isPlaying);
      if (document.fullscreenElement || playing) {
        void orientation?.lock?.('landscape').catch(() => undefined);
      } else {
        orientation?.unlock?.();
      }
    };
    lock();
    document.addEventListener('fullscreenchange', lock);
    return () => {
      document.removeEventListener('fullscreenchange', lock);
      const orientation = (screen as Screen & { orientation?: { unlock?: () => void } }).orientation;
      orientation?.unlock?.();
    };
  }, [isTouchDevice, gameState]);

  // MuzicMania Mobile: la app abre /play con mobile=1&app=1. No hay modo web
  // ni barra de ventana: el juego entra directo en modo teléfono.
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const flag = params.get('mobile') === '1' && params.get('app') === '1';
    let runtime = getMobileAppRuntime();
    if (flag && !runtime.active) {
      const stored = {
        active: true,
        platform: params.get('platform') === 'ios' ? 'ios' : 'android',
        deviceType: params.get('device_type') === 'tablet' ? 'tablet' : 'mobile',
        version: params.get('app_version') || '1.0.0-beta',
        model: '',
        osVersion: '',
        deviceId: '',
      };
      try { window.localStorage.setItem('muzic_mobile_runtime', JSON.stringify(stored)); } catch { /* noop */ }
      runtime = { ...runtime, active: true, platform: stored.platform as 'android' | 'ios', deviceType: stored.deviceType as 'mobile' | 'tablet', version: stored.version };
    }
    if (!runtime.active) return;
    setMobileApp(true);
    setMobilePlatform(runtime.platform === 'ios' ? 'ios' : runtime.platform === 'android' ? 'android' : 'unknown');
    setIsTouchDevice(true);
    setInputMode('touch');
    setTactileControls(true);
    document.body.dataset.muzicPresentation = 'game';
    document.body.classList.add('mobile-app-mode');
    document.documentElement.classList.add('mobile-app-mode');
    try { window.localStorage.setItem('display_tactile', 'true'); } catch { /* noop */ }
    try { (window as unknown as { CiszuTelemetry?: { track?: (type: string, props?: Record<string, unknown>) => void } }).CiszuTelemetry?.track?.('mobile_game_page', { platform: runtime.platform, app_version: runtime.version }); } catch { /* noop */ }
    return () => {
      document.body.classList.remove('mobile-app-mode');
      document.documentElement.classList.remove('mobile-app-mode');
    };
  }, []);

  useEffect(() => {
    if (!mobileApp || isBooting) return;
    if (phase === 'welcome' || phase === 'disclaimer' || phase === 'intro') {
      setPhase('hub');
    }
  }, [mobileApp, isBooting, phase]);

  // Navegador de teléfono (no app): entrar en modo teléfono real (táctil,
  // sin atajos de teclado de PC, HUD móvil) detectando UA y puntero táctil.
  useEffect(() => {
    const detect = () => {
      const ua = navigator.userAgent || '';
      const uaPhone = PHONE_UA_PATTERN.test(ua);
      let coarse = false;
      try { coarse = window.matchMedia('(pointer: coarse)').matches; } catch { /* noop */ }
      const narrowTouch = (navigator.maxTouchPoints || 0) > 0 && window.innerWidth <= 1024;
      const phone = uaPhone || (coarse && narrowTouch);
      setPhoneWebMode(phone);
      if (!phone) return;
      setIsTouchDevice(true);
      setInputMode('touch');
      setTactileControls(true);
      setMobilePlatform(/iPhone|iPad|iPod/i.test(ua) ? 'ios' : /Android/i.test(ua) ? 'android' : 'unknown');
      try { window.localStorage.setItem('display_tactile', 'true'); } catch { /* noop */ }
    };
    detect();
    window.addEventListener('resize', detect, { passive: true });
    return () => window.removeEventListener('resize', detect);
  }, []);

  useEffect(() => {
    if (!phoneMode || isBooting) return;
    const params = new URLSearchParams(window.location.search);
    const force = params.get('controls') === '1';
    let configured = false;
    try { configured = window.localStorage.getItem('muzic_mobile_controls_configured') === '1'; } catch { /* noop */ }
    if (force || !configured) setShowTouchSetup(true);
  }, [phoneMode, isBooting]);

  // Launcher y app móvil: nunca muestran welcome/disclaimer/recomendación de
  // pantalla completa; entran directo al hub.
  useEffect(() => {
    if (isBooting || (!launcherRuntime && !mobileApp)) return;
    if (phase === 'welcome' || phase === 'disclaimer' || phase === 'intro') {
      setPhase('hub');
    }
  }, [isBooting, launcherRuntime, mobileApp, phase]);

  // Solo la app móvil intenta el fullscreen del documento al entrar. En el
  // launcher de escritorio la ventana ya la gestiona Tauri: pedir fullscreen
  // dentro del webview hijo descolocaba la pantalla (saltos de altura y
  // pérdida del titlebar/fullscreen al entrar a jugar online).
  useEffect(() => {
    if (isBooting || !mobileApp) return;
    const target = gameContainerRef.current;
    let cancelled = false;
    const enterFullscreen = async () => {
      if (cancelled) return;
      try {
        if (document.fullscreenElement) return;
        if (target?.requestFullscreen) await target.requestFullscreen();
        else await document.documentElement.requestFullscreen();
      } catch {
        /* el WebView puede impedir fullscreen sin gesto; se reintenta abajo */
      }
    };
    void enterFullscreen();
    const retry = () => { void enterFullscreen(); };
    window.addEventListener('pointerdown', retry, { once: true });
    window.addEventListener('keydown', retry, { once: true });
    return () => {
      cancelled = true;
      window.removeEventListener('pointerdown', retry);
      window.removeEventListener('keydown', retry);
    };
  }, [isBooting, mobileApp, phase]);

  const isRegisteredPlayer = Boolean(user?.id || launcherSession);

  useEffect(() => {
    if (isRegisteredPlayer) return;
    if (phase === 'tienda' || phase === 'eventos') setPhase('hub');
    setIsMissionsOpen(false);
    setIsAchievementsOpen(false);
    setIsPassOpen(false);
    setIsInventarioOpen(false);
  }, [isRegisteredPlayer, phase]);

  const screenFilter = useMemo(() => {
    let filter = '';
    if (colorblindMode === 'protanopia') filter = 'url("data:image/svg+xml,%3Csvg xmlns=%27http://www.w3.org/2000/svg%27%3E%3Cfilter id=%27cb%27%3E%3CfeColorMatrix type=%27matrix%27 values=%270.567 0.433 0 0 0 0.558 0.442 0 0 0 0 0.242 0.758 0 0 0 0 0 1 0%27/%3E%3C/filter%3E%3C/svg%3E#cb")';
    else if (colorblindMode === 'deuteranopia') filter = 'url("data:image/svg+xml,%3Csvg xmlns=%27http://www.w3.org/2000/svg%27%3E%3Cfilter id=%27cb%27%3E%3CfeColorMatrix type=%27matrix%27 values=%270.625 0.375 0 0 0 0.7 0.3 0 0 0 0 0.3 0.7 0 0 0 0 0 1 0%27/%3E%3C/filter%3E%3C/svg%3E#cb")';
    else if (colorblindMode === 'tritanopia') filter = 'url("data:image/svg+xml,%3Csvg xmlns=%27http://www.w3.org/2000/svg%27%3E%3Cfilter id=%27cb%27%3E%3CfeColorMatrix type=%27matrix%27 values=%270.95 0.05 0 0 0 0 0.433 0.567 0 0 0 0.475 0.525 0 0 0 0 0 1 0%27/%3E%3C/filter%3E%3C/svg%3E#cb")';
    else if (colorblindMode === 'achromatopsia') filter = 'grayscale(1)';
    if (highContrast) filter += ' contrast(1.5) brightness(1.1)';
    return filter;
  }, [colorblindMode, highContrast]);

  // Cleanup global music when leaving /play
  useEffect(() => {
    return () => { pauseGlobalMusic(); };
  }, [pauseGlobalMusic]);

  // Inicialización y comprobación del Disclaimer local
  useEffect(() => {
    const savedMode = localStorage.getItem('input_mode');
    if (savedMode) setInputMode(savedMode as 'arrows' | 'wasd' | 'custom');
    const savedCustom = localStorage.getItem('custom_keys');
    if (savedCustom) {
      try { setCustomKeys(JSON.parse(savedCustom)); } catch (e) {}
    }

    const savedRecents = localStorage.getItem('play_recent');
    if (savedRecents) setRecentTracks(JSON.parse(savedRecents));
    
    setIsMounted(true);
  }, []);

  useEffect(() => {
    let cancelled = false;
    // Las portadas del CDN se precalientan en segundo plano sin bloquear la
    // entrada al hub: si el CDN tarda, el hub abre igual y las imágenes
    // terminan de cargar en la caché.
    for (const track of TRACKS_DATA.slice(0, 4)) {
      const image = new Image();
      image.decoding = 'async';
      image.src = trackCover(track.id);
    }
    const assets = Array.from(new Set(['/pwa/icon-512.png']));
    const total = assets.length + 1;
    let done = 0;
    const bump = () => {
      done += 1;
      if (!cancelled) setBootProgress(Math.min(99, Math.round((done / total) * 100)));
    };
    const loadImage = (src: string) =>
      new Promise<void>((resolve) => {
        const image = new Image();
        let settled = false;
        const finish = () => {
          if (settled) return;
          settled = true;
          bump();
          resolve();
        };
        image.onload = finish;
        image.onerror = finish;
        image.src = src;
        if (image.complete) finish();
      });
    const startedAt = Date.now();
    const fonts = (document.fonts?.ready ?? Promise.resolve()).then(() => bump());
    Promise.all([fonts, ...assets.map(loadImage)])
      .then(() => new Promise<void>((resolve) => {
        window.setTimeout(resolve, Math.max(0, 420 - (Date.now() - startedAt)));
      }))
      .then(() => {
        if (cancelled) return;
        setBootProgress(100);
        window.setTimeout(() => {
          if (!cancelled) setIsBooting(false);
        }, 180);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (user?.id) {
      setGuestName(user.display_name || user.username || 'Jugador');
      setGuestId(user.id);
      return;
    }
    const params = new URLSearchParams(window.location.search);
    const launcherName = params.get('name');
    const launcherUser = params.get('user');
    if (launcherName) {
      // Sesión online del launcher: identidad real aunque el webview no
      // tenga una sesión web propia.
      setGuestName(launcherName);
      setGuestId(launcherUser ? `@${launcherUser}` : `@${launcherName.toLowerCase()}`);
      const avatarParam = params.get('avatar') || '';
      setLauncherAvatar(avatarParam && isTrustedImageUrl(avatarParam) ? avatarParam : '');
      setLauncherSession(true);
    } else {
      setGuestName(getGuestName());
      setGuestId(getGuestId());
      setLauncherSession(false);
    }
    // VIP solo se acepta dentro del launcher (isTauri) y nunca en modo
    // invitado/offline: la URL solo la firma el launcher para staff/VIP.
    const vip = isTauri() && params.get('vip') === '1';
    setLauncherVipState(vip);
    setLauncherVip(vip);
  }, [user]);

  // Beatz en el header del juego (se ocultan si no hay sesión).
  useEffect(() => {
    if (!user?.id) {
      setPoints(null);
      return;
    }
    let alive = true;
    fetchEconomy()
      .then((snapshot) => {
        if (alive) setPoints(snapshot.wallet.points);
      })
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [user?.id]);

  // Sincronizar display settings con el engine y persistir
  useEffect(() => { activeSetScrollSpeed(scrollSpeed); localStorage.setItem('display_scroll_speed', String(scrollSpeed)); }, [scrollSpeed, activeSetScrollSpeed]);
  useEffect(() => { activeSetAudioOffset(audioOffset); localStorage.setItem('display_audio_offset', String(audioOffset)); }, [audioOffset, activeSetAudioOffset]);
  useEffect(() => { setShowEarlyLateEngine(showEarlyLate); localStorage.setItem('display_show_early_late', String(showEarlyLate)); }, [showEarlyLate, setShowEarlyLateEngine]);
  useEffect(() => { setMsPrecision(showPrecisionMS); localStorage.setItem('display_precision_ms', String(showPrecisionMS)); }, [showPrecisionMS, setMsPrecision]);
  useEffect(() => { localStorage.setItem('play_playlists', JSON.stringify(playlists)); }, [playlists]);
  useEffect(() => { localStorage.setItem('play_following', JSON.stringify(following)); }, [following]);

  // Reset page to 1 when filters/search change
  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery, filterCategory, selectedDifficulties, selectedAlbums, selectedAlbumKeys, selectorMode, searchUser, originFilter, unlockFilter, speedFilter, customSpeedFilter, selectedComplexity, selectedPlaylist, sortOrder]);

  // Click outside handlers for dropdowns
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (filtersRef.current && !filtersRef.current.contains(e.target as Node)) {
        setIsFiltersOpen(false);
        setShowPopularSub(false);
      }
      if (difficultyRef.current && !difficultyRef.current.contains(e.target as Node)) {
        setIsDifficultyOpen(false);
      }
      if (originRef.current && !originRef.current.contains(e.target as Node)) {
        setIsOriginOpen(false);
      }
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setIsMenuOpen(false);
      }
      if (albumsRef.current && !albumsRef.current.contains(e.target as Node)) {
        setIsAlbumsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Abrir el editor oficial desde el panel debug (`?studio=official`).
  useEffect(() => {
    if (studioParam === 'official') setPhase('crear');
  }, [studioParam]);

  // Handle track selection from URL param (e.g., from library "{t.pages.play.playNow}")
  useEffect(() => {
    const param = trackParam;
    if (param) {
      const track = TRACKS_DATA.find(t => t.id === param);
      if (track) setSelectedTrack(track);
      setPhase('solo');
    }
  }, []);

  useEffect(() => {
    if (isBooting || typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    if (params.get('order') && params.get('payment')) setPhase('tienda');
  }, [isBooting]);

  // --- MÚSICA DE STAGE (Prism Overture) + overlays de pausa/opciones ---
  const optionsOverlayOpen = isConfigOpen || rhythmorConfigOpen || isHelpOpen || isInfoOpen || isCreditsOpen
    || isRedesOpen || isMissionsOpen || isAchievementsOpen || isInventarioOpen || isAuthWarningOpen || isLeaderboardOpen || isPlaylistModalOpen
    || isPassOpen || isAccountOpen || isPremiumOpen;
  const miniPlayerActive = miniPlayerPlaying && (phase === 'solo' || phase === 'local') && !optionsOverlayOpen;
  const desiredStageTrack = optionsOverlayOpen
    ? OPTIONS_THEME.trackId
    : miniPlayerActive
      ? null
      : phase === 'game'
        ? (activeGameState.isPaused ? PAUSE_THEME.trackId : null)
        : phase === 'crear' && editorPreviewActive
          ? null
          : themeForPhase(phase).trackId;

  useEffect(() => {
    if (!isMounted) return;
    if (isBooting) {
      if (isMusicPlaying) pauseGlobalMusic();
      return;
    }
    if (desiredStageTrack === null) {
      if (isMusicPlaying) pauseGlobalMusic();
      return;
    }
    if (!isMusicPlaying || currentTrack !== desiredStageTrack) {
      playGlobalMusic(desiredStageTrack);
    }
  }, [phase, isMounted, isBooting, isMusicPlaying, currentTrack, activeGameState.isPaused, optionsOverlayOpen, miniPlayerPlaying, desiredStageTrack, pauseGlobalMusic, playGlobalMusic]);

  // Modal de noticias inteligente: se abre al entrar al hub si hay novedades pendientes.
  useEffect(() => {
    if (phase !== 'hub') return;
    const activeSeason = seasonCtx.data?.season;
    if (!activeSeason || newsAutoOpenedRef.current) return;
    if (isSeasonNewsPending(activeSeason.seasonKey, activeSeason.promoCode)) {
      newsAutoOpenedRef.current = true;
      setIsNewsOpen(true);
    }
  }, [phase, seasonCtx.data?.season]);

  const closeSeasonNews = useCallback(() => {
    setIsNewsOpen(false);
    const activeSeason = seasonCtx.data?.season;
    if (activeSeason) markSeasonNewsSeen(activeSeason.seasonKey, activeSeason.promoCode);
  }, [seasonCtx.data?.season]);

  // Reset hub sidebar when leaving hub
  useEffect(() => {
    if (phase !== 'hub') {
      setHubSidebarView('main');
    }
    if (phase !== 'crear') setEditorPreviewActive(false);
  }, [phase]);

  // Audio device detection
  useEffect(() => {
    const detectDevices = async () => {
      setScanningDevices(true);
      try {
        const devices = await navigator.mediaDevices.enumerateDevices();
        setAudioDeviceList(devices.filter(d => d.kind === 'audiooutput'));
        setInputDeviceList(devices.filter(d => d.kind === 'audioinput'));
      } finally {
        setScanningDevices(false);
      }
    };
    detectDevices();
    navigator.mediaDevices?.addEventListener('devicechange', detectDevices);
    return () => navigator.mediaDevices?.removeEventListener('devicechange', detectDevices);
  }, []);

  // Debug FPS counter & ping sim
  useEffect(() => {
    if (!showDebug) {
      setDebugFps(0); setDebugPing(0); setDebugLatency(0);
      return;
    }
    let running = true;
    const frame = () => {
      if (!running) return;
      debugFrameCount.current++;
      const now = performance.now();
      if (now - debugLastTime.current >= 1000) {
        setDebugFps(debugFrameCount.current);
        debugFrameCount.current = 0;
        debugLastTime.current = now;
        const ping = Math.round(Math.random() * 20 + 10);
        setDebugPing(ping);
        setDebugLatency(Math.round(ping * 0.8 + Math.random() * 5));
      }
      debugFrameRef.current = requestAnimationFrame(frame);
    };
    debugFrameRef.current = requestAnimationFrame(frame);
    return () => { running = false; cancelAnimationFrame(debugFrameRef.current); };
  }, [showDebug]);

  useEffect(() => {
    try { window.localStorage.setItem('muzic_favorite_albums', JSON.stringify(favoriteAlbums)); } catch { /* storage */ }
  }, [favoriteAlbums]);

  useEffect(() => {
    let alive = true;
    const loadUnlocks = () => {
      const headers: Record<string, string> = {};
      void (async () => {
        try {
          const { data: sessionData } = await supabase.auth.getSession();
          const token = sessionData?.session?.access_token;
          if (token) headers.Authorization = `Bearer ${token}`;
          const response = await fetch('/api/albums/unlocks', { cache: 'no-store', headers });
          if (!response.ok) return;
          const data = await response.json() as {
            completedAlbums?: string[];
            completedTracks?: string[];
            likedAlbums?: string[];
            profile?: UnlockContext['profile'];
          } | null;
          if (!alive || !data) return;
          setUnlockContext({
            completedAlbums: Array.isArray(data.completedAlbums) ? data.completedAlbums : [],
            completedTracks: Array.isArray(data.completedTracks) ? data.completedTracks : [],
            profile: data.profile ?? null,
          });
          if (Array.isArray(data.likedAlbums) && data.likedAlbums.length > 0) {
            setFavoriteAlbums((prev) => Array.from(new Set([...prev, ...data.likedAlbums!])));
          }
        } catch { /* sin contexto de desbloqueo */ }
      })();
    };
    void loadUnlocks();
    const onRefresh = () => loadUnlocks();
    window.addEventListener('muzic:album-progress', onRefresh);
    window.addEventListener('muzic:season-refresh', onRefresh);
    return () => {
      alive = false;
      window.removeEventListener('muzic:album-progress', onRefresh);
      window.removeEventListener('muzic:season-refresh', onRefresh);
    };
  }, [user?.id]);

  useEffect(() => {
    albumRunRef.current = albumRun;
  }, [albumRun]);

  useEffect(() => {
    if (!albumRun || !albumRun.sane || phase !== 'results') return;
    if (albumRun.results.length < albumRun.queue.length) return;
    if (albumRun.results.some((result) => result.failed)) return;
    const key = `${albumRun.startedAt}:${albumRun.album.id}`;
    if (albumRunCompletionRef.current === key) return;
    albumRunCompletionRef.current = key;
    const album = albumRun.album;
    void (async () => {
      try {
        const { data } = await supabase.auth.getSession();
        const token = data.session?.access_token;
        if (!token) return;
        const albumKey = albumEntryKey(album);
        const response = await fetch('/api/albums/complete', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
          body: JSON.stringify({
            album_key: albumKey,
            album_id: album.group === 'community' && /^[0-9a-f-]{36}$/i.test(album.id) ? album.id : null,
            album_name: album.name,
            sanity: true,
          }),
        });
        if (response.ok) {
          toast(`¡Álbum completado! ${album.name} quedó registrado en tu progreso.`, 'success');
          window.dispatchEvent(new Event('muzic:album-progress'));
        }
      } catch { /* la completion no rompe los resultados */ }
    })();
  }, [albumRun, phase, toast]);

  const albumUnlockCheck = useCallback((album: AlbumEntry): UnlockCheck => {
    const orderCheck = album.unlockByOrder || Boolean(album.unlockRequirements?.albums?.length || album.unlockRequirements?.tracks?.length)
      ? checkUnlockRequirements(album.unlockRequirements, unlockContext)
      : { unlocked: true, missingAlbums: [], missingTracks: [], missingInstructions: [], reasons: [] };
    return combineUnlockChecks(orderCheck, checkUnlockInstruction(album.unlockByInstruction, unlockContext));
  }, [unlockContext]);

  const trackUnlockCheck = useCallback((track: AlbumTrack): UnlockCheck => {
    const orderCheck = track.unlockByOrder || Boolean(track.unlockRequirements?.albums?.length || track.unlockRequirements?.tracks?.length)
      ? checkUnlockRequirements(track.unlockRequirements, unlockContext)
      : { unlocked: true, missingAlbums: [], missingTracks: [], missingInstructions: [], reasons: [] };
    return combineUnlockChecks(orderCheck, checkUnlockInstruction(track.unlockByInstruction, unlockContext));
  }, [unlockContext]);

  const toggleFavoriteAlbum = useCallback(async (album: AlbumEntry) => {
    const key = albumEntryKey(album);
    const desired = !favoriteAlbums.includes(key);
    setFavoriteAlbums((current) => desired ? [...current, key] : current.filter((item) => item !== key));
    setAlbumLikesCounts((current) => ({ ...current, [key]: Math.max(0, (current[key] ?? albumStats(album).totalLikes) + (desired ? 1 : -1)) }));
    try {
      const { data } = await supabase.auth.getSession();
      const token = data.session?.access_token;
      if (!token) return;
      const response = await fetch('/api/albums/like', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ album_key: key, liked: desired }),
      });
      const body = (await response.json().catch(() => ({}))) as { likes?: number };
      if (response.ok && typeof body.likes === 'number') {
        setAlbumLikesCounts((current) => ({ ...current, [key]: body.likes as number }));
      }
    } catch { /* contador local */ }
  }, [favoriteAlbums]);

  const openAlbumInfoByTrack = useCallback((track: Track | null) => {
    if (!track) return;
    const found = selectorAlbums.find((album) => album.tracks.some((item) => item.id === track.id))
      ?? selectorAlbums.find((album) => album.name === track.album);
    if (found) setAlbumInfoAlbum(found);
  }, [selectorAlbums]);

  const authHeader = useCallback(async (): Promise<Record<string, string>> => {
    try {
      const { data } = await supabase.auth.getSession();
      const token = data.session?.access_token;
      return token ? { Authorization: `Bearer ${token}` } : {};
    } catch { return {}; }
  }, []);

  const menuProfileFor = useCallback(async (kind: 'author' | 'uploader', track: Track) => {
    const direct = track.id.startsWith('community_') ? communityLevels.find((level) => `community_${level.id}` === track.id) : null;
    const localAuthor = track.id.startsWith('community_') ? (track.artist || 'Sin autor declarado') : 'MuzicMania';
    const localUploader = track.id.startsWith('community_') ? ((track as { uploadedBy?: string }).uploadedBy || 'Sin declarar') : 'MuzicMania';
    const name = kind === 'uploader' ? localUploader : localAuthor;
    if (selectedTrack?.id === track.id) {
      const cached = resolvedTrackProfiles[kind];
      if (cached) return cached;
    }
    if (kind === 'uploader' && direct?.user_id) {
      return fetchProfileLookup({ userId: direct.user_id });
    }
    if (kind === 'author' && direct?.artist_user_id) {
      return fetchProfileLookup({ userId: direct.artist_user_id });
    }
    return fetchProfileLookup({ q: name });
  }, [communityLevels, resolvedTrackProfiles, selectedTrack?.id]);

  const followMenuProfile = useCallback(async (kind: 'author' | 'uploader', track: Track) => {
    if (!user?.id) { toast('Inicia sesión para seguir a este artista.', 'error'); return; }
    const name = kind === 'uploader' ? (track.id.startsWith('community_') ? ((track as { uploadedBy?: string }).uploadedBy || track.artist) : 'MuzicMania') : track.artist;
    const profile = await menuProfileFor(kind, track);
    if (!profile?.id) { toast('Esta identidad no está asociada a una cuenta de MuzicMania.', 'error'); return; }
    const response = await fetch('/api/follow', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...(await authHeader()) },
      body: JSON.stringify({ userId: profile.id }),
    });
    if (!response.ok) { toast('No se pudo seguir a esta cuenta.', 'error'); return; }
    toast(`Ahora sigues a ${profile.display_name || profile.username || name}.`, 'success');
  }, [authHeader, menuProfileFor, toast, user?.id]);

  const toggleBlockMenuProfile = useCallback(async (kind: 'author' | 'uploader', track: Track) => {
    if (!user?.id) { toast('Inicia sesión para bloquear a este artista o publicador.', 'error'); return; }
    const profile = await menuProfileFor(kind, track);
    if (!profile?.id) { toast('Esta identidad no está asociada a una cuenta de MuzicMania.', 'error'); return; }
    try {
      const headers = await authHeader();
      const stateRes = await fetch(`/api/relations/block?targetId=${encodeURIComponent(profile.id)}`, { cache: 'no-store', headers });
      const stateBody = await stateRes.json().catch(() => ({})) as { blocked?: boolean };
      const currentlyBlocked = Boolean(stateBody.blocked);
      const response = await fetch('/api/relations/block', {
        method: currentlyBlocked ? 'DELETE' : 'POST',
        headers: { 'Content-Type': 'application/json', ...headers },
        body: JSON.stringify({ targetId: profile.id }),
      });
      if (!response.ok) { toast('No se pudo actualizar el bloqueo.', 'error'); return; }
      toast(currentlyBlocked ? `Desbloqueaste a ${profile.display_name || profile.username || 'esta cuenta'}.` : `Bloqueaste a ${profile.display_name || profile.username || 'esta cuenta'}.`, 'success');
    } catch {
      toast('No se pudo actualizar el bloqueo.', 'error');
    }
  }, [authHeader, menuProfileFor, toast, user?.id]);

  const resendArtistCertificate = useCallback(async (levelId: string) => {
    if (!user?.id) { toast('Inicia sesión para reenviar el certificado de artista.', 'error'); return; }
    const response = await fetch('/api/artist-mentions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...(await authHeader()) },
      body: JSON.stringify({ action: 'resend', level_id: levelId }),
    });
    const body = await response.json().catch(() => ({})) as { error?: string; already?: boolean; status?: string };
    if (!response.ok) {
      const map: Record<string, string> = { no_artist_linked: 'Este nivel no tiene un artista enlazado. Edítalo en Rhythmor para asignarlo.', forbidden: 'Solo el publicador dueño del nivel puede reenviar el certificado.' };
      toast(map[body.error ?? ''] || 'No se pudo reenviar el certificado de artista.', 'error');
      return;
    }
    toast(body.already ? 'El artista ya aceptó este certificado.' : 'Notificación de certificado de artista reenviada.', 'success');
  }, [authHeader, toast, user?.id]);

  const revokeArtistCertificate = useCallback(async (levelId: string) => {
    if (!user?.id) { toast('Inicia sesión para quitar el certificado de artista.', 'error'); return; }
    if (typeof window !== 'undefined' && !window.confirm('¿Quitar el certificado y crédito de artista de este nivel? El artista recibirá una notificación.')) return;
    const response = await fetch('/api/artist-mentions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...(await authHeader()) },
      body: JSON.stringify({ action: 'revoke', level_id: levelId }),
    });
    const body = await response.json().catch(() => ({})) as { error?: string };
    if (!response.ok) {
      toast(body.error === 'forbidden' ? 'Solo el publicador dueño del nivel puede quitar el certificado.' : 'No se pudo quitar el certificado de artista.', 'error');
      return;
    }
    setCommunityLevels((current) => current.map((level) => level.id === levelId ? { ...level, artist_user_id: null } : level));
    toast('Certificado de artista retirado del nivel.', 'success');
  }, [authHeader, toast, user?.id]);

  const shareProfileForTrack = useCallback(async (kind: 'author' | 'uploader', track: Track) => {
    const profile = await menuProfileFor(kind, track);
    const name = kind === 'uploader' ? ((track as { uploadedBy?: string }).uploadedBy || track.artist) : track.artist;
    if (!profile?.id && !profile?.username) {
      toast(`${kind === 'uploader' ? 'El publicador' : 'El artista'} no está asociado a una cuenta de MuzicMania.`, 'error');
      return;
    }
    const url = profile.username
      ? `${window.location.origin}/profile/@${encodeURIComponent(profile.username)}`
      : `${window.location.origin}/profile/${encodeURIComponent(profile.id)}`;
    setShareTarget({
      title: `${profile.display_name || profile.username || name} · MuzicMania`,
      text: `Mira el perfil de ${kind === 'uploader' ? 'publicador' : 'artista'} de ${profile.display_name || profile.username || name} en MuzicMania.`,
      url,
    });
  }, [menuProfileFor, toast]);

  const trackMenuActions = useCallback((track: Track): MenuAction[] => {
    const localLevel = track.id.startsWith('community_') ? communityLevels.find((level) => level.id === track.id.slice('community_'.length)) : null;
    const isOwnPublished = Boolean(localLevel && user?.id && localLevel.user_id === user.id && localLevel.status === 'published' && !localLevel.archived);
    const authorName = track.id.startsWith('community_') ? (track.artist || 'Sin autor declarado') : 'MuzicMania';
    const uploaderName = track.id.startsWith('community_') ? ((track as { uploadedBy?: string }).uploadedBy || 'Sin declarar') : 'MuzicMania';
    const hasArtistLink = Boolean(localLevel?.artist_user_id);
    return [
      { id: 'open', label: 'Abrir detalle', description: 'Ver información completa del track', icon: 'info', onSelect: () => { setSelectorMode('tracks'); setSelectedAlbumId(null); setSelectedTrack(track); } },
      { id: 'play', label: 'Jugar ahora', description: 'Iniciar quickplay del track', icon: 'play', color: '#22d3ee', onSelect: () => { startTrackFromSelector(track); } },
      { id: 'share', label: 'Compartir track', description: 'Compartir del sistema, copiar enlace o QR', icon: 'share', color: '#38bdf8', onSelect: () => {
        const localLevelId = track.id.startsWith('community_') ? track.id.slice('community_'.length) : null;
        const url = `${window.location.origin}/play?${localLevelId ? `level=${encodeURIComponent(localLevelId)}` : `track=${encodeURIComponent(track.id)}`}`;
        setShareTarget({ title: `${track.name} · MuzicMania`, text: `Juega "${track.name}" en MuzicMania — dificultad ${track.difficulty}, ${track.bpm} BPM.`, url });
      } },
      { id: 'follow-artist', label: 'Seguir artista', description: authorName, icon: 'user', color: '#a855f7', hidden: authorName === 'MuzicMania' || authorName === uploaderName, onSelect: () => followMenuProfile('author', track) },
      { id: 'follow-publisher', label: 'Seguir publicador', description: uploaderName, icon: 'users', color: '#38bdf8', hidden: uploaderName === 'MuzicMania', onSelect: () => followMenuProfile('uploader', track) },
      { id: 'block-artist', label: 'Bloquear / desbloquear artista', icon: 'shield', color: '#fb7185', hidden: authorName === 'MuzicMania', onSelect: () => toggleBlockMenuProfile('author', track) },
      { id: 'block-publisher', label: 'Bloquear / desbloquear publicador', icon: 'lock', color: '#fb7185', hidden: uploaderName === 'MuzicMania', onSelect: () => toggleBlockMenuProfile('uploader', track) },
      { id: 'edit', label: 'Editar nivel publicado', description: 'Abrir en Rhythmor', icon: 'edit', color: '#34d399', hidden: !isOwnPublished, onSelect: async () => {
        if (!localLevel) return;
        setEditorSeedLevelId(localLevel.id);
        setEditorSeedLevelNonce((value) => value + 1);
        setStudioMounted(true);
        setPhase('crear');
      } },
      { id: 'resend-artist', label: hasArtistLink ? 'Reenviar certificado de artista' : 'Certificado de artista', description: hasArtistLink ? 'Reenviar notificación de aceptación' : 'Asigna un artista en el editor para emitirlo', icon: 'verified', color: '#e879f9', hidden: !isOwnPublished, disabled: !hasArtistLink, onSelect: async () => { if (localLevel) await resendArtistCertificate(localLevel.id); } },
      { id: 'revoke-artist', label: 'Quitar certificado de artista', description: 'Retira el crédito y notifica al artista', icon: 'close', color: '#fb7185', hidden: !isOwnPublished || !hasArtistLink, onSelect: async () => { if (localLevel) await revokeArtistCertificate(localLevel.id); } },
      { id: 'share-artist', label: 'Compartir perfil de artista', description: authorName, icon: 'share', color: '#a855f7', hidden: authorName === 'MuzicMania', onSelect: () => shareProfileForTrack('author', track) },
      { id: 'share-publisher', label: 'Compartir perfil de publicador', description: uploaderName, icon: 'share', color: '#38bdf8', hidden: uploaderName === 'MuzicMania', onSelect: () => shareProfileForTrack('uploader', track) },
      { id: 'report-level', label: 'Denunciar nivel', description: 'Incluye copyright y contenido robado', icon: 'flag', color: '#f43f5e', danger: true, onSelect: () => setReportModal({ targetType: 'level', target: `level:${track.id}`, label: track.name, targetRef: track.id }) },
      { id: 'report-artist', label: 'Denunciar artista', description: authorName, icon: 'flag', color: '#f43f5e', danger: true, hidden: authorName === 'MuzicMania', onSelect: () => setReportModal({ targetType: 'artist', target: authorName, label: authorName, targetRef: `artist:${track.id}` }) },
      { id: 'report-publisher', label: 'Denunciar publicador', description: uploaderName, icon: 'flag', color: '#f43f5e', danger: true, hidden: uploaderName === 'MuzicMania', onSelect: () => setReportModal({ targetType: 'publisher', target: uploaderName, label: uploaderName, targetRef: `publisher:${track.id}` }) },
    ];
  }, [communityLevels, followMenuProfile, resendArtistCertificate, revokeArtistCertificate, shareProfileForTrack, toggleBlockMenuProfile, user?.id]);

  const toggleLike = async (e: React.MouseEvent, trackId: string) => {
    e.stopPropagation();
    let token: string | undefined;
    try {
      const { data } = await supabase.auth.getSession();
      token = data.session?.access_token;
    } catch {
      token = undefined;
    }
    if (!token) {
      if (document.fullscreenElement) document.exitFullscreen();
      setIsAuthWarningOpen(true);
      return;
    }

    const desired = !favorites.includes(trackId);
    try {
      const res = await fetch('/api/tracks/like', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ track_id: trackId, liked: desired }),
      });
      if (res.status === 401) {
        if (document.fullscreenElement) document.exitFullscreen();
        setIsAuthWarningOpen(true);
        return;
      }
      const data = (await res.json().catch(() => ({}))) as {
        liked?: boolean;
        likes?: number;
        plays?: number;
        error?: string;
      };
      if (!res.ok) {
        toast('No se pudo guardar el like. Inténtalo de nuevo.', 'error');
        return;
      }
      setFavorites((prev) =>
        data.liked
          ? prev.includes(trackId) ? prev : [...prev, trackId]
          : prev.filter((id) => id !== trackId),
      );
      if (typeof data.likes === 'number') {
        const likes = data.likes;
        setRealLikes((prev) => ({ ...prev, [trackId]: likes }));
      }
      if (typeof data.plays === 'number') {
        const plays = data.plays;
        setRealPlays((prev) => ({ ...prev, [trackId]: plays }));
      }
      toast(data.liked ? '¡Track calificado positivamente!' : 'Like eliminado', 'success');
    } catch {
      toast('No se pudo guardar el like. Inténtalo de nuevo.', 'error');
    }
  };

  const handleAcceptDisclaimer = () => {
    playGlobalMusic();
    if (phoneMode) {
      setPhase('hub');
      return;
    }
    const hasConfiguredKeys = localStorage.getItem('input_mode');
    const hasSeenIntro = localStorage.getItem('play_intro_seen');

    if (hasConfiguredKeys && hasSeenIntro) {
      setPhase('hub');
    } else {
      setPhase('intro');
    }
  };

  const handleFinishIntro = () => {
    localStorage.setItem('play_intro_seen', 'true');
    if (phoneMode) setShowTouchSetup(true);
    setPhase('hub');
  };

  const createPlaylist = (name: string) => {
    if (!name.trim()) return;
    setPlaylists(prev => [...prev, { name: name.trim(), tracks: [] }]);
    setNewPlaylistName('');
  };
  const deletePlaylist = (name: string) => {
    setPlaylists(prev => prev.filter(p => p.name !== name));
    if (selectedPlaylist === name) setSelectedPlaylist(null);
  };
  const addTrackToPlaylist = (playlistName: string, trackId: string) => {
    setPlaylists(prev => prev.map(p =>
      p.name === playlistName && !p.tracks.includes(trackId)
        ? { ...p, tracks: [...p.tracks, trackId] }
        : p
    ));
  };
  const removeTrackFromPlaylist = (playlistName: string, trackId: string) => {
    setPlaylists(prev => prev.map(p =>
      p.name === playlistName ? { ...p, tracks: p.tracks.filter(t => t !== trackId) } : p
    ));
  };
  const toggleTrackInPlaylist = (playlistName: string, trackId: string) => {
    const pl = playlists.find(p => p.name === playlistName);
    if (!pl) return;
    if (pl.tracks.includes(trackId)) removeTrackFromPlaylist(playlistName, trackId);
    else addTrackToPlaylist(playlistName, trackId);
  };

  const saveInputMode = (mode: 'arrows' | 'wasd' | 'custom') => {
    setInputMode(mode);
    localStorage.setItem('input_mode', mode);
  };

  const persistTouchSetup = () => {
    try {
      localStorage.setItem('touch_size', String(touchSize));
      localStorage.setItem('touch_bottom', String(touchBottom));
      localStorage.setItem('touch_layout', touchLayout);
      localStorage.setItem('display_tactile', 'true');
      localStorage.setItem('muzic_mobile_controls_configured', '1');
    } catch { /* noop */ }
    try {
      const url = new URL(window.location.href);
      if (url.searchParams.get('controls') === '1') {
        url.searchParams.delete('controls');
        window.history.replaceState({}, '', url.toString());
      }
    } catch { /* noop */ }
    setTactileControls(true);
    setShowTouchSetup(false);
    toast('Controles táctiles guardados.', 'success');
  };

  // Listener para capturar y asignar la nueva tecla
  useEffect(() => {
    if (phoneMode || editingKeyIndex === null) return;
    const handleKeyAssign = (e: KeyboardEvent) => {
      e.preventDefault();
      const newKeys = [...customKeys] as [string, string, string, string];
      newKeys[editingKeyIndex] = e.code;
      setCustomKeys(newKeys);
      localStorage.setItem('custom_keys', JSON.stringify(newKeys));
      setEditingKeyIndex(null);
    };
    window.addEventListener('keydown', handleKeyAssign, { once: true });
    return () => window.removeEventListener('keydown', handleKeyAssign);
  }, [editingKeyIndex, customKeys, mobileApp]);

  const [retryKey, setRetryKey] = useState(0);
  const [loadingProgress, setLoadingProgress] = useState(0);
  const [loadingLabel, setLoadingLabel] = useState('Preparando recursos…');
  const startAttemptRef = useRef(0);

  const handleStartGame = (trackOverride?: Track | null, levelOverride?: LoadedLevel | null, options?: { playtest?: boolean; complexityOverride?: ChartComplexity; speedMultiplier?: number; preserveAlbumRun?: boolean }): boolean => {
    const track = trackOverride || selectedTrack;
    if (!track) return false;
    if (phase === 'solo' || phase === 'local') returnPhaseRef.current = phase;
    if (!options?.preserveAlbumRun) {
      albumRunRef.current = null;
      setAlbumRun(null);
      albumRunCompletionRef.current = null;
    }
    const effectiveComplexity = options?.complexityOverride ?? selectedComplexity;
    if (!levelOverride && track.id.startsWith('community_')) {
      void startCommunityLevelById(track.id.slice('community_'.length), options);
      return true;
    }
    // Cualquier partida (solo, online, evento, editor) entra SIEMPRE en modo
    // juego: nunca debe quedarse la presentación web ni el chrome del sitio.
    setPresentationMode('game');
    multiplayerRoomRef.current = null;
    setMultiplayerStandings(null);
    skipSaveRef.current = false;
    playtestTrackIdRef.current = options?.playtest ? track.id : null;
    setPlaytestActive(Boolean(options?.playtest));
    if (options?.playtest) {
      localDuelRef.current = null;
      setLocalDuel(null);
    }
    
    // Clear any stale timers from previous games
    if (loadingTimeoutRef.current) { clearTimeout(loadingTimeoutRef.current); loadingTimeoutRef.current = null; }
    if (countdownIntervalRef.current) { clearInterval(countdownIntervalRef.current); countdownIntervalRef.current = null; }
    if (gameFinishedTimeoutRef.current) { clearTimeout(gameFinishedTimeoutRef.current); gameFinishedTimeoutRef.current = null; }
    
    activeStopGame();
    gameActiveRef.current = true;
    const seasonalTrack = track as Track & { seasonalEvent?: boolean; eventKey?: string };
    activeEventKeyRef.current = seasonalTrack.seasonalEvent ? (seasonalTrack.eventKey ?? null) : null;
    setSelectedTrack(track);
    setLoadError(null);
    if (options?.complexityOverride) setSelectedComplexity(options.complexityOverride);
    const baseLevel = getLevel(track.id, effectiveComplexity);
    const rawLevel = levelOverride ?? (baseLevel ? officialOverridesRef.current[track.id] : null) ?? baseLevel;
    if (!rawLevel) {
      setLoadError('No se pudo cargar el nivel. Es posible que los archivos de datos estén corruptos o faltantes.');
      setPhase('game');
      setIsLoading(false);
      return false;
    }
    const speedMultiplier = Math.max(1, Number(options?.speedMultiplier) || 1);
    const level: LoadedLevel = speedMultiplier > 1
      ? {
          ...rawLevel,
          config: {
            ...rawLevel.config,
            complexitySpeed: clampChartSpeed((rawLevel.config.complexitySpeed ?? COMPLEXITY_SPEEDS[effectiveComplexity] ?? 1) * speedMultiplier, COMPLEXITY_SPEEDS[effectiveComplexity] ?? 1),
            trackSpeed: Math.min(2, clampTrackSpeed((rawLevel.config.trackSpeed ?? 1) * speedMultiplier, 1)),
          },
        }
      : rawLevel;
    if (options?.playtest) playtestRestartRef.current = { track, level };
    setCurrentLevel(null as any);
    setRetryKey(k => k + 1);

    scoreSessionPromiseRef.current = null;
    if (user && !options?.playtest) {
      const difficulty = level.config.difficulty ?? (track as { difficulty?: string | null }).difficulty ?? null;
      scoreSessionPromiseRef.current = (async () => {
        try {
          const { data } = await supabase.auth.getSession();
          const token = data.session?.access_token;
          if (!token) return null;
          const response = await fetch('/api/scores/session', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
            body: JSON.stringify({ track_id: track.id, difficulty }),
          });
          if (!response.ok) return null;
          const payload = await response.json().catch(() => null) as { session?: { id?: string } } | null;
          return payload?.session?.id ?? null;
        } catch {
          return null;
        }
      })();
    }

    const newRecent = [track.id, ...recentTracks.filter(id => id !== track.id)].slice(0, 10);
    setRecentTracks(newRecent);
    try { localStorage.setItem('play_recent', JSON.stringify(newRecent)); } catch { /* storage */ }

    const attemptId = ++startAttemptRef.current;
    setLoadingProgress(2);
    setLoadingLabel('Preparando recursos del nivel…');
    setPhase('game');
    setIsLoading(true);
    setResumeCountdown(null);
    // Actividad no recuperable activa (juego en curso): navegar pide confirmación.
    beginActivity('game');
    
    // Store level/chart for delayed start in unified countdown
    const notes = level.chart.notes.map((n, i) => ({
      time: n.time,
      lane: n.lane,
      type: n.type,
      endTime: n.endTime,
      hitEvents: n.hitEvents,
      missEvents: n.missEvents,
      skin: n.skin,
      id: `n_${i}`,
    }));
    pendingGameDataRef.current = { notes, level };
    countdownPurposeRef.current = 'start';

    // Precarga real de fondos, imágenes, elementos y audio antes de contar 3-2-1.
    void preloadLevelAssets(level, track, (percent, label) => {
      if (attemptId !== startAttemptRef.current || !gameActiveRef.current) return;
      setLoadingProgress(percent);
      setLoadingLabel(label);
    }).finally(() => {
      if (attemptId !== startAttemptRef.current || !gameActiveRef.current) return;
      setCurrentLevel(level);
      setLoadingProgress(100);
      setLoadingLabel('Nivel listo');
      setIsLoading(false);
      setResumeCountdown(3);
    });
    return true;
  };

  const startSeasonEventLevel = (eventKey: string): boolean => {
    let eventSeason = getSeasonByEventKey(eventKey);
    const agendaEvent = seasonCtx.data?.agenda?.active?.event?.find((entry) => entry.key === eventKey) ?? null;
    if (!eventSeason && agendaEvent && seasonCtx.data?.season) {
      const payload = (agendaEvent.payload ?? {}) as Record<string, unknown>;
      const rawTrackId = payload.track_id ?? payload.trackId ?? (payload.song && typeof payload.song === 'object' ? (payload.song as Record<string, unknown>).trackId : null);
      const matchedMonth = typeof rawTrackId === 'string'
        ? SEASON_CONFIGS.find((config) => config.song.trackId === rawTrackId)?.month
        : undefined;
      const baseSeason = seasonCtx.data.season;
      eventSeason = {
        ...baseSeason,
        month: matchedMonth ?? baseSeason.month,
        eventKey,
        song: {
          ...baseSeason.song,
          trackId: typeof rawTrackId === 'string' && rawTrackId.trim() ? rawTrackId.trim() : baseSeason.song.trackId,
        },
        eventTitle: { en: agendaEvent.title, es: agendaEvent.titleEs || agendaEvent.title },
      } as unknown as NonNullable<ReturnType<typeof getSeasonByEventKey>>;
    }
    if (!eventSeason) {
      toast('Evento no encontrado.', 'error');
      return false;
    }
    const currentSeasonKey = seasonCtx.data?.season?.seasonKey ?? getSeasonForDate().seasonKey;
    const isActiveAgendaEvent = Boolean(agendaEvent) || (seasonCtx.data?.season?.eventKey === eventKey);
    if (eventSeason.seasonKey !== currentSeasonKey && !isActiveAgendaEvent) {
      const completed = seasonCtx.data?.viewer?.eventCompletions?.some((row) => row.event_key === eventKey);
      if (!completed) {
        toast('Este evento ya terminó. Complétalo durante su temporada para desbloquearlo en la Librería.', 'error');
        return false;
      }
    }
    const loadedEvent = getSeasonEventLevel(eventSeason);
    if (!loadedEvent) return false;
    activeEventKeyRef.current = eventKey;
    handleStartGame(loadedEvent.track as unknown as Track, loadedEvent.level);
    return true;
  };

  // Arranque automático del evento de temporada desde `/play?event=<eventKey>`.
  useEffect(() => {
    if (!eventParam) {
      eventStartedForRef.current = null;
      return;
    }
    if (isBooting || !storeHydrated) return;
    if (eventStartedForRef.current === eventParam) return;
    const timer = setTimeout(() => {
      if (startSeasonEventLevel(eventParam)) eventStartedForRef.current = eventParam;
    }, 160);
    return () => clearTimeout(timer);
  }, [eventParam, isBooting, storeHydrated, seasonCtx.data?.viewer?.eventCompletions]);

  const handleMultiplayerPlay = (payload: { level?: CustomLevelDetail; trackId?: string; roomId: string }): boolean => {
    let started = false;
    if (payload.level) {
      started = handleStartCustomLevel(payload.level);
    } else {
      const track = TRACKS_DATA.find((item) => item.id === payload.trackId);
      if (track) started = handleStartGame(track);
    }
    if (!started) return false;
    // Se guarda DESPUÉS de arrancar porque handleStartGame limpia la sala
    // anterior; así el cierre de página y el reporte de fin conservan la sala.
    multiplayerRoomRef.current = payload.roomId;
    setMultiplayerChatRoom(payload.roomId);
    onlineResultRoomRef.current = null;
    setRankedResult(null);
    return true;
  };

  const handleStartCustomLevel = (level: CustomLevelDetail, options?: { playtest?: boolean; complexityOverride?: ChartComplexity; speedMultiplier?: number; preserveAlbumRun?: boolean }): boolean => {
    const baseTrack = TRACKS_DATA.find((item) => item.id === level.track_id);
    const chosenComplexity = options?.complexityOverride ?? selectedComplexity;
    const audioUrl = String(level.audio_url ?? '').trim();
    const customBackgroundUrl = typeof level.chart?.meta?.backgroundUrl === 'string' ? level.chart.meta.backgroundUrl.trim() : '';
    const customBannerUrl = customBackgroundUrl || level.cover_url || '';
    // Variante según la complejidad seleccionada por el jugador (easy/normal/hard).
    const chosenVariant = level.chart?.variants?.[chosenComplexity];
    const chosenNotes = chosenVariant?.notes ?? level.chart?.notes ?? [];
    const chosenEvents = chosenVariant?.events ?? level.chart?.events ?? [];
    const chosenElements = chosenVariant?.elements ?? level.chart?.elements ?? [];
    const chosenOffset = Number(chosenVariant?.offset ?? level.chart_offset ?? level.chart?.offset ?? 0) || 0;
    const ratingStars = Math.max(0, Math.min(20, Math.round(Number(level.chart?.meta?.difficultyRating) || (level.difficulty === 'Unclassified' ? 0 : 5))));
    const complexitySpeed = clampChartSpeed(chosenVariant?.speed ?? (level.chart?.meta as { speed?: number } | undefined)?.speed, COMPLEXITY_SPEEDS[chosenComplexity] ?? 1);
    const trackSpeed = clampTrackSpeed(chosenVariant?.trackSpeed ?? (level.chart?.meta as { trackSpeed?: number } | undefined)?.trackSpeed, 1);
    if (!baseTrack && !audioUrl) {
      toast('La canción de este nivel ya no está disponible.', 'error');
      return false;
    }
    const base = baseTrack ? getLevel(baseTrack.id, chosenComplexity) : null;
    const durationSec = Number(level.duration_sec) > 0
      ? Number(level.duration_sec)
      : (baseTrack?.duration_sec ?? base?.config.durationSec ?? 180);
    const isOwnLevel = Boolean(level.user_id && user?.id && level.user_id === user.id);
    const uploadedBy = level.official
      ? 'MuzicMania'
      : (level.uploaded_by || level.publisher?.display_name || level.publisher?.username || (isOwnLevel ? (user?.display_name || user?.username || 'Tú') : 'Sin declarar'));
    const artist = level.official
      ? 'MuzicMania'
      : (level.author || level.artist || (uploadedBy !== 'Sin declarar' ? uploadedBy : '') || 'Sin autor declarado');
    const albumName = level.album?.name?.trim() || 'Álbum no declarado';
    const licenseLabel = level.license ? `Licencia: ${level.license}` : 'Contenido comunitario';
    const communityTrack: Track = baseTrack
      ? {
          ...baseTrack,
          id: `community_${level.id}`,
          name: level.title,
          artist,
          album: albumName,
          duration: `${Math.floor(durationSec / 60)}:${String(Math.floor(durationSec % 60)).padStart(2, '0')}`,
          duration_sec: durationSec,
          bpm: Number(level.bpm) || baseTrack.bpm,
          difficulty: level.difficulty,
          stars: ratingStars,
          plays: Number(level.plays ?? 0),
          likes: Number(level.likes ?? 0),
          url: audioUrl || baseTrack.url,
          cover_url: level.cover_url || baseTrack.cover_url,
          disc_url: level.disc_url || undefined,
          description: level.description || baseTrack.description,
          copyright: licenseLabel,
        }
      : {
          id: `community_${level.id}`,
          name: level.title,
          artist,
          album: albumName,
          duration: `${Math.floor(durationSec / 60)}:${String(Math.floor(durationSec % 60)).padStart(2, '0')}`,
          duration_sec: durationSec,
          bpm: Number(level.bpm) || 120,
          difficulty: level.difficulty,
          stars: ratingStars,
          plays: Number(level.plays ?? 0),
          downloads: 0,
          likes: Number(level.likes ?? 0),
          colorKey: 'cyan',
          bgColor: '#05021a',
          hexColor: '#00e5ff',
          hexColor2: '#a855f7',
          grad: 'from-cyan-400 to-fuchsia-500',
          url: audioUrl,
          cover_url: level.cover_url || undefined,
          disc_url: level.disc_url || undefined,
          on_soundcloud: false,
          description: level.description || '',
          copyright: licenseLabel,
          release_date: (level.created_at || '').slice(0, 10),
        };
    const baseConfig: LevelConfig = base?.config ?? {
      formatVersion: '1.0',
      id: level.track_id || communityTrack.id,
      title: level.title,
      artist,
      album: albumName,
      uploadedBy,
      uploadedById: level.user_id,
      verified: Boolean(level.official),
      description: level.description || '',
      copyright: licenseLabel,
      releaseDate: (level.created_at || '').slice(0, 10),
      durationSec,
      bpm: Number(level.bpm) || 120,
      offset: chosenOffset,
      difficulty: level.difficulty,
      difficultyRating: ratingStars,
      safeForWork: true,
      colors: { primary: '#00e5ff', secondary: '#a855f7', background: '#05021a', gradient: 'from-cyan-400 to-fuchsia-500' },
      files: { audio: audioUrl, banner: customBannerUrl, disc: level.disc_url || level.cover_url || '' },
      discUrl: level.disc_url || undefined,
      backgroundUrl: customBackgroundUrl || undefined,
      endDelaySec: (() => {
        const value = Number(level.chart?.meta?.endDelaySec);
        return Number.isFinite(value) ? Math.max(1, Math.min(8, value)) : 2.3;
      })(),
      complexitySpeed,
      trackSpeed,
      stats: { plays: Number(level.plays ?? 0), downloads: 0, likes: Number(level.likes ?? 0), globalRecordScore: 0, globalRecordUser: '' },
    };
    const custom: LoadedLevel = {
      config: {
        ...baseConfig,
        id: `custom_${level.id}`,
        title: level.title,
        artist,
        album: albumName,
        uploadedBy,
        uploadedById: level.user_id,
        verified: false,
        description: level.description,
        copyright: licenseLabel,
        difficulty: level.difficulty,
        difficultyRating: ratingStars,
        bpm: Number(level.bpm) || baseConfig.bpm,
        offset: chosenOffset,
        durationSec,
        stats: { ...baseConfig.stats, plays: Number(level.plays ?? 0), likes: Number(level.likes ?? 0) },
        files: {
          audio: audioUrl || baseConfig.files.audio,
          banner: customBannerUrl || baseConfig.files.banner,
          disc: level.disc_url || level.cover_url || baseConfig.files.disc,
        },
      },
      chart: {
        formatVersion: level.chart?.formatVersion ?? '1.0',
        offset: chosenOffset,
        notes: Array.isArray(chosenNotes) ? chosenNotes : [],
        ...(Array.isArray(chosenEvents) && chosenEvents.length > 0 ? { events: chosenEvents } : {}),
        ...(Array.isArray(chosenElements) && chosenElements.length > 0 ? { elements: chosenElements } : {}),
        ...(level.chart?.scene ? { scene: level.chart.scene } : {}),
      },
      events: {
        formatVersion: '1.0',
        events: [
          ...(Array.isArray(chosenEvents) && chosenEvents.length > 0
            ? chosenEvents
            : (base?.events.events ?? [])),
          ...((Array.isArray(level.chart?.speedKeyframes) ? level.chart!.speedKeyframes : []).flatMap((frame) => {
            const out: LevelEvent[] = [];
            // Los keyframes guardan velocidad absoluta de caída; el evento speed_change es multiplicador sobre la velocidad base de la complejidad.
            if (frame.speed !== undefined) out.push({ time: frame.time, type: 'speed_change', data: clampChartSpeed((Number(frame.speed) || complexitySpeed) / Math.max(0.25, complexitySpeed), 1), easing: frame.easing });
            if (frame.trackSpeed !== undefined) out.push({ time: frame.time, type: 'track_speed_change', data: clampTrackSpeed(frame.trackSpeed), easing: frame.easing });
            return out;
          })),
        ].sort((a, b) => a.time - b.time),
      },
    };
    const playtest = Boolean(options?.playtest || level.status !== 'published' || String(level.id).startsWith('draft_'));
    return handleStartGame(communityTrack, custom, { playtest, complexityOverride: chosenComplexity, speedMultiplier: options?.speedMultiplier, preserveAlbumRun: options?.preserveAlbumRun });
  };

  async function startCommunityLevelById(levelId: string, options?: { playtest?: boolean; complexityOverride?: ChartComplexity; speedMultiplier?: number; preserveAlbumRun?: boolean }) {
    try {
      const response = await fetch(`/api/levels/${encodeURIComponent(levelId)}`, { cache: 'no-store' });
      if (!response.ok) throw new Error('level_not_found');
      const data = (await response.json()) as { level?: CustomLevelDetail };
      if (data.level) handleStartCustomLevel(data.level, options);
      else throw new Error('level_not_found');
    } catch {
      toast('No se pudo cargar el nivel comunitario.', 'error');
    }
  }

  const startEventSpecialTarget = (trackId: string | null | undefined, fallbackEventKey?: string) => {
    const clean = String(trackId ?? '').trim();
    if (fallbackEventKey) activeEventKeyRef.current = fallbackEventKey;
    if (!clean) {
      if (fallbackEventKey) startSeasonEventLevel(fallbackEventKey);
      return;
    }
    const officialTrack = TRACKS_DATA.find((item) => item.id === clean);
    if (officialTrack) {
      handleStartGame(officialTrack);
      return;
    }
    if (getSeasonByEventKey(clean) || clean.startsWith('event_')) {
      if (startSeasonEventLevel(clean)) return;
    }
    if (fallbackEventKey && getSeasonByEventKey(fallbackEventKey)) {
      // El track del evento especial puede ser el propio evento de temporada.
      if (fallbackEventKey === clean) {
        startSeasonEventLevel(fallbackEventKey);
        return;
      }
    }
    void startCommunityLevelById(clean);
  };

  const startTrackFromSelector = (track: Track) => {
    const selectorTrack = selectorTracks.find((item) => item.id === track.id);
    const selectorAlbum = selectorAlbums.find((album) => album.tracks.some((item) => item.id === track.id));
    if (selectorAlbum) {
      const albumUnlock = albumUnlockCheck(selectorAlbum);
      if (!albumUnlock.unlocked) {
        toast(`Álbum bloqueado. Completa primero: ${albumUnlock.reasons.join(' · ')}`, 'error');
        return false;
      }
    }
    if (selectorTrack) {
      const trackUnlock = trackUnlockCheck(selectorTrack);
      if (!trackUnlock.unlocked) {
        toast(`Track bloqueado. Completa primero: ${trackUnlock.reasons.join(' · ')}`, 'error');
        return false;
      }
    }
    returnPhaseRef.current = phase === 'local' ? 'local' : 'solo';
    if (phase === 'local' && localPlayMode === 'versus') {
      const duel: LocalDuelState = { track, turn: 1, p1: null, p2: null, finished: false };
      localDuelRef.current = duel;
      setLocalDuel(duel);
    } else {
      localDuelRef.current = null;
      setLocalDuel(null);
    }
    return handleStartGame(track);
  };

  const startAlbumRunAt = useCallback((run: AlbumRunState, position: number): boolean => {
    const item = run.queue[position];
    if (!item) return false;
    const nextRun: AlbumRunState = { ...run, position };
    albumRunRef.current = nextRun;
    setAlbumRun(nextRun);
    setSelectedTrack(item.track);
    if (item.track.id.startsWith('community_')) {
      void startCommunityLevelById(item.track.id.slice('community_'.length), {
        complexityOverride: item.complexity,
        speedMultiplier: item.multiplier,
        preserveAlbumRun: true,
      });
      return true;
    }
    return handleStartGame(item.track, null, {
      complexityOverride: item.complexity,
      speedMultiplier: item.multiplier,
      preserveAlbumRun: true,
    });
  }, [handleStartGame]);

  const startAlbumRun = useCallback((album: AlbumEntry, config: AlbumGauntletConfig): boolean => {
    const unlock = albumUnlockCheck(album);
    if (!unlock.unlocked) {
      toast(`Álbum bloqueado. Completa primero: ${unlock.reasons.join(' · ')}`, 'error');
      return false;
    }
    const allowedTrackIds = album.tracks.filter((track) => trackUnlockCheck(track).unlocked).map((track) => track.id);
    const queue = buildAlbumQueue(album, config, { lap: 0, allowedTrackIds });
    if (queue.length === 0) {
      toast('No hay tracks desbloqueados en este álbum.', 'error');
      return false;
    }
    const sane = albumSanityStatus(album, config).sane;
    const run: AlbumRunState = {
      album,
      config,
      queue,
      position: 0,
      results: [],
      sane,
      startedAt: Date.now(),
    };
    albumRunCompletionRef.current = null;
    return startAlbumRunAt(run, 0);
  }, [albumUnlockCheck, startAlbumRunAt, toast, trackUnlockCheck]);

  const nextAlbumRunTrack = useCallback(() => {
    const run = albumRunRef.current;
    if (!run) return;
    const nextPosition = run.results.length;
    if (nextPosition >= run.queue.length) return;
    startAlbumRunAt(run, nextPosition);
  }, [startAlbumRunAt]);

  const retryAlbumRunTrack = useCallback(() => {
    const run = albumRunRef.current;
    if (!run) return;
    startAlbumRunAt(run, Math.min(run.position, run.queue.length - 1));
  }, [startAlbumRunAt]);

  const startLocalDuelNextTurn = () => {
    const duel = localDuelRef.current;
    if (!duel) return;
    returnPhaseRef.current = 'local';
    handleStartGame(duel.track);
  };

  const restartLocalDuel = () => {
    const duel = localDuelRef.current;
    if (!duel) return;
    const next: LocalDuelState = { ...duel, turn: 1, p1: null, p2: null, finished: false };
    localDuelRef.current = next;
    setLocalDuel(next);
    returnPhaseRef.current = 'local';
    handleStartGame(duel.track);
  };

  const leaveLocalDuel = () => {
    localDuelRef.current = null;
    setLocalDuel(null);
    activeStopGame();
    setPhase('local');
  };

  // Apertura directa de un nivel comunitario desde la librería: /play?level=<id>.
  useEffect(() => {
    if (!levelParam || isBooting || !storeHydrated) return;
    if (levelStartedForRef.current === levelParam) return;
    levelStartedForRef.current = levelParam;
    let alive = true;
    fetch(`/api/levels/${encodeURIComponent(levelParam)}`, { cache: 'no-store' })
      .then(async (response) => {
        if (!response.ok) throw new Error('level_not_found');
        return (await response.json()) as { level?: CustomLevelDetail };
      })
      .then((data) => {
        if (!alive) return;
        if (data.level) handleStartCustomLevel(data.level);
        else levelStartedForRef.current = null;
      })
      .catch(() => {
        if (!alive) return;
        levelStartedForRef.current = null;
        toast('No se pudo cargar el nivel comunitario.', 'error');
      });
    return () => { alive = false; };
  }, [levelParam, isBooting, storeHydrated, toast]);

  const handleResume = useCallback(() => {
    if (resumeCountdown !== null) {
      if (resumeCountdownTimerRef.current) { clearTimeout(resumeCountdownTimerRef.current); resumeCountdownTimerRef.current = null; }
      resumeCountdownCancelRef.current = true;
      setResumeCountdown(null);
      countdownPurposeRef.current = 'start';
      pendingGameDataRef.current = null;
      return;
    }
    countdownPurposeRef.current = 'resume';
    setResumeCountdown(3);
  }, [resumeCountdown, setResumeCountdown]);

  // Countdown effect using refs to avoid stale closures
  const activeTogglePauseRef = useRef(activeTogglePause);
  activeTogglePauseRef.current = activeTogglePause;
  const isPausedRef_ = useRef(activeGameState.isPaused);
  isPausedRef_.current = activeGameState.isPaused;
  const isPlayingRefCheck = useRef(activeGameState.isPlaying);
  isPlayingRefCheck.current = activeGameState.isPlaying;
  const resumeCountdownCancelRef = useRef(false);
  const countdownPurposeRef = useRef<'start' | 'resume'>('start');
  const pendingGameDataRef = useRef<{ notes: GameNote[]; level: LoadedLevel } | null>(null);
  useEffect(() => {
    activeSetInvincible(debugMode.features.cheats && debugInvincible);
  }, [activeSetInvincible, debugMode.features.cheats, debugInvincible]);

  const activeStartGameRef = useRef(activeStartGame);
  activeStartGameRef.current = activeStartGame;

  useEffect(() => {
    if (resumeCountdown === null) return;
    resumeCountdownCancelRef.current = false;
    const delay = resumeCountdown === 0 ? 600 : 1000;
    const timer = setTimeout(() => {
      if (resumeCountdownCancelRef.current) return;
      if (resumeCountdown === 0) {
        const purpose = countdownPurposeRef.current;
        setResumeCountdown(null);
        countdownPurposeRef.current = 'start';
        if (purpose === 'resume') {
          if (isPausedRef_.current && isPlayingRefCheck.current) activeTogglePauseRef.current();
        } else if (purpose === 'start') {
          // Start the game engine after countdown
          const data = pendingGameDataRef.current;
          if (data) {
            activeStartGameRef.current(data.notes);
            pendingGameDataRef.current = null;
            if (loadingTimeoutRef.current) { clearTimeout(loadingTimeoutRef.current); loadingTimeoutRef.current = null; }
          }
        }
      } else {
        setResumeCountdown(prev => prev !== null ? Math.max(0, prev - 1) : null);
      }
    }, delay);
    resumeCountdownTimerRef.current = timer;
    return () => { clearTimeout(timer); resumeCountdownTimerRef.current = null; };
  }, [resumeCountdown]);

  const handleAbortGame = () => {
    gameActiveRef.current = false;
    startAttemptRef.current += 1;
    if (loadingTimeoutRef.current) { clearTimeout(loadingTimeoutRef.current); loadingTimeoutRef.current = null; }
    if (countdownIntervalRef.current) { clearInterval(countdownIntervalRef.current); countdownIntervalRef.current = null; }
    if (gameFinishedTimeoutRef.current) { clearTimeout(gameFinishedTimeoutRef.current); gameFinishedTimeoutRef.current = null; }
    const multiplayerRoomId = multiplayerRoomRef.current;
    if (multiplayerRoomId) {
      multiplayerRoomRef.current = null;
      setMultiplayerChatRoom(null);
      setMultiplayerStandings(null);
      void (async () => {
        try {
          const { data } = await supabase.auth.getSession();
          const token = data.session?.access_token;
          if (!token) return;
          await fetch(`/api/multiplayer/rooms/${multiplayerRoomId}`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
            body: JSON.stringify({ action: 'leave' }),
            keepalive: true,
          });
        } catch {
          /* el timeout de limpieza del servidor cierra la sala igualmente */
        }
      })();
    }
    activeStopGame();
    if (playtestTrackIdRef.current) {
      playtestTrackIdRef.current = null;
      setPlaytestActive(false);
      setPhase('crear');
      return;
    }
    if (localDuelRef.current) {
      localDuelRef.current = null;
      setLocalDuel(null);
    }
    playGlobalMusic();
    setPhase(returnPhaseRef.current);
  };

  const stopPlaytestRuntime = () => {
    gameActiveRef.current = false;
    startAttemptRef.current += 1;
    activeStopGame();
    if (loadingTimeoutRef.current) { clearTimeout(loadingTimeoutRef.current); loadingTimeoutRef.current = null; }
    if (countdownIntervalRef.current) { clearInterval(countdownIntervalRef.current); countdownIntervalRef.current = null; }
    if (gameFinishedTimeoutRef.current) { clearTimeout(gameFinishedTimeoutRef.current); gameFinishedTimeoutRef.current = null; }
  };

  const handleReturnToEditor = () => {
    stopPlaytestRuntime();
    playtestTrackIdRef.current = null;
    setPlaytestActive(false);
    setPhase('crear');
  };

  const handleRetryPlaytest = () => {
    const snapshot = playtestRestartRef.current;
    if (!snapshot) {
      handleReturnToEditor();
      return;
    }
    handleStartGame(snapshot.track, snapshot.level, { playtest: true });
  };

  const editorHasUnsavedChanges = () => {
    try {
      const bridge = (window as unknown as { __muzicEditorHasUnsaved?: () => boolean }).__muzicEditorHasUnsaved;
      if (typeof bridge === 'function') return Boolean(bridge());
    } catch { /* noop */ }
    return playtestUnsaved;
  };

  const exitPlaytestForGood = () => {
    stopPlaytestRuntime();
    playtestTrackIdRef.current = null;
    playtestRestartRef.current = null;
    setPlaytestActive(false);
    setPlaytestExitConfirm(false);
    setStudioMounted(false);
    playGlobalMusic();
    setPhase('hub');
  };

  const requestExitPlaytest = () => {
    if (editorHasUnsavedChanges()) {
      setPlaytestExitConfirm(true);
      return;
    }
    exitPlaytestForGood();
  };

  const toggleFullscreen = () => {
    if (launcherRuntime) {
      // En el launcher el fullscreen del documento rompe los límites del
      // webview hijo; se alterna el maximize nativo de la ventana Tauri.
      sendLauncherAction('maximize');
      return;
    }
    if (!document.fullscreenElement) {
      gameContainerRef.current?.requestFullscreen().catch(err => {
        console.error(`Error attempting to enable full-screen mode: ${err.message}`);
      });
    } else {
      if (document.exitFullscreen) {
        document.exitFullscreen();
      }
    }
  };

  const handleStartClick = (withFullscreen: boolean) => {
    const isCurrentlyFull = !!document.fullscreenElement;
    if (withFullscreen) {
      if (!isCurrentlyFull) toggleFullscreen();
    } else {
      if (isCurrentlyFull) document.exitFullscreen();
    }
    
    if (!isMusicPlaying) playGlobalMusic();

    // Un usuario con sesión web/launcher no debe ver el aviso de invitado.
    if (!storeHydrated) return;
    if (user?.id || launcherSession) {
      handleAcceptDisclaimer();
      return;
    }
    setPhase('disclaimer');
  };

  const handleGameFinished = () => {
    if (!gameActiveRef.current) return;
    gameActiveRef.current = false;
    activeStopGame();
    if (!selectedTrack) return;
    const multiplayerRoomId = multiplayerRoomRef.current;
    if (multiplayerRoomId) {
      multiplayerRoomRef.current = null;
      void (async () => {
        try {
          const { data } = await supabase.auth.getSession();
          const token = data.session?.access_token;
          if (!token) return;
          const response = await fetch(`/api/multiplayer/rooms/${multiplayerRoomId}`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
            body: JSON.stringify({ action: 'finish', score: activeGameState.score }),
          });
          if (response.ok) {
            const data = (await response.json().catch(() => null)) as {
              room?: { status: string; ranked?: boolean; mode?: string; players: { user_id: string; team?: number; score: number; finished: boolean; profile?: { username: string | null; display_name: string | null } | null }[] };
              ranked?: Record<string, unknown>;
              casual?: { tie?: boolean; winners?: string[]; byUser?: Record<string, { beatz: number }> };
            } | null;
            if (data?.room) setMultiplayerStandings(data.room);
            if (data?.ranked) {
              onlineResultRoomRef.current = multiplayerRoomId;
              setRankedResult({ ...(data.ranked as Omit<RankedUiResult, 'kind' | 'roomId'>), kind: 'ranked', roomId: multiplayerRoomId });
            } else if (data?.casual) {
              onlineResultRoomRef.current = multiplayerRoomId;
              setRankedResult({ kind: 'casual', roomId: multiplayerRoomId, tie: data.casual.tie, casualWinners: data.casual.winners });
            }
          }
        } catch {
          /* la partida no debe romperse si falla el reporte online */
        }
      })();
    }
    const isFail = activeGameState.life <= 0;
    const isPlaytest = Boolean(selectedTrack && playtestTrackIdRef.current === selectedTrack.id);
    const activeAlbumRun = albumRunRef.current;
    const isUnsafeAlbumRun = Boolean(activeAlbumRun && !activeAlbumRun.sane);
    if (activeAlbumRun && !isPlaytest) {
      const item = activeAlbumRun.queue[activeAlbumRun.position];
      if (item) {
        const results = [
          ...activeAlbumRun.results,
          {
            trackId: selectedTrack.id,
            title: selectedTrack.name,
            score: activeGameState.score,
            accuracy: activeGameState.accuracy,
            grade: getGrade(activeGameState.accuracy).rank,
            failed: isFail,
          },
        ];
        let queue = activeAlbumRun.queue;
        if (!isFail && results.length >= queue.length && activeAlbumRun.config.repeat) {
          const allowedTrackIds = activeAlbumRun.album.tracks
            .filter((track) => trackUnlockCheck(track).unlocked)
            .map((track) => track.id);
          const extra = buildAlbumQueue(activeAlbumRun.album, activeAlbumRun.config, {
            lap: item.lap + 1,
            allowedTrackIds,
          });
          if (extra.length > 0) queue = [...queue, ...extra];
        }
        const nextRun: AlbumRunState = { ...activeAlbumRun, queue, results };
        albumRunRef.current = nextRun;
        setAlbumRun(nextRun);
      }
    }
    const activeDuel = localDuelRef.current;
    if (activeDuel && !isPlaytest) {
      const attempt: LocalDuelAttempt = {
        score: activeGameState.score,
        accuracy: activeGameState.accuracy,
        maxCombo: activeGameState.maxCombo,
        grade: getGrade(activeGameState.accuracy).rank,
      };
      const nextDuel: LocalDuelState = activeDuel.turn === 1
        ? { ...activeDuel, p1: attempt, turn: 2, finished: false }
        : { ...activeDuel, p2: attempt, finished: true };
      localDuelRef.current = nextDuel;
      setLocalDuel(nextDuel);
    }

    const saveScore = async () => {
      if (!isPlaytest && isFail) {
        const newDeaths = { ...deathCounts, [selectedTrack.id]: (deathCounts[selectedTrack.id] || 0) + 1 };
        setDeathCounts(newDeaths);
        localStorage.setItem('play_deaths', JSON.stringify(newDeaths));
      }

      // Toda partida cuenta (ganada o perdida, oficial o de nivel propio),
      // salvo el skip de debug que no representa una partida real.
      if (user && !skipSaveRef.current && !isPlaytest && !isUnsafeAlbumRun) {
        const durationSeconds = Math.max(
          0,
          Math.round(
            activeGameState.trackDuration > 0
              ? activeGameState.trackDuration - activeGameState.timeRemaining
              : selectedTrack.duration_sec,
          ),
        );
        try {
          const scoreSession = await scoreSessionPromiseRef.current;
          if (scoreSession) {
            const { data: sessionData } = await supabase.auth.getSession();
            const token = sessionData.session?.access_token;
            if (token) {
              const response = await fetch('/api/scores/submit', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
                body: JSON.stringify({
                  session_id: scoreSession,
                  score: activeGameState.score,
                  accuracy: activeGameState.accuracy,
                  max_combo: activeGameState.maxCombo,
                  perfect: activeGameState.hits.perfect,
                  great: activeGameState.hits.great,
                  good: activeGameState.hits.good,
                  miss: activeGameState.hits.miss,
                  grade: getGrade(activeGameState.accuracy).rank,
                  won: !isFail,
                  duration_seconds: durationSeconds,
                }),
              });
              if (!response.ok) console.error('[scores/submit]', await response.text().catch(() => 'error'));
              if (response.ok) {
                const scoreData = await response.json().catch(() => ({})) as { granted_items?: Array<Record<string, unknown>> };
                if (Array.isArray(scoreData.granted_items) && scoreData.granted_items.length > 0) {
                  announceItemsGranted(scoreData.granted_items as never);
                }
                setOnlineRecord((previous) => Math.max(previous ?? 0, activeGameState.score));
                window.dispatchEvent(new Event('muzic:achievements-refresh'));
                window.dispatchEvent(new Event('muzic:notifications-refresh'));
              }
              if (response.ok && !isFail) {
                const eventKey = activeEventKeyRef.current || (selectedTrack as { eventKey?: string }).eventKey || null;
                if (eventKey) {
                  try {
                    const evRes = await fetch('/api/season/event/complete', {
                      method: 'POST',
                      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
                      body: JSON.stringify({ event_key: eventKey, score: activeGameState.score, accuracy: activeGameState.accuracy }),
                    });
                    const evData = await evRes.json().catch(() => ({})) as { ok?: boolean; already?: boolean; result?: { items?: string[]; coins?: number; beatz?: number; xp?: number }; granted_items?: Array<Record<string, unknown>>; context?: unknown };
                    if (evRes.ok && evData.ok && !evData.already) {
                      const itemsCount = Array.isArray(evData.result?.items) ? evData.result.items.length : 0;
                      const eventSeasonInfo = getSeasonByEventKey(eventKey);
                      const normalizedEventItems = (Array.isArray(evData.granted_items) ? evData.granted_items : [])
                        .filter((item): item is Record<string, unknown> => Boolean(item) && typeof item === 'object')
                        .map((item) => ({
                          name: String(item.name ?? item.slug ?? 'Artículo'),
                          category: typeof item.category === 'string' ? item.category : undefined,
                          rarity: typeof item.rarity === 'string' ? item.rarity : undefined,
                          asset_key: typeof item.asset_key === 'string' ? item.asset_key : undefined,
                        }));
                      const fallbackEventItems = normalizedEventItems.length > 0 || !Array.isArray(evData.result?.items)
                        ? normalizedEventItems
                        : (evData.result?.items as unknown[])
                          .filter((slug): slug is string => typeof slug === 'string' && slug.length > 0)
                          .map((slug) => ({ name: slug.replace(/_/g, ' ') }));
                      const rewardItems = fallbackEventItems;
                      setCompletedEvent({
                        eventKey,
                        title: eventSeasonInfo
                          ? (isEsLocale ? eventSeasonInfo.eventTitle.es : eventSeasonInfo.eventTitle.en)
                          : eventKey.replace(/^event_/, '').replace(/_\d{4}$/, '').replace(/_/g, ' ').replace(/\b\w/g, (letter) => letter.toUpperCase()),
                        songTitle: eventSeasonInfo
                          ? (isEsLocale ? eventSeasonInfo.song.title.es : eventSeasonInfo.song.title.en)
                          : selectedTrack.name,
                        xp: Number(evData.result?.xp ?? 0),
                        beatz: Number(evData.result?.beatz ?? 0),
                        coins: Number(evData.result?.coins ?? 0),
                        items: rewardItems,
                        score: activeGameState.score,
                        accuracy: activeGameState.accuracy,
                      });
                      toast(`Evento completado: +${evData.result?.xp ?? 0} XP, +${evData.result?.beatz ?? 0} Beatz, +${evData.result?.coins ?? 0} monedas${itemsCount ? `, ${itemsCount} artículo(s)` : ''}`, 'success');
                      seasonCtx.setData(evData.context as never);
                      if (Array.isArray(evData.granted_items) && evData.granted_items.length > 0) {
                        announceItemsGranted(evData.granted_items as never);
                      }
                      requestEconomyRefresh();
                      await refreshWallet();
                      // El nivel del evento queda desbloqueado en la Librería.
                      window.dispatchEvent(new CustomEvent('muzic:season-refresh'));
                      window.dispatchEvent(new Event('muzic:achievements-refresh'));
                      window.dispatchEvent(new Event('muzic:notifications-refresh'));
                    }
                  } catch {
                    /* el evento nunca debe romper el guardado de la partida */
                  }
                }
              }
            }
          }
        } catch (err) {
          console.error('Error saving score:', err);
        } finally {
          scoreSessionPromiseRef.current = null;
        }

        // Ciszu Anti-Cheat: la evaluación server-side se ejecuta dentro de
        // /api/scores/submit; el cliente ya no puede omitirla ni falsificar señales.
      }

      if (!isPlaytest) {
        if (!selectedTrack.id.startsWith('community_')) {
          const storedBest = localStorage.getItem(`record_${selectedTrack.id}`);
          if (!storedBest || activeGameState.score > parseInt(storedBest, 10)) {
            localStorage.setItem(`record_${selectedTrack.id}`, activeGameState.score.toString());
          }
        }
        localStorage.setItem('play_last_player', guestName);
        localStorage.setItem(`last_match_${selectedTrack.id}`, JSON.stringify({
        score: activeGameState.score,
        maxPotentialScore: activeGameState.maxPotentialScore,
        maxCombo: activeGameState.maxCombo,
        accuracy: activeGameState.accuracy,
        progress: activeGameState.progress,
        notesHit: activeGameState.notesHit,
        totalNotes: activeGameState.totalNotes,
        mistakes: activeGameState.mistakes,
        life: activeGameState.life,
        kps: activeGameState.kps,
        deaths: activeGameState.deaths,
        hits: activeGameState.hits,
        date: new Date().toISOString()
      }));
      }
    };

    saveScore();
    if (user && activeGameState.score > 0 && !isPlaytest && !isUnsafeAlbumRun) {
      void (async () => {
        try {
          const { data } = await supabase.auth.getSession();
          const token = data.session?.access_token;
          if (!token) return;
          const playRes = await fetch('/api/economy/play', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
            body: JSON.stringify({ track_id: selectedTrack.id, reference: `${Date.now()}` }),
          });
          const playData = await playRes.json().catch(() => ({})) as { granted_items?: Array<Record<string, unknown>> };
          if (Array.isArray(playData.granted_items) && playData.granted_items.length > 0) {
            announceItemsGranted(playData.granted_items as never);
          }
          if (multiplayerRoomId) {
            await fetch('/api/economy/play', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
              body: JSON.stringify({ track_id: selectedTrack.id, reference: `mp:${multiplayerRoomId}:${Date.now()}`, metric: 'multiplayer' }),
            });
          }
          requestEconomyRefresh();
          await refreshWallet();
        } catch {
          /* la tarea diaria nunca debe romper la partida */
        }
      })();
    }
    // No salir de pantalla completa al ganar/perder: el anuncio de fin de
    // partida se muestra centrado dentro del juego y los resultados quedan
    // visibles dentro del contenedor fullscreen.
    endActivity('game');
    setPhase('results');
  };

  handleGameFinishedRef.current = handleGameFinished;

  // Latido y seguimiento de la sala online durante la partida/resultados:
  // detecta desconexiones (10s casual / 20s ranked), resultado ranked y recompensa casual.
  useEffect(() => {
    const roomId = multiplayerChatRoom;
    if (!roomId || !user?.id || (phase !== 'game' && phase !== 'results')) return;
    let alive = true;
    const authed = async (): Promise<string | null> => {
      try {
        const { data } = await supabase.auth.getSession();
        return data.session?.access_token ?? null;
      } catch { return null; }
    };
    const poll = async () => {
      if (!alive) return;
      const token = await authed();
      if (!token || !alive) return;
      try {
        const response = await fetch(`/api/multiplayer/rooms/${roomId}`, { cache: 'no-store', headers: { Authorization: `Bearer ${token}` } });
        if (!response.ok) return;
        const data = await response.json().catch(() => null) as {
          room?: { status: string; ranked?: boolean; mode?: string; players: { user_id: string; team?: number; score: number; finished: boolean; profile?: { username: string | null; display_name: string | null } | null }[] };
          ranked?: any;
          casual?: { tie?: boolean; winners?: string[] };
        } | null;
        if (!alive || !data?.room) return;
        const roomRules = ((data.room as unknown as { room_rules?: Record<string, unknown> }).room_rules ?? {}) as Record<string, unknown>;
        if (data.room.status === 'waiting' && roomRules.album_mode === true && phase === 'results') {
          setMultiplayerStandings(null);
          setRankedResult(null);
          setPhase('multijugador');
          return;
        }
        setMultiplayerStandings(data.room as never);
        if (data.room.status === 'finished') {
          if (phase === 'game') {
            handleGameFinishedRef.current();
          }
          if (onlineResultRoomRef.current === roomId) return;
          if (data.ranked) {
            onlineResultRoomRef.current = roomId;
            setRankedResult({ ...data.ranked, kind: 'ranked', roomId });
            return;
          }
          if (data.room.ranked) {
            const resultRes = await fetch(`/api/ranked/result?room_id=${encodeURIComponent(roomId)}`, { cache: 'no-store', headers: { Authorization: `Bearer ${token}` } });
            if (resultRes.ok) {
              const resultData = await resultRes.json().catch(() => null) as { ranked?: any };
              if (resultData?.ranked) {
                onlineResultRoomRef.current = roomId;
                setRankedResult({ ...resultData.ranked, kind: 'ranked', roomId });
              }
            }
            return;
          }
          onlineResultRoomRef.current = roomId;
          if (data.casual) {
            setRankedResult({ kind: 'casual', roomId, tie: data.casual.tie, casualWinners: data.casual.winners });
          } else {
            const format = formatForMode(data.room.mode);
            const scores = new Map<number, number>();
            const members = new Map<number, string[]>();
            data.room.players.forEach((player, index) => {
              const slot = (player as { slot?: number }).slot ?? index;
              let team = Number(player.team ?? 0);
              if (!Number.isInteger(team) || team < 0 || team >= format.teams.length) {
                const bySlot = format.teams.findIndex((list) => list.includes(slot));
                team = bySlot >= 0 ? bySlot : 0;
              }
              scores.set(team, (scores.get(team) ?? 0) + Number(player.score ?? 0));
              members.set(team, [...(members.get(team) ?? []), player.user_id]);
            });
            const sorted = Array.from(scores.entries()).sort((a, b) => b[1] - a[1]);
            const tie = sorted.length < 2 || sorted[0][1] === sorted[1][1];
            let winners: string[] = [];
            if (!tie) {
              if (format.style === 'ffa') {
                const sortedPlayers = [...data.room.players].sort((a, b) => Number(b.score) - Number(a.score));
                winners = sortedPlayers[0] && Number(sortedPlayers[0].score) > Number(sortedPlayers[1]?.score ?? -1) ? [sortedPlayers[0].user_id] : [];
              } else {
                winners = members.get(sorted[0][0]) ?? [];
              }
            }
            setRankedResult({ kind: 'casual', roomId, tie, casualWinners: winners });
          }
        }
      } catch { /* sin red */ }
    };
    const heartbeat = async () => {
      if (!alive || phase !== 'game' || multiplayerRoomRef.current !== roomId) return;
      const token = await authed();
      if (!token || !alive) return;
      try {
        await fetch(`/api/multiplayer/rooms/${roomId}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
          body: JSON.stringify({ action: 'heartbeat' }),
        });
      } catch { /* sin red */ }
    };
    void poll();
    if (phase === 'game') void heartbeat();
    const pollTimer = window.setInterval(() => { void poll(); }, 2500);
    const beatTimer = phase === 'game' ? window.setInterval(() => { void heartbeat(); }, 4000) : null;
    return () => {
      alive = false;
      window.clearInterval(pollTimer);
      if (beatTimer !== null) window.clearInterval(beatTimer);
    };
  }, [multiplayerChatRoom, user?.id, phase]);

  const handleDebugSkip = () => {
    if (phase !== 'game' || !debugMode.features.cheats) return;
    skipSaveRef.current = true;
    handleGameFinished();
  };

  const getRecord = (trackId: string) => {
    if (typeof window === 'undefined') return '0';
    if (playtestTrackIdRef.current === trackId) return '0';
    const local = parseInt(localStorage.getItem(`record_${trackId}`) || '0', 10) || 0;
    const online = onlineRecord ?? 0;
    if (trackId.startsWith('community_')) return String(online);
    return String(Math.max(local, online));
  };

  const getStarColor = (stars: number) => {
    if (stars >= 20) return '#FF0055';
    if (stars >= 12) return '#BD00FF';
    if (stars >= 5) return '#00D4FF';
    return '#00FFA3';
  };

  const getLastMatch = (trackId: string) => {
    if (typeof window !== 'undefined') {
      const data = localStorage.getItem(`last_match_${trackId}`);
      return data ? JSON.parse(data) : null;
    }
    return null;
  };

  const selectedIsCommunity = Boolean(selectedTrack && selectedTrack.id.startsWith('community_'));
  const selectedTrackAlbumEntry = selectedTrack
    ? selectorAlbums.find((album) => album.tracks.some((item) => item.id === selectedTrack.id))
      ?? selectorAlbums.find((album) => album.name === selectedTrack.album)
    : null;
  const selectedTrackUnlock = (() => {
    const albumLock = selectedTrackAlbumEntry ? albumUnlockCheck(selectedTrackAlbumEntry) : null;
    const sourceTrack = selectedTrack ? selectorTracks.find((item) => item.id === selectedTrack.id) : undefined;
    const trackLock = sourceTrack ? trackUnlockCheck(sourceTrack) : null;
    if (albumLock && !albumLock.unlocked) return albumLock;
    if (trackLock && !trackLock.unlocked) return trackLock;
    return { unlocked: true, missingAlbums: [], missingTracks: [], missingInstructions: [], reasons: [] };
  })();
  const displayAuthor = selectedTrack
    ? (selectedIsCommunity
        ? (currentLevel?.config.artist
          || selectedTrack.artist
          || (selectedTrack as { uploadedBy?: string }).uploadedBy
          || 'Sin autor declarado')
        : 'MuzicMania')
    : 'MuzicMania';
  const displayUploader = selectedTrack
    ? (selectedIsCommunity
        ? (currentLevel?.config.uploadedBy
          || (selectedTrack as { uploadedBy?: string }).uploadedBy
          || (user?.id && selectedTrack.id.startsWith('community_') ? (user.display_name || user.username || 'Tú') : 'Sin declarar'))
        : 'MuzicMania')
    : 'MuzicMania';

  const selectedTrackMeta = selectedTrack as (Track & { uploadedBy?: string; publisher?: CustomLevelSummary['publisher'] }) | null;
  const selectedTrackPublisher = selectedIsCommunity
    ? (selectedCommunityDetailForTrack?.publisher ?? selectedTrackMeta?.publisher ?? null)
    : null;

  useEffect(() => {
    let alive = true;
    if (!selectedTrack) {
      setResolvedTrackProfiles({ uploader: null, author: null });
      return;
    }
    const publisher = selectedTrackPublisher;
    const uploaderPromise = publisher?.id
      ? fetchProfileLookup({ userId: publisher.id })
      : fetchProfileLookup({ q: displayUploader });
    const publisherNames = publisher
      ? [publisher.display_name, publisher.username].filter(Boolean).map((v) => String(v).toLowerCase())
      : [];
    const authorIsUploader = Boolean(displayAuthor) && publisherNames.includes(displayAuthor.toLowerCase()) && displayAuthor !== 'MuzicMania';
    const authorPromise = authorIsUploader ? uploaderPromise : fetchProfileLookup({ q: displayAuthor });
    Promise.all([uploaderPromise, authorPromise])
      .then(([uploader, author]) => {
        if (alive) setResolvedTrackProfiles({ uploader, author });
      })
      .catch(() => { if (alive) setResolvedTrackProfiles({ uploader: null, author: null }); });
    return () => { alive = false; };
  }, [selectedTrack?.id, displayAuthor, displayUploader, selectedTrackPublisher?.id]);

  const openTrackProfile = useCallback(async (role: 'author' | 'uploader') => {
    if (!selectedTrack) return;
    const name = role === 'author' ? displayAuthor : displayUploader;
    const cached = role === 'author' ? resolvedTrackProfiles.author : resolvedTrackProfiles.uploader;
    if (cached) {
      setProfileModal({ open: true, loading: false, profile: cached, fallbackName: name });
      return;
    }
    setProfileModal({ open: true, loading: true, profile: null, fallbackName: name });
    const publisher = selectedTrackPublisher;
    const profile = role === 'uploader' && publisher?.id
      ? await fetchProfileLookup({ userId: publisher.id })
      : await fetchProfileLookup({ q: name });
    if (!profile) {
      setProfileModal({ open: false, loading: false, profile: null, fallbackName: '' });
      toast(role === 'author' ? 'Este autor no está asociado a ninguna cuenta.' : 'Este usuario no está asociado a ninguna cuenta.', 'error');
      return;
    }
    setResolvedTrackProfiles((prev) => ({ ...prev, [role]: profile }));
    setProfileModal({ open: true, loading: false, profile, fallbackName: name });
  }, [displayAuthor, displayUploader, resolvedTrackProfiles.author, resolvedTrackProfiles.uploader, selectedTrack, selectedTrackPublisher, toast]);

  const openFullTrackProfile = useCallback((profile: PublicProfileLookup) => {
    setProfileModal({ open: false, loading: false, profile: null, fallbackName: '' });
    const url = profile.username
      ? `/profile/@${encodeURIComponent(profile.username)}`
      : `/profile/${encodeURIComponent(profile.id)}`;
    navigateApp(url, 'Perfil');
  }, [navigateApp]);

  const normalizeFilterText = (value: unknown) => String(value ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
  const authorQuery = normalizeFilterText(searchUser).replace(/^@+/, '');
  const filteredTracks = selectorTracks.filter(track => {
    const searchHaystack = normalizeFilterText(`${track.name} ${track.artist} ${track.album} ${(track as { uploadedBy?: string }).uploadedBy ?? ''} ${(track as { publisher?: { username?: string | null; display_name?: string | null } }).publisher?.username ?? ''} ${(track as { publisher?: { username?: string | null; display_name?: string | null } }).publisher?.display_name ?? ''}`);
    const matchesSearch = !searchQuery.trim() || searchHaystack.includes(normalizeFilterText(searchQuery));
    const matchesDifficulty = selectedDifficulties.length === 0 || selectedDifficulties.includes(track.difficulty);
    const matchesAlbum = selectedAlbums.length === 0 || selectedAlbums.includes(track.album);
    const authorHaystack = normalizeFilterText(`${track.artist} ${(track as { uploadedBy?: string }).uploadedBy ?? ''} ${(track as { publisher?: { username?: string | null; display_name?: string | null } }).publisher?.username ?? ''} ${(track as { publisher?: { username?: string | null; display_name?: string | null } }).publisher?.display_name ?? ''}`);
    const trackIsOfficial = (track as { official?: boolean }).official ?? !track.id.startsWith('community_');
    const publisherVerified = trackIsOfficial || Boolean((track as { publisherVerified?: boolean }).publisherVerified);
    const matchesUser = !authorQuery || (publisherVerified && authorHaystack.includes(authorQuery));

    let matchesCategory = true;
    if (filterCategory === 'favorites') matchesCategory = favorites.includes(track.id);
    else if (filterCategory === 'recent') matchesCategory = recentTracks.includes(track.id);
    else if (filterCategory === 'recommended') matchesCategory = track.stars > 10;
    else if (filterCategory === 'playlist') matchesCategory = selectedPlaylist
      ? (playlists.find(p => p.name === selectedPlaylist)?.tracks.includes(track.id) ?? false)
      : true;

    const matchesOrigin = originFilter === 'all' || (originFilter === 'official' ? trackIsOfficial : !trackIsOfficial);
    const trackSpeed = speedForTrack(track, selectedComplexity);
    const customSpeed = Math.max(0.5, Math.min(4, Number(customSpeedFilter) || 1.2));
    const matchesSpeed = speedFilter === 'all'
      || (speedFilter === 'slow' && trackSpeed < 0.92)
      || (speedFilter === 'normal' && trackSpeed >= 0.92 && trackSpeed <= 1.08)
      || (speedFilter === 'fast' && trackSpeed > 1.08)
      || (speedFilter === 'custom' && Math.abs(trackSpeed - customSpeed) < 0.06);
    let matchesUnlock = true;
    if (unlockFilter !== 'all') {
      const selectable = selectorTracks.find((item) => item.id === track.id);
      const ownerAlbum = selectorAlbums.find((album) => album.tracks.some((item) => item.id === track.id));
      const unlocked = (!selectable || trackUnlockCheck(selectable).unlocked) && (!ownerAlbum || albumUnlockCheck(ownerAlbum).unlocked);
      matchesUnlock = unlockFilter === 'unlocked' ? unlocked : !unlocked;
    }
    return matchesSearch && matchesDifficulty && matchesAlbum && matchesCategory && matchesUser && matchesOrigin && matchesSpeed && matchesUnlock;
  }).sort((a, b) => {
    const factor = sortOrder === 'asc' ? 1 : -1;
    const metric = (track: Track) => {
      if (filterCategory === 'speed') return speedForTrack(track, selectedComplexity);
      if (filterCategory === 'top_likes') return Number(realLikes[track.id] ?? track.likes ?? 0);
      if (filterCategory === 'most_played' || filterCategory.startsWith('popular_')) {
        return Number(realPlays[track.id] ?? track.plays ?? 0) + Number(realLikes[track.id] ?? track.likes ?? 0) * 2;
      }
      return Number(track.stars ?? 0);
    };
    const diff = metric(a) - metric(b);
    if (diff !== 0) return diff * factor;
    return a.name.localeCompare(b.name) * factor;
  });

  const groupedTracks = filteredTracks.reduce((acc, track) => {
    if (!acc[track.album]) acc[track.album] = [];
    acc[track.album].push(track);
    return acc;
  }, {} as Record<string, Track[]>);

  const albumNames = Object.keys(groupedTracks).sort((a, b) => a.localeCompare(b));

  const filteredAlbums = useMemo(() => {
    const needle = normalizeFilterText(searchQuery);
    const userNeedle = normalizeFilterText(searchUser).replace(/^@+/, '');
    const customSpeed = Math.max(0.5, Math.min(4, Number(customSpeedFilter) || 1.2));
    const list = selectorAlbums.filter((album) => {
      const stats = albumStats(album);
      const key = albumEntryKey(album);
      const searchHaystack = normalizeFilterText([
        album.name,
        album.description,
        album.ownerName || '',
        album.group === 'official' ? 'oficial muzicmania' : 'comunidad',
        ...album.tracks.map((track) => `${track.name} ${track.artist} ${(track as { uploadedBy?: string }).uploadedBy ?? ''}`),
      ].join(' '));
      const matchesSearch = !needle || searchHaystack.includes(needle);
      const matchesDifficulty = selectedDifficulties.length === 0
        || selectedDifficulties.includes(stats.avgDifficulty)
        || album.tracks.some((track) => selectedDifficulties.includes(track.difficulty));
      const matchesModalSelection = selectedAlbumKeys.length === 0 || selectedAlbumKeys.includes(key);
      const matchesNameSelection = selectedAlbums.length === 0 || selectedAlbums.includes(album.name);
      const authorHaystack = normalizeFilterText(`${album.ownerName || ''} ${album.tracks.map((track) => `${track.artist} ${(track as { uploadedBy?: string }).uploadedBy ?? ''}`).join(' ')}`);
      const albumPublisherVerified = album.group === 'official' || album.tracks.some((track) => Boolean((track as { publisherVerified?: boolean }).publisherVerified));
      const matchesUser = !userNeedle || (albumPublisherVerified && authorHaystack.includes(userNeedle));
      let matchesCategory = true;
      if (filterCategory === 'favorites') matchesCategory = favoriteAlbums.includes(key) || album.tracks.some((track) => favorites.includes(track.id));
      else if (filterCategory === 'recent') matchesCategory = album.tracks.some((track) => recentTracks.includes(track.id));
      else if (filterCategory === 'recommended') matchesCategory = stats.avgStars > 10;
      else if (filterCategory === 'playlist') matchesCategory = selectedPlaylist
        ? album.tracks.some((track) => playlists.find((pl) => pl.name === selectedPlaylist)?.tracks.includes(track.id))
        : true;
      const matchesOrigin = originFilter === 'all' || (originFilter === 'official' ? album.group === 'official' : album.group === 'community');
      const trackSpeeds = album.tracks.map((track) => speedForTrack(track, selectedComplexity));
      const avgSpeed = stats.avgSpeed;
      const matchesSpeed = speedFilter === 'all'
        || (speedFilter === 'slow' && (avgSpeed < 0.92 || trackSpeeds.some((speed) => speed < 0.92)))
        || (speedFilter === 'normal' && (avgSpeed >= 0.92 && avgSpeed <= 1.08))
        || (speedFilter === 'fast' && (avgSpeed > 1.08 || trackSpeeds.some((speed) => speed > 1.08)))
        || (speedFilter === 'custom' && trackSpeeds.some((speed) => Math.abs(speed - customSpeed) < 0.06));
      const unlock = albumUnlockCheck(album);
      const unlocked = unlock.unlocked && album.tracks.every((track) => trackUnlockCheck(track).unlocked);
      const matchesUnlock = unlockFilter === 'all' || (unlockFilter === 'unlocked' ? unlocked : !unlocked);
      return matchesSearch && matchesDifficulty && matchesModalSelection && matchesNameSelection && matchesCategory && matchesUser && matchesOrigin && matchesSpeed && matchesUnlock;
    }).sort((a, b) => {
      const factor = sortOrder === 'asc' ? 1 : -1;
      const statsA = albumStats(a);
      const statsB = albumStats(b);
      const keyA = albumEntryKey(a);
      const keyB = albumEntryKey(b);
      if (filterCategory === 'speed') return (statsA.avgSpeed - statsB.avgSpeed) * factor;
      if (filterCategory === 'top_likes') {
        return ((statsA.totalLikes + (albumLikesCounts[keyA] ?? 0)) - (statsB.totalLikes + (albumLikesCounts[keyB] ?? 0))) * factor;
      }
      if (filterCategory === 'most_played' || filterCategory.startsWith('popular_')) {
        const metricA = statsA.totalPlays + statsA.totalLikes * 2;
        const metricB = statsB.totalPlays + statsB.totalLikes * 2;
        return (metricA - metricB) * factor;
      }
      const diff = statsA.avgStars - statsB.avgStars;
      if (diff !== 0) return diff * factor;
      return a.name.localeCompare(b.name, 'es') * factor;
    });
    return list;
  }, [selectorAlbums, searchQuery, searchUser, selectedDifficulties, selectedAlbumKeys, selectedAlbums, filterCategory, originFilter, unlockFilter, speedFilter, customSpeedFilter, selectedComplexity, sortOrder, favoriteAlbums, favorites, recentTracks, playlists, selectedPlaylist, albumLikesCounts, albumUnlockCheck, trackUnlockCheck]);

  const totalPages = selectorMode === 'albums'
    ? Math.max(1, Math.ceil(filteredAlbums.length / ITEMS_PER_PAGE))
    : Math.max(1, Math.ceil(filteredTracks.length / ITEMS_PER_PAGE));
  const paginatedTracks = filteredTracks.slice((currentPage - 1) * ITEMS_PER_PAGE, currentPage * ITEMS_PER_PAGE);
  const paginatedAlbums = filteredAlbums.slice((currentPage - 1) * ITEMS_PER_PAGE, currentPage * ITEMS_PER_PAGE);
  const miniPlayerTrack = selectedTrack ?? paginatedTracks[0] ?? selectorTracks[0] ?? null;
  const selectedAlbumEntry = useMemo(
    () => (selectedAlbumId ? selectorAlbums.find((album) => albumEntryKey(album) === selectedAlbumId) ?? null : null),
    [selectedAlbumId, selectorAlbums],
  );

  useEffect(() => {
    if (!albumParam || isBooting || !storeHydrated) return;
    const wanted = String(albumParam).trim().toLowerCase();
    const found = selectorAlbums.find((album) => albumEntryKey(album).toLowerCase() === wanted || album.name.trim().toLowerCase() === wanted);
    if (!found) return;
    setPhase('solo');
    setSelectorMode('albums');
    setSelectedAlbumId(albumEntryKey(found));
    setSelectedTrack(null);
  }, [albumParam, selectorAlbums, isBooting, storeHydrated]);

  useEffect(() => {
    if (phoneMode) return;
    const keysWASD: Record<string, number> = { KeyD: 0, KeyS: 1, KeyW: 2, KeyA: 3 };
    const keysArrows: Record<string, number> = { ArrowRight: 0, ArrowDown: 1, ArrowUp: 2, ArrowLeft: 3 };
    const keysCustom: Record<string, number> = { [customKeys[0]]: 0, [customKeys[1]]: 1, [customKeys[2]]: 2, [customKeys[3]]: 3 };
    const activeKeys = inputMode === 'wasd' ? keysWASD : inputMode === 'custom' ? keysCustom : keysArrows;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.repeat) return;
      const target = e.target as HTMLElement | null;
      if (target?.closest('input, textarea, select, [contenteditable="true"]')) return;
      if ((e.key === 'Escape' || e.key === 'Enter') && phase === 'game') {
        if (resumeCountdown !== null) {
          if (resumeCountdownTimerRef.current) { clearTimeout(resumeCountdownTimerRef.current); resumeCountdownTimerRef.current = null; }
          resumeCountdownCancelRef.current = true;
          setResumeCountdown(null);
          if (countdownPurposeRef.current === 'start' && pendingGameDataRef.current) {
            const data = pendingGameDataRef.current;
            activeStartGameRef.current(data.notes);
            pendingGameDataRef.current = null;
            if (loadingTimeoutRef.current) { clearTimeout(loadingTimeoutRef.current); loadingTimeoutRef.current = null; }
            activeTogglePauseRef.current();
          }
          return;
        } else if (activeGameState.isPaused) {
          handleResume();
        } else {
          activeTogglePause();
        }
        return;
      }
      if (phase === 'game') {
        e.preventDefault();
      } else if (['Space','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.code)) {
        e.preventDefault();
      }

      if (activeKeys[e.code] !== undefined) {
        activeHandleInput(activeKeys[e.code]);
      }
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target?.closest('input, textarea, select, [contenteditable="true"]')) return;
      if (activeKeys[e.code] !== undefined) {
        if (phase === 'game') e.preventDefault();
        activeHandleRelease(activeKeys[e.code]);
      }
    };

    const handleBlur = () => {
      [0, 1, 2, 3].forEach((lane) => activeHandleRelease(lane));
    };

    window.addEventListener('keydown', handleKeyDown, { passive: false });
    window.addEventListener('keyup', handleKeyUp, { passive: false });
    window.addEventListener('blur', handleBlur);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
      window.removeEventListener('blur', handleBlur);
    };
  }, [phase, inputMode, customKeys, activeTogglePause, activeHandleInput, activeHandleRelease, resumeCountdown, setResumeCountdown, handleResume, activeGameState.isPaused, mobileApp]);

  useEffect(() => {
    if (phase === 'game' && activeGameState.isPlaying && !activeGameState.isPaused && countdown === null && selectedTrack) {
      const endTime = (currentLevel?.config.durationSec ?? selectedTrack.duration_sec) + 3;
      gameFinishedTimeoutRef.current = setTimeout(() => {
        handleGameFinished();
      }, endTime * 1000);
      
      return () => {
        if (gameFinishedTimeoutRef.current) {
          clearTimeout(gameFinishedTimeoutRef.current);
          gameFinishedTimeoutRef.current = null;
        }
      };
    }
    if (activeGameState.isGameOver && phase === 'game') {
      if (gameFinishedTimeoutRef.current) {
        clearTimeout(gameFinishedTimeoutRef.current);
        gameFinishedTimeoutRef.current = null;
      }
      handleGameFinished();
    }
  }, [phase, activeGameState.isPlaying, activeGameState.isPaused, activeGameState.isGameOver, countdown, currentLevel]);

  // Network detection during gameplay
  useEffect(() => {
    if (phase !== 'game' || !activeGameState.isPlaying) return;
    if (!isNetworkOnline) {
      setIsDisconnected(true);
      disconnectRetryRef.current = 0;
      setDisconnectRetryCount(0);
      if (!activeGameState.isPaused) activeTogglePause();
    }
  }, [phase, activeGameState.isPlaying, isNetworkOnline]);

  // Auto-retry: independent loop, runs as long as isDisconnected
  useEffect(() => {
    if (!isDisconnected || phase !== 'game') return;

    const doRetry = async () => {
      if (disconnectRetryRef.current >= disconnectMaxRetries) {
        setIsDisconnected(false);
        handleAbortGame();
        return;
      }
      setDisconnectRetryCount(disconnectRetryRef.current + 1);
      const delay = Math.min(2000 * Math.pow(1.5, disconnectRetryRef.current), 15000);
      disconnectRetryRef.current++;
      disconnectTimerRef.current = setTimeout(async () => {
        const ok = await checkConnection();
        if (ok) {
          setIsDisconnected(false);
          disconnectRetryRef.current = 0;
          setDisconnectRetryCount(0);
          if (activeGameState.isPaused) activeTogglePause();
        } else {
          doRetry();
        }
      }, delay);
    };

    doRetry();

    return () => {
      if (disconnectTimerRef.current) {
        clearTimeout(disconnectTimerRef.current);
        disconnectTimerRef.current = null;
      }
    };
  }, [isDisconnected, phase]);

  // Auto-pause on tab leave / window blur / click outside game
  useEffect(() => {
    const handlePause = () => {
      if (phase === 'game' && activeGameState.isPlaying && !activeGameState.isPaused) {
        activeTogglePause();
      }
    };
    const onVisibility = () => { if (document.hidden) handlePause(); };
    const onClickOutside = (e: MouseEvent) => {
      if (phase !== 'game' || !activeGameState.isPlaying || activeGameState.isPaused) return;
      const target = e.target as HTMLElement;
      if (!gameContainerRef.current || !gameContainerRef.current.contains(target)) {
        handlePause();
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('blur', handlePause);
    document.addEventListener('mousedown', onClickOutside, true);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('blur', handlePause);
      document.removeEventListener('mousedown', onClickOutside, true);
    };
  }, [phase, activeGameState.isPlaying, activeGameState.isPaused]);

  const renderTrackCard = (track: Track) => {
    const isSelected = selectedTrack?.id === track.id;
    const isNew = new Date(track.release_date) > new Date('2026-03-01');
    const trackAlbum = selectorAlbums.find((album) => album.tracks.some((item) => item.id === track.id));
    const trackAlbumTrack = selectorTracks.find((item) => item.id === track.id);
    const unlock = trackAlbumTrack ? trackUnlockCheck(trackAlbumTrack) : { unlocked: true, missingAlbums: [], missingTracks: [], missingInstructions: [], reasons: [] };
    const trackAccent = accentColors[track.id] || track.hexColor || '#22d3ee';

    const diffColor = track.difficulty === 'Expert' ? '#F59E0B' :
      track.difficulty === 'Convert' ? '#F472B6' :
      track.difficulty === 'Hard' ? '#A78BFA' :
      track.difficulty === 'Normal' ? '#22D3EE' :
      track.difficulty === 'Unclassified' ? '#94A3B8' :
      '#34D399';

    return (
      <div key={track.id} className="relative group">
        <div
          onClick={() => setSelectedTrack(selectedTrack?.id === track.id ? null : track)}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => e.key === 'Enter' && setSelectedTrack(selectedTrack?.id === track.id ? null : track)}
          className={`w-full p-3 rounded-[2rem] border transition-all flex items-center gap-3 relative overflow-hidden cursor-pointer ${
            isSelected 
            ? 'bg-black transform scale-[1.01]' 
            : 'bg-black/80 border-white/5 hover:border-white/20 hover:bg-white/10'
          }`}
          style={isSelected && accentColors[track.id] ? { borderColor: accentColors[track.id], boxShadow: `0 0 20px ${accentColors[track.id]}44` } : undefined}
        >
          <div className="w-12 h-12 flex-shrink-0 relative group/tc">
            <img src={discArtFor(track)} alt={`Disco de ${track.name}`}
              className={`absolute inset-0 w-full h-full -translate-y-1 z-0 transition-all duration-500 ease-out group-hover/tc:-translate-y-2 group-hover/tc:z-20 ${isSelected && isMusicPlaying ? 'animate-spin' : ''}`}
              style={{ animationDuration: '4s' }}
            />
            <img src={coverArtFor(track)} alt={`Carátula de ${track.name}`}
              className="absolute inset-0 w-full h-full object-cover rounded-xl transition-all duration-500 ease-out z-10 shadow-lg group-hover/tc:opacity-15"
            />
            {isNew && (
              <div className="absolute -top-2 -right-2 bg-neon-cyan text-black text-[7px] font-black px-1.5 py-0.5 rounded-full shadow-[0_0_10px_rgba(0,212,255,0.8)] animate-pulse z-30">
                NEW
              </div>
            )}
          </div>

          <div className="flex-1 text-left min-w-0">
            <h3 className={`text-sm md:text-base font-header font-black uppercase italic tracking-tight truncate flex items-center gap-1.5 ${isSelected ? 'text-white' : 'text-gray-400 group-hover:text-white transition-colors'}`}>
              <div className="w-3.5 h-3.5 shrink-0 text-gray-500">{I.music}</div>
              {track.name}
            </h3>
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 mt-0.5">
              {!unlock.unlocked && (
                <span className="inline-flex items-center gap-1 rounded-full border border-rose-400/35 bg-rose-500/10 px-1.5 py-0.5 text-[6px] font-black uppercase tracking-widest text-rose-200" title={`Bloqueado: ${unlock.reasons.join(' · ')}`}>
                  <Icon name="lock" size={8} /> Bloqueado
                </span>
              )}
              <button
                type="button"
                onClick={(e) => { e.stopPropagation(); openAlbumInfoByTrack(track); }}
                title="Ver información del álbum"
                aria-label={`Ver información del álbum ${track.album}`}
                className="relative block h-5 w-5 shrink-0 overflow-hidden rounded-md border border-white/10 bg-white/5 transition hover:scale-110 hover:border-neon-cyan/55"
              >
                {trackAlbum?.cover ? (
                  <img src={trackAlbum.cover} alt="" className="h-full w-full object-cover" onError={(event) => { event.currentTarget.style.display = 'none'; }} />
                ) : (
                  <span className="grid h-full w-full place-items-center text-white/50">{track.album === 'Álbum no declarado' ? I.sad : I.album}</span>
                )}
              </button>
              <button
                onClick={(e) => { e.stopPropagation(); openAlbumInfoByTrack(track); }}
                className="text-[8px] text-gray-600 font-bold uppercase tracking-wider hover:text-neon-cyan transition-colors"
              >{track.album}</button>
              <span className="text-gray-700 text-[6px]">•</span>
              <div className="w-2.5 h-2.5 text-gray-500">{I.disc}</div>
              <span className="text-[8px] text-gray-500 font-bold">
                {track.id.startsWith('community_') ? (track.artist || 'Sin autor declarado') : 'MuzicMania'}
              </span>
              <span className="text-gray-700 text-[6px]">•</span>
              <div className="w-2.5 h-2.5 text-gray-500">{I.user}</div>
              <span className="text-[8px] text-gray-600 font-bold">
                {track.id.startsWith('community_') ? ((track as { uploadedBy?: string }).uploadedBy || 'Sin declarar') : 'MuzicMania'}
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 mt-0.5">
              <span className="flex items-center gap-1 text-[8px] text-gray-500 font-bold">
                <div className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: diffColor }} />
                {difficultyLabel(track.difficulty)}
              </span>
               {track.difficulty !== 'Unclassified' && (
                 <div className="flex">
                   {Array.from({length: Math.min(Math.ceil(track.stars / 4), 5)}).map((_, i) => (
                     <div key={i} className="w-2 h-2" style={{ color: getStarColor(track.stars) }}>{I.star}</div>
                   ))}
                 </div>
               )}
              <span className="text-gray-700 text-[6px]">•</span>
              <span className="flex items-center gap-1 text-[8px] text-gray-500 font-bold">
                <div className="w-2.5 h-2.5">{I.clock}</div>
                {track.duration}
              </span>
              <span className="text-gray-700 text-[6px]">•</span>
              <span className="flex items-center gap-1 text-[8px] text-neon-blue font-bold">
                <div className="w-2.5 h-2.5">{I.music}</div>
                {track.bpm}
              </span>
              <span className="text-gray-700 text-[6px]">•</span>
              <span className="flex items-center gap-1 text-[8px] text-amber-300 font-bold" title={`Velocidad de caída (${selectedComplexity})`}>
                <div className="w-2.5 h-2.5">{I.zap}</div>
                {formatSpeedMultiplier(speedForTrack(track, selectedComplexity))}
              </span>
              <span className="text-gray-700 text-[6px]">•</span>
              <span className="flex items-center gap-1 text-[8px] text-neon-pink font-bold">
                <div className="w-2.5 h-2.5">{I.heart}</div>
                {realLikes[track.id] ?? track.likes}
              </span>
              <span className="text-gray-700 text-[6px]">•</span>
              <span className="flex items-center gap-1 text-[8px] text-neon-blue font-bold">
                <div className="w-2.5 h-2.5">{I.play}</div>
                {(realPlays[track.id] || 0).toLocaleString()}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0 ml-2 border-l border-white/10 pl-3">
            <ThreeDotMenu actions={trackMenuActions(track)} title={`Opciones de ${track.name}`} size="sm" className="opacity-70 group-hover:opacity-100" />
            <button
              onClick={(e) => { e.stopPropagation(); startTrackFromSelector(track); }}
              style={{ ['--track-accent' as string]: trackAccent }}
              className={`relative w-10 h-10 flex items-center justify-center rounded-full border-2 transition-all hover:scale-110 active:scale-90 ${
                isSelected
                  ? 'bg-white/[0.04] shadow-[0_0_18px_-4px_var(--track-accent)] hover:bg-white/[0.08]'
                  : 'border-white/20 text-gray-400 hover:border-[var(--track-accent)] hover:text-[var(--track-accent)] hover:bg-white/5 hover:shadow-[0_0_20px_-5px_var(--track-accent)]'
              } ${!unlock.unlocked ? 'opacity-45' : ''}`}
              title={unlock.unlocked ? 'Jugar' : `Bloqueado: ${unlock.reasons.join(' · ')}`}
            >
              {!unlock.unlocked && <span className="absolute -right-0.5 -top-0.5 grid h-4 w-4 place-items-center rounded-full border border-rose-300/40 bg-black text-rose-300"><Icon name="lock" size={8} /></span>}
              <div className="w-5 h-5" style={isSelected ? { color: trackAccent } : undefined}>{I.play}</div>
            </button>

            <button 
              onClick={(e) => toggleLike(e, track.id)}
              className={`w-10 h-10 flex items-center justify-center rounded-full border-2 transition-all hover:scale-110 active:scale-90 relative z-30 ${
                favorites.includes(track.id)
                  ? 'border-neon-pink text-neon-pink bg-neon-pink/10 shadow-[0_0_15px_rgba(255,0,128,0.3)]'
                  : 'border-white/20 text-gray-400 hover:border-white/50 hover:text-white hover:bg-white/5'
              }`}
              title={t.pages.play.ariaRateTrack}
            >
              <div className="w-5 h-5">{I.heart}</div>
            </button>

            {playlists.length > 0 && (
              <div className="relative group/plist">
                <button
                  className="p-2 rounded-full text-gray-700 hover:text-neon-cyan transition-all"
                  title={t.pages.play.ariaAddPlaylist}
                >
                  <div className="w-3 h-3">{I.album}</div>
                </button>
                <div className="absolute right-0 top-full mt-1 bg-[#0a0a0a] border border-white/10 rounded-xl py-1 min-w-[140px] shadow-2xl opacity-0 invisible group-hover/plist:opacity-100 group-hover/plist:visible transition-all z-50">
                  {playlists.map(pl => {
                    const inPlaylist = pl.tracks.includes(track.id);
                    return (
                      <button
                        key={pl.name}
                        onClick={() => { toggleTrackInPlaylist(pl.name, track.id); }}
                        className={`w-full text-left px-3 py-1.5 text-[9px] font-black uppercase tracking-widest transition-all flex items-center gap-2 ${
                          inPlaylist ? 'text-neon-cyan bg-neon-cyan/5' : 'text-gray-500 hover:bg-white/5 hover:text-white'
                        }`}
                      >
                        <div className={`w-2 h-2 rounded-full border ${inPlaylist ? 'bg-neon-cyan border-neon-cyan' : 'border-gray-600'}`} />
                        {pl.name}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    );
  };

  const [isFullscreen, setIsFullscreen] = useState(false);

  useEffect(() => {
    const handleFsChange = () => {
      const isFs = !!document.fullscreenElement;
      setIsFullscreen(isFs);
      if (isFs) document.body.classList.add('is-fullscreen');
      else document.body.classList.remove('is-fullscreen');
    };
    
    document.addEventListener('fullscreenchange', handleFsChange);
    return () => {
      document.removeEventListener('fullscreenchange', handleFsChange);
      document.body.classList.remove('is-fullscreen');
    };
  }, []);

  const handleExternalLink = (url: string | null, e?: React.MouseEvent) => {
    if (e) e.preventDefault();
    if (!url) return;
    try {
      const parsed = new URL(url);
      if (parsed.protocol === 'https:') setExternalLinkUrl(parsed.toString());
    } catch {
      // URL inválida: no se abre nada
    }
  };

  const sectionVariants = {
    hidden: { opacity: 0, scale: 0.95, filter: 'blur(10px)' },
    visible: { opacity: 1, scale: 1, filter: 'blur(0px)', transition: { duration: 0.5, ease: 'easeOut' } },
    exit: { opacity: 0, scale: 1.05, filter: 'blur(10px)', transition: { duration: 0.3, ease: 'easeIn' } }
  };

  const touchLaneColor = (lane: number) => GAME_CONFIG.laneColors[lane] ?? currentLevel?.config.colors.primary ?? '#22d3ee';

  if (isBooting || phase === 'loading') {
    return (
      <div className="h-screen bg-black flex flex-col items-center justify-center relative overflow-hidden">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,rgba(0,212,255,0.1)_0%,transparent_70%)] animate-pulse" />
        <div className="relative z-10 flex flex-col items-center gap-8">
          <motion.div
            animate={{ rotate: 360 }} transition={{ duration: 4, repeat: Infinity, ease: 'linear' }}
            className="w-24 h-24 border-t-2 border-r-2 border-neon-cyan rounded-full drop-shadow-neon-cyan"
          />
          <div className="space-y-3 text-center">
            <h2 className="text-2xl font-header font-black text-white italic tracking-[0.5em] animate-pulse">MUZICMANIA <span className="text-neon-cyan">2.0</span></h2>
            <div
              role="progressbar"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={bootProgress}
              aria-label={t.pages.play.loadingResources}
              className="h-1.5 w-72 overflow-hidden rounded-full border border-white/5 bg-white/10"
            >
              <div
                className="h-full rounded-full bg-gradient-to-r from-neon-cyan via-neon-blue to-neon-purple shadow-[0_0_18px_rgba(0,212,255,0.9)] transition-[width] duration-500 ease-out"
                style={{ width: `${bootProgress}%` }}
              />
            </div>
            <div className="flex items-center justify-between gap-4 px-1 text-[10px] font-black uppercase tracking-[0.25em]">
              <span className="text-neon-cyan">{bootProgress}%</span>
              <span className="text-gray-500">{bootProgress >= 100 ? t.pages.play.loadingReady : t.pages.play.loadingResources}</span>
            </div>
            <p className="text-[9px] text-gray-700 font-black uppercase tracking-[0.3em]">{t.pages.play.initProto}</p>
            {launcherRuntime && (
              <p className="text-[8px] font-bold uppercase tracking-[0.25em] text-neon-cyan/60">
                Pulsa ESC en el menú para cambiar a Modo Web
              </p>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <MainLayout>
        <div 
          ref={gameContainerRef} 
          data-play-root="1"
          data-play-theme={darkMode ? 'dark' : 'light'}
          data-gfx-blur={gfxBlur ? 'on' : 'off'}
          data-gfx-vignette={gfxVignette ? 'on' : 'off'}
          data-gfx-gradients={gfxGradients ? 'on' : 'off'}
          data-gfx-flashes={gfxFlashes ? 'on' : 'off'}
          data-gfx-animations={gfxAnimations ? 'on' : 'off'}
          data-gfx-pulse={gfxPulse ? 'on' : 'off'}
          data-gfx-particles={gfxParticles ? 'on' : 'off'}
          data-gfx-fx={gfxFx ? 'on' : 'off'}
          className="w-full flex items-center justify-center bg-black relative" 
          style={{ height: isFullscreen || phase === 'game' || launcherRuntime ? '100vh' : 'calc(100vh - 80px)' }}
      >
        <div 
          className={`relative flex flex-col overflow-hidden bg-black transition-all duration-300 w-full h-full max-w-[1920px] mx-auto ${!isFullscreen && !launcherRuntime ? 'md:rounded-[2rem] md:border border-white/5 md:shadow-2xl' : ''}`}
          style={{ filter: screenFilter }}
        >
               <style>{`
              @keyframes ml { 0%{transform:translateX(0)} 100%{transform:translateX(-50%)} }
              @keyframes mr { 0%{transform:translateX(-50%)} 100%{transform:translateX(0)} }
              @keyframes stripIn { 0%{opacity:0} 100%{opacity:0.14} }
            `}</style>
          {gfxVignette && (
            <div
              data-gfx-vignette-layer="1"
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 z-[2]"
              style={{ background: 'radial-gradient(ellipse at center, transparent 48%, rgba(0,0,0,0.55) 100%)' }}
            />
          )}
          {/* Dynamic Animated Background */}
          <div className="absolute inset-0 pointer-events-none z-0">
            {(['solo', 'local', 'multijugador', 'crear', 'tienda', 'eventos', 'historia', 'results', 'gameover'] as const).includes(phase as any) && (
              <motion.div
                key={`stage-bg-${phase}`}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.45 }}
                className="absolute inset-0"
              >
                <StageBackdrop theme={themeForPhase(phase)} disableAnimations={disableBgEffects || !gfxAnimations || !gfxFx} disableGradients={!gfxGradients} />
                {!disableFloatingIcons && gfxParticles && isMounted && (
                  <div className="absolute inset-0 overflow-hidden pointer-events-none">
                    {noteData.slice(0, 32).map((n, i) => (
                      <motion.div
                        key={i}
                        className="absolute pointer-events-none select-none font-black"
                        style={{ left: `${n.left}%` }}
                        initial={{ y: '110%', opacity: 0, scale: 0.3 }}
                        animate={{ y: '-120%', opacity: [0, n.opacity * 0.6, n.opacity * 0.45, 0], scale: [0.3, 1, 1, 0.5] }}
                        transition={{ duration: n.dur, repeat: Infinity, delay: n.delay, ease: 'linear' }}
                      >
                        <div style={{ fontSize: n.size * 0.8, color: themeForPhase(phase).background.accent, textShadow: '0 0 16px currentColor' }}>
                          {catMode ? '🐱' : n.symbol}
                        </div>
                      </motion.div>
                    ))}
                  </div>
                )}
              </motion.div>
            )}
            {phase === 'game' && <div className="absolute inset-0 bg-black/90 z-10 transition-colors duration-1000" />}
            {phase === 'game' && !disableGlow && gfxFx && (
              <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[1200px] h-[1200px] rounded-full blur-[200px] animate-pulse transition-colors duration-1000"
                style={selectedTrack && accentColors[selectedTrack.id] ? { backgroundColor: `${accentColors[selectedTrack.id]}1A` } : { backgroundColor: 'rgba(128,0,255,0.05)' }}
              />
            )}
          </div>

          <div className="relative z-10 w-full h-full flex flex-col overflow-x-hidden overflow-y-auto scrollbar-hide">
            {/* El editor se mantiene montado durante la prueba para volver sin
                perder el proyecto; se oculta mientras corre el juego. */}
            {(phase === 'crear' || (studioMounted && playtestActive)) && (
              <motion.div
                key="crear"
                initial="hidden"
                animate="visible"
                variants={sectionVariants}
                aria-hidden={phase !== 'crear'}
                className={`relative w-full h-full overflow-y-auto px-4 py-3 flex-col items-center ${phase === 'crear' ? 'flex' : 'hidden'}`}
              >
                <LevelStudio
                  userId={user?.id ?? null}
                  initialTab={studioParam === 'official' ? 'official' : 'mine'}
                  initialTrack={editorSeedTrack}
                  initialTrackNonce={editorSeedNonce}
                  initialLevelId={editorSeedLevelId}
                  initialLevelNonce={editorSeedLevelNonce}
                  onPlay={handleStartCustomLevel}
                  onBack={() => setPhase('hub')}
                  onEditorPreviewChange={setEditorPreviewActive}
                  suspended={phase !== 'crear'}
                />
              </motion.div>
            )}
            <AnimatePresence mode="wait">
          
          {/* --- WELCOME PHASE --- */}
          {phase === 'welcome' && (
            <motion.div key="welcome" initial="hidden" animate="visible" exit="exit" variants={sectionVariants} className="flex-1 w-full h-full flex flex-col items-center justify-center relative overflow-hidden px-6"
              onClick={() => { if (!isMusicPlaying) playGlobalMusic(); }}
            >
              
              {/* Song Information Toast */}
              <AnimatePresence>
                <motion.div 
                  initial={{ x: -100, opacity: 0 }}
                  animate={{ x: 0, opacity: 1 }}
                  exit={{ x: -100, opacity: 0 }}
                  className="absolute top-8 left-8 z-[60] bg-black/60 backdrop-blur-xl border border-white/10 p-4 rounded-[2rem] shadow-xl flex items-center gap-3"
                >
                  <div className="w-14 h-14 shrink-0 relative group/disc cursor-pointer" onClick={() => navigateApp(`/library?track=${selectedTrack?.id || titleTrack.id}`)}>
                    <img src={discArtFor(selectedTrack ?? titleTrack)} alt={`Disco de ${selectedTrack?.name || titleTrack.name}`}
                      className="absolute inset-0 w-full h-full -translate-y-2 z-0 transition-all duration-500 ease-out group-hover/disc:-translate-y-4 group-hover/disc:z-20"
                    />
                    <img src={coverArtFor(selectedTrack ?? titleTrack)} alt={`Carátula de ${selectedTrack?.name || titleTrack.name}`}
                      className="absolute inset-0 w-full h-full object-cover rounded-xl transition-all duration-500 ease-out z-10 shadow-lg group-hover/disc:opacity-15"
                    />
                  </div>
                  <div className="min-w-0">
                    <div className="text-[7px] text-neon-cyan font-black uppercase tracking-[0.2em]">{t.pages.play.nowPlayingDots}</div>
                    <div className="text-white font-header font-black text-xs uppercase italic tracking-wider leading-tight truncate max-w-[180px] flex items-center gap-1.5 cursor-pointer hover:text-neon-cyan" onClick={() => navigateApp(`/library?track=${selectedTrack?.id || titleTrack.id}`)}>
                      <svg viewBox="0 0 24 24" className="w-3 h-3 shrink-0 text-neon-cyan" fill="none" stroke="currentColor" strokeWidth={2}><path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/></svg>
                      {titleTrack.name}
                    </div>
                    <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 mt-1">
                      <svg viewBox="0 0 24 24" className="w-2.5 h-2.5 shrink-0 text-gray-500" fill="none" stroke="currentColor" strokeWidth={2}><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>
                      <span className="text-gray-400 font-black uppercase text-[8px] tracking-wider">{t.pages.play.authorLabel}</span>
                      <PersonNameButton name={displayAuthor} verified={Boolean(resolvedTrackProfiles.author?.verified)} onClick={() => void openTrackProfile('author')} colorClass="text-white text-[8px] tracking-wider" />
                    </div>
                    <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
                      <svg viewBox="0 0 24 24" className="w-2.5 h-2.5 shrink-0 text-gray-500" fill="none" stroke="currentColor" strokeWidth={2}><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>
                      <span className="text-gray-400 font-black uppercase text-[8px] tracking-wider">{t.pages.play.uploadedByLabel}</span>
                      <PersonNameButton name={displayUploader} verified={Boolean(resolvedTrackProfiles.uploader?.verified)} onClick={() => void openTrackProfile('uploader')} colorClass="text-white text-[8px] tracking-wider" />
                    </div>
                  </div>
                </motion.div>
              </AnimatePresence>

              {/* Background Elements (Ultra Reactive) */}
              <div className="absolute inset-0 pointer-events-none overflow-hidden -z-10">
                <div className="absolute inset-0 bg-[radial-gradient(ellipse_80%_60%_at_50%_50%,rgba(40,0,90,0.45)_0%,rgba(0,10,30,0.2)_60%,transparent_100%)]" />
                
                {/* Neon Spectrogram Visualizer */}
                <div className="absolute bottom-0 left-0 w-full h-48 opacity-15">
                  <MusicVisualizer 
                    className="w-full h-full" 
                    barColor="#00d4ff" 
                    barWidth={6} 
                    gap={3} 
                    sensitivity={1.0} 
                  />
                </div>
                
                {/* Floating Music Icons (Client-only to avoid hydration mismatch) */}
                <div className="absolute inset-0">
                  {isMounted && [...Array(8)].map((_, i) => (
                    <motion.div
                      key={i}
                      initial={{ opacity: 0, scale: 0 }}
                      animate={{ 
                        opacity: [0.1, 0.3, 0.1], 
                        scale: [1, 1.2, 1],
                        x: [0, Math.random() * 40 - 20, 0],
                        y: [0, Math.random() * 40 - 20, 0]
                      }}
                      transition={{ 
                        duration: 3 + Math.random() * 2, 
                        repeat: Infinity, 
                        delay: i * 0.5 
                      }}
                      className="absolute text-neon-cyan/20"
                      style={{ 
                        top: `${Math.random() * 100}%`, 
                        left: `${Math.random() * 100}%` 
                      }}
                    >
                      {i % 2 === 0 ? I.music : I.zap}
                    </motion.div>
                  ))}
                </div>

                <div className="absolute inset-0 animate-grid-shift opacity-20"
                  style={{
                    backgroundImage: 'linear-gradient(rgba(0,212,255,0.1) 2px, transparent 2px), linear-gradient(90deg, rgba(0,212,255,0.1) 2px, transparent 2px)',
                    backgroundSize: '64px 64px',
                  }}
                />
                <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-full h-full bg-gradient-to-t from-neon-purple/5 via-transparent to-neon-cyan/5" />
              </div>

              <div className="relative z-10 flex flex-col items-center justify-center h-full w-full py-4 px-4 overflow-y-auto scrollbar-hide gap-4 md:gap-6">
                
                {/* Branding (Horizontal Layout) */}
                <div className="flex flex-row items-center justify-center gap-4 md:gap-6 mt-auto">
                  <motion.div 
                    initial={{ x: -30, opacity: 0 }}
                    animate={{ x: 0, opacity: 1 }}
                    className="w-16 h-16 md:w-24 md:h-24 relative drop-shadow-[0_0_50px_rgba(0,212,255,0.5)] shrink-0"
                  >
                    <SeasonIsotipo
                      alt={t.pages.play.altIsotipo}
                      fill
                      className="object-contain"
                      priority
                    />
                  </motion.div>
                  <motion.div 
                    initial={{ x: 20, opacity: 0 }}
                    animate={{ x: 0, opacity: 1 }}
                    transition={{ delay: 0.2 }}
                    className="w-48 h-8 md:w-64 md:h-10 relative shrink-0"
                  >
                    <SeasonLogotype
                      alt={t.pages.play.altLogotipo}
                      fill
                      className="object-contain"
                      priority
                    />
                  </motion.div>
                </div>

                {/* Central Action Area */}
                <div className="flex flex-col items-center gap-6 w-full max-w-lg shrink-0">
                  <p className="text-xs md:text-sm text-neon-sky font-accent text-center text-shadow-neon-cyan tracking-widest uppercase animate-pulse">
                    {t.pages.play.heroTagline2}
                  </p>
                  
                  <div className="flex flex-col gap-4 w-full px-4">
                    <button 
                      onClick={() => handleStartClick(true)}
                      className="group/btn relative w-full px-8 py-6 md:py-10 bg-gradient-to-r from-neon-blue to-neon-purple text-white font-black uppercase italic tracking-tighter text-xl md:text-3xl overflow-hidden rounded-[2.5rem] hover:scale-[1.02] active:scale-95 transition-all shadow-[0_0_50px_rgba(189,0,255,0.3)] border border-white/20"
                    >
                      <div className="absolute inset-0 bg-white/20 translate-x-[-100%] group-hover/btn:translate-x-[100%] transition-transform duration-1000 skew-x-12" />
                      <span className="relative z-10 flex items-center justify-center gap-3">
                          <svg viewBox="0 0 24 24" className="w-7 h-7 md:w-9 md:h-9" fill="currentColor"><path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-2 14.5v-9l6 4.5-6 4.5z"/></svg>
                          {t.pages.play.startGame}
                        </span>
                    </button>

                    <div className="flex justify-center">
                      <button 
                        onClick={() => handleStartClick(false)}
                        className="text-[10px] font-black text-gray-500 uppercase tracking-[0.4em] hover:text-neon-cyan transition-all py-3 px-6 border border-white/5 rounded-full bg-white/5 hover:border-neon-cyan/30 hover:bg-neon-cyan/5 relative z-50"
                      >
                        {t.pages.play.ignoreFullscreen}
                      </button>
                    </div>
                  </div>
                </div>

                {/* Permanent Footer Info / Disclaimer */}
                <div className="w-full text-center space-y-3 mt-auto shrink-0 pb-4">
                   {!user?.id && !launcherSession && (
                     <div className="inline-flex items-center gap-2 px-4 py-1.5 bg-red-500/10 border border-red-500/20 rounded-full">
                        <div className="w-1.5 h-1.5 rounded-full bg-red-500 animate-pulse" />
                        <span className="text-[9px] text-red-400 font-black uppercase tracking-widest">
                          {t.pages.play.localSessionNote}
                        </span>
                     </div>
                   )}
                   <p className="text-[9px] text-gray-600 uppercase tracking-[0.5em] font-black">
                     {t.pages.play.copyrightLine}
                   </p>

                </div>
              </div>
            </motion.div>
          )}

          
          {/* --- DISCLAIMER PHASE --- */}
          {phase === 'disclaimer' && (
            <motion.div key="disclaimer" initial="hidden" animate="visible" exit="exit" variants={sectionVariants} className="max-w-2xl mx-auto w-full relative pt-20">
              {/* GO BACK BUTTON - Repositioned to not overlap */}
              <motion.button 
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                onClick={() => setPhase('welcome')}
                className="absolute -top-24 left-0 z-50 flex items-center gap-3 text-gray-500 hover:text-white transition-all uppercase font-black text-[10px] tracking-[0.2em] group"
              >
                <div className="w-10 h-10 rounded-xl bg-white/5 border border-white/10 flex items-center justify-center group-hover:border-white/30 shadow-xl transition-all">
                  <div className="w-5 h-5">{I.arrowLeft}</div>
                </div>
                <span>{t.pages.play.backHome}</span>
              </motion.button>
              <div className="p-8 md:p-12 bg-black/60 backdrop-blur-2xl border border-white/10 rounded-[3rem] shadow-2xl relative overflow-hidden text-center">
                <button onClick={() => setPhase('welcome')} className="absolute top-6 right-6 text-gray-500 hover:text-white transition-colors z-10">
                  <div className="w-6 h-6">{I.circleX}</div>
                </button>
                <div className="w-20 h-20 bg-neon-red/10 border border-neon-red/30 rounded-full flex items-center justify-center mx-auto mb-6 text-neon-red">
                  <div className="w-10 h-10">{I.user}</div>
                </div>
                <h3 className="text-2xl font-header font-black text-white uppercase tracking-tighter mb-3">Invitado</h3>
                <p className="text-white/40 font-bold uppercase text-[10px] leading-relaxed tracking-widest px-4 mb-8">
                  {t.pages.play.guestNotice}
                </p>
                <div className="flex flex-col gap-3 max-w-sm mx-auto">
                  <Button onClick={handleAcceptDisclaimer} className="w-full py-4 rounded-2xl font-header font-black uppercase tracking-widest text-sm bg-white/10 text-white border border-white/20 hover:bg-white/20 transition-all">
                    {t.pages.play.continueGuest}
                  </Button>
                  <div className="flex gap-3">
                    <Link href="/login" className="flex-1">
                      <Button className="w-full h-12 bg-gradient-to-r from-neon-purple to-neon-pink text-white rounded-2xl font-header font-black uppercase tracking-widest text-[10px] flex items-center justify-center hover:scale-105 active:scale-95 transition-all shadow-lg shadow-neon-pink/20">
                        {t.pages.play.loginBtn}
                      </Button>
                    </Link>
                    <Link href="/register" className="flex-1">
                      <Button variant="outline" className="w-full h-12 border border-white/20 text-white rounded-2xl font-header font-black uppercase tracking-widest text-[10px] flex items-center justify-center hover:bg-white/10 transition-all">
                        {tx('REGISTRARSE','SIGN UP')}
                      </Button>
                    </Link>
                  </div>
                </div>
              </div>
            </motion.div>
          )}

          {/* --- INTRO & CONFIG PHASE --- */}
          {phase === 'intro' && (
            <motion.div key="intro" initial="hidden" animate="visible" exit="exit" variants={sectionVariants} className="max-w-4xl mx-auto w-full my-auto px-6">
              {/* GO BACK BUTTON */}
              <motion.button 
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                onClick={() => setPhase('welcome')}
                className="absolute top-8 left-8 z-50 flex items-center gap-3 text-gray-500 hover:text-white transition-all uppercase font-black text-[10px] tracking-[0.2em] group"
              >
                <div className="w-10 h-10 rounded-xl bg-white/5 border border-white/10 flex items-center justify-center group-hover:border-white/30 shadow-xl transition-all">
                  <div className="w-5 h-5">{I.arrowLeft}</div>
                </div>
                <span>{t.pages.play.backHome}</span>
              </motion.button>
              
              <div className="bg-black/60 backdrop-blur-2xl border border-white/10 rounded-[3rem] p-10 md:p-16 shadow-2xl relative overflow-hidden space-y-8">
              <div className="text-center space-y-4">
                <h1 className="text-4xl md:text-6xl font-header font-black uppercase italic tracking-tighter text-transparent bg-clip-text bg-gradient-to-r from-neon-blue to-neon-cyan">
                  {t.pages.play.setupTitle.toUpperCase()}
                </h1>
                <p className="text-gray-400 uppercase tracking-widest text-xs font-bold">{t.pages.play.setupStep}</p>
              </div>

              <div className="grid md:grid-cols-3 gap-6">
                {/* Opcion Flechas */}
                <button 
                  onClick={() => saveInputMode('arrows')}
                  className={`p-8 rounded-[3rem] border transition-all text-center flex flex-col items-center gap-6 ${inputMode === 'arrows' ? 'bg-neon-blue/10 border-neon-blue shadow-neon-blue/20 transform scale-105' : 'bg-black/50 border-white/5 hover:border-white/20 hover:bg-white/5'}`}
                >
                  <div className={`text-xl font-header font-black italic uppercase ${inputMode === 'arrows' ? 'text-neon-blue drop-shadow-neon-blue' : 'text-gray-500'}`}>{t.pages.play.classicControls}</div>
                  <div className="flex gap-2">
                    {['←', '↓', '↑', '→'].map((k, i) => (
                      <div key={i} className={`w-12 h-12 flex items-center justify-center rounded-xl border-2 font-black text-xl transition-all ${inputMode === 'arrows' ? 'border-neon-blue text-white bg-neon-blue/20 drop-shadow-neon-blue' : 'border-white/10 text-gray-500'}`}>{k}</div>
                    ))}
                  </div>
                </button>

                {/* Opcion WASD */}
                <button 
                  onClick={() => saveInputMode('wasd')}
                  className={`p-8 rounded-[3rem] border transition-all text-center flex flex-col items-center gap-6 ${inputMode === 'wasd' ? 'bg-neon-pink/10 border-neon-pink shadow-neon-pink/20 transform scale-105' : 'bg-black/50 border-white/5 hover:border-white/20 hover:bg-white/5'}`}
                >
                  <div className={`text-xl font-header font-black italic uppercase ${inputMode === 'wasd' ? 'text-neon-pink drop-shadow-neon-pink' : 'text-gray-500'}`}>{t.pages.play.gamerControls}</div>
                  <div className="flex gap-2">
                    {['A', 'S', 'W', 'D'].map((k, i) => (
                      <div key={i} className={`w-12 h-12 flex items-center justify-center rounded-xl border-2 font-black text-xl transition-all ${inputMode === 'wasd' ? 'border-neon-pink text-white bg-neon-pink/20 drop-shadow-neon-pink' : 'border-white/10 text-gray-500'}`}>{k}</div>
                    ))}
                  </div>
                </button>

                {/* Opcion Custom */}
                <div 
                  onClick={() => saveInputMode('custom')}
                  className={`p-8 rounded-[3rem] border transition-all text-center flex flex-col items-center gap-6 cursor-pointer group ${inputMode === 'custom' ? 'bg-neon-purple/10 border-neon-purple shadow-neon-purple/20 transform scale-105' : 'bg-black/50 border-white/5 hover:border-white/20 hover:bg-white/5'}`}
                >
                  <div className={`text-xl font-header font-black italic uppercase transition-colors ${inputMode === 'custom' ? 'text-neon-purple drop-shadow-neon-purple' : 'text-gray-500 group-hover:text-gray-300'}`}>PERSONALIZADO</div>
                  <div className="flex gap-2">
                    {customKeys.map((k, i) => (
                      <button 
                        key={i} 
                        onClick={(e) => { 
                          e.stopPropagation(); 
                          if(inputMode !== 'custom') saveInputMode('custom');
                          setEditingKeyIndex(i); 
                        }}
                        className={`w-12 h-12 flex items-center justify-center rounded-xl border-2 font-black text-xs transition-all pointer-events-auto ${
                          editingKeyIndex === i 
                          ? 'border-neon-purple text-black bg-neon-purple animate-pulse'
                          : inputMode === 'custom' 
                            ? 'border-neon-purple text-white bg-neon-purple/20 drop-shadow-neon-purple hover:bg-neon-purple/40 cursor-text' 
                            : 'border-white/10 text-gray-500 cursor-pointer'
                        }`}
                      >
                        {editingKeyIndex === i ? '?' : k.replace('Key', '').replace('Arrow', '')}
                      </button>
                    ))}
                  </div>
                  {inputMode === 'custom' && (
                    <div className="text-[10px] text-gray-400 font-bold tracking-widest uppercase mt-2 animate-pulse">
                      {t.pages.play.tapToChangeKey}
                      </div>
                  )}
              </div>
              </div>

              <div className="flex justify-center pt-8">
                <Button onClick={handleFinishIntro} size="lg" className="!bg-white text-black font-black px-12 py-6 text-lg hover:scale-105 active:scale-95 shadow-[0_0_20px_rgba(255,255,255,0.4)]">
                  {t.pages.play.confirmToSongs}
                </Button>
              </div>
              </div>
            </motion.div>
          )}

          {/* --- HUB PHASE (Main Menu) --- */}
          {phase === 'hub' && (
            <motion.div key="hub" initial="hidden" animate="visible" exit="exit" variants={sectionVariants}
              className="flex-1 w-full h-full flex relative overflow-hidden bg-black"
            >
              {/* Fondo del stage (tema del modo activo) */}
              <StageBackdrop theme={hubTheme} disableAnimations={disableBgEffects || !gfxAnimations || !gfxFx} disableGradients={!gfxGradients} />

              {!disableFloatingIcons && gfxParticles && (
                <div className="absolute inset-0 overflow-hidden pointer-events-none">
                  {isMounted && noteData.map((n, i) => {
                    const baseAnim = n.type === 'up' 
                      ? { y: ['110%', '-110%'], rotate: [n.rotate, n.rotate + 360] }
                      : n.type === 'down'
                      ? { y: ['-110%', '110%'], rotate: [n.rotate, n.rotate - 360] }
                      : n.type === 'drift'
                      ? { x: ['-10%', '110%'], y: [n.top - 20 + '%', n.top + 20 + '%'], rotate: [n.rotate, n.rotate + 180] }
                      : { scale: [0.3, 1.2, 0.8, 0], rotate: [n.rotate, n.rotate + 120], y: [0, -40, 0] };
                    
                    const posStyle = n.type === 'up' ? { left: `${n.left}%`, bottom: '0' }
                      : n.type === 'down' ? { left: `${n.left}%`, top: '0' }
                      : n.type === 'drift' ? { top: `${n.top}%` }
                      : { left: `${n.left}%`, top: `${n.top}%` };

                    return (
                      <motion.div key={i}
                        className="absolute pointer-events-none select-none font-black"
                        style={posStyle}
                        initial={{ opacity: 0 }}
                        animate={{
                          ...baseAnim,
                          opacity: [0, n.opacity * 0.7, n.opacity * 0.5, 0],
                        }}
                        transition={{
                          duration: n.dur,
                          repeat: Infinity,
                          delay: n.delay,
                          ease: 'linear',
                        }}
                      >
                        <div style={{ fontSize: n.size, color: n.color, textShadow: `0 0 ${n.size * 2}px ${n.color}, 0 0 ${n.size * 4}px ${n.color}60` }}>
                          {catMode ? (i % 3 === 0 ? '🐱' : i % 3 === 1 ? '😺' : '🐈') : n.symbol}
                        </div>
                      </motion.div>
                    );
                  })}
                </div>
              )}

              {/* Easter egg click counter */}
              <AnimatePresence>
                {logoClicks > 0 && (
                  <motion.div initial={{opacity:0,scale:0.8}} animate={{opacity:1,scale:1}} exit={{opacity:0,scale:0.8}}
                    className="fixed top-4 left-1/2 -translate-x-1/2 z-50 px-4 py-2 bg-black/80 backdrop-blur-md border border-white/10 rounded-2xl shadow-2xl"
                  >
                    <div className="flex items-center gap-3 text-[10px] font-black uppercase tracking-widest">
                      <span className="text-gray-400">{catMode ? '🐱 MODO GATO' : '🎵 EASTER EGG'}</span>
                      <div className="flex gap-1">
                        {[0,1,2].map(i => (
                          <div key={i} className={`w-2 h-2 rounded-full transition-all duration-300 ${i < logoClicks ? 'bg-neon-cyan shadow-[0_0_8px_rgba(0,212,255,0.8)]' : 'bg-white/20'}`} />
                        ))}
                      </div>
                      {logoClicks >= 3 && (
                        <motion.span initial={{scale:0}} animate={{scale:1}} className="text-neon-cyan">
                          {catMode ? '😺 ACTIVADO' : '✨ COMPLETADO'}
                        </motion.span>
                      )}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
              
              {/* Sidebar */}
              <div className="relative z-10 w-full h-full flex">
                {/* Left Sidebar */}
                <div className="w-[280px] shrink-0 h-full flex flex-col border-r border-white/5 bg-black/40 backdrop-blur-xl">
                  {/* Scrollable area: modes + bottom options + account */}
                  <div className="flex-1 flex flex-col overflow-y-auto">
                    {/* Mode Options */}
                    <div className="flex flex-col gap-0.5 px-3 pt-5">
                    {[
                      { id: 'historia', label: t.pages.play.storyMode, icon: I.book, desc: tx('Descubre la historia de MuzicMania','Discover the MuzicMania story'), locked: true, lockReason: 'beta', pronto: true, soon: false },
                      { id: 'solo', label: tx('MODO SOLO','SOLO MODE'), icon: I.music, desc: tx('Partidas individuales con 4 dificultades y canciones variadas','Solo runs with 4 difficulties and varied songs'), soon: false },
                      { id: 'local', label: tx('MODO LOCAL','LOCAL MODE'), icon: I.monitor, desc: tx('Juega solo o versus 1v1 (máximo 2 jugadores) con tus Melodevyls guardados en tu cuenta','Play solo or 1v1 versus (up to 2 players) with your saved Melodevyls'), soon: false },
                      { id: 'multijugador', label: tx('MULTIJUGADOR','MULTIPLAYER'), icon: I.radio, desc: tx('Salas online, chat y modos 1v1/duos/tríos','Online rooms, chat and 1v1/duos/trios modes'), soon: false },
                      { id: 'crear', label: 'RHYTHMOR', icon: I.customize, desc: tx('Crea y comparte tus propios Melodevyls','Create and share your own Melodevyls'), soon: false },
                      { id: 'eventos', label: st('events').toUpperCase(), icon: I.trophy, desc: tx('Eventos de temporada y recompensas exclusivas','Seasonal events and exclusive rewards'), soon: false },
                      { id: 'tienda', label: 'TWANGIES', icon: I.store, desc: tx('Beatz, skins e inventario','Beatz, skins and inventory'), soon: false },
                      { id: 'pase', label: st('pass').toUpperCase(), icon: I.ticket, desc: tx('Pase de temporada: recompensas free y premium','Season pass: free and premium rewards'), soon: false },
                      { id: 'config', label: 'CONFIG', icon: I.settings, desc: tx('Ajusta la configuración del juego, audio, controles y apariencia','Adjust game, audio, controls and appearance settings'), soon: false },
                    ].filter(mode => isRegisteredPlayer || !['eventos', 'tienda', 'pase'].includes(mode.id)).map(mode => (
                      <button
                        key={mode.id}
                        onMouseEnter={() => { setHubHoveredMode(mode.id); setHubSelectedOption(null); }}
                        onMouseLeave={() => { setHubHoveredMode(null); }}
                        onClick={() => {
                          setHubSidebarView('main');
                          if (mode.locked || mode.soon) {
                            if (mode.lockReason === 'account') { setHubError({title:'CUENTA REQUERIDA',desc:'Necesitas iniciar sesión para acceder a esta funcionalidad'}); return; }
                            setHubError({title:'EN DESARROLLO',desc:'Esta funcionalidad aún está en desarrollo y estará disponible próximamente'}); return;
                          }
                          if (mode.id === 'pase') { setPassFocusLevel(null); setIsPassOpen(true); return; }
                          if (mode.id === 'config') { setIsConfigOpen(true); return; }
                          setPhase(mode.id as PlayPhase);
                        }}
                        className={`group flex items-center gap-3 px-3 py-2.5 rounded-xl transition-all text-left ${
                          mode.locked || mode.soon
                            ? 'opacity-40 cursor-pointer'
                            : 'hover:bg-white/5 hover:border-white/10 border border-transparent'
                        }`}
                      >
                        <div className={`w-8 h-8 shrink-0 rounded-xl flex items-center justify-center ${
                          mode.id === 'solo' ? 'text-neon-cyan bg-neon-cyan/10' :
                          mode.id === 'multijugador' ? 'text-neon-pink bg-neon-pink/10' :
                          mode.id === 'tienda' ? 'text-yellow-500 bg-yellow-500/10' :
                          mode.id === 'crear' ? 'text-emerald-500 bg-emerald-500/10' :
                          mode.id === 'eventos' ? 'text-orange-500 bg-orange-500/10' :
                          mode.id === 'pase' ? 'text-cyan-300 bg-cyan-300/10' :
                          mode.id === 'config' ? 'text-violet-500 bg-violet-500/10' :
                          'text-gray-500 bg-white/5'
                        } group-hover:scale-110 transition-transform`}>
                          {mode.icon}
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="text-[10px] font-black uppercase tracking-wider text-white/90 group-hover:text-white transition-colors">{mode.label}</span>
                            {(mode.soon || mode.pronto) && <span className="text-[6px] font-black uppercase tracking-widest px-1 py-0.5 rounded bg-neon-pink/20 text-neon-pink">PRONTO</span>}
                            {mode.id === 'multijugador' && <span className="text-[6px] font-black uppercase tracking-widest px-1 py-0.5 rounded bg-emerald-400/20 text-emerald-300">ONLINE</span>}
                            {(mode.locked || mode.soon) && <div className="w-2.5 h-2.5 text-gray-600">{I.lock}</div>}
                          </div>
                          <p className="text-[7px] text-gray-600 font-bold mt-0.5">{mode.desc}</p>
                        </div>
                        {!mode.locked && !mode.soon && (
                          <div className="w-2.5 h-2.5 text-white/20 group-hover:text-white/50 transition-colors">{I.chevronRight}</div>
                        )}
                      </button>
                    ))}
                    </div>

                    {/* Divider */}
                    <div className="border-t border-white/5 mx-3 my-2"></div>

                    {/* Bottom options - Compact grid */}
                    <div className="grid grid-cols-3 gap-1 px-2.5">
                      {[
                        { id: 'premium', label: 'PREMIUM', icon: I.premium, color: 'text-amber-300', bg: 'bg-amber-400/10', border: 'border-amber-300/25', hoverBg: 'hover:bg-amber-400/20', onClick: () => { setHubSidebarView('main'); setIsPremiumOpen(true); } },
                        { id: 'inventario', label: tx('INVENTARIO','INVENTORY'), icon: I.backpack, color: 'text-yellow-500', bg: 'bg-yellow-500/10', border: 'border-yellow-500/20', hoverBg: 'hover:bg-yellow-500/20', onClick: () => { setHubSidebarView('main'); setInventoryInitialCategory(null); setIsInventarioOpen(true); } },
                        { id: 'ayuda', label: tx('AYUDA','HELP'), icon: I.help, color: 'text-neon-cyan', bg: 'bg-neon-cyan/10', border: 'border-neon-cyan/20', hoverBg: 'hover:bg-neon-cyan/20', onClick: () => { setHubSidebarView('main'); setIsHelpOpen(true); } },
                        { id: 'info', label: 'INFO', icon: I.about, color: 'text-neon-blue', bg: 'bg-neon-blue/10', border: 'border-neon-blue/20', hoverBg: 'hover:bg-neon-blue/20', onClick: () => { setHubSidebarView('main'); setIsInfoOpen(true); } },
                        { id: 'creditos', label: t.pages.play.creditsLabel, icon: I.starOutline, color: 'text-neon-pink', bg: 'bg-neon-pink/10', border: 'border-neon-pink/20', hoverBg: 'hover:bg-neon-pink/20', onClick: () => { setHubSidebarView('main'); setIsCreditsOpen(true); } },
                        { id: 'leaderboard', label: 'LEADERBOARD', icon: I.trophy, color: 'text-yellow-500', bg: 'bg-yellow-500/10', border: 'border-yellow-500/20', hoverBg: 'hover:bg-yellow-500/20', onClick: () => { setHubSidebarView('main'); setGameViewer({ url: '/leaderboard', title: 'Leaderboard' }); } },
                        { id: 'changelog', label: tx('CAMBIOS','CHANGELOG'), icon: I.clock, color: 'text-orange-500', bg: 'bg-orange-500/10', border: 'border-orange-500/20', hoverBg: 'hover:bg-orange-500/20', onClick: () => { setHubSidebarView('main'); setIsChangelogOpen(true); } },
                        { id: 'equipo', label: tx('EQUIPO','TEAM'), icon: I.user, color: 'text-neon-cyan', bg: 'bg-neon-cyan/10', border: 'border-neon-cyan/20', hoverBg: 'hover:bg-neon-cyan/20', onClick: () => { setHubSidebarView('main'); navigateApp('/team', 'Equipo'); } },
                        { id: 'faq', label: 'FAQ', icon: I.help, color: 'text-neon-blue', bg: 'bg-neon-blue/10', border: 'border-neon-blue/20', hoverBg: 'hover:bg-neon-blue/20', onClick: () => { setHubSidebarView('main'); navigateApp('/faq', 'FAQ'); } },
                        { id: 'reglas', label: tx('REGLAS','RULES'), icon: I.book, color: 'text-neon-pink', bg: 'bg-neon-pink/10', border: 'border-neon-pink/20', hoverBg: 'hover:bg-neon-pink/20', onClick: () => { setHubSidebarView('main'); navigateApp('/rules', 'Reglas'); } },
                        { id: 'reviews', label: 'REVIEWS', icon: I.eye, color: 'text-neon-green', bg: 'bg-neon-green/10', border: 'border-neon-green/20', hoverBg: 'hover:bg-neon-green/20', onClick: () => { setHubSidebarView('main'); navigateApp('/reviews', 'Reviews'); } },
                        { id: 'libreria', label: tx('LIBRERÍA','LIBRARY'), icon: I.music, color: 'text-yellow-500', bg: 'bg-yellow-500/10', border: 'border-yellow-500/20', hoverBg: 'hover:bg-yellow-500/20', onClick: () => { setHubSidebarView('main'); navigateApp('/library', 'Librería'); } },
                        { id: 'soporte', label: tx('SOPORTE','SUPPORT'), icon: I.headphones, color: 'text-orange-500', bg: 'bg-orange-500/10', border: 'border-orange-500/20', hoverBg: 'hover:bg-orange-500/20', onClick: () => { setHubSidebarView('main'); navigateApp('/support', 'Soporte'); } },
                        { id: 'contacto', label: tx('CONTACTO','CONTACT'), icon: I.contact, color: 'text-neon-purple', bg: 'bg-neon-purple/10', border: 'border-neon-purple/20', hoverBg: 'hover:bg-neon-purple/20', onClick: () => { setHubSidebarView('main'); navigateApp('/contact', 'Contacto'); } },
                        { id: 'lineamientos', label: tx('LINEAMIENTOS','GUIDELINES'), icon: I.book, color: 'text-indigo-400', bg: 'bg-indigo-400/10', border: 'border-indigo-400/20', hoverBg: 'hover:bg-indigo-400/20', onClick: () => { setHubSidebarView('main'); navigateApp('/guidelines', 'Lineamientos'); } },
                      ].filter(opt => isRegisteredPlayer || opt.id !== 'inventario').map(opt => (
                        <button key={opt.id}
                          onMouseEnter={() => { setHubHoveredMode(null); setHubSelectedOption(opt.id); }}
                          onMouseLeave={() => { setHubSelectedOption(null); }}
                          onClick={opt.onClick}
                          className={`group relative flex flex-col items-center justify-center gap-1 px-1.5 py-2 rounded-lg border transition-all ${opt.bg} ${opt.border} ${opt.hoverBg}`}
                        >
                          <div className={`w-3.5 h-3.5 ${opt.color} group-hover:scale-110 transition-transform`}>{opt.icon}</div>
                          <span className={`text-[6.5px] font-black uppercase tracking-wider ${opt.color} opacity-80 group-hover:opacity-100 transition-opacity text-center leading-tight`}>{opt.label}</span>
                        </button>
                      ))}
                    </div>

                    {/* Account section - removed, now in top bar */}
                    <div className="mt-auto border-t border-white/5 mx-3 my-2 pt-2 pb-3">
                    </div>
                  </div>
                </div>
                
                  {/* Right Content */}
                <div className="flex-1 flex flex-col relative overflow-hidden">
                  {/* Top bar - Account + buttons */}
                  <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2 border-b border-white/5 px-3 py-2 sm:px-4 lg:px-6">
                    <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
                      {user ? (
                        <div className="flex items-center gap-2.5 rounded-xl border border-white/[0.08] bg-gradient-to-r from-neon-cyan/[0.08] to-neon-purple/[0.05] px-3 py-1.5 transition-all group/account cursor-pointer hover:border-neon-cyan/20"
                          onClick={openProfileInPlay}
                        >
                          <div className="relative shrink-0">
                            <ProfileFrame frame={profileMeta.profile_frame} padding={2} className="group-hover/account:scale-110 transition-transform">
                              <div className="w-8 h-8 overflow-hidden rounded-full border border-neon-cyan/30 shadow-lg shadow-neon-cyan/20">
                                {user.avatar_url ? (
                                  <ProfileAvatar src={user.avatar_url} alt={user.display_name || user.username || ''} className="h-full w-full object-cover text-neon-cyan" />
                                ) : (
                                  <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-neon-cyan via-neon-blue to-neon-purple text-black font-black text-xs">
                                    {(user.display_name || user.username || '?').charAt(0).toUpperCase()}
                                  </div>
                                )}
                              </div>
                            </ProfileFrame>
                            <PresenceBadge userId={user.id} website="muzicmania" size={14} className="absolute -bottom-1 -right-1 z-20" />
                          </div>
                          <div className="min-w-0 max-w-[120px]">
                            <div className="text-[9px] font-black text-white truncate flex items-center gap-1">
                              <ProfileName name={user.display_name || user.username || ''} skin={profileMeta.label_skin} title={profileMeta.equipped_title} animated={Boolean(profileMeta.label_skin_animated)} />
                              {accountVerified && (
                                <span title="Cuenta verificada: email confirmado y 2FA activo" className="inline-flex">
                                  <span className="w-3 h-3 text-emerald-400">{I.verified}</span>
                                </span>
                              )}
                              {(user.role === 'vip' || user.role === 'business' || hasDynamicPremium || launcherVip) && (
                                <span className="shrink-0 rounded-md border border-amber-300/50 bg-amber-300/10 px-1 py-0.5 text-[6px] font-black tracking-widest text-amber-300">VIP</span>
                              )}
                            </div>
                            <div className="text-[7px] text-gray-500 font-bold truncate">@{user.username}</div>
                          </div>
                          <button
                            type="button"
                            onClick={(event) => { event.stopPropagation(); setIsAccountOpen(true); }}
                            title="Configuración de cuenta"
                            aria-label="Configuración de cuenta"
                            className="ml-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-full border border-white/10 bg-white/5 text-gray-400 transition hover:border-neon-cyan/50 hover:text-neon-cyan"
                          >
                            <div className="w-3.5 h-3.5">{I.settings}</div>
                          </button>
                          <span className="ml-0.5 shrink-0" onClick={(event) => event.stopPropagation()}>
                            <NotificationBell userId={user.id} compact />
                          </span>
                        </div>
                      ) : (
                        <div className="flex items-center gap-2.5 rounded-xl border border-white/[0.08] bg-gradient-to-r from-white/[0.08] to-white/[0.03] px-3 py-1.5 transition-all group/account hover:border-neon-cyan/30">
                          <div className="w-8 h-8 overflow-hidden rounded-full bg-gradient-to-br from-neon-cyan/20 to-neon-purple/20 border border-neon-cyan/30 flex items-center justify-center font-black text-base shadow-lg shadow-neon-cyan/10 group-hover/account:scale-110 transition-transform">
                            {safeLauncherAvatar ? (
                              <ProfileAvatar src={safeLauncherAvatar} alt={guestName} className="h-full w-full object-cover text-neon-cyan" />
                            ) : (
                              <span className="text-transparent bg-clip-text bg-gradient-to-br from-neon-cyan to-neon-purple">{guestName.charAt(0).toUpperCase() || '?'}</span>
                            )}
                          </div>
                          <div className="min-w-0 max-w-[120px]">
                            <div className="text-[9px] font-black text-white truncate flex items-center gap-1">{guestName}
                              {launcherVip && (
                                <span className="shrink-0 rounded-md border border-amber-300/50 bg-amber-300/10 px-1 py-0.5 text-[6px] font-black tracking-widest text-amber-300">VIP</span>
                              )}
                            </div>
                            <div className="text-[7px] text-gray-500 font-bold truncate">{guestId || ('@' + guestName.toLowerCase())}</div>
                          </div>
                          {!launcherSession && (
                          <div className="flex gap-1">
                            <Link href="/login" className="px-2.5 py-1 bg-gradient-to-r from-neon-cyan/30 to-neon-blue/30 border border-neon-cyan/40 rounded-lg text-[7px] font-black uppercase tracking-widest text-neon-cyan hover:from-neon-cyan/50 hover:to-neon-blue/50 transition-all shadow-lg shadow-neon-cyan/5 shrink-0">
                              {t.pages.play.loginBtn}
                            </Link>
                            <Link href="/register" className="px-2.5 py-1 bg-white/5 border border-white/20 rounded-lg text-[7px] font-black uppercase tracking-widest text-gray-400 hover:text-white hover:bg-white/10 transition-all shrink-0">
                              REGISTRARSE
                            </Link>
                          </div>
                          )}
                        </div>
                      )}
                      {user && playStreak && (() => {
                        const streakDays = Number(playStreak.current_days ?? 0);
                        const streakFrozen = playStreak.state === 'frozen';
                        const activeToday = Boolean(playStreak.active_today ?? (playStreak.state === 'active' && streakDays > 0 && playStreak.played_today));
                        if (streakDays <= 0 && !streakFrozen) return null;
                        return (
                          <button
                            type="button"
                            onClick={() => setIsMissionsOpen(true)}
                            title={`Racha de misiones · ${dayLabel(streakDays)}${activeToday ? ' · activa hoy' : streakFrozen ? ' · congelada' : ' · apagada hoy'}`}
                            aria-label={`Racha de misiones: ${dayLabel(streakDays)}`}
                            className={`inline-flex h-8 shrink-0 items-center gap-1 rounded-full border px-2 text-[9px] font-black uppercase tracking-widest transition ${
                              activeToday
                                ? 'border-orange-400/45 bg-orange-500/15 text-orange-200'
                                : streakFrozen
                                  ? 'border-sky-400/45 bg-sky-500/15 text-sky-200'
                                  : 'border-white/10 bg-white/5 text-white/35'
                            }`}
                          >
                            <svg viewBox="0 0 24 24" width={12} height={12} fill={activeToday ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                              <path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.5 4 6.5 2 2 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.153.433-2.294 1-3a2.5 2.5 0 0 0 2.5 2.5z" />
                            </svg>
                            {streakDays}{streakFrozen ? ' ❄' : ''}
                          </button>
                        );
                      })()}
                      {(user || launcherSession) && (
                        <BeatzCounter
                          points={walletPoints ?? points}
                          loading={walletPoints === null && points === null}
                          showPlus
                          onPlusClick={() => {
                            setHubSidebarView('main');
                            setPhase('tienda');
                          }}
                        />
                      )}
                      {(user || launcherSession) && <SeasonCurrencyCounter compact onOpenPass={() => { setPassFocusLevel(null); setIsPassOpen(true); }} />}
                      {(user || launcherSession) && (
                        <button
                          type="button"
                          onClick={() => setIsMissionsOpen(true)}
                          title="Misiones"
                          aria-label={pendingMissions > 0 ? `Misiones (${pendingMissions} pendientes)` : 'Misiones'}
                          className="relative flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-white/10 bg-white/5 text-yellow-200 transition-all hover:border-yellow-300/60 hover:bg-yellow-400/10"
                        >
                          <div className="w-3.5 h-3.5">{I.missions}</div>
                          {pendingMissions > 0 && (
                            <span className="absolute -right-1 -top-1 grid min-h-4 min-w-4 place-items-center rounded-full bg-red-600 px-1 text-[7px] font-black leading-none text-white shadow-[0_0_8px_rgba(220,38,38,0.8)]">
                              {pendingMissions > 99 ? '99+' : pendingMissions}
                            </span>
                          )}
                        </button>
                      )}
                      {(user || launcherSession) && (
                        <button
                          type="button"
                          onClick={() => setIsAchievementsOpen(true)}
                          title="Logros"
                          aria-label={pendingAchievements > 0 ? `Logros (${pendingAchievements} recompensas pendientes)` : 'Logros'}
                          className="relative flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-amber-300/25 bg-amber-400/10 text-amber-200 transition-all hover:border-amber-300/60 hover:bg-amber-400/20"
                        >
                          <div className="w-3.5 h-3.5">{I.trophy}</div>
                          {pendingAchievements > 0 && (
                            <span className="absolute -right-1 -top-1 grid min-h-4 min-w-4 place-items-center rounded-full bg-red-600 px-1 text-[7px] font-black leading-none text-white shadow-[0_0_8px_rgba(220,38,38,0.8)]">
                              {pendingAchievements > 99 ? '99+' : pendingAchievements}
                            </span>
                          )}
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setIsNewsOpen(true)}
                        title={st('news')}
                        aria-label={st('news')}
                        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-orange-400/25 bg-orange-500/10 text-orange-200 transition-all hover:border-orange-300/60 hover:bg-orange-500/20"
                      >
                        <div className="w-3.5 h-3.5">{I.news}</div>
                      </button>
                      {mobileApp && (
                        <button
                          type="button"
                          onClick={() => {
                            if (user?.username) setGameViewer({ url: '/achievements', title: 'Logros' });
                            else setShowTouchSetup(true);
                          }}
                          className="rounded-full border border-amber-300/35 bg-amber-400/10 px-2.5 py-0.5 text-[6.5px] font-black uppercase tracking-widest text-amber-200 hover:border-amber-200"
                        >
                          Logros
                        </button>
                      )}
                    </div>
                    {/* Latest Update Panel - Top Right */}
                    {(() => {
                      const sorted = [...CHANGELOG_DATA].sort((a,b) => new Date(b.date).getTime() - new Date(a.date).getTime());
                      const latest = sorted[0];
                      return latest ? (
                      <div onClick={() => { setHubHoveredMode(null); setHubSelectedOption('changelog'); setIsChangelogOpen(true); }}
                        className="hidden shrink-0 items-center gap-1.5 rounded-full border border-orange-500/20 bg-gradient-to-r from-orange-500/10 to-transparent px-2.5 py-1 transition-all cursor-pointer group hover:border-orange-500/40 hover:from-orange-500/20 sm:flex"
                        title={`Última actualización: ${latest.version}`}
                      >
                        <div className="w-3 h-3 text-orange-400 group-hover:scale-110 transition-transform">{I.clock}</div>
                        <span className="text-[7px] text-orange-300/80 group-hover:text-orange-200 font-black uppercase tracking-widest whitespace-nowrap">{latest.version} — {latest.date}</span>
                        <div className="h-3 w-px bg-white/10" />
                        <span className="text-[6px] text-gray-500 font-black">{latest.likes}</span>
                        <div className="w-2 h-2 text-neon-pink">{CHANGELOG_I.heart}</div>
                      </div>
                      ) : null;
                    })()}
                  </div>
                   
                  {isRegisteredPlayer && (
                    <SeasonHubPanel
                      onOpenPass={(level) => { setPassFocusLevel(level ?? null); setIsPassOpen(true); }}
                    />
                  )}

                  {/* Center - Preview Area */}
                  <div className="flex-1 flex flex-col items-center justify-center px-12 relative">
                    {/* Always-visible logo layer */}
                    <div className="text-center max-w-lg relative z-[1]">
                      <motion.div 
                        className="flex flex-col items-center gap-4"
                        animate={{
                          opacity: hubHoveredMode || hubSelectedOption ? 0.12 : 1,
                          scale: hubHoveredMode || hubSelectedOption ? 0.85 : 1,
                          filter: hubHoveredMode || hubSelectedOption ? 'blur(3px)' : 'blur(0px)',
                        }}
                        transition={{ duration: 0.35, ease: 'easeOut' }}
                      >
                        <motion.div
                          whileHover={{ rotate: [0, -5, 5, -5, 0], transition: { duration: 0.5 } }}
                          onClick={() => {
                            setLogoClicks(prev => prev + 1);
                            setTimeout(() => setLogoClicks(0), 2000);
                            if (logoClicks >= 2) { setCatMode(!catMode); setLogoClicks(0); }
                          }}
                          className="cursor-pointer relative season-logo-wrap"
                        >
                          <SeasonIsotipo width={112} height={112} priority className="w-20 h-auto md:w-28 object-contain" />
                        </motion.div>
                        <GradientLogo theme={hubTheme} variant="logotipo" priority className="w-44 md:w-56" />
                      </motion.div>
                      <motion.p 
                        className="text-[10px] text-gray-600 font-bold uppercase tracking-[0.3em] mt-4"
                        animate={{ opacity: hubHoveredMode || hubSelectedOption ? 0 : 1 }}
                        transition={{ duration: 0.2 }}
                      >
                        {t.pages.play.selectModePrompt}
                      </motion.p>
                    </div>

                    {/* Guest warning - always visible when not logged in (not darkened with logo) */}
                    {!user && !hubHoveredMode && !hubSelectedOption && (
                      <motion.div initial={{opacity:0,y:5}} animate={{opacity:1,y:0}} className="mt-4 px-4 py-2 rounded-lg bg-red-500/10 border border-red-500/20 inline-flex items-center gap-2 z-[2]">
                        <svg viewBox="0 0 24 24" className="w-3 h-3 shrink-0 text-red-500" fill="none" stroke="currentColor" strokeWidth={2}><path d="M12 9v2m0 4h.01M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0z"/></svg>
                        <span className="text-[8px] text-red-400 font-black uppercase tracking-widest">{t.pages.play.guestAccountNote}</span>
                      </motion.div>
                    )}

                    {/* Mode preview overlay */}
                    <AnimatePresence>
                    {hubHoveredMode && (() => {
                      const previews: Record<string,{icon:React.ReactNode,title:string,color:string,bg:string,desc:string,stats:{label:string,value:string}[]}> = {
                        historia: {icon:I.book,title: t.pages.play.storyMode,color:'from-gray-500 via-white to-gray-600',bg:'from-white/5 to-white/5',desc:'Sumérgete en la historia de MuzicMania. Descubre secretos, desbloquea canciones y avanza por capítulos.',stats:[{label:'CAPÍTULOS',value:'Sin definir'},{label:'SECRETOS',value:'Por descubrir'},{label:'CANON',value:'Historia principal'}]},
                        solo: {icon:I.music,title:'MODO SOLO',color:'from-neon-cyan via-white to-neon-blue',bg:'from-neon-cyan/20 to-neon-blue/20',desc:'Demuestra tu habilidad rítmica en partidas individuales. Elige entre 4 dificultades y completa cada canción al ritmo perfecto.',stats:[{label:'ESTILO',value:'Individual'},{label:'PRECISIÓN',value:'Descripción'},{label:'SUPERVIVENCIA',value:'Descripción'}]},
                        local: {icon:I.monitor,title:'MODO LOCAL',color:'from-neon-cyan via-white to-neon-purple',bg:'from-neon-cyan/20 to-neon-purple/20',desc:'Juega con tus Melodevyls y configuración guardados en tu cuenta. Dentro del modo local eliges jugar solo o versus 1v1 (máximo dos jugadores).',stats:[{label:'MODOS',value:'Solo · Versus 1v1'},{label:'JUGADORES',value:'Máximo 2'},{label:'ESTADO',value:'Sin restricciones'}]},
                        multijugador: {icon:I.radio,title:'MULTIJUGADOR',color:'from-neon-pink via-white to-neon-purple',bg:'from-neon-pink/20 to-neon-purple/20',desc:'Compite en tiempo real contra otros jugadores. Sube en el ranking global y conviértete en leyenda.',stats:[{label:'ESTILO',value:'Competitivo'},{label:'MODOS',value:'1v1 · Duos · Tríos'},{label:'ESTADO',value:'ONLINE'}]},
                        crear: {icon:I.customize,title:'RHYTHMOR',color:'from-emerald-500 via-white to-teal-500',bg:'from-emerald-500/20 to-teal-500/20',desc:'Diseña tus propios Melodevyls con Rhythmor. Comparte tus creaciones con la comunidad.',stats:[{label:'EDITOR',value:'Rhythmor'},{label:'PUBLICAR',value:'Comparte con la comunidad'},{label:'SELECTORES',value:'Aparece en selectores'}]},
                        eventos: {icon:I.trophy,title:'EVENTOS',color:'from-orange-500 via-white to-red-500',bg:'from-orange-500/20 to-red-500/20',desc:'Participa en eventos por tiempo limitado. Consigue recompensas exclusivas y compite por el podio.',stats:[{label:'RECOMPENSAS',value:'Por definir'},{label:'DURACIÓN',value:'Tiempo limitado'},{label:'PODIO',value:'Próximamente'}]},
                        tienda: {icon:I.store,title:'TWANGIES',color:'from-yellow-500 via-white to-purple-500',bg:'from-yellow-500/20 to-purple-500/20',desc:'La tienda de MuzicMania: compra Beatz, cosméticos, regalos y cosméticos con tu moneda preferida.',stats:[{label:'MONEDA',value:'Beatz'},{label:'PAGO',value:'Moneda local'},{label:'OFERTAS',value:'Próximamente'}]},
                        pase: {icon:I.ticket,title:st('seasonPass').toUpperCase(),color:'from-cyan-300 via-white to-neon-blue',bg:'from-cyan-300/20 to-neon-blue/20',desc:'Pase de temporada: recompensas free y premium.',stats:[{label:'RECOMPENSAS',value:'Gratis y Premium'},{label:'TEMPORADA',value:seasonCtx.data?.season?.name?.es ?? seasonCtx.data?.season?.name?.en ?? 'Actual'},{label:'PROGRESO',value:'Niveles y recompensas'}]},
                        config: {icon:I.settings,title:t.pages.play.settingsLabel,color:'from-violet-400 via-white to-fuchsia-500',bg:'from-violet-500/20 to-fuchsia-500/20',desc:'Ajusta la configuración del juego, audio, controles y apariencia.',stats:[{label:'AUDIO',value:'Música y efectos'},{label:'CONTROLES',value:'Teclado y táctil'},{label:'APARIENCIA',value:'Temas y efectos'}]},
                      };
                      const p = previews[hubHoveredMode] || previews.solo;
                      return (
                        <motion.div key={hubHoveredMode} initial={{opacity:0,y:20,scale:0.95}} animate={{opacity:1,y:0,scale:1}} exit={{opacity:0,y:20,scale:0.95}}
                          className="absolute inset-0 flex items-center justify-center z-10"
                        >
                          <div className="text-center max-w-lg">
                            <div className={`w-24 h-24 mx-auto mb-5 rounded-3xl bg-gradient-to-br ${p.bg} border border-white/10 flex items-center justify-center`}>
                              <div className={`w-12 h-12`} style={{color: hubHoveredMode === 'historia' ? '#6b7280' : hubHoveredMode === 'crear' ? '#10b981' : hubHoveredMode === 'eventos' ? '#f97316' : hubHoveredMode === 'tienda' ? '#eab308' : hubHoveredMode === 'multijugador' ? '#ec4899' : hubHoveredMode === 'config' ? '#a78bfa' : hubHoveredMode === 'pase' ? '#67e8f9' : '#00d4ff'}}>{p.icon}</div>
                            </div>
                            <h2 className={`text-3xl md:text-4xl font-header font-black uppercase tracking-tighter bg-gradient-to-r ${p.color} bg-clip-text text-transparent`}>
                              {p.title}
                            </h2>
                            <p className="text-xs text-gray-400 font-bold mt-3 max-w-md mx-auto leading-relaxed">
                              {p.desc}
                            </p>
                            <div className="flex items-center justify-center gap-5 mt-5">
                              {p.stats.map((stat, i) => (
                                <div key={i} className="text-center">
                                  <div className="text-[8px] text-gray-600 font-black uppercase tracking-widest">{stat.label}</div>
                                  <div className="text-[11px] text-gray-300 font-bold mt-1">{stat.value}</div>
                                </div>
                              ))}
                            </div>
                          </div>
                        </motion.div>
                      );
                    })()}
                    </AnimatePresence>

                    {/* Option preview overlay */}
                    <AnimatePresence>
                    {hubSelectedOption && (() => {
                      const optionPreviews: Record<string,{icon:React.ReactNode,title:string,color:string,desc:string}> = {
                        premium: {icon:I.premium,title:'PREMIUM',color:'text-amber-300',desc:'Desbloquea beneficios exclusivos, cosméticos y ventajas de MuzicMania Premium'},
                        inventario: {icon:I.backpack,title:'INVENTARIO',color:'text-yellow-500',desc:'Gestiona tus skins, efectos y objetos coleccionables'},
                        ayuda: {icon:I.help,title:'AYUDA',color:'text-neon-cyan',desc:'Guía de controles, puntuación y mecánicas del juego'},
                        info: {icon:I.about,title:'INFORMACIÓN',color:'text-neon-blue',desc:'Información general sobre MuzicMania'},
                        creditos: {icon:I.starOutline,title: t.pages.play.creditsLabel,color:'text-neon-pink',desc:'Créditos y agradecimientos del proyecto MuzicMania'},
                        leaderboard: {icon:I.trophy,title:'LEADERBOARD',color:'text-yellow-500',desc:'Clasificación global de los mejores jugadores'},
                        equipo: {icon:I.user,title:'EQUIPO',color:'text-neon-cyan',desc:'Conoce al equipo detrás de MuzicMania'},
                        faq: {icon:I.help,title:'FAQ',color:'text-neon-blue',desc:'Preguntas frecuentes sobre MuzicMania'},
                        reglas: {icon:I.book,title:'REGLAS',color:'text-neon-pink',desc:'Normas de convivencia y uso de la plataforma'},
                        reviews: {icon:I.eye,title:'REVIEWS',color:'text-neon-green',desc:'Reseñas y opiniones de la comunidad'},
                        libreria: {icon:I.music,title:'LIBRERÍA',color:'text-yellow-500',desc:'Explora canciones, álbumes y niveles de la comunidad'},
                        soporte: {icon:I.headphones,title:'SOPORTE',color:'text-orange-500',desc:'Ayuda y soporte técnico de MuzicMania'},
                        contacto: {icon:I.contact,title:'CONTACTO',color:'text-neon-purple',desc:'Canales de contacto oficiales de Ciszu Network'},
                        lineamientos: {icon:I.book,title:'LINEAMIENTOS',color:'text-indigo-400',desc:'Lineamientos de integración y estándares de la comunidad'},
                        config: {icon:I.settings,title: t.pages.play.settingsLabel,color:'text-neon-purple',desc:'Ajusta la configuración del juego, audio, controles y apariencia'},
                        forum: {icon:I.forum,title:'FORUM',color:'text-neon-cyan',desc:'Comunidad, discusiones y contenido del equipo'},
                        redes: {icon:I.discord,title:'REDES',color:'text-neon-green',desc:'Síguenos en todas las plataformas'},
                        changelog: {icon:I.clock,title:'CHANGELOG',color:'text-orange-500',desc: t.pages.play.latestUpdates2 + ' y cambios del juego'},
                        noticias: {icon:I.info,title: st('news').toUpperCase(),color:'text-orange-300',desc: st('newsCarousel')},
                        decor: {icon:I.star,title: st('seasonalDecorations').toUpperCase(),color:'text-emerald-300',desc: st('decorationsHint')},
                        pase: {icon:I.starOutline,title: st('seasonPass').toUpperCase(),color:'text-cyan-300',desc: st('passPreviewDesc', { season: seasonCtx.data?.season?.name?.en ?? '' })},
                        eventosHub: {icon:I.trophy,title: st('events').toUpperCase(),color:'text-orange-400',desc: st('eventsMenuNote')},
                        otros: {icon:I.sliders,title:'OTROS',color:'text-neon-purple',desc:'Enlaces rápidos a otras secciones de la plataforma'},
                      };
                      const op = optionPreviews[hubSelectedOption];
                      if (!op) return null;
                      if (hubSelectedOption === 'changelog') {
                        const sorted = [...CHANGELOG_DATA].sort((a,b) => new Date(b.date).getTime() - new Date(a.date).getTime());
                        const top3 = sorted.slice(0, 3);
                        return top3.length > 0 ? (
                          <motion.div key="changelog-preview" initial={{opacity:0,y:20,scale:0.95}} animate={{opacity:1,y:0,scale:1}} exit={{opacity:0,y:20,scale:0.95}}
                            className="absolute inset-0 flex items-center justify-center z-10 px-8"
                          >
                            <div className="text-center max-w-lg w-full">
                              <div className="w-14 h-14 mx-auto mb-3 rounded-2xl bg-gradient-to-br from-orange-500/20 to-amber-500/10 border border-orange-500/20 flex items-center justify-center">
                                <div className="w-7 h-7 text-orange-400">{I.clock}</div>
                              </div>
                              <h2 className="text-xl font-header font-black uppercase tracking-tighter text-white mb-3">{t.pages.play.latestUpdates}</h2>
                              <div className="space-y-2.5 text-left max-w-md mx-auto">
                                {top3.map((item, idx) => {
                                  const primaryType = item.types[0];
                                  const tagCfg = primaryType ? CHANGELOG_TAGS[primaryType] : null;
                                  return (
                                    <button key={item.id} type="button" onClick={() => navigateApp(`/changelog/${item.id}`, 'Cambios')}
                                      className="group block w-full text-left bg-black/60 border border-white/5 hover:border-orange-500/30 rounded-xl p-3 transition-all hover:bg-orange-500/[0.04]"
                                    >
                                      <div className="flex items-start gap-3">
                                        <div className={`w-8 h-8 shrink-0 rounded-lg flex items-center justify-center text-[10px] ${tagCfg?.color || 'text-orange-400'} ${tagCfg ? `bg-gradient-to-br ${tagCfg.gradient}/20` : 'bg-orange-500/10'} border border-white/5`}>
                                          <div className="w-4 h-4">{tagCfg?.icon || CHANGELOG_I.clock}</div>
                                        </div>
                                        <div className="min-w-0 flex-1">
                                          <div className="flex items-center gap-2 mb-0.5">
                                            <span className={`text-[9px] font-black font-header ${tagCfg?.color || 'text-orange-400'}`}>{item.version}</span>
                                            <span className="text-[6px] text-gray-600 font-bold">{item.date}</span>
                                          </div>
                                          <h4 className="text-white font-black text-[10px] uppercase tracking-wider truncate group-hover:text-orange-200 transition-colors">{item.title}</h4>
                                          <p className="text-[7px] text-gray-500 font-bold mt-0.5 line-clamp-1">{item.description}</p>
                                          <div className="flex flex-wrap gap-1 mt-1.5">
                                            {item.types.slice(0, 3).map(type => {
                                              const tCfg = CHANGELOG_TAGS[type];
                                              return tCfg ? (
                                                <span key={type} className={`flex items-center gap-0.5 px-1 py-0.5 rounded text-[5px] font-black uppercase tracking-widest ${tCfg.color} bg-white/5`}>
                                                  <div className="w-1.5 h-1.5">{tCfg.icon}</div>{tCfg.label}
                                                </span>
                                              ) : null;
                                            })}
                                          </div>
                                        </div>
                                        <div className="w-3 h-3 text-gray-600 group-hover:text-orange-400 transition-colors shrink-0 mt-1">{I.arrowRight}</div>
                                      </div>
                                    </button>
                                  );
                                })}
                              </div>
                              <div className="flex flex-wrap items-center justify-center gap-2 mt-3">
                                <button type="button" onClick={() => navigateApp('/changelog', 'Cambios')}
                                  className="inline-flex items-center gap-1.5 px-4 py-1.5 bg-white/5 border border-white/10 rounded-xl text-[7px] font-black uppercase tracking-widest text-gray-500 hover:text-white hover:bg-white/10 transition-all"
                                ><div className="w-2.5 h-2.5">{I.clock}</div> {t.pages.play.viewFullHistory} <div className="w-2.5 h-2.5">{I.arrowRight}</div></button>
                                <button type="button" onClick={() => { setHubSelectedOption(null); setIsNewsOpen(true); }}
                                  className="inline-flex items-center gap-1.5 px-4 py-1.5 bg-orange-500/10 border border-orange-400/30 rounded-xl text-[7px] font-black uppercase tracking-widest text-orange-200 hover:bg-orange-500/20 transition-all"
                                ><div className="w-2.5 h-2.5">{I.info}</div> {st('news')}</button>
                              </div>
                            </div>
                          </motion.div>
                        ) : null;
                      }
                      return (
                        <motion.div key={hubSelectedOption} initial={{opacity:0,y:20,scale:0.95}} animate={{opacity:1,y:0,scale:1}} exit={{opacity:0,y:20,scale:0.95}}
                          className="absolute inset-0 flex items-center justify-center z-10"
                        >
                          <div className="text-center max-w-lg">
                            <div className="w-16 h-16 mx-auto mb-4 rounded-2xl bg-white/5 border border-white/10 flex items-center justify-center">
                              <div className={`w-8 h-8 ${op.color}`}>{op.icon}</div>
                            </div>
                            <h2 className="text-2xl md:text-3xl font-header font-black uppercase tracking-tighter text-white">{op.title}</h2>
                            <p className="text-[11px] text-gray-400 font-bold mt-2 max-w-md mx-auto">{op.desc}</p>
                          </div>
                        </motion.div>
                      );
                    })()}
                    </AnimatePresence>
                    
                    {/* Now Playing - Full design, compact size */}
                    <div className="absolute bottom-6 left-4 flex items-center gap-3 bg-black/70 backdrop-blur-xl border border-white/10 px-3 py-2 rounded-[1.2rem] shadow-xl shadow-black/50">
                      <div className="w-10 h-10 shrink-0 relative group/disc cursor-pointer" onClick={() => navigateApp(`/library?track=${titleTrack.id}`)}>
                        <img src={trackDisc(titleTrack.id)} alt={`Disco de ${titleTrack.name}`}
                          className={`absolute inset-0 w-full h-full -translate-y-0.5 z-0 transition-all duration-500 ease-out group-hover/disc:-translate-y-3 group-hover/disc:z-20 ${isMusicPlaying ? 'animate-spin' : ''}`}
                          style={{animationDuration:'4s'}}
                        />
                        <img src={trackCover(titleTrack.id)} alt={`Carátula de ${titleTrack.name}`}
                          className="absolute inset-0 w-full h-full object-cover rounded-lg transition-all duration-500 ease-out z-10 shadow group-hover/disc:opacity-15"
                        />
                      </div>
                      <div className="min-w-0">
                        <div className="text-[6px] text-neon-cyan font-black uppercase tracking-[0.15em]">{t.pages.play.nowPlaying}</div>
                        <div className="text-white font-header font-black text-[10px] uppercase italic tracking-wider leading-tight truncate max-w-[140px] flex items-center gap-1 cursor-pointer hover:text-neon-cyan" onClick={() => navigateApp(`/library?track=${titleTrack.id}`)}>
                          <svg viewBox="0 0 24 24" className="w-2.5 h-2.5 shrink-0 text-neon-cyan" fill="none" stroke="currentColor" strokeWidth={2}><path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/></svg>
                          {titleTrack.name}
                        </div>
                        <div className="flex flex-wrap items-center gap-x-1 gap-y-0 mt-0.5">
                          <svg viewBox="0 0 24 24" className="w-2 h-2 shrink-0 text-gray-500" fill="none" stroke="currentColor" strokeWidth={2}><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>
                          <span className="text-gray-500 font-black uppercase text-[6px] tracking-wider">{t.pages.play.authorLabel}</span>
                          <button type="button" onClick={() => navigateApp('/profile/@ciszukoantony', 'Perfil')} className="text-white font-bold text-[7px] tracking-wider hover:text-neon-blue">{t.pages.play.creatorName}</button>
                          <svg viewBox="0 0 24 24" className="w-2 h-2 text-blue-400 shrink-0" fill="currentColor"><path d="M12 1L3 5v6c0 5.55 3.84 10.74 9 12 5.16-1.26 9-6.45 9-12V5l-9-4zm-2 16l-4-4 1.41-1.41L10 14.17l6.59-6.59L18 9l-8 8z"/></svg>
                        </div>
                        <div className="flex flex-wrap items-center gap-x-1 gap-y-0">
                          <svg viewBox="0 0 24 24" className="w-2 h-2 shrink-0 text-gray-500" fill="none" stroke="currentColor" strokeWidth={2}><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>
                          <span className="text-gray-500 font-black uppercase text-[6px] tracking-wider">{t.pages.play.uploadedByLabel}</span>
                          <button type="button" onClick={() => navigateApp('/profile/@muzicmania', 'Perfil')} className="text-white font-bold text-[7px] tracking-wider hover:text-neon-cyan">MuzicMania</button>
                          <svg viewBox="0 0 24 24" className="w-2 h-2 text-blue-400 shrink-0" fill="currentColor"><path d="M12 1L3 5v6c0 5.55 3.84 10.74 9 12 5.16-1.26 9-6.45 9-12V5l-9-4zm-2 16l-4-4 1.41-1.41L10 14.17l6.59-6.59L18 9l-8 8z"/></svg>
                        </div>
                      </div>
                    </div>
                    
                    {/* Social Panel - Right Side */}
                    <div className="absolute right-6 top-1/2 -translate-y-1/2 hidden lg:flex flex-col gap-3 z-20">
                      <button onClick={() => handleExternalLink('https://discord.gg/W3kMtMMj6E')} title="Discord" className="w-10 h-10 rounded-full bg-white/5 border border-white/10 flex items-center justify-center text-gray-400 hover:text-[#5865F2] hover:border-[#5865F2]/50 transition-all shadow-lg hover:scale-110">
                        <div className="w-5 h-5">{I.discord}</div>
                      </button>
                      <button onClick={() => handleExternalLink('https://wa.me/584126858111')} title="WhatsApp" className="w-10 h-10 rounded-full bg-white/5 border border-white/10 flex items-center justify-center text-gray-400 hover:text-[#25D366] hover:border-[#25D366]/50 transition-all shadow-lg hover:scale-110">
                        <div className="w-5 h-5">{I.whatsapp}</div>
                      </button>
                      <button onClick={() => handleExternalLink('https://www.instagram.com/ciszunetwork/')} title="Instagram" className="w-10 h-10 rounded-full bg-white/5 border border-white/10 flex items-center justify-center text-gray-400 hover:text-neon-pink hover:border-neon-pink/50 transition-all shadow-lg hover:scale-110">
                        <div className="w-5 h-5">{I.instagram}</div>
                      </button>
                      <button onClick={() => handleExternalLink('https://www.tiktok.com/@ciszunetwork')} title="TikTok" className="w-10 h-10 rounded-full bg-white/5 border border-white/10 flex items-center justify-center text-gray-400 hover:text-white hover:border-white/50 transition-all shadow-lg hover:scale-110">
                        <div className="w-5 h-5">{I.tiktok}</div>
                      </button>
                      <button onClick={() => handleExternalLink('https://www.youtube.com/@CiszuNetwork')} title="YouTube" className="w-10 h-10 rounded-full bg-white/5 border border-white/10 flex items-center justify-center text-gray-400 hover:text-[#FF0000] hover:border-[#FF0000]/50 transition-all shadow-lg hover:scale-110">
                        <div className="w-5 h-5">{I.youtube}</div>
                      </button>
                      <button onClick={() => handleExternalLink('https://x.com/CiszukoAntony')} title={t.pages.play.ariaTwitter} className="w-10 h-10 rounded-full bg-white/5 border border-white/10 flex items-center justify-center text-gray-400 hover:text-white hover:border-white/50 transition-all shadow-lg hover:scale-110">
                        <div className="w-5 h-5">{I.x}</div>
                      </button>
                      <button type="button" onClick={() => navigateApp('/', 'Inicio')} title="Inicio" className="w-10 h-10 rounded-full bg-white/5 border border-white/10 flex items-center justify-center text-gray-400 hover:text-neon-cyan hover:border-neon-cyan/50 transition-all shadow-lg hover:scale-110">
                        <div className="w-5 h-5">{I.globe}</div>
                      </button>
                    </div>
                  </div>
                   
                  {/* Bottom bar */}
                  <div className="flex items-center justify-center px-8 py-3 border-t border-white/5">
                    <div className="text-center">
                      <p className="text-white text-[9px] sm:text-[10px] font-bold uppercase tracking-widest leading-loose">
                        {t.pages.play.copyrightShort} <span className="hover:text-neon-cyan transition-colors cursor-pointer uppercase font-black">{t.pages.play.ciszuNetworkUpper}</span> {t.pages.play.andMuzicmania}
                        <br className="hidden sm:block" />                         {t.pages.play.madeWithBy} <button onClick={() => handleExternalLink('https://antony.ciszu.run.place')} className="text-neon-cyan font-black transition-colors hover:drop-shadow-[0_0_10px_rgba(0,240,255,0.8)] cursor-pointer">{t.pages.play.ciszukoUpper}</button>.
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <button onClick={() => { const next = !darkMode; setDarkMode(next); updatePreferences({ theme: next ? 'dark' : 'light' }); }}
                        className="group flex items-center gap-2 px-4 py-2 bg-white/5 hover:bg-white/10 border border-white/10 hover:border-white/20 rounded-full transition-all duration-300"
                        title={t.pages.play.ariaTheme}
                        aria-label={darkMode ? 'Tema automático (oscuro)' : 'Tema claro'}
                      >
                        <div className={`w-4 h-4 transition-colors text-gray-400 group-hover:text-neon-cyan`}>{darkMode ? I.moon : I.sun}</div>
                        <span className="text-[8px] text-gray-500 group-hover:text-white font-black uppercase tracking-widest">{darkMode ? 'Chanson Dirge' : 'Hymn Chant'}</span>
                      </button>
                      <button onClick={() => setHubSidebarView(hubSidebarView === 'main' ? 'lang' : 'main')}
                        className="group flex items-center gap-2 px-4 py-2 bg-white/5 hover:bg-white/10 border border-white/10 hover:border-white/20 rounded-full transition-all duration-300"
                        title={t.pages.play.ariaLang}
                      >
                        <svg className={`w-4 h-4 transition-all duration-500 ${hubSidebarView === 'lang' ? 'rotate-90 text-neon-cyan' : 'text-gray-400 group-hover:rotate-12'}`} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
                          <circle cx="12" cy="12" r="10"/><path d="M2 12h20M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/>
                        </svg>
                        <div className="w-5 h-5 rounded-full overflow-hidden border border-white/20 shrink-0 transition-transform group-hover:scale-110">
                          {(LANGUAGE_OPTIONS.find(l => l.code === lang) || LANGUAGE_OPTIONS.find(l => l.code === 'en-us'))?.flag}
                        </div>
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </motion.div>
          )}

          {/* --- MULTIJUGADOR PHASE --- */}
          {phase === 'multijugador' && (
            <motion.div key="multijugador" initial="hidden" animate="visible" exit="exit" variants={sectionVariants} className="w-full h-full flex flex-col items-center justify-center relative overflow-y-auto px-4 py-3">
              <MultiplayerLobby
                userId={user?.id ?? null}
                initialRoomId={multiplayerChatRoom}
                onPlay={handleMultiplayerPlay}
                onBack={() => { setMultiplayerChatRoom(null); setPhase('hub'); }}
                onStageLoader={withStageLoader}
              />
            </motion.div>
          )}

          {/* --- TIENDA PHASE --- */}
          {phase === 'tienda' && isRegisteredPlayer && (
            <motion.div key="tienda" initial="hidden" animate="visible" exit="exit" variants={sectionVariants} className="relative mx-auto w-full max-w-6xl px-4 py-3">
              <StorePanel
                userId={user?.id ?? null}
                onBack={() => setPhase('hub')}
                onEquipArrow={(assetKey) => {
                  setCurrentArrowSkin(assetKey);
                  setOwnedSkinKeys((keys) => (keys.includes(assetKey) ? keys : [...keys, assetKey]));
                  activeSetArrowSkin(assetKey);
                }}
              />
            </motion.div>
          )}

          {/* --- EVENTOS PHASE --- */}
          {phase === 'eventos' && isRegisteredPlayer && (
            <motion.div key="eventos" initial="hidden" animate="visible" exit="exit" variants={sectionVariants}
              className="flex-1 w-full h-full flex flex-col items-center relative overflow-y-auto px-4 py-3"
            >
              <div className="mx-auto mb-2 flex w-full max-w-6xl items-center justify-start gap-3">
                <button onClick={() => setPhase('hub')}
                  className="flex items-center gap-2 px-3 py-2 rounded-xl text-[9px] font-black uppercase tracking-widest text-gray-400 hover:text-white hover:bg-white/10 transition-all border border-transparent hover:border-white/10"
                >
                  <div className="w-3.5 h-3.5">{I.arrowLeft}</div> {t.pages.play.backToMenu}
                </button>
              </div>
              <div className="mx-auto w-full max-w-6xl">
                <EventsClient
                  onPlayEvent={(eventKey) => { startSeasonEventLevel(eventKey); }}
                  onPlayLevel={(trackId, fallbackKey) => { startEventSpecialTarget(trackId, fallbackKey); }}
                />
              </div>
            </motion.div>
          )}

          {/* --- HISTORIA PHASE --- */}
          {phase === 'historia' && (
            <motion.div key="historia" initial="hidden" animate="visible" exit="exit" variants={sectionVariants}
              className="flex-1 w-full h-full flex flex-col items-center justify-center relative overflow-hidden px-6"
            >
              <div className="text-center">
                <div className="w-20 h-20 mx-auto mb-4 rounded-full bg-white/5 border border-white/10 flex items-center justify-center">
                  <div className="w-10 h-10 text-gray-600">{I.lock}</div>
                </div>
                <h2 className="text-3xl font-header font-black uppercase tracking-tighter text-gray-600 mb-2">{t.pages.play.storyMode}</h2>
                <p className="text-[10px] text-gray-700 font-bold uppercase tracking-[0.3em] mb-6">{t.pages.play.lockedSoon}</p>
                <button onClick={() => setPhase('hub')}
                  className="px-6 py-2.5 bg-white/5 border border-white/10 rounded-xl text-[9px] font-black uppercase tracking-widest text-gray-500 hover:text-white transition-all"
                >{t.pages.play.backToMenu}</button>
              </div>
            </motion.div>
          )}

          {/* --- SOLO PHASE --- */}
          {phase === 'solo' || phase === 'local' ? (
            <motion.div key="solo" initial="hidden" animate="visible" exit="exit" variants={sectionVariants} className="w-full h-full flex flex-col pt-2 pb-1 px-4">
              <div className="flex items-center gap-2 bg-black px-2.5 py-1.5 rounded-xl border border-white/5 relative z-[120] shrink-0">
                  <button 
                    onClick={() => setPhase('hub')}
                    className="flex items-center gap-2 px-3 py-2 rounded-xl text-[9px] font-black uppercase tracking-widest text-gray-500 hover:text-white hover:bg-white/10 transition-all border border-transparent hover:border-white/10"
                  >
                    <div className="w-3.5 h-3.5">{I.arrowLeft}</div>
                    VOLVER
                  </button>
                  <div className="w-px h-5 bg-white/10" />
                  <span className={`px-3 py-1.5 rounded-lg border text-[8px] font-black uppercase tracking-widest ${phase === 'local' ? 'border-neon-cyan/30 bg-neon-cyan/10 text-neon-cyan' : 'border-white/10 bg-white/5 text-gray-500'}`}>
                    {phase === 'local' ? (localPlayMode === 'versus' ? 'VERSUS' : 'LOCAL') : 'SOLO'}
                  </span>
                  {phase === 'local' && (
                    <div className="flex items-center gap-1 rounded-xl border border-white/10 bg-black/40 p-1" role="group" aria-label="Modo de juego local">
                      <button
                        type="button"
                        onClick={() => {
                          setLocalPlayMode('solo');
                          localDuelRef.current = null;
                          setLocalDuel(null);
                        }}
                        aria-pressed={localPlayMode === 'solo'}
                        className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[8px] font-black uppercase tracking-widest transition ${
                          localPlayMode === 'solo' ? 'bg-neon-cyan/20 text-neon-cyan' : 'text-gray-500 hover:text-white'
                        }`}
                      >
                        <span className="h-3 w-3">{I.user}</span> Solo
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setLocalPlayMode('versus');
                          localDuelRef.current = null;
                          setLocalDuel(null);
                        }}
                        aria-pressed={localPlayMode === 'versus'}
                        className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[8px] font-black uppercase tracking-widest transition ${
                          localPlayMode === 'versus' ? 'bg-neon-pink/20 text-neon-pink' : 'text-gray-500 hover:text-white'
                        }`}
                      >
                        <span className="h-3 w-3">{I.swords}</span> Versus 1v1
                      </button>
                    </div>
                  )}
                  {phase === 'local' && (
                    <button
                      type="button"
                      onClick={() => setPhase('crear')}
                      className="px-3 py-1.5 rounded-lg border border-emerald-400/30 bg-emerald-400/10 text-[8px] font-black uppercase tracking-widest text-emerald-300 hover:bg-emerald-400/20"
                    >
                      RHYTHMOR · CARGAR
                    </button>
                  )}
                  <div ref={menuRef} className="relative">
                    <button 
                      onClick={() => setIsMenuOpen(!isMenuOpen)} 
                      className="flex items-center gap-2 px-3 py-2 rounded-xl text-[9px] font-black uppercase tracking-widest text-gray-400 hover:text-white hover:bg-white/10 transition-all active:scale-95 border border-transparent hover:border-white/10"
                    >
                      <div className="w-3.5 h-3.5">{I.menu}</div>
                      {t.pages.play.menuLabel}
                    </button>
                    <AnimatePresence>
                      {isMenuOpen && (
                        <motion.div
                          initial={{ opacity: 0, scale: 0.95, y: -10 }}
                          animate={{ opacity: 1, scale: 1, y: 0 }}
                          exit={{ opacity: 0, scale: 0.95, y: -10 }}
                          transition={{ type: 'spring', damping: 25, stiffness: 200 }}
                          className="absolute left-0 top-full mt-2 w-56 max-h-[75vh] overflow-y-auto custom-scrollbar bg-black border border-white/10 rounded-2xl shadow-2xl py-2 z-50"
                        >
                          {isRegisteredPlayer && (
                            <>
                              <button onClick={() => { setIsMissionsOpen(true); setIsMenuOpen(false); }} className="w-full flex items-center gap-3 px-4 py-3 text-[10px] font-black uppercase tracking-widest text-gray-400 hover:text-yellow-200 hover:bg-white/5 transition-all">
                                <div className="w-4 h-4 text-yellow-300">{I.missions}</div>
                                <span className="flex-1 text-left">MISIONES</span>
                                {pendingMissions > 0 && (
                                  <span className="grid min-h-4 min-w-4 place-items-center rounded-full bg-red-600 px-1 text-[7px] font-black leading-none text-white">
                                    {pendingMissions > 99 ? '99+' : pendingMissions}
                                  </span>
                                )}
                              </button>
                              <button onClick={() => { setPhase('tienda'); setIsMenuOpen(false); }} className="w-full flex items-center gap-3 px-4 py-3 text-[10px] font-black uppercase tracking-widest text-gray-400 hover:text-yellow-300 hover:bg-white/5 transition-all">
                                <div className="w-4 h-4 text-yellow-500">{I.store}</div>
                                TWANGIES
                              </button>
                            </>
                          )}
                          <button onClick={() => { setPhase('crear'); setIsMenuOpen(false); }} className="w-full flex items-center gap-3 px-4 py-3 text-[10px] font-black uppercase tracking-widest text-gray-400 hover:text-emerald-300 hover:bg-white/5 transition-all">
                            <div className="w-4 h-4 text-emerald-500">{I.customize}</div>
                            RHYTHMOR
                          </button>
                          {isRegisteredPlayer && (
                            <button onClick={() => { setPhase('eventos'); setIsMenuOpen(false); }} className="w-full flex items-center gap-3 px-4 py-3 text-[10px] font-black uppercase tracking-widest text-gray-400 hover:text-orange-300 hover:bg-white/5 transition-all">
                              <div className="w-4 h-4 text-orange-500">{I.trophy}</div>
                              EVENTOS
                            </button>
                          )}
                          <button onClick={() => { setPhase('historia'); setIsMenuOpen(false); }} className="w-full flex items-center gap-3 px-3 py-3 text-[10px] font-black uppercase tracking-widest text-gray-400 hover:text-white hover:bg-white/5 transition-all">
                            <div className="w-4 h-4 text-gray-400">{I.book}</div>
                            HISTORIA
                          </button>
                          <div className="h-px bg-white/5 mx-4 my-1" />
                          {isRegisteredPlayer && (
                            <button onClick={() => { setIsInventarioOpen(true); setIsMenuOpen(false); }} className="w-full flex items-center gap-3 px-4 py-3 text-[10px] font-black uppercase tracking-widest text-gray-400 hover:text-white hover:bg-white/5 transition-all">
                              <div className="w-4 h-4 text-yellow-500">{I.backpack}</div>
                              INVENTARIO
                            </button>
                          )}
                          <button onClick={() => { setIsHelpOpen(true); setIsMenuOpen(false); }} className="w-full flex items-center gap-3 px-4 py-3 text-[10px] font-black uppercase tracking-widest text-gray-400 hover:text-white hover:bg-white/5 transition-all">
                            <div className="w-4 h-4 text-neon-cyan">{I.help}</div>
                            AYUDA
                          </button>
                          <button onClick={() => { setIsInfoOpen(true); setIsMenuOpen(false); }} className="w-full flex items-center gap-3 px-4 py-3 text-[10px] font-black uppercase tracking-widest text-gray-400 hover:text-neon-blue hover:bg-white/5 transition-all">
                            <div className="w-4 h-4 text-neon-blue">{I.about}</div>
                            INFO
                          </button>
                          <button onClick={() => { setIsCreditsOpen(true); setIsMenuOpen(false); }} className="w-full flex items-center gap-3 px-4 py-3 text-[10px] font-black uppercase tracking-widest text-gray-400 hover:text-neon-pink hover:bg-white/5 transition-all">
                            <div className="w-4 h-4 text-neon-pink">{I.starOutline}</div>
                            {t.pages.play.creditsLabel}
                          </button>
                          <div className="h-px bg-white/5 mx-4 my-1" />
                          <button onClick={() => { setIsMenuOpen(false); setGameViewer({ url: '/leaderboard', title: 'Leaderboard' }); }} className="w-full flex items-center gap-3 px-4 py-3 text-[10px] font-black uppercase tracking-widest text-gray-400 hover:text-white hover:bg-white/5 transition-all">
                            <div className="w-4 h-4 text-yellow-500">{I.trophy}</div>
                            LEADERBOARD
                          </button>
                          <button onClick={() => { setIsMenuOpen(false); setGameViewer({ url: '/forum', title: 'Foro' }); }} className="w-full flex items-center gap-3 px-4 py-3 text-[10px] font-black uppercase tracking-widest text-gray-400 hover:text-white hover:bg-white/5 transition-all">
                            <div className="w-4 h-4 text-neon-cyan">{I.forum}</div>
                            FORUM
                          </button>
                          <div className="h-px bg-white/5 mx-4 my-1" />
                          <button onClick={() => { setIsRedesOpen(true); setIsMenuOpen(false); }} className="w-full flex items-center gap-3 px-4 py-3 text-[10px] font-black uppercase tracking-widest text-gray-400 hover:text-white hover:bg-white/5 transition-all">
                            <div className="w-4 h-4 text-neon-green">{I.discord}</div>
                            REDES
                          </button>
                          <button onClick={() => { setIsChangelogOpen(true); setIsMenuOpen(false); }} className="w-full flex items-center gap-3 px-4 py-3 text-[10px] font-black uppercase tracking-widest text-gray-400 hover:text-white hover:bg-white/5 transition-all">
                            <div className="w-4 h-4 text-orange-500">{I.clock}</div>
                            CHANGELOG
                          </button>
                          <div className="h-px bg-white/5 mx-4 my-1" />
                          <button onClick={() => { setIsMenuOpen(false); openProfileInPlay(); }} className="w-full flex items-center gap-3 px-4 py-3 text-[10px] font-black uppercase tracking-widest text-gray-400 hover:text-white hover:bg-white/5 transition-all">
                            <div className="w-4 h-4 text-neon-cyan">{I.user}</div>
                            PERFIL
                          </button>
                          <button onClick={() => { setIsConfigOpen(true); setIsMenuOpen(false); }} className="w-full flex items-center gap-3 px-4 py-3 text-[10px] font-black uppercase tracking-widest text-gray-400 hover:text-white hover:bg-white/5 transition-all">
                            <div className="w-4 h-4 text-neon-purple">{I.settings}</div>
                            {t.pages.play.settingsLabel}
                          </button>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                  
                  <div className="w-px h-5 bg-white/10" />
                  <div className="relative flex-1 min-w-[230px] max-w-[440px] group">
                    <div className="absolute inset-y-0 left-3 flex items-center pointer-events-none text-gray-600 group-focus-within:text-neon-cyan transition-colors">
                      <div className="w-3.5 h-3.5">{I.search}</div>
                    </div>
                    <input 
                      type="text" 
                      placeholder={selectorMode === 'albums' ? 'Buscar álbum, owner o track…' : t.pages.play.phSearch}
                      value={searchQuery}
                      onChange={e => setSearchQuery(e.target.value)}
                      className="w-full bg-black/40 border border-white/10 rounded-xl py-2 pl-9 pr-4 text-[10px] font-bold text-white placeholder-gray-700 focus:outline-none focus:border-neon-cyan/50 transition-all"
                    />
                  </div>

                  <div className="flex shrink-0 items-center gap-0.5 rounded-xl border border-white/10 bg-black/40 p-0.5" role="group" aria-label="Modo del selector">
                    <button
                      type="button"
                      onClick={() => { setSelectorMode('tracks'); setCurrentPage(1); }}
                      aria-pressed={selectorMode === 'tracks'}
                      className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[8px] font-black uppercase tracking-widest transition ${selectorMode === 'tracks' ? 'bg-cyan-400/20 text-cyan-200' : 'text-gray-500 hover:text-white'}`}
                    >
                      <Icon name="music" size={11} /> Tracks
                    </button>
                    <button
                      type="button"
                      onClick={() => { setSelectorMode('albums'); setCurrentPage(1); setSelectedTrack(null); }}
                      aria-pressed={selectorMode === 'albums'}
                      className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[8px] font-black uppercase tracking-widest transition ${selectorMode === 'albums' ? 'bg-fuchsia-400/20 text-fuchsia-200' : 'text-gray-500 hover:text-white'}`}
                    >
                      <Icon name="stack" size={11} /> Álbumes
                    </button>
                  </div>

                  <div className="relative w-[160px] shrink-0 group">
                    <div className="absolute inset-y-0 left-2.5 flex items-center pointer-events-none text-gray-600 group-focus-within:text-neon-cyan transition-colors">
                      <div className="w-3.5 h-3.5">{I.user}</div>
                    </div>
                    <input
                      type="text"
                      placeholder={selectorMode === 'albums' ? 'Owner o artista…' : 'Autor o publicador…'}
                      aria-label="Filtrar por autor o publicador"
                      value={searchUser}
                      onChange={e => setSearchUser(e.target.value)}
                      className="w-full bg-black/40 border border-white/10 rounded-xl py-2 pl-8 pr-3 text-[9px] font-bold text-white placeholder-gray-600 focus:outline-none focus:border-neon-cyan/50 transition-all"
                    />
                  </div>

                  <button 
                    onClick={() => setSortOrder(prev => prev === 'asc' ? 'desc' : 'asc')}
                    className="w-9 h-9 flex items-center justify-center bg-white/5 hover:bg-white/10 border border-white/10 rounded-xl text-gray-400 hover:text-white transition-all"
                    title={sortOrder === 'asc' ? 'Ascendente' : 'Descendente'}
                  >
                    <div className={`w-4 h-4 transition-transform duration-300 ${sortOrder === 'desc' ? 'scale-y-[-1]' : ''}`}>
                      {I.sort}
                    </div>
                  </button>

                  <div className="w-px h-6 bg-white/10 mx-1" />

                  {/* FILTROS DROPDOWN */}
                  <div ref={filtersRef} className="relative">
                    <button
                      onClick={() => setIsFiltersOpen(!isFiltersOpen)}
                      className={`flex items-center gap-2 px-4 py-2 rounded-xl text-[9px] font-black uppercase tracking-widest border transition-all ${
                        filterCategory !== 'all'
                          ? 'bg-neon-blue/10 border-neon-blue text-neon-blue'
                          : 'bg-white/5 border-transparent text-gray-500 hover:bg-white/10'
                      }`}
                    >
                      <div className="w-3.5 h-3.5">{I.filter}</div>
                      FILTROS
                    </button>
                    {isFiltersOpen && (
                      <motion.div
                        key="filters"
                        initial={{ opacity: 0, scale: 0.95, y: -10 }}
                        animate={{ opacity: 1, scale: 1, y: 0 }}
                        exit={{ opacity: 0, scale: 0.95, y: -10 }}
                        transition={{ type: 'spring', damping: 25, stiffness: 200 }}
                        className="absolute top-full left-0 mt-2 w-56 bg-[#0a0a0a] border border-white/10 rounded-2xl shadow-2xl py-2 z-[100] overflow-hidden"
                      >
                          <AnimatePresence mode="wait">
                            {!showPopularSub ? (
                              <motion.div key="main" initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -10 }} transition={{ duration: 0.15 }}>
                                {[
                                  { id: 'all', label: 'TODOS', icon: I.disc },
                                  { id: 'top_likes', label: 'CALIFICADOS', icon: I.heart },
                                  { id: 'most_played', label: 'REPRODUCCIONES', icon: I.play },
                                  { id: 'recent', label: 'RECIENTES', icon: I.history },
                                  { id: 'speed', label: 'VELOCIDAD', icon: I.zap },
                                  { id: 'favorites', label: 'MIS FAVORITOS', icon: I.star },
                                  { id: 'playlist', label: 'PLAYLISTS', icon: I.album },
                                ].map(cat => (
                                  <button
                                    key={cat.id}
                                    onClick={() => { setFilterCategory(cat.id as any); setIsFiltersOpen(false); }}
                                    className={`w-full flex items-center gap-3 px-4 py-3 text-[10px] font-black uppercase tracking-widest transition-all ${
                                      filterCategory === cat.id
                                        ? 'text-neon-blue bg-neon-blue/5'
                                        : 'text-gray-400 hover:text-white hover:bg-white/5'
                                    }`}
                                  >
                                    <div className="w-4 h-4">{cat.icon}</div>
                                    {cat.label}
                                  </button>
                                ))}
                                <div className="h-px bg-white/5 mx-4 my-1" />
                                <div className="px-4 py-1 text-[7px] text-gray-700 font-black uppercase tracking-widest">Filtrar por velocidad</div>
                                <div className="grid grid-cols-2 gap-1 px-3 pb-2">
                                  {([
                                    ['all', 'Todas', 'stack'],
                                    ['slow', 'Lenta', 'timer'],
                                    ['normal', 'Normal', 'target'],
                                    ['fast', 'Rápida', 'flame'],
                                    ['custom', 'Personalizada', 'settings'],
                                  ] as const).map(([value, label, icon]) => (
                                    <button
                                      key={value}
                                      type="button"
                                      onClick={() => { setSpeedFilter(value); if (value !== 'custom') setIsFiltersOpen(false); }}
                                      className={`inline-flex items-center justify-center gap-1.5 rounded-lg border px-2 py-1.5 text-[8px] font-black uppercase tracking-widest transition ${speedFilter === value ? 'border-neon-cyan/50 bg-neon-cyan/10 text-neon-cyan' : 'border-white/10 bg-white/[0.03] text-gray-400 hover:text-white'}`}
                                    >
                                      <Icon name={icon} size={10} /> {label}
                                    </button>
                                  ))}
                                </div>
                                <div className={`mx-3 mb-2 rounded-xl border p-2 ${speedFilter === 'custom' ? 'border-cyan-300/40 bg-cyan-400/[0.06]' : 'border-white/10 bg-white/[0.02]'}`}>
                                  <label className="flex items-center justify-between gap-2 text-[7px] font-black uppercase tracking-widest text-white/50">
                                    <span className="inline-flex items-center gap-1"><Icon name="timer" size={10} /> Velocidad exacta</span>
                                    <span className="rounded-md border border-cyan-300/30 bg-black/40 px-1.5 py-0.5 text-[9px] text-cyan-200">×{(Number(customSpeedFilter) || 1.2).toFixed(1)}</span>
                                  </label>
                                  <div className="mt-1.5 flex items-center gap-1.5">
                                    {['1.0', '1.2', '1.4', '1.6'].map((preset) => (
                                      <button
                                        key={preset}
                                        type="button"
                                        onClick={() => { setSpeedFilter('custom'); setCustomSpeedFilter(preset); }}
                                        className={`flex-1 rounded-md border px-1 py-1 text-[7px] font-black tabular-nums transition ${speedFilter === 'custom' && Number(customSpeedFilter) === Number(preset) ? 'border-cyan-300/55 bg-cyan-400/15 text-cyan-100' : 'border-white/10 text-white/45 hover:text-white'}`}
                                      >
                                        ×{Number(preset).toFixed(1)}
                                      </button>
                                    ))}
                                  </div>
                                  <input
                                    type="range"
                                    min={0.6}
                                    max={2.4}
                                    step={0.05}
                                    value={Number(customSpeedFilter) || 1.2}
                                    onChange={(event) => { setSpeedFilter('custom'); setCustomSpeedFilter(Number(event.target.value).toFixed(2)); }}
                                    className="mt-2 w-full accent-cyan-400"
                                    aria-label="Velocidad exacta personalizada"
                                  />
                                </div>
                                <div className="h-px bg-white/5 mx-4 my-1" />
                                <div className="px-4 py-1 text-[7px] text-gray-700 font-black uppercase tracking-widest">Estado de desbloqueo ({selectorMode === 'albums' ? 'álbumes' : 'tracks'})</div>
                                <div className="grid grid-cols-3 gap-1 px-3 pb-2">
                                  {([
                                    ['all', 'Todos', 'stack'],
                                    ['unlocked', 'Desbloqueados', 'check'],
                                    ['locked', 'Bloqueados', 'lock'],
                                  ] as const).map(([value, label, icon]) => (
                                    <button
                                      key={value}
                                      type="button"
                                      onClick={() => { setUnlockFilter(value); setIsFiltersOpen(false); }}
                                      className={`inline-flex flex-col items-center justify-center gap-1 rounded-lg border px-1.5 py-2 text-[7px] font-black uppercase tracking-widest transition ${
                                        unlockFilter === value
                                          ? value === 'locked'
                                            ? 'border-rose-400/50 bg-rose-500/10 text-rose-200'
                                            : value === 'unlocked'
                                              ? 'border-emerald-400/50 bg-emerald-400/10 text-emerald-200'
                                              : 'border-cyan-300/50 bg-cyan-400/10 text-cyan-100'
                                          : 'border-white/10 bg-white/[0.03] text-gray-400 hover:text-white'
                                      }`}
                                    >
                                      <Icon name={icon} size={11} /> {label}
                                    </button>
                                  ))}
                                </div>
                                <div className="h-px bg-white/5 mx-4 my-1" />
                                <button
                                  onClick={() => setShowPopularSub(true)}
                                  className={`w-full flex items-center gap-3 px-4 py-3 text-[10px] font-black uppercase tracking-widest transition-all ${
                                    ['popular_day','popular_week','popular_month','popular_year'].includes(filterCategory)
                                      ? 'text-neon-purple bg-neon-purple/5'
                                      : 'text-gray-400 hover:text-white hover:bg-white/5'
                                  }`}
                                >
                                  <div className="w-4 h-4">{I.stats}</div>
                                  POPULARIDAD
                                  <div className="ml-auto w-3 h-3">{I.arrowRight}</div>
                                </button>
                                {filterCategory === 'playlist' && (
                                  <>
                                    <div className="h-px bg-white/5 mx-4 my-1" />
                                    <div className="px-4 py-1 text-[7px] text-gray-700 font-black uppercase tracking-widest">PLAYLISTS</div>
                                    {playlists.map(pl => (
                                      <button
                                        key={pl.name}
                                        onClick={() => { setSelectedPlaylist(selectedPlaylist === pl.name ? null : pl.name); setIsFiltersOpen(false); }}
                                        className={`w-full flex items-center gap-3 px-4 py-3 text-[10px] font-black uppercase tracking-widest transition-all ${
                                          selectedPlaylist === pl.name
                                            ? 'text-neon-green bg-neon-green/5'
                                            : 'text-gray-400 hover:text-white hover:bg-white/5'
                                        }`}
                                      >
                                        <div className="w-4 h-4">{I.album}</div>
                                        {pl.name} ({pl.tracks.length})
                                      </button>
                                    ))}
                                    {playlists.length === 0 && (
                                      <p className="px-4 py-2 text-[8px] font-bold uppercase tracking-widest text-gray-600">Aún no tienes playlists.</p>
                                    )}
                                    <button
                                      onClick={() => { setIsPlaylistModalOpen(true); setNewPlaylistName(''); setIsFiltersOpen(false); }}
                                      className="w-full flex items-center gap-3 px-4 py-3 text-[10px] font-black uppercase tracking-widest text-gray-500 hover:text-white hover:bg-white/5 transition-all"
                                    >
                                      <div className="w-4 h-4">{I.album}</div>
                                      {t.pages.play.manageBtn}
                                    </button>
                                  </>
                                )}
                              </motion.div>
                            ) : (
                              <motion.div key="sub" initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 20 }} transition={{ duration: 0.15 }}>
                                <button
                                  onClick={() => setShowPopularSub(false)}
                                  className="w-full flex items-center gap-3 px-4 py-3 text-[10px] font-black uppercase tracking-widest text-gray-400 hover:text-white hover:bg-white/5 transition-all"
                                >
                                  <div className="w-4 h-4">{I.arrowLeft}</div>
                                  VOLVER
                                </button>
                                <div className="h-px bg-white/5 mx-4 my-1" />
                                {[
                                  { label: 'Día', key: 'popular_day', icon: I.sun },
                                  { label: 'Semana', key: 'popular_week', icon: I.calendar },
                                  { label: 'Mes', key: 'popular_month', icon: I.clock },
                                  { label: 'Año', key: 'popular_year', icon: I.zap },
                                ].map(opt => (
                                  <button
                                    key={opt.key}
                                    onClick={() => { setFilterCategory(opt.key as any); setIsFiltersOpen(false); setShowPopularSub(false); }}
                                    className={`w-full flex items-center gap-3 px-4 py-3 text-[10px] font-black uppercase tracking-widest transition-all ${
                                      filterCategory === opt.key
                                        ? 'text-neon-purple bg-neon-purple/5'
                                        : 'text-gray-400 hover:text-white hover:bg-white/5'
                                    }`}
                                  >
                                    <div className="w-4 h-4">{opt.icon}</div>
                                    {opt.label}
                                  </button>
                                ))}
                              </motion.div>
                            )}
                          </AnimatePresence>
                        </motion.div>
                      )}
                  </div>

                  {/* DIFICULTAD DROPDOWN */}
                  <div ref={difficultyRef} className="relative">
                    <button
                      onClick={() => setIsDifficultyOpen(!isDifficultyOpen)}
                      className={`flex items-center gap-2 px-4 py-2 rounded-xl text-[9px] font-black uppercase tracking-widest border transition-all ${
                        selectedDifficulties.length > 0
                          ? 'bg-white/10 text-white border-white/20'
                          : 'bg-white/5 border-transparent text-gray-500 hover:bg-white/10'
                      }`}
                    >
                      <div className="w-3.5 h-3.5">{I.star}</div>
                      DIFICULTAD
                      {selectedDifficulties.length > 0 && (
                        <span className="text-[8px] text-neon-cyan font-black ml-1">({selectedDifficulties.length})</span>
                      )}
                    </button>
                    <AnimatePresence>
                      {isDifficultyOpen && (
                        <motion.div
                          initial={{ opacity: 0, scale: 0.95, y: -10 }}
                          animate={{ opacity: 1, scale: 1, y: 0 }}
                          exit={{ opacity: 0, scale: 0.95, y: -10 }}
                          transition={{ type: 'spring', damping: 25, stiffness: 200 }}
                          className="absolute top-full left-0 mt-2 w-44 bg-[#0a0a0a] border border-white/10 rounded-2xl shadow-2xl py-2 z-50"
                        >
                          {[...MUZIC_DIFFICULTIES, { id: 'unclassified', name: 'Unclassified', tier: 'Sin clasificar', color: '#94a3b8' }].map((def: { name: string; color?: string }, idx: number) => {
                            const diff = def.name;
                            const stars = idx === 0 ? 2 : idx === 1 ? 5 : idx === 2 ? 10 : idx === 3 ? 14 : 18;
                            const color = def.color || getStarColor(stars);
                            const isSelected = selectedDifficulties.includes(diff);
                            return (
                              <button
                                key={diff}
                                onClick={() => { setSelectedDifficulties(prev => prev.includes(diff) ? prev.filter(d => d !== diff) : [...prev, diff]); }}
                                className={`w-full flex items-center gap-3 px-4 py-3 text-[10px] font-black uppercase tracking-widest transition-all ${
                                  isSelected
                                    ? 'text-white bg-white/5'
                                    : 'text-gray-400 hover:text-white hover:bg-white/5'
                                }`}
                              >
                                <div className={`w-3.5 h-3.5 rounded border flex items-center justify-center transition-all ${
                                  isSelected ? 'bg-neon-cyan border-neon-cyan' : 'border-gray-600'
                                }`}>
                                  {isSelected && (
                                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" className="w-2.5 h-2.5 text-black"><polyline points="20 6 9 17 4 12"/></svg>
                                  )}
                                </div>
                                <div className="w-3 h-3" style={{ color }}>{I.star}</div>
                                {difficultyLabel(diff)}
                              </button>
                            );
                          })}
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>

                  <div ref={originRef} className="relative">
                    <button
                      type="button"
                      onClick={() => setIsOriginOpen((value) => !value)}
                      className={`flex items-center gap-2 px-3 py-2 rounded-xl text-[9px] font-black uppercase tracking-widest border transition-all ${
                        originFilter !== 'all'
                          ? originFilter === 'official'
                            ? 'bg-neon-purple/15 border-neon-purple/50 text-neon-purple'
                            : 'bg-emerald-400/15 border-emerald-400/45 text-emerald-300'
                          : 'bg-white/5 border-transparent text-gray-500 hover:bg-white/10'
                      }`}
                    >
                      <span className="w-3.5 h-3.5">{originFilter === 'official' ? I.verified : originFilter === 'community' ? I.user : I.grid}</span>
                      ALCANCE
                      <span className="text-[7px] font-black uppercase tracking-widest opacity-70">
                        {originFilter === 'official' ? 'Oficial' : originFilter === 'community' ? 'Comunidad' : 'Todos'}
                      </span>
                      <svg viewBox="0 0 24 24" width={10} height={10} fill="none" stroke="currentColor" strokeWidth={2.5} className={`transition-transform ${isOriginOpen ? 'rotate-180' : ''}`}><path d="m6 9 6 6 6-6" /></svg>
                    </button>
                    <AnimatePresence>
                      {isOriginOpen && (
                        <motion.div
                          initial={{ opacity: 0, scale: 0.95, y: -8 }}
                          animate={{ opacity: 1, scale: 1, y: 0 }}
                          exit={{ opacity: 0, scale: 0.95, y: -8 }}
                          transition={{ duration: 0.14 }}
                          className="absolute top-full right-0 mt-2 w-48 rounded-2xl border border-white/10 bg-[#0a0a0a] p-1.5 shadow-2xl z-50"
                        >
                          {([
                            ['all', 'Todos', I.grid, 'text-white'],
                            ['official', 'Oficial', I.verified, 'text-neon-purple'],
                            ['community', 'Comunidad', I.user, 'text-emerald-300'],
                          ] as Array<[typeof originFilter, string, React.ReactNode, string]>).map(([value, label, icon, color]) => (
                            <button
                              key={value}
                              type="button"
                              onClick={() => { setOriginFilter(value); setIsOriginOpen(false); setCurrentPage(1); }}
                              className={`flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-[9px] font-black uppercase tracking-widest transition ${
                                originFilter === value ? 'bg-white/10 text-white' : 'text-gray-500 hover:bg-white/5 hover:text-white'
                              }`}
                            >
                              <span className={`h-3.5 w-3.5 ${color}`}>{icon}</span>
                              <span className="flex-1">{label}</span>
                              {originFilter === value && <span className="text-neon-cyan">●</span>}
                            </button>
                          ))}
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>

                  <button
                    type="button"
                    onClick={() => setIsAlbumsOpen(true)}
                    className={`flex items-center gap-2 px-4 py-2 rounded-xl text-[9px] font-black uppercase tracking-widest border transition-all ${
                      (selectorMode === 'albums' ? selectedAlbumKeys.length : selectedAlbums.length) > 0
                        ? 'bg-neon-cyan/10 border-neon-cyan text-neon-cyan'
                        : 'bg-white/5 border-transparent text-gray-600 hover:bg-white/10'
                    }`}
                  >
                    <span className="w-4 h-4"><Icon name="stack" size={15} /></span>
                    ALBUMONY
                    {(selectorMode === 'albums' ? selectedAlbumKeys.length : selectedAlbums.length) > 0 && (
                      <span className="text-[8px] font-black ml-1">({selectorMode === 'albums' ? selectedAlbumKeys.length : selectedAlbums.length})</span>
                    )}
                  </button>

                  <div className="w-px h-5 bg-white/10 ml-auto" />
                </div>

                <div className="grid grid-cols-2 gap-2 flex-1 min-h-0 pt-0">
                 <div className="flex flex-col min-h-0">
                 {/* Lista de Canciones con Scroll */}
                 <motion.div layout className="flex-1 space-y-6 overflow-y-auto pr-3 pb-4 pl-3 -mx-2 custom-scrollbar">
                   {selectorMode === 'albums' ? (
                     paginatedAlbums.length > 0 ? (
                       <div className="space-y-2.5">
                         {paginatedAlbums.map((album) => {
                           const stats = albumStats(album);
                           const key = albumEntryKey(album);
                           const unlock = albumUnlockCheck(album);
                           const isActive = selectedAlbumId === key;
                           const liked = favoriteAlbums.includes(key);
                           const likes = albumLikesCounts[key] ?? stats.totalLikes;
                           const avgSpeedLabel = formatSpeedMultiplier(stats.avgSpeed);
                           return (
                             <div
                               key={key}
                               role="button"
                               tabIndex={0}
                               onClick={() => { setSelectedAlbumId(key); setSelectedTrack(null); }}
                               onKeyDown={(event) => { if (event.key === 'Enter') { setSelectedAlbumId(key); setSelectedTrack(null); } }}
                               className={`group relative flex cursor-pointer items-center gap-3 overflow-hidden rounded-[2rem] border p-3 transition-all ${
                                 isActive ? 'border-fuchsia-300/60 bg-black shadow-[0_0_22px_-6px_rgba(232,121,249,0.55)]' : 'border-white/5 bg-black/80 hover:border-white/20 hover:bg-white/[0.06]'
                               } ${!unlock.unlocked ? 'opacity-75' : ''}`}
                             >
                               <div className="pointer-events-none absolute inset-0 opacity-30" style={{ background: isActive ? 'linear-gradient(110deg, rgba(236,72,153,0.16), transparent 45%, rgba(34,211,238,0.12))' : undefined }} />
                               <div className="relative h-16 w-16 shrink-0 overflow-hidden rounded-2xl border border-white/10 bg-white/5">
                                 {album.cover ? (
                                   <img src={album.cover} alt={`Portada de ${album.name}`} className="h-full w-full object-cover transition duration-500 group-hover:scale-105" onError={(event) => { event.currentTarget.style.display = 'none'; }} />
                                 ) : (
                                   <span className="grid h-full w-full place-items-center text-white/35"><Icon name="stack" size={24} /></span>
                                 )}
                                 <span className="absolute left-1 top-1 inline-flex items-center gap-1 rounded-md border border-white/15 bg-black/70 px-1 py-0.5 text-[6px] font-black uppercase tracking-widest text-white/70 backdrop-blur">
                                   <Icon name={album.group === 'official' ? 'shield' : 'globe'} size={8} /> {album.group === 'official' ? 'Oficial' : 'Comunidad'}
                                 </span>
                               </div>
                               <div className="relative min-w-0 flex-1">
                                 <div className="flex flex-wrap items-center gap-1.5">
                                   <h3 className="truncate font-header text-base font-black uppercase italic tracking-tight text-white md:text-lg">{album.name}</h3>
                                   {album.explicitOrder && (
                                     <span className="inline-flex items-center gap-1 rounded-full border border-amber-300/35 bg-amber-400/10 px-1.5 py-0.5 text-[6px] font-black uppercase tracking-widest text-amber-200">
                                       <Icon name="lock" size={8} /> Orden explícito
                                     </span>
                                   )}
                                   {!unlock.unlocked && (
                                     <span className="inline-flex items-center gap-1 rounded-full border border-rose-400/35 bg-rose-500/10 px-1.5 py-0.5 text-[6px] font-black uppercase tracking-widest text-rose-200">
                                       <Icon name="lock" size={8} /> Bloqueado
                                     </span>
                                   )}
                                 </div>
                                 <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[8px] font-bold uppercase tracking-wider text-white/45">
                                   <span className="inline-flex items-center gap-1"><Icon name="music" size={10} /> {stats.trackCount} tracks</span>
                                   <span className="inline-flex items-center gap-1"><Icon name="clock" size={10} /> {stats.totalDurationLabel}</span>
                                   <span className="inline-flex items-center gap-1"><Icon name="timer" size={10} /> {stats.avgBpm} BPM</span>
                                   <span className="inline-flex items-center gap-1"><Icon name="target" size={10} /> {DIFFICULTY_LABEL[stats.avgDifficulty] ?? stats.avgDifficulty}</span>
                                   <span className="inline-flex items-center gap-1 text-amber-200/80"><Icon name="star" size={10} /> {avgSpeedLabel}</span>
                                   <span className="inline-flex items-center gap-1 text-sky-300/80"><Icon name="play" size={10} /> {stats.totalPlays.toLocaleString('es-VE')}</span>
                                   <span className="inline-flex items-center gap-1 text-pink-300/80"><Icon name="heart" size={10} /> {likes.toLocaleString('es-VE')}</span>
                                 </div>
                                 {album.ownerName && (
                                   <p className="mt-0.5 inline-flex items-center gap-1 text-[7px] font-bold uppercase tracking-widest text-white/30">
                                     <Icon name="user" size={9} /> {album.ownerName}
                                   </p>
                                 )}
                                 {!unlock.unlocked && unlock.reasons.length > 0 && (
                                   <p className="mt-1 line-clamp-1 text-[7px] font-black uppercase tracking-widest text-rose-300/80">Requiere: {unlock.reasons.slice(0, 2).join(' · ')}</p>
                                 )}
                               </div>
                               <div className="relative ml-1 flex shrink-0 items-center gap-2 border-l border-white/10 pl-3">
                                 <ThreeDotMenu
                                   size="sm"
                                   title={`Opciones de ${album.name}`}
                                   actions={[
                                     { id: 'open', label: 'Abrir detalle del álbum', icon: 'info', onSelect: () => { setSelectedAlbumId(key); setSelectedTrack(null); } },
                                     { id: 'play', label: 'Jugar álbum completo', icon: 'play', color: '#e879f9', onSelect: () => { if (unlock.unlocked) startAlbumRun(album, sanitizeAlbumConfig(album, loadAlbumConfig(album.id) ?? loadAlbumConfig(key))); else toast(`Álbum bloqueado. ${unlock.reasons.join(' · ')}`, 'error'); } },
                                     { id: 'like', label: 'Marcar / quitar favorito', icon: 'heart', color: '#f472b6', onSelect: () => toggleFavoriteAlbum(album) },
                                     { id: 'share', label: 'Compartir álbum', description: 'Compartir del sistema, copiar enlace o QR', icon: 'share', color: '#38bdf8', onSelect: () => setShareTarget({ title: `${album.name} · Álbum en MuzicMania`, text: `Mira el álbum "${album.name}" en MuzicMania — ${stats.trackCount} tracks.`, url: `${window.location.origin}/play?album=${encodeURIComponent(album.name)}` }) },
                                     { id: 'report', label: 'Denunciar álbum', description: 'Incluye copyright y contenido robado', icon: 'flag', color: '#f43f5e', danger: true, onSelect: () => setReportModal({ targetType: 'album', target: `album:${key}`, label: album.name, targetRef: key }) },
                                   ]}
                                 />
                                 <button
                                   type="button"
                                   onClick={(event) => {
                                     event.stopPropagation();
                                     if (!unlock.unlocked) { toast(`Álbum bloqueado. ${unlock.reasons.join(' · ')}`, 'error'); return; }
                                     startAlbumRun(album, sanitizeAlbumConfig(album, loadAlbumConfig(album.id) ?? loadAlbumConfig(key)));
                                   }}
                                   title={unlock.unlocked ? 'Jugar álbum completo (tracks uno a uno)' : `Bloqueado: ${unlock.reasons.join(' · ')}`}
                                   aria-label={`Jugar álbum ${album.name}`}
                                   disabled={!unlock.unlocked}
                                   className="inline-flex h-11 w-11 items-center justify-center rounded-full border-2 border-fuchsia-300/70 text-fuchsia-100 transition-all hover:scale-110 hover:bg-fuchsia-400/15 active:scale-95 disabled:cursor-not-allowed disabled:border-white/15 disabled:text-white/25"
                                   style={{ boxShadow: unlock.unlocked ? '0 0 18px -6px rgba(232,121,249,0.75)' : undefined }}
                                 >
                                   <span className="relative inline-flex h-5 w-5 items-center justify-center">
                                     <span className="absolute left-0 h-3.5 w-3.5">{I.play}</span>
                                     <span className="absolute left-2 h-3.5 w-3.5">{I.play}</span>
                                   </span>
                                 </button>
                                 <button
                                   type="button"
                                   onClick={(event) => { event.stopPropagation(); void toggleFavoriteAlbum(album); }}
                                   title={liked ? 'Quitar álbum de favoritos' : 'Dar like al álbum'}
                                   aria-label={liked ? 'Quitar álbum de favoritos' : 'Dar like al álbum'}
                                   className={`grid h-10 w-10 place-items-center rounded-full border-2 transition-all hover:scale-110 active:scale-90 ${
                                     liked ? 'border-neon-pink bg-neon-pink/10 text-neon-pink' : 'border-white/20 text-gray-400 hover:border-white/50 hover:text-white'
                                   }`}
                                 >
                                   <Icon name="heart" size={17} />
                                 </button>
                                 <button
                                   type="button"
                                   onClick={(event) => { event.stopPropagation(); setSelectedAlbumId(key); setSelectedTrack(null); }}
                                   title="Abrir detalle del álbum"
                                   aria-label={`Abrir detalle de ${album.name}`}
                                   className="grid h-9 w-9 place-items-center rounded-xl border border-white/10 bg-white/5 text-white/45 transition hover:border-fuchsia-300/40 hover:text-fuchsia-200"
                                 >
                                   <Icon name="chevronRight" size={15} />
                                 </button>
                               </div>
                             </div>
                           );
                         })}
                       </div>
                     ) : (
                       <div className="h-full flex flex-col items-center justify-center text-gray-600 gap-4">
                         <div className="w-16 h-16 opacity-20"><Icon name="stack" size={54} /></div>
                         <p className="text-sm font-bold uppercase tracking-widest text-center">No se encontraron álbumes con &quot;{searchQuery}&quot;</p>
                         <button
                           onClick={() => { setSearchQuery(''); setSearchUser(''); setFilterCategory('all'); setSelectedDifficulties([]); setSelectedAlbums([]); setSelectedAlbumKeys([]); setSpeedFilter('all'); setOriginFilter('all'); }}
                           className="px-6 py-2 bg-fuchsia-400/10 border border-fuchsia-300/30 text-fuchsia-200 rounded-full font-header font-black text-[10px] uppercase tracking-widest hover:bg-fuchsia-400 hover:text-black transition-all"
                         >
                           {t.pages.play.resetSearch}
                         </button>
                       </div>
                     )
                   ) : paginatedTracks.length > 0 ? (
                     showAlbums ? (
                       (() => {
                         const paginatedGrouped = paginatedTracks.reduce((acc, track) => {
                           if (!acc[track.album]) acc[track.album] = [];
                           acc[track.album].push(track);
                           return acc;
                         }, {} as Record<string, Track[]>);
                         const paginatedAlbumNames = Object.keys(paginatedGrouped);
                         return paginatedAlbumNames.map(album => {
                           const albumTracks = paginatedGrouped[album];
                           const totalLikes = albumTracks.reduce((sum, t) => sum + (realLikes[t.id] ?? t.likes), 0);
                           const totalPlays = albumTracks.reduce((sum, t) => sum + (realPlays[t.id] || 0), 0);
                           const author = albumTracks[0]?.artist || '';
                           return (
                              <div key={album} className="bg-black/80 rounded-2xl p-4 border border-white/10 space-y-3">
                               <button
                                 onClick={() => { setSelectedAlbums([album]); }}
                                 className="w-full text-left group"
                               >
                                 {(() => {
                                   const albumInfo = albumOptions.find((item) => item.name === album);
                                   return (
                                     <div className="mb-2 flex items-center gap-3">
                                       <span className="h-14 w-14 shrink-0 overflow-hidden rounded-xl border border-white/10 bg-white/5">
                                         {albumInfo?.cover ? <img src={albumInfo.cover} alt={`Portada de ${album}`} className="h-full w-full object-cover" /> : <span className={`grid h-full w-full place-items-center ${album === 'Álbum no declarado' ? 'text-amber-300' : 'text-gray-500'}`}>{album === 'Álbum no declarado' ? I.sad : <Icon name="stack" size={22} />}</span>}
                                       </span>
                                       <span className="min-w-0">
                                         <span className={`block text-[7px] font-black uppercase tracking-widest ${albumInfo?.group === 'official' ? 'text-neon-purple' : 'text-emerald-300/70'}`}>
                                           {albumInfo?.group === 'official' ? 'Álbum oficial' : 'Álbum de comunidad'}
                                         </span>
                                         <h4 className="text-xs font-black text-gray-300 uppercase tracking-[0.2em] flex items-center gap-2 group-hover:text-neon-cyan transition-colors">
                                           <div className="w-1 h-4 bg-neon-cyan/50 rounded-full shrink-0" />
                                           {album}
                                         </h4>
                                       </span>
                                     </div>
                                   );
                                 })()}
                                 <p className="text-[8px] text-gray-600 font-bold mt-0.5">{t.pages.play.compilationAlbum}</p>
                                 <div className="flex items-center gap-3 mt-1 text-[8px] text-gray-500 font-bold">
                                   <span className="flex items-center gap-1">
                                     <div className="w-2.5 h-2.5">{I.heart}</div>
                                     {totalLikes}
                                   </span>
                                   <span className="flex items-center gap-1">
                                     <div className="w-2.5 h-2.5">{I.play}</div>
                                     {totalPlays.toLocaleString()}
                                   </span>
                                   <span className="text-gray-600">•</span>
                                   <span>{author}</span>
                                   <span className="text-gray-600">•</span>
                                   <span className="text-neon-cyan">MuzicMania</span>
                                 </div>
                               </button>
                               {albumTracks.map((track) => renderTrackCard(track))}
                             </div>
                           );
                         });
                       })()
                     ) : (
                       <div className="space-y-3">
                         {paginatedTracks.map(track => renderTrackCard(track))}
                       </div>
                     )
                   ) : (
                     <div className="h-full flex flex-col items-center justify-center text-gray-600 gap-4">
                       <div className="w-16 h-16 opacity-20">{I.search}</div>
                       <p className="text-sm font-bold uppercase tracking-widest text-center">No se encontraron tracks con &quot;{searchQuery}&quot;</p>
                       <button 
                         onClick={() => { setSearchQuery(''); setSearchUser(''); setFilterCategory('all'); setSelectedDifficulties([]); setSelectedAlbums([]); setSelectedAlbumKeys([]); setSpeedFilter('all'); setOriginFilter('all'); }}
                         className="px-6 py-2 bg-neon-cyan/10 border border-neon-cyan/30 text-neon-cyan rounded-full font-header font-black text-[10px] uppercase tracking-widest hover:bg-neon-cyan hover:text-black transition-all"
                       >
                         {t.pages.play.resetSearch}
                       </button>
                     </div>
                   )}
                 </motion.div>
                   {/* Pagination */}
                    <div className="flex items-center justify-center gap-2 pt-4 pb-2">
                       <button
                         onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
                         disabled={currentPage === 1}
                         className="w-8 h-8 flex items-center justify-center rounded-xl bg-white/5 border border-white/10 text-gray-400 hover:text-white hover:bg-white/10 disabled:opacity-30 disabled:cursor-not-allowed transition-all"
                       >
                         <div className="w-3 h-3">{I.arrowLeft}</div>
                       </button>
                       {(() => {
                         const pages: (number | string)[] = [];
                         let startPage = Math.max(1, currentPage - Math.floor(MAX_VISIBLE_PAGES / 2));
                         const endPage = Math.min(totalPages, startPage + MAX_VISIBLE_PAGES - 1);
                         if (endPage - startPage + 1 < MAX_VISIBLE_PAGES) {
                           startPage = Math.max(1, endPage - MAX_VISIBLE_PAGES + 1);
                         }
                         if (startPage > 1) {
                           pages.push(1);
                           if (startPage > 2) pages.push('...');
                         }
                         for (let i = startPage; i <= endPage; i++) pages.push(i);
                         if (endPage < totalPages) {
                           if (endPage < totalPages - 1) pages.push('...');
                           pages.push(totalPages);
                         }
                         return pages.map((page, idx) => (
                           typeof page === 'string' ? (
                             <span key={`ellipsis-${idx}`} className="text-[8px] text-gray-600 font-black px-1">...</span>
                           ) : (
                             <button
                               key={page}
                               onClick={() => setCurrentPage(page)}
                               className={`w-8 h-8 rounded-xl text-[9px] font-black transition-all ${
                                 currentPage === page
                                   ? 'bg-neon-cyan/20 border border-neon-cyan text-neon-cyan'
                                   : 'bg-white/5 border border-white/10 text-gray-400 hover:text-white hover:bg-white/10'
                               }`}
                             >
                               {page}
                             </button>
                           )
                           )
                         );
                       })()}
                       <button
                         onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
                         disabled={currentPage === totalPages}
                         className="w-8 h-8 flex items-center justify-center rounded-xl bg-white/5 border border-white/10 text-gray-400 hover:text-white hover:bg-white/10 disabled:opacity-30 disabled:cursor-not-allowed transition-all"
                       >
                         <div className="w-3 h-3">{I.arrowRight}</div>
                       </button>
                      </div>
                      <LevelMiniPlayer
                        track={miniPlayerTrack}
                        onPlayingChange={setMiniPlayerPlaying}
                        onUseInEditor={(track) => {
                          setEditorSeedTrack(track);
                          setEditorSeedNonce((value) => value + 1);
                          setStudioMounted(true);
                          setPhase('crear');
                        }}
                      />
                  </div>

                <div className="flex flex-col min-h-0">
                <AnimatePresence mode="wait">
                  {selectorMode === 'albums' && selectedAlbumEntry ? (
                    (() => {
                      const album = selectedAlbumEntry;
                      const key = albumEntryKey(album);
                      const trackUnlocks: Record<string, UnlockCheck> = {};
                      for (const track of album.tracks) trackUnlocks[track.id] = trackUnlockCheck(track);
                      const likedTracks: Record<string, boolean> = {};
                      for (const track of album.tracks) likedTracks[track.id] = favorites.includes(track.id);
                      return (
                        <motion.div
                          key="album-detail-panel"
                          initial={{ opacity: 0, x: 8 }}
                          animate={{ opacity: 1, x: 0 }}
                          exit={{ opacity: 0, x: 8 }}
                          transition={{ type: 'tween', duration: 0.3, ease: 'easeOut' }}
                          className="relative flex min-h-0 flex-1 flex-col"
                        >
                          <div className="absolute right-4 top-4 z-30">
                            <ThreeDotMenu
                              title={`Opciones de ${album.name}`}
                              actions={[
                                { id: 'info', label: 'Info del álbum', icon: 'info', onSelect: () => setAlbumInfoAlbum(album) },
                                { id: 'like', label: 'Marcar / quitar favorito', icon: 'heart', color: '#f472b6', onSelect: () => toggleFavoriteAlbum(album) },
                                { id: 'share', label: 'Compartir álbum', description: 'Compartir del sistema, copiar enlace o QR', icon: 'share', color: '#38bdf8', onSelect: () => setShareTarget({ title: `${album.name} · Álbum en MuzicMania`, text: `Mira el álbum "${album.name}" en MuzicMania — ${album.tracks.length} tracks.`, url: `${window.location.origin}/play?album=${encodeURIComponent(album.name)}` }) },
                                { id: 'report', label: 'Denunciar álbum', description: 'Incluye copyright y contenido robado', icon: 'flag', color: '#f43f5e', danger: true, onSelect: () => setReportModal({ targetType: 'album', target: `album:${key}`, label: album.name, targetRef: key }) },
                              ]}
                            />
                          </div>
                          <AlbumDetailPanel
                            album={album}
                            accent={album.tracks[0]?.hexColor || '#22d3ee'}
                            albumUnlock={albumUnlockCheck(album)}
                            trackUnlocks={trackUnlocks}
                            albumLikes={albumLikesCounts[key] ?? albumStats(album).totalLikes}
                            favoriteAlbum={favoriteAlbums.includes(key)}
                            liked={likedTracks}
                            onToggleFavorite={() => { void toggleFavoriteAlbum(album); }}
                            onSelectTrack={(albumTrack) => {
                              const matched = selectorTracks.find((track) => track.id === albumTrack.id) ?? albumTrack;
                              setSelectedAlbums([album.name]);
                              setSelectorMode('tracks');
                              setSelectedAlbumId(null);
                              setSelectedTrack(matched as Track);
                            }}
                            onPlayAlbum={(targetAlbum, config) => { startAlbumRun(targetAlbum, config); }}
                            getTrackRecord={(trackId) => getRecord(trackId)}
                            onOpenAlbumInfo={(targetAlbum) => setAlbumInfoAlbum(targetAlbum)}
                          />
                        </motion.div>
                      );
                    })()
                  ) : selectedTrack ? (
                    <motion.div
                      key="info-panel"
                      initial={{ opacity: 0, x: 8 }}
                      animate={{ opacity: 1, x: 0 }}
                      exit={{ opacity: 0, x: 8 }}
                      transition={{ type: 'tween', duration: 0.35, ease: 'easeOut' }}
                       className="bg-black/80 backdrop-blur-2xl border border-white/10 rounded-[3rem] flex flex-col min-h-0 relative overflow-hidden"
                     >
                      <div className="absolute right-4 top-4 z-30">
                        <ThreeDotMenu
                          actions={selectedTrack ? trackMenuActions(selectedTrack) : []}
                          title={`Opciones de ${selectedTrack.name}`}
                          className="border-white/20 bg-black/60"
                        />
                      </div>
                      <div className="flex-1 overflow-y-auto custom-scrollbar">
                         <div className="px-5 py-6">
                         {/* Banner estilo Discord - edge to edge */}
                        <div className="relative -mx-5 -mt-6 mb-4 rounded-t-[3rem] overflow-hidden" style={{ height: '200px' }}>
                          <img src={bannerArtFor(selectedTrack)} alt={`Banner de la pista ${selectedTrack.name}`} className="w-full h-full object-cover" />
                          <div className="absolute inset-0 bg-gradient-to-b from-black/10 via-transparent to-black/90" />
                        </div>

                        {/* Disc + Title overlapping banner */}
                        <div className="flex items-end gap-4 -mt-20 relative z-10 mb-6">
                          <div className="w-28 h-28 shrink-0 relative drop-shadow-2xl">
                            <img src={discArtFor(selectedTrack)} alt={`Disco de ${selectedTrack.name}`}
                              className={`w-full h-full ${isMusicPlaying ? 'animate-spin' : ''}`}
                              style={{ animationDuration: '4s' }}
                            />
                            <img src={coverArtFor(selectedTrack)} alt={`Carátula de ${selectedTrack.name}`}
                              className="absolute -bottom-1 -right-1 w-16 h-16 object-cover rounded-xl shadow-2xl border-2 border-white/10"
                            />
                          </div>
                          <div className="flex-1 min-w-0 mb-1">
                            <h2 className="inline-flex items-center gap-2 text-2xl md:text-3xl font-header font-black text-white italic uppercase leading-tight truncate backdrop-blur-md bg-black/40 px-4 py-1.5 rounded-xl">
                              <svg viewBox="0 0 24 24" className="w-5 h-5 shrink-0 text-neon-cyan" fill="none" stroke="currentColor" strokeWidth={2}><path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/></svg>
                              {selectedTrack.name}
                            </h2>
                            <div className="mt-2">
                              <button
                                type="button"
                                onClick={() => openAlbumInfoByTrack(selectedTrack)}
                                title="Abrir información del álbum"
                                className="inline-flex items-center gap-2 rounded-xl border border-white/10 bg-black/70 px-2.5 py-1.5 text-[9px] font-black uppercase tracking-widest text-neon-cyan backdrop-blur-md transition hover:border-neon-cyan/50 hover:bg-black/90"
                              >
                                <span className="relative block h-6 w-6 shrink-0 overflow-hidden rounded-md border border-white/10 bg-white/5">
                                  {selectedTrackAlbumEntry?.cover ? (
                                    <img src={selectedTrackAlbumEntry.cover} alt="" className="h-full w-full object-cover" />
                                  ) : (
                                    <span className="grid h-full w-full place-items-center text-white/45"><Icon name="stack" size={12} /></span>
                                  )}
                                </span>
                                <span className="max-w-[11rem] truncate">{selectedTrack.album}</span>
                                <Icon name="info" size={11} className="text-white/45" />
                              </button>
                            </div>
                          </div>
                          <div className="flex flex-col items-end gap-1 shrink-0 mb-1">
                            <div className="flex items-center gap-1.5 text-[10px] font-black uppercase tracking-widest backdrop-blur-md bg-black/30 px-2 py-1 rounded-lg">
                              <div className="w-2 h-2 rounded-full" style={{ backgroundColor: selectedTrack.difficulty === 'Expert' ? '#F59E0B' : selectedTrack.difficulty === 'Convert' ? '#F472B6' : selectedTrack.difficulty === 'Hard' ? '#A78BFA' : selectedTrack.difficulty === 'Normal' ? '#22D3EE' : selectedTrack.difficulty === 'Unclassified' ? '#94A3B8' : '#34D399' }} />
                              <span style={{ color: selectedTrack.difficulty === 'Expert' ? '#F59E0B' : selectedTrack.difficulty === 'Convert' ? '#F472B6' : selectedTrack.difficulty === 'Hard' ? '#A78BFA' : selectedTrack.difficulty === 'Normal' ? '#22D3EE' : selectedTrack.difficulty === 'Unclassified' ? '#94A3B8' : '#34D399' }}>{difficultyLabel(selectedTrack.difficulty)}</span>
                            </div>
                            <div className="flex backdrop-blur-md bg-black/20 px-2 py-0.5 rounded-lg">
                              {Array.from({length: Math.min(Math.ceil(selectedTrack.stars / 4), 5)}).map((_, i) => (
                                <div key={i} className="w-3 h-3" style={{ color: getStarColor(selectedTrack.stars) }}>{I.star}</div>
                              ))}
                            </div>
                          </div>
                        </div>

                       <div className="flex flex-col gap-4 mb-6">
                           <p className="text-white text-sm leading-relaxed text-center">{selectedTrack.description}</p>
                           <div className="flex items-start gap-6">
                             <div className="flex-1 min-w-0">
                                <div className="flex items-center gap-2 mb-0.5">
                                  <div className="w-3 h-3 text-gray-500">{I.user}</div>
                                  <span className="text-[9px] font-black text-gray-500 uppercase tracking-widest flex items-center gap-1">
                                     {t.pages.play.uploaderLower} <PersonNameButton name={displayUploader} verified={Boolean(resolvedTrackProfiles.uploader?.verified)} onClick={() => void openTrackProfile('uploader')} colorClass="text-neon-cyan normal-case text-[9px]" />
                                  </span>
                                </div>
                               <div className="flex items-center gap-1 text-[8px] text-gray-600 font-bold tracking-widest">
                                 <div className="w-2 h-2 text-gray-500">{I.calendar}</div>
                                 {selectedTrack.release_date}
                               </div>
                             </div>
                             <div className="w-px bg-white/10 self-stretch" />
                              <div className="flex-1 min-w-0">
                                <div className="flex items-center gap-2 mb-0.5">
                                  <div className="w-3 h-3 text-gray-500">{I.disc}</div>
                                   <span className="text-[9px] font-black text-gray-500 uppercase tracking-widest flex items-center gap-1">
                                      {t.pages.play.authorLabel} <PersonNameButton name={displayAuthor} verified={Boolean(resolvedTrackProfiles.author?.verified)} onClick={() => void openTrackProfile('author')} colorClass="text-neon-blue normal-case text-[9px]" />
                                   </span>
                                </div>
                               <div className="flex items-center gap-1 text-[8px] text-gray-600 font-bold tracking-widest">
                                 <div className="w-2 h-2 text-gray-500">{I.clock}</div>
                                 {selectedTrack.release_date}
                               </div>
                             </div>
                           </div>
                       </div>

                        <div className="flex flex-col gap-2 mb-4">
                          <div className="flex gap-2">
                            <div className="flex-1 bg-white/5 py-2 px-3 rounded-xl border border-white/5">
                              <div className="text-[8px] uppercase tracking-widest text-gray-500 font-black">Reproducciones</div>
                              <div className="text-sm font-header text-white flex items-center gap-1">
                                <div className="w-3 h-3 text-neon-blue">{I.play}</div>
                                {(realPlays[selectedTrack.id] || 0).toLocaleString()}
                              </div>
                            </div>
                            <div className="flex-1 bg-white/5 py-2 px-3 rounded-xl border border-white/5">
                              <div className="text-[8px] uppercase tracking-widest text-gray-500 font-black">Valoraciones</div>
                              <div className="text-sm font-header text-white flex items-center gap-1">
                                <div className="w-3 h-3 text-neon-pink">{I.heart}</div>
                                {realLikes[selectedTrack.id] ?? selectedTrack.likes}
                              </div>
                            </div>
                          </div>
                          <div className="flex gap-2">
                            <div className="flex-1 bg-white/5 py-2 px-3 rounded-xl border border-white/5">
                              <div className="text-[8px] uppercase tracking-widest text-gray-500 font-black">BPM</div>
                              <div className="text-sm font-header text-white flex items-center gap-1">
                                <div className="w-3 h-3 text-neon-blue">{I.music}</div>
                                {selectedTrack.bpm}
                              </div>
                            </div>
                            <div className="flex-1 bg-white/5 py-2 px-3 rounded-xl border border-white/5">
                              <div className="text-[8px] uppercase tracking-widest text-gray-500 font-black">{t.pages.play.durationLabel}</div>
                              <div className="text-sm font-header text-white flex items-center gap-1">
                                <div className="w-3 h-3 text-gray-400">{I.clock}</div>
                                {selectedTrack.duration}
                              </div>
                            </div>
                          </div>
                        </div>
                          
                           {/* Records Panel + Última Partida integrada */}
                          <div className="bg-white/5 border border-white/10 p-5 rounded-2xl relative overflow-hidden group">
                             <div className="flex flex-col gap-4 relative z-10">
                                <div className="flex justify-between items-center pb-2 border-b border-white/5">
                                   <div className="flex items-center gap-2 text-[10px] uppercase tracking-[0.2em] text-gray-400 font-black">
                                     <span className="grid h-6 w-6 place-items-center rounded-lg border border-white/10 bg-white/5 text-white/70"><Icon name="user" size={12} /></span>
                                     {t.pages.play.personalBest}
                                   </div>
                                   <div className="text-xl font-header font-black text-white">{getRecord(selectedTrack.id).toLocaleString()}</div>
                                </div>
                                <Link
                                  href={`/leaderboard?track=${encodeURIComponent(selectedTrack.id)}`}
                                  className="group/global flex justify-between items-center gap-3 rounded-xl border border-neon-cyan/20 bg-neon-cyan/[0.06] px-3 py-2.5 transition hover:border-neon-cyan/50 hover:bg-neon-cyan/[0.12]"
                                  title={t.pages.play.viewFullLeaderboard}
                                >
                                   <div className="min-w-0">
                                      <div className="flex items-center gap-2 text-[10px] uppercase tracking-[0.2em] text-neon-cyan font-black">
                                        <span className="grid h-6 w-6 place-items-center rounded-lg border border-neon-cyan/30 bg-neon-cyan/10 text-neon-cyan"><Icon name="trophy" size={12} /></span>
                                        {t.pages.play.globalBest}
                                      </div>
                                      <div className="mt-0.5 flex items-center gap-1.5 text-[8px] text-gray-500 font-bold uppercase">
                                        {globalRecord?.user || 'Sin Record'}
                                        <Icon name="arrow-right" size={10} className="text-neon-cyan transition-transform group-hover/global:translate-x-0.5" />
                                        <span className="text-neon-cyan/70 normal-case tracking-normal">Ver leaderboard completo</span>
                                      </div>
                                   </div>
                                   <div className="shrink-0 text-right">
                                     <div className="text-2xl font-header font-black text-neon-cyan drop-shadow-neon-cyan">{(globalRecord?.score || 0).toLocaleString()}</div>
                                   </div>
                                </Link>

                                {/* Última Partida inline */}
                                {isHydrated && getLastMatch(selectedTrack.id) && (
                                  <div onClick={() => setShowLastMatchDetail(selectedTrack.id)} className="cursor-pointer bg-gradient-to-r from-neon-purple/10 to-transparent border border-neon-purple/20 p-3 rounded-xl hover:bg-neon-purple/15 transition-all">
                                    <div className="flex items-center justify-between mb-2">
                                      <div className="flex items-center gap-3">
                                        <div className="w-8 h-8 flex items-center justify-center rounded-lg bg-neon-purple/20 text-neon-purple">
                                          <div className="w-3.5 h-3.5">{I.history}</div>
                                        </div>
                                        <div>
                                          <div className="text-[7px] uppercase tracking-widest text-neon-purple font-black">{t.pages.play.lastPlay}</div>
                                          <div className="text-base font-header font-black text-white">{getLastMatch(selectedTrack.id).score.toLocaleString()}</div>
                                        </div>
                                      </div>
                                      <div className="flex items-center gap-2">
                                        <div className="text-[7px] text-gray-600 font-bold">{new Date(getLastMatch(selectedTrack.id).date).toLocaleDateString()}</div>
                                        <div className="w-3 h-3 text-gray-500">{I.chevronRight}</div>
                                      </div>
                                    </div>
                                    <div className="grid grid-cols-4 gap-1 text-[8px]">
                                      <div className="bg-black/30 rounded p-1.5 text-center">
                                        <div className="text-gray-500 uppercase tracking-wider flex items-center justify-center gap-0.5"><div className="w-2 h-2 text-yellow-500">{I.trophy}</div>Combo</div>
                                        <div className="text-white font-bold font-header">{getLastMatch(selectedTrack.id).maxCombo}x</div>
                                      </div>
                                      <div className="bg-black/30 rounded p-1.5 text-center">
                                        <div className="text-gray-500 uppercase tracking-wider flex items-center justify-center gap-0.5"><div className="w-2 h-2 text-neon-cyan">{I.target}</div>{t.pages.play.accuracy}</div>
                                        <div className="text-neon-cyan font-bold font-header">{getLastMatch(selectedTrack.id).accuracy}%</div>
                                      </div>
                                      <div className="bg-black/30 rounded p-1.5 text-center">
                                        <div className="text-gray-500 uppercase tracking-wider flex items-center justify-center gap-0.5"><div className="w-2 h-2 text-red-400">{I.circleX}</div>Errores</div>
                                        <div className="text-neon-pink font-bold font-header">{getLastMatch(selectedTrack.id).mistakes}</div>
                                      </div>
                                      <div className="bg-black/30 rounded p-1.5 text-center">
                                        <div className="text-gray-500 uppercase tracking-wider flex items-center justify-center gap-0.5"><div className="w-2 h-2 text-neon-green">{I.zap}</div>KPS</div>
                                        <div className="text-neon-green font-bold font-header">{getLastMatch(selectedTrack.id).kps}</div>
                                      </div>
                                    </div>
                                    {getLastMatch(selectedTrack.id).hits && (
                                      <div className="flex gap-1 mt-1.5 text-[6px] uppercase tracking-widest font-black">
                                        {(['perfect','great','good','meh','bad','veryBad','miss'] as const).map(k => {
                                          const hitColors: Record<string, string> = { perfect: 'text-neon-cyan', great: 'text-neon-purple', good: 'text-green-400', meh: 'text-yellow-400', bad: 'text-orange-400', veryBad: 'text-red-400', miss: 'text-red-600' };
                                          const hitIcons: Record<string, React.ReactNode> = { perfect: I.star, great: I.zap, good: I.heart, meh: I.target, bad: I.flame, veryBad: I.circleX, miss: I.about };
                                          const hitIconColors: Record<string, string> = { perfect: 'text-neon-cyan', great: 'text-neon-purple', good: 'text-green-400', meh: 'text-yellow-400', bad: 'text-orange-400', veryBad: 'text-red-400', miss: 'text-red-600' };
                                          return (
                                            <div key={k} className="bg-black/20 rounded px-1.5 py-0.5 flex items-center gap-0.5 flex-1 justify-center">
                                              <span className={`font-bold font-header ${hitColors[k]}`}>{getLastMatch(selectedTrack.id).hits[k]}</span>
                                              <div className={`w-2 h-2 ${hitIconColors[k]}`}>{hitIcons[k]}</div>
                                            </div>
                                          );
                                        })}
                                      </div>
                                    )}
                                  </div>
                                  )}

                             </div>
                          </div>
                         </div>
                         </div>
                         <div className="shrink-0 px-5 pb-4 pt-2 flex flex-col gap-4">
                             {!selectedTrackUnlock.unlocked && (
                               <div className="rounded-2xl border border-rose-400/35 bg-rose-500/10 p-3">
                                 <p className="flex items-center gap-1.5 text-[9px] font-black uppercase tracking-widest text-rose-200">
                                   <Icon name="lock" size={12} /> Track bloqueado
                                 </p>
                                 <p className="mt-1 text-[8px] font-bold uppercase tracking-widest text-rose-100/70">
                                   {selectedTrackUnlock.reasons.join(' · ') || 'Completa los requisitos para jugar.'}
                                 </p>
                               </div>
                             )}
                             <div className="rounded-2xl border border-white/10 bg-white/5 p-3">
                               <div className="mb-2 flex items-center justify-between gap-2">
                                 <div>
                                   <p className="flex items-center gap-1.5 text-[8px] font-black uppercase tracking-[0.2em] text-white/70">
                                     <Icon name="target" size={11} className="text-neon-cyan" /> Complejidad
                                   </p>
                                   <p className="mt-0.5 flex items-center gap-1.5 text-[7px] font-bold uppercase tracking-widest text-white/35">
                                     <Icon name="gamepad" size={10} /> Dificultad {difficultyLabel(selectedTrack.difficulty)}
                                   </p>
                                 </div>
                                 {selectedChartSummary && (() => {
                                   const base = selectedIsCommunityTrack ? selectedBaseChartSummary : getChartSummary(selectedTrack.id, 'normal');
                                   const noteDelta = base ? selectedChartSummary.noteCount - base.noteCount : 0;
                                   const holdDelta = base ? selectedChartSummary.holdCount - base.holdCount : 0;
                                   const meta = COMPLEXITY_META[selectedComplexity];
                                   const baseSpeed = clampChartSpeed(base?.speed ?? COMPLEXITY_SPEEDS.normal, COMPLEXITY_SPEEDS.normal);
                                   const currentSpeed = clampChartSpeed(selectedChartSummary.speed ?? COMPLEXITY_SPEEDS[selectedComplexity] ?? 1, COMPLEXITY_SPEEDS[selectedComplexity] ?? 1);
                                   const speedPct = Math.round(((currentSpeed / baseSpeed) - 1) * 100);
                                   const deltaText = selectedComplexity === 'normal'
                                     ? 'Base normal'
                                     : `${noteDelta >= 0 ? '+' : ''}${noteDelta} flechas · ${holdDelta >= 0 ? '+' : ''}${holdDelta} holds`;
                                   return (
                                     <span className="shrink-0 rounded-full border px-2 py-0.5 text-[7px] font-black uppercase tracking-widest" style={{ borderColor: `${meta.color}55`, backgroundColor: `${meta.color}18`, color: meta.color }}>
                                       <span className="inline-flex flex-wrap items-center justify-end gap-1">
                                         <Icon name="chart-bar" size={9} /> {selectedChartSummary.noteCount} flechas · {selectedChartSummary.holdCount} holds
                                         <span className="opacity-70">· {deltaText}</span>
                                         <span className="rounded-full border border-current/25 px-1.5 py-0.5">Velocidad {formatSpeedMultiplier(currentSpeed)}{selectedComplexity !== 'normal' && speedPct !== 0 ? ` (${speedPct > 0 ? '+' : ''}${speedPct}%)` : ''}</span>
                                       </span>
                                     </span>
                                   );
                                 })()}
                               </div>
                               <div className="grid grid-cols-3 gap-1.5" role="group" aria-label="Complejidad del chart">
                                 {CHART_COMPLEXITIES.map((option) => {
                                   const active = selectedComplexity === option.id;
                                   const meta = COMPLEXITY_META[option.id] ?? COMPLEXITY_META.normal;
                                   const available = Boolean(availableComplexities[option.id]);
                                   const unavailableText = `Este track no tiene complejidad ${option.label}.`;
                                   return (
                                     <button
                                       key={option.id}
                                       type="button"
                                       onClick={() => {
                                         if (!available) {
                                           toast(unavailableText, 'error');
                                           return;
                                         }
                                         setSelectedComplexity(option.id);
                                       }}
                                       aria-pressed={active}
                                       aria-disabled={!available}
                                       title={available ? `Complejidad ${option.label}` : unavailableText}
                                       className={`flex items-center justify-center gap-1.5 rounded-xl border px-2 py-2 text-[8px] font-black uppercase tracking-widest transition-all ${!available ? 'cursor-not-allowed border-white/5 bg-black/20 text-white/20' : active ? '' : 'border-white/10 bg-black/30 text-white/45 hover:border-white/25 hover:text-white'}`}
                                       style={active && available ? { borderColor: `${meta.color}aa`, backgroundColor: `${meta.color}24`, color: meta.color, boxShadow: `0 0 14px ${meta.color}33` } : undefined}
                                     >
                                       <Icon name={available ? meta.icon : 'lock'} size={11} /> {option.short ?? option.label}
                                     </button>
                                   );
                                 })}
                               </div>
                               {!availableComplexities[selectedComplexity] && (
                                 <p className="mt-1.5 text-[8px] font-bold uppercase tracking-widest text-rose-300/80">Este track no tiene esa complejidad; la partida iniciará en Normal.</p>
                               )}
                             </div>
                             <Button 
                               disabled={!selectedTrackUnlock.unlocked}
                               onClick={() => selectedTrack && startTrackFromSelector(selectedTrack)}
                              style={(() => {
                                const accent = selectedTrack ? (accentColors[selectedTrack.id] || selectedTrack.hexColor || '#22c55e') : '#22c55e';
                                const secondary = selectedTrack?.hexColor2 || '#a855f7';
                                return { backgroundImage: `linear-gradient(135deg, ${accent}, ${secondary})` };
                              })()}
                              className={`w-full py-5 text-xl font-header font-black italic text-white shadow-xl transform hover:scale-[1.02] active:scale-90 transition-all rounded-2xl group relative overflow-hidden border-0`}
                            >
                              <div className="absolute inset-0 bg-white/10 translate-x-[-100%] group-hover:translate-x-[100%] transition-transform duration-700" />
                              <span className="relative z-10 flex items-center justify-center gap-3" style={{ textShadow: '0 0 10px rgba(0,0,0,0.9), 0 0 5px rgba(0,0,0,0.8), 0 2px 4px rgba(0,0,0,0.8)' }}>
                                <div className="w-6 h-6 drop-shadow-[0_2px_4px_rgba(0,0,0,0.8)]">{I.play}</div>
                                {selectedTrackUnlock.unlocked ? t.pages.play.playNow : 'TRACK BLOQUEADO'}
                              </span>
                            </Button>
                         </div>
                       </motion.div>
                    ) : (
                      <motion.div
                        key="branding"
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        transition={{ duration: 0.3 }}
                         className="flex flex-col items-center justify-center h-full min-h-0 bg-black/70 backdrop-blur-sm border border-white/5 rounded-[3rem] relative overflow-hidden"
                      >
                        <div className="absolute w-64 h-64 rounded-full bg-neon-purple/5 blur-3xl animate-pulse" />
                        <div className="absolute w-48 h-48 rounded-full bg-neon-blue/5 blur-3xl animate-pulse" style={{ animationDelay: '1s' }} />
                        <div className="absolute w-80 h-80 rounded-full bg-neon-cyan/5 blur-3xl animate-pulse" style={{ animationDelay: '2s' }} />
                        
                        <div className="flex flex-col items-center justify-center px-8 text-center">
                          <motion.div
                            initial={{ opacity: 0, y: -20 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{ duration: 0.6, ease: 'easeOut' }}
                            className="text-3xl md:text-5xl font-header font-black uppercase tracking-[0.15em] text-transparent bg-clip-text bg-gradient-to-r from-neon-blue via-white to-neon-purple mb-6 drop-shadow-[0_0_20px_rgba(0,212,255,0.5)]"
                          >{phase === 'local' ? 'LOCAL' : 'SOLO'}</motion.div>
                          <h1 className="text-2xl md:text-4xl font-header font-black uppercase tracking-tighter leading-none bg-gradient-to-r from-neon-blue via-white to-neon-purple bg-clip-text text-transparent">
                            {t.pages.play.selectLevelPrompt}
                          </h1>
                          <p className="mt-4 text-[10px] text-white/50 font-bold uppercase tracking-[0.3em]">
                            {t.pages.play.pickSongPrompt}
                          </p>
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              </div>

              {/* Retractable right panel */}
              <AnimatePresence>
                {showRightPanel && (
                  <motion.div initial={{x:320}} animate={{x:0}} exit={{x:320}}
                    transition={{type:'spring',damping:25,stiffness:300}}
                    className="absolute top-0 right-0 bottom-0 z-50 w-[min(20rem,92vw)] max-h-full overflow-y-auto bg-[#0a0a0a] border-l border-white/10 shadow-2xl flex flex-col"
                  >
                    <div className="flex items-center justify-between px-5 py-4 border-b border-white/5">
                      <h3 className="text-xs font-header font-black uppercase tracking-tight text-white">{t.pages.play.latestChanges}</h3>
                      <button onClick={() => setShowRightPanel(false)} className="w-7 h-7 rounded-lg bg-white/5 flex items-center justify-center text-gray-500 hover:text-white transition-all">{I.close}</button>
                    </div>
                    <div className="flex-1 overflow-y-auto px-5 py-4 space-y-3">
                      {[...CHANGELOG_DATA]
                        .sort((a, b) => (Date.parse(b.date) || 0) - (Date.parse(a.date) || 0))
                        .slice(0, 4)
                        .map((entry) => {
                          const primaryType = entry.types.find((type) => type !== 'fix') || entry.types[0] || 'add';
                          const tagCfg = CHANGELOG_TAGS[primaryType];
                          return (
                            <button
                              key={entry.id}
                              type="button"
                              onClick={() => { setShowRightPanel(false); setIsChangelogOpen(true); }}
                              className="w-full rounded-xl border border-white/10 bg-white/[0.03] p-3 text-left transition hover:border-cyan-300/35 hover:bg-cyan-400/[0.05]"
                            >
                              <div className="mb-1.5 flex items-center justify-between gap-2">
                                <span className="inline-flex items-center gap-1.5 text-neon-cyan font-black text-xs font-header">
                                  <span className={`h-3 w-3 ${tagCfg?.color || 'text-neon-cyan'}`}>{tagCfg?.icon || I.clock}</span>
                                  {entry.version}
                                </span>
                                <span className="text-[7px] text-gray-600 font-bold">{entry.date}</span>
                              </div>
                              <p className="text-[9px] font-black uppercase tracking-wider text-white/80">{entry.title}</p>
                              <p className="mt-1 line-clamp-2 text-[8px] font-bold leading-relaxed text-gray-500">{entry.description}</p>
                              <div className="mt-1.5 flex flex-wrap gap-1">
                                {entry.types.slice(0, 3).map((type) => {
                                  const cfg = CHANGELOG_TAGS[type];
                                  return (
                                    <span key={type} className={`rounded border border-white/10 bg-white/5 px-1.5 py-0.5 text-[6px] font-black uppercase tracking-widest ${cfg?.color || 'text-cyan-300'}`}>
                                      {cfg?.label || type}
                                    </span>
                                  );
                                })}
                              </div>
                            </button>
                          );
                        })}
                      <button
                        type="button"
                        onClick={() => { setShowRightPanel(false); setIsChangelogOpen(true); }}
                        className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-orange-400/30 bg-orange-500/10 px-3 py-2 text-[8px] font-black uppercase tracking-widest text-orange-200 transition hover:bg-orange-500/20"
                      >
                        <span className="h-3 w-3">{I.eye}</span> {t.pages.play.exploreVersion}
                      </button>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </motion.div>
          ) : null}

          <AlbumSelectorModal
            open={isAlbumsOpen}
            albums={selectorAlbums}
            selected={
              selectorMode === 'albums'
                ? selectedAlbumKeys
                : selectedAlbums
                  .map((name) => selectorAlbums.find((album) => album.name === name))
                  .filter((album): album is AlbumEntry => Boolean(album))
                  .map((album) => albumEntryKey(album))
            }
            onSelectedChange={(keys) => {
              if (selectorMode === 'albums') {
                setSelectedAlbumKeys(keys);
              } else {
                setSelectedAlbums(
                  keys
                    .map((key) => selectorAlbums.find((album) => albumEntryKey(album) === key)?.name)
                    .filter((name): name is string => Boolean(name)),
                );
              }
            }}
            onClose={() => setIsAlbumsOpen(false)}
            onOpenAlbum={(album) => {
              setIsAlbumsOpen(false);
              setSelectorMode('albums');
              setSelectedAlbumId(albumEntryKey(album));
              setSelectedTrack(null);
              setCurrentPage(1);
            }}
          />

          <AlbumInfoModal
            open={Boolean(albumInfoAlbum)}
            album={albumInfoAlbum}
            accent={albumInfoAlbum?.tracks[0]?.hexColor || '#22d3ee'}
            albumLikes={
              albumInfoAlbum
                ? (albumLikesCounts[albumEntryKey(albumInfoAlbum)] ?? albumStats(albumInfoAlbum).totalLikes)
                : 0
            }
            favorite={albumInfoAlbum ? favoriteAlbums.includes(albumEntryKey(albumInfoAlbum)) : false}
            albumUnlock={
              albumInfoAlbum
                ? albumUnlockCheck(albumInfoAlbum)
                : { unlocked: true, missingAlbums: [], missingTracks: [], missingInstructions: [], reasons: [] }
            }
            onToggleFavorite={(album) => { void toggleFavoriteAlbum(album); }}
            onFilterAlbum={(album) => {
              setSelectorMode('tracks');
              setSelectedAlbums([album.name]);
              setSelectedAlbumId(null);
              setCurrentPage(1);
            }}
            onPlayAlbum={(album, config) => { startAlbumRun(album, config); }}
            onOpenAlbumMode={(album) => {
              setSelectorMode('albums');
              setSelectedAlbumId(albumEntryKey(album));
              setSelectedTrack(null);
              setCurrentPage(1);
            }}
            onClose={() => setAlbumInfoAlbum(null)}
          />

          <RankedResultModal
            result={rankedResult}
            userId={user?.id ?? null}
            onClose={() => setRankedResult(null)}
            onOpenRoadmap={() => setRankedRoadmapOpen(true)}
          />
          <RankedProgressModal
            open={rankedRoadmapOpen}
            onClose={() => setRankedRoadmapOpen(false)}
          />

          <ShareModal target={shareTarget} onClose={() => setShareTarget(null)} />

          <ReportModal
            open={Boolean(reportModal)}
            onClose={() => setReportModal(null)}
            target={reportModal?.target ?? ''}
            targetType={reportModal?.targetType ?? 'user'}
            targetLabel={reportModal?.label}
            targetRef={reportModal?.targetRef}
          />

          {/* Floating error modal - outside hub phase */}
          <AnimatePresence>
            {hubError && (
              <motion.div initial={{opacity:0}} animate={{opacity:1}} exit={{opacity:0}}
                className="absolute inset-0 z-[100] flex items-center justify-center pointer-events-none"
              >
                <motion.div initial={{scale:0.9,y:10}} animate={{scale:1,y:0}} exit={{scale:0.9,y:10}}
                  className="pointer-events-auto bg-[#0a0a0a]/95 border border-white/10 rounded-[2rem] p-6 max-w-sm w-full mx-4 shadow-2xl text-center"
                >
                  <div className="w-14 h-14 mx-auto mb-4 rounded-2xl bg-red-500/10 border border-red-500/20 flex items-center justify-center">
                    <svg viewBox="0 0 24 24" className="w-7 h-7 text-red-500" fill="none" stroke="currentColor" strokeWidth={2}>
                      <circle cx="12" cy="12" r="10"/><line x1="15" y1="9" x2="9" y2="15"/><line x1="9" y1="9" x2="15" y2="15"/>
                    </svg>
                  </div>
                  <h3 className="text-lg font-header font-black uppercase tracking-tight text-white mb-2">{hubError.title}</h3>
                  <p className="text-[10px] text-gray-400 font-bold mb-5">{hubError.desc}</p>
                  <button onClick={() => setHubError(null)}
                    className="px-6 py-2.5 bg-white/10 border border-white/20 rounded-xl text-[9px] font-black uppercase tracking-widest text-white hover:bg-white/20 transition-all"
                  >ENTENDIDO</button>
                </motion.div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* --- GAME & HUD PHASE --- */}
          {phase === 'game' && selectedTrack && (
            <motion.div key="game" initial={{ opacity:0 }} animate={{ opacity:1 }} exit={{ opacity:0 }}
              className="w-full h-full relative bg-black flex items-center justify-center overflow-hidden">

              <div className="relative w-full h-full max-w-full max-h-full aspect-video bg-black overflow-hidden shadow-[0_0_80px_rgba(0,0,0,0.8)] flex items-center justify-center">
                {/* Flash de Error */}
                <AnimatePresence>
                  {activeGameState.mistakes > 0 && (
                    <motion.div 
                      key={activeGameState.mistakes}
                      initial={{ opacity: 0.8 }}
                      animate={{ opacity: 0 }}
                      transition={{ duration: 0.4 }}
                      className="absolute inset-0 bg-red-600/30 pointer-events-none z-50 border-[20px] border-red-600/50"
                    />
                  )}
                </AnimatePresence>

                {/* Canvas de juego */}
                 {renderer === 'canvas2d' && (
                   <canvas ref={canvasRef} width={1920} height={1080} className={`absolute inset-0 w-full h-full block z-10 ${!activeGameState.isPlaying ? 'opacity-0' : ''}`} />
                 )}
                 {renderer === 'pixi' && (
                   <div ref={pixiContainerRef} className={`absolute inset-0 w-full h-full block z-10 ${!pixiGame.gameState.isPlaying ? 'opacity-0' : ''}`} />
                 )}
                 {renderer === 'phaser' && (
                   <div ref={phaserContainerRef} className={`absolute inset-0 w-full h-full block z-10 ${!phaserGame.gameState.isPlaying ? 'opacity-0' : ''}`} />
                 )}

                {/* Debug overlay dentro del juego */}
                {showDebug && debugShowInfoPanel && (
                  <div ref={debugPanelRef}
                    className="absolute z-[60] bg-black/80 backdrop-blur-md border border-white/10 rounded-2xl shadow-2xl overflow-hidden select-none"
                    style={{ left: debugPanelPos.x, top: debugPanelPos.y, minWidth: 160, cursor: draggingDebug ? 'grabbing' : 'grab' }}
                    onMouseDown={(e) => {
                      setDraggingDebug(true);
                      dragOffset.current = { x: e.clientX - debugPanelPos.x, y: e.clientY - debugPanelPos.y };
                    }}
                  >
                    <div className="flex items-center justify-between px-2.5 py-1.5 bg-white/5 border-b border-white/10">
                      <div className="flex items-center gap-1.5 text-[7px] font-black uppercase tracking-widest text-neon-cyan">
                        <div className="w-2.5 h-2.5">{I.activity}</div>
                        DEBUG
                      </div>
                      <button onClick={() => setDebugShowInfoPanel(false)}
                        className="w-4 h-4 flex items-center justify-center rounded-full hover:bg-white/10 text-gray-500 hover:text-white transition-all">
                        <div className="w-2.5 h-2.5">{I.close}</div>
                      </button>
                    </div>
                    <div className="px-2.5 py-1.5 space-y-1 text-[9px] font-bold">
                      {debugShowFps && (
                        <div className="flex items-center justify-between gap-4">
                          <span className="text-gray-500">FPS</span>
                          <span className="text-neon-cyan font-black">{Math.round(debugFps)}</span>
                        </div>
                      )}
                      {debugShowPing && (
                        <div className="flex items-center justify-between gap-4">
                          <span className="text-gray-500">PING</span>
                          <span className="text-neon-purple font-black">{debugPing}<span className="text-[7px] ml-0.5">ms</span></span>
                        </div>
                      )}
                      {debugShowLatency && (
                        <div className="flex items-center justify-between gap-4">
                          <span className="text-gray-500">LATENCIA</span>
                          <span className="text-neon-pink font-black">{debugLatency}<span className="text-[7px] ml-0.5">ms</span></span>
                        </div>
                      )}
                    </div>
                  </div>
                )}
                {draggingDebug && (
                  <div className="absolute inset-0 z-[61]"
                    onMouseMove={(e) => {
                      setDebugPanelPos({ x: e.clientX - debugPanelPos.x - (gameContainerRef.current?.getBoundingClientRect().left || 0), y: e.clientY - debugPanelPos.y - (gameContainerRef.current?.getBoundingClientRect().top || 0) });
                    }}
                    onMouseUp={() => setDraggingDebug(false)}
                    onMouseLeave={() => setDraggingDebug(false)}
                  />
                )}

                {/* --- DOCKS FLOTANTES HUD --- */}

                <GameplayHud
                  gameState={activeGameState}
                  trackName={selectedTrack.name}
                  coverUrl={coverArtFor(selectedTrack)}
                  discUrl={discArtFor(selectedTrack)}
                  author={<PersonNameButton name={displayAuthor} verified={Boolean(resolvedTrackProfiles.author?.verified)} onClick={() => void openTrackProfile('author')} colorClass="text-white text-[8px] tracking-wider" />}
                  uploader={<PersonNameButton name={displayUploader} verified={Boolean(resolvedTrackProfiles.uploader?.verified)} onClick={() => void openTrackProfile('uploader')} colorClass="text-white text-[8px] tracking-wider" />}
                  onOpenTrack={() => navigateApp(`/library?track=${selectedTrack.id}`)}
                  isPlaying={activeGameState.isPlaying}
                  isPaused={activeGameState.isPaused}
                  recordScore={parseInt(getRecord(selectedTrack.id), 10) || 0}
                  phoneMode={phoneMode}
                  labels={{
                    nowPlaying: t.pages.play.nowPlayingDots,
                    authorLabel: t.pages.play.authorLabel,
                    uploadedByLabel: t.pages.play.uploadedByLabel,
                    accuracy: t.pages.play.accuracy,
                    personalRecord: t.pages.play.personalRecord,
                  }}
                />

                {/* Loading Overlay */}
                <AnimatePresence>
                  {isLoading && (
                    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
                      className="absolute inset-0 flex flex-col items-center justify-center bg-black/90 backdrop-blur-xl z-50"
                    >
                      <motion.div 
                        animate={{ rotate: 360 }} transition={{ duration: 1.5, repeat: Infinity, ease: 'linear' }}
                        className="w-16 h-16 border-t-2 border-r-2 border-neon-cyan rounded-full mb-6"
                      />
                      <p className="text-lg font-header font-black text-white uppercase tracking-[0.3em] animate-pulse">{t.pages.play.loadingLevel}</p>
                      <p className="mt-2 text-[9px] font-black uppercase tracking-[0.25em] text-cyan-200/70">{loadingLabel}</p>
                      <div className="mt-4 h-2 w-64 overflow-hidden rounded-full border border-white/10 bg-white/10">
                        <div className="h-full rounded-full bg-gradient-to-r from-cyan-400 via-fuchsia-500 to-amber-300 transition-all duration-200" style={{ width: `${Math.max(2, Math.min(100, loadingProgress))}%` }} />
                      </div>
                      <p className="mt-1 font-header text-xl font-black tabular-nums text-white">{loadingProgress}%</p>
                    </motion.div>
                  )}
                </AnimatePresence>

                {/* Error State */}
                <AnimatePresence>
                  {loadError && (
                    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
                      className="absolute inset-0 flex flex-col items-center justify-center bg-black/90 backdrop-blur-xl z-50"
                    >
                      <div className="max-w-md text-center space-y-6 p-8">
                        <div className="w-20 h-20 mx-auto text-red-500">{I.fileText}</div>
                        <h3 className="text-2xl font-header font-black text-red-500 uppercase tracking-wider">{t.pages.play.loadError}</h3>
                        <p className="text-gray-400 text-sm leading-relaxed">{loadError}</p>
                        <div className="flex gap-4 justify-center pt-4">
                          <Button onClick={() => handleStartGame(selectedTrack)} size="lg" className="!bg-white text-black font-black px-8 py-4 text-sm">
                            REINTENTAR
                          </Button>
                          <Button onClick={handleAbortGame} variant="outline" size="lg" className="border-white/20 text-white font-black px-8 py-4 text-sm">
                            VOLVER
                          </Button>
                        </div>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>

                {/* Overlay de Pausa */}
                {activeGameState.isPaused && selectedTrack && resumeCountdown === null && (
                  <div className="absolute inset-0 bg-black/85 backdrop-blur-xl z-40 flex flex-col items-center justify-center pointer-events-auto overflow-y-auto">
                    <div className="absolute right-4 top-4 z-30">
                      <ThreeDotMenu actions={trackMenuActions(selectedTrack)} title={`Opciones de ${selectedTrack.name}`} />
                    </div>
                    <div className="max-w-2xl w-full mx-auto px-6 py-8">
                      <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} className="mb-4 flex justify-center">
                        <div className="relative">
                          <img
                            src={(selectedTrack as Track & { albumCover?: string | null }).albumCover || coverArtFor(selectedTrack)}
                            alt={`Portada de ${selectedTrack.album}`}
                            className="h-28 w-28 rounded-3xl border-2 border-cyan-300/40 object-cover shadow-[0_0_45px_-10px_rgba(34,211,238,0.75)]"
                            onError={(event) => { event.currentTarget.src = coverArtFor(selectedTrack); }}
                          />
                          <span className="absolute -bottom-2 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full border border-fuchsia-300/40 bg-black/85 px-3 py-1 text-[7px] font-black uppercase tracking-widest text-fuchsia-200 backdrop-blur-md">
                            {CHART_COMPLEXITIES.find((item) => item.id === selectedComplexity)?.label ?? selectedComplexity}
                          </span>
                        </div>
                      </motion.div>
                      {albumRun && (
                        <motion.div initial={{ y: 16, opacity: 0 }} animate={{ y: 0, opacity: 1 }} className="mb-4 rounded-2xl border border-fuchsia-300/30 bg-black/65 p-3.5 backdrop-blur-xl">
                          <div className="flex items-center gap-3">
                            <span className="relative block h-12 w-12 shrink-0 overflow-hidden rounded-xl border border-white/10 bg-white/5">
                              {albumRun.album.cover ? <img src={albumRun.album.cover} alt="" className="h-full w-full object-cover" /> : <span className="grid h-full w-full place-items-center text-white/35"><Icon name="stack" size={18} /></span>}
                            </span>
                            <div className="min-w-0 flex-1">
                              <p className="inline-flex items-center gap-1.5 text-[7px] font-black uppercase tracking-[0.25em] text-fuchsia-300"><Icon name="stack" size={10} /> Álbum · {albumRun.album.name}</p>
                              <div className="mt-0.5 flex flex-wrap items-center gap-2">
                                <p className="truncate font-header text-base font-black uppercase italic text-white">{selectedTrack.name}</p>
                                <span className="rounded-full border border-cyan-300/35 bg-cyan-400/10 px-2 py-0.5 text-[7px] font-black uppercase tracking-widest text-cyan-200">
                                  Nivel {albumRun.position + 1} / {albumRun.queue.length}
                                </span>
                                {!albumRun.sane && (
                                  <span className="inline-flex items-center gap-1 rounded-full border border-amber-300/35 bg-amber-400/10 px-2 py-0.5 text-[7px] font-black uppercase tracking-widest text-amber-200">
                                    <Icon name="warning" size={9} /> Sin récords online
                                  </span>
                                )}
                              </div>
                            </div>
                          </div>
                          {albumRun.queue.length > albumRun.position + 1 && (
                            <div className="mt-3">
                              <p className="mb-1.5 text-[7px] font-black uppercase tracking-[0.25em] text-white/35">Siguientes en la tanda ({albumRun.queue.length - albumRun.position - 1})</p>
                              <div className="max-h-36 space-y-1 overflow-y-auto pr-1 custom-scrollbar">
                                {albumRun.queue.slice(albumRun.position + 1).map((item, index) => (
                                  <div key={`${item.track.id}:${albumRun.position + 1 + index}`} className="flex items-center gap-2 rounded-lg border border-white/5 bg-white/[0.03] px-2.5 py-1.5">
                                    <span className="grid h-5 w-5 shrink-0 place-items-center rounded-md border border-white/10 bg-black/40 text-[7px] font-black text-white/45">{albumRun.position + index + 2}</span>
                                    <span className="min-w-0 flex-1 truncate text-[8px] font-bold uppercase tracking-wider text-white/70">{item.track.name}</span>
                                    <span className="shrink-0 text-[7px] font-black uppercase tracking-widest text-cyan-200/70">{CHART_COMPLEXITIES.find((entry) => entry.id === item.complexity)?.label ?? item.complexity}</span>
                                    {item.multiplier > 1 && <span className="shrink-0 rounded-md border border-amber-300/25 bg-amber-400/10 px-1.5 py-0.5 text-[7px] font-black text-amber-200">×{item.multiplier.toFixed(2)}</span>}
                                    {item.duplicateIndex > 0 && <span className="shrink-0 rounded-md border border-fuchsia-300/25 bg-fuchsia-400/10 px-1.5 py-0.5 text-[6px] font-black uppercase tracking-widest text-fuchsia-200">Repetido</span>}
                                  </div>
                                ))}
                              </div>
                            </div>
                          )}
                        </motion.div>
                      )}
                      <motion.h1 initial={{y:-30,opacity:0}} animate={{y:0,opacity:1}} className="text-4xl md:text-6xl font-header font-black uppercase italic tracking-tighter text-white drop-shadow-[0_0_50px_rgba(255,255,255,0.3)] text-center mb-1">{t.pages.play.paused.toUpperCase()}</motion.h1>
                      <p className="text-gray-500 uppercase tracking-[0.4em] font-bold text-xs text-center mb-6">{t.pages.play.pausedHint}</p>

                      {/* Track Info Compact */}
                      <motion.div initial={{y:20,opacity:0}} animate={{y:0,opacity:1}} transition={{delay:0.1}}
                        className="bg-black/60 backdrop-blur-3xl border border-white/10 rounded-[2rem] p-5 mb-6"
                      >
                        <div className="flex items-center gap-4 mb-4">
                          <div className="w-16 h-16 shrink-0 relative group/disc cursor-pointer" onClick={() => navigateApp(`/library?track=${selectedTrack.id}`)}>
                            <img src={discArtFor(selectedTrack)} alt={`Disco de ${selectedTrack.name}`} className="absolute inset-0 w-full h-full -translate-y-1 z-0 transition-all duration-500 ease-out group-hover/disc:-translate-y-2 group-hover/disc:z-20" />
                            <img src={coverArtFor(selectedTrack)} alt={`Carátula de ${selectedTrack.name}`} className="absolute inset-0 w-full h-full object-cover rounded-xl transition-all duration-500 ease-out z-10 shadow-lg group-hover/disc:opacity-15" />
                          </div>
                          <div className="min-w-0 flex-1">
                            <h2 className="text-lg font-header font-black text-white italic uppercase truncate flex items-center gap-2 cursor-pointer hover:text-neon-cyan transition-colors" onClick={() => navigateApp(`/library?track=${selectedTrack.id}`)}>
                              <svg viewBox="0 0 24 24" className="w-4 h-4 shrink-0 text-neon-cyan" fill="none" stroke="currentColor" strokeWidth={2}><path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/></svg>
                              {selectedTrack.name}
                            </h2>
                            <div className="flex items-center gap-2 mt-1">
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-black/40 text-[7px] font-black text-neon-cyan uppercase tracking-widest border border-white/10">
                                <img src={(selectedTrack as Track & { albumCover?: string | null }).albumCover || coverArtFor(selectedTrack)} alt="" className="h-3.5 w-3.5 rounded-sm object-cover border border-white/10" />
                                {selectedTrack.album}
                              </span>
                              <span
                                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-black/40 text-[7px] font-black uppercase tracking-widest border"
                                style={{
                                  color: COMPLEXITY_META[selectedComplexity]?.color ?? '#22d3ee',
                                  borderColor: `${COMPLEXITY_META[selectedComplexity]?.color ?? '#22d3ee'}66`,
                                }}
                              >
                                <Icon name="target" size={9} /> Complejidad: {CHART_COMPLEXITIES.find((item) => item.id === selectedComplexity)?.label ?? selectedComplexity}
                              </span>
                              <div className="flex items-center gap-1 text-[7px] font-black uppercase tracking-widest backdrop-blur-md bg-black/30 px-1.5 py-0.5 rounded-md">
                                <div className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: selectedTrack.difficulty === 'Expert' ? '#F59E0B' : selectedTrack.difficulty === 'Convert' ? '#F472B6' : selectedTrack.difficulty === 'Hard' ? '#A78BFA' : selectedTrack.difficulty === 'Normal' ? '#22D3EE' : selectedTrack.difficulty === 'Unclassified' ? '#94A3B8' : '#34D399' }} />
                                <span style={{ color: selectedTrack.difficulty === 'Expert' ? '#F59E0B' : selectedTrack.difficulty === 'Convert' ? '#F472B6' : selectedTrack.difficulty === 'Hard' ? '#A78BFA' : selectedTrack.difficulty === 'Normal' ? '#22D3EE' : selectedTrack.difficulty === 'Unclassified' ? '#94A3B8' : '#34D399' }}>{difficultyLabel(selectedTrack.difficulty)}</span>
                              </div>
                              {Array.from({length: Math.min(Math.ceil(selectedTrack.stars / 4), 5)}).map((_, i) => (
                                <div key={i} className="w-2 h-2" style={{ color: getStarColor(selectedTrack.stars) }}>{I.star}</div>
                              ))}
                            </div>
                          </div>
                        </div>

                        {selectedTrack.description && (
                          <p className="text-gray-400 text-[11px] leading-relaxed text-center mb-4">{selectedTrack.description}</p>
                        )}

                        <div className="grid grid-cols-2 gap-2">
                          <div className="bg-white/5 p-2.5 rounded-xl border border-white/5 flex items-center gap-2">
                            <div className="w-3 h-3 text-gray-500">{I.user}</div>
                            <div className="min-w-0">
                              <div className="text-[7px] uppercase tracking-widest text-gray-500 font-black">Autor</div>
                              <PersonNameButton name={displayAuthor} verified={Boolean(resolvedTrackProfiles.author?.verified)} onClick={() => void openTrackProfile('author')} colorClass="text-[10px] font-header text-white" />
                            </div>
                          </div>
                          <div className="bg-white/5 p-2.5 rounded-xl border border-white/5 flex items-center gap-2">
                            <div className="w-3 h-3 text-gray-500">{I.upload}</div>
                            <div className="min-w-0">
                              <div className="text-[7px] uppercase tracking-widest text-gray-500 font-black">{t.pages.play.uploaderLower}</div>
                              <PersonNameButton name={displayUploader} verified={Boolean(resolvedTrackProfiles.uploader?.verified)} onClick={() => void openTrackProfile('uploader')} colorClass="text-[10px] font-header text-white" />
                            </div>
                          </div>
                          <div className="bg-white/5 p-2.5 rounded-xl border border-white/5 flex items-center gap-2">
                            <div className="w-3 h-3 text-gray-500">{I.music}</div>
                            <div>
                              <div className="text-[7px] uppercase tracking-widest text-gray-500 font-black">BPM</div>
                              <div className="text-[10px] font-header text-white">{selectedTrack.bpm}</div>
                            </div>
                          </div>
                          <div className="bg-white/5 p-2.5 rounded-xl border border-white/5 flex items-center gap-2">
                            <div className="w-3 h-3 text-gray-500">{I.heart}</div>
                            <div>
                              <div className="text-[7px] uppercase tracking-widest text-gray-500 font-black">{t.pages.play.ratingLabel}</div>
                              <div className="text-[10px] font-header text-white">{realLikes[selectedTrack.id] ?? selectedTrack.likes}</div>
                            </div>
                          </div>
                        </div>
                      </motion.div>

                      {/* Buttons */}
                      {playtestActive ? (
                        <motion.div initial={{y:20,opacity:0}} animate={{y:0,opacity:1}} transition={{delay:0.2}}
                          className="flex flex-col md:flex-row gap-4 justify-center"
                        >
                          <Button onClick={handleReturnToEditor} className="!bg-neon-cyan text-black border-none font-black px-8 py-4 text-base hover:scale-105 active:scale-95 transition-all shadow-[0_0_30px_rgba(0,212,255,0.45)] flex items-center gap-3">
                            <div className="w-5 h-5">{I.arrowLeft}</div> Volver al editor
                          </Button>
                          <Button onClick={handleRetryPlaytest} className="!bg-yellow-500 text-black border-none font-black px-8 py-4 text-base hover:scale-105 active:scale-95 transition-all shadow-[0_0_30px_rgba(234,179,8,0.45)] flex items-center gap-3">
                            <div className="w-5 h-5">{I.refresh}</div> Reintentar prueba
                          </Button>
                          <Button onClick={requestExitPlaytest} variant="outline" className="!bg-red-600 text-white border-none font-black px-8 py-4 text-base hover:scale-105 active:scale-95 transition-all shadow-[0_0_30px_rgba(220,38,38,0.45)] flex items-center gap-3">
                            <div className="w-5 h-5">{I.stop}</div> Salir
                          </Button>
                        </motion.div>
                      ) : (
                      <motion.div initial={{y:20,opacity:0}} animate={{y:0,opacity:1}} transition={{delay:0.2}}
                        className="flex flex-col md:flex-row gap-4 justify-center"
                      >
                        <Button onClick={handleResume} className="!bg-green-500 text-black border-none font-black px-10 py-4 text-base hover:scale-110 active:scale-95 transition-all shadow-[0_0_30px_rgba(34,197,94,0.6)] flex items-center gap-3">
                          <div className="w-5 h-5">{I.play}</div> {tx('REANUDAR','RESUME')}
                        </Button>
                        <Button onClick={() => handleStartGame(selectedTrack)} className="!bg-yellow-500 text-black border-none font-black px-10 py-4 text-base hover:scale-110 active:scale-95 transition-all shadow-[0_0_30px_rgba(234,179,8,0.6)] flex items-center gap-3">
                          <div className="w-5 h-5">{I.refresh}</div> {tx('REINTENTAR','RETRY')}
                        </Button>
                        <Button onClick={() => setIsConfigOpen(true)} className="!bg-neon-cyan text-black border-none font-black px-10 py-4 text-base hover:scale-110 active:scale-95 transition-all shadow-[0_0_30px_rgba(0,212,255,0.6)] flex items-center gap-3">
                          <div className="w-5 h-5">{I.settings}</div> {tx('CONFIGURAR','CONFIGURE')}
                        </Button>
                        <Button onClick={handleAbortGame} variant="outline" className="!bg-red-600 text-white border-none font-black px-10 py-4 text-base hover:scale-110 active:scale-95 transition-all shadow-[0_0_30px_rgba(220,38,38,0.6)] flex items-center gap-3">
                          <div className="w-5 h-5">{I.stop}</div> {tx('ABORTAR','ABORT')}
                        </Button>
                      </motion.div>
                      )}
                    </div>
                   </div>
                )}

                {/* Overlay de desconexión */}
                {isDisconnected && (
                  <div className="absolute inset-0 bg-black/90 backdrop-blur-xl z-50 flex flex-col items-center justify-center pointer-events-auto">
                    <motion.div initial={{scale:0.8,opacity:0}} animate={{scale:1,opacity:1}} className="flex flex-col items-center gap-4 text-center max-w-md px-6">
                      <svg className="w-16 h-16 text-red-500 mb-2" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M18.364 5.636a9 9 0 010 12.728m-2.829-2.829a5 5 0 000-7.07m-4.243 4.243a1 1 0 010-1.414"/></svg>
                      <h2 className="text-4xl font-header font-black uppercase italic text-red-500">{t.pages.play.offlineTitle}</h2>
                      <p className="text-gray-400 text-sm">{t.pages.play.offlineDesc}</p>
                      <div className="flex items-center gap-2 text-yellow-400 text-xs font-bold mt-2">
                        <svg className="w-4 h-4 animate-spin" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"/></svg>
                        Reconectando... intento {disconnectRetryCount}/{disconnectMaxRetries}
                      </div>
                      <div className="flex gap-4 mt-6">
                        <Button onClick={async () => {
                          if (disconnectTimerRef.current) { clearTimeout(disconnectTimerRef.current); disconnectTimerRef.current = null; }
                          const ok = await checkConnection();
                          if (ok) {
                            setIsDisconnected(false);
                            disconnectRetryRef.current = 0;
                            setDisconnectRetryCount(0);
                            if (resumeCountdown !== null) { resumeCountdownCancelRef.current = true; setResumeCountdown(null); }
                            handleResume();
                          }
                        }} className="!bg-green-500 text-black border-none font-black px-8 py-4 text-base hover:scale-110 active:scale-95 transition-all shadow-[0_0_30px_rgba(34,197,94,0.6)] flex items-center gap-3">
                          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"/></svg>
                          RECONECTAR
                        </Button>
                        <Button onClick={() => { setIsDisconnected(false); handleAbortGame(); }} variant="outline" className="!bg-red-600 text-white border-none font-black px-8 py-4 text-base hover:scale-110 active:scale-95 transition-all flex items-center gap-3">
                          <div className="w-5 h-5">{I.stop}</div> SALIR
                        </Button>
                      </div>
                    </motion.div>
                  </div>
                )}

                {/* Countdown de reanudación */}
                <AnimatePresence mode="wait">
                  {resumeCountdown !== null && (
                    <motion.div initial={{opacity:0,scale:0.5}} animate={{opacity:1,scale:1}} exit={{opacity:0,scale:2.5}}
                      className="absolute inset-0 flex items-center justify-center bg-black/60 backdrop-blur-sm z-[60]"
                    >
                      <motion.div
                        key={resumeCountdown}
                        initial={{ y: 40, opacity: 0 }}
                        animate={{ y: 0, opacity: 1 }}
                        className="text-[200px] font-header font-black text-white italic leading-none select-none drop-shadow-[0_0_80px_rgba(255,255,255,0.4)]"
                      >
                        {resumeCountdown === 0 ? 'GO!' : resumeCountdown}
                      </motion.div>
                    </motion.div>
                  )}
                </AnimatePresence>

                {/* Botones flotantes - esquinas */}
                <div className="absolute top-4 left-4 z-[70] pointer-events-auto">
                  <button onClick={() => { if (resumeCountdown !== null) { if (resumeCountdownTimerRef.current) { clearTimeout(resumeCountdownTimerRef.current); resumeCountdownTimerRef.current = null; } resumeCountdownCancelRef.current = true; setResumeCountdown(null); if (countdownPurposeRef.current === 'start' && pendingGameDataRef.current) { const data = pendingGameDataRef.current; activeStartGameRef.current(data.notes); pendingGameDataRef.current = null; if (loadingTimeoutRef.current) { clearTimeout(loadingTimeoutRef.current); loadingTimeoutRef.current = null; } activeTogglePauseRef.current(); } } else if (activeGameState.isPaused) { handleResume(); } else { activeTogglePause(); } }} className="w-10 h-10 bg-white/10 backdrop-blur-xl border border-white/20 rounded-full flex items-center justify-center text-white hover:bg-white/20 transition-all shadow-lg">
                    <div className="w-4 h-4">{I.pause}</div>
                  </button>
                </div>



              </div>
            </motion.div>
          )}

          {/* --- GAMEOVER PHASE --- */}
          {phase === 'gameover' && (
            <motion.div key="gameover" initial="hidden" animate="visible" exit="exit" variants={sectionVariants} className="max-w-4xl mx-auto w-full text-center space-y-12 relative z-10 my-auto">
              <div className="space-y-4">
                <motion.h1 
                  initial={{ y: -50, opacity: 0 }} animate={{ y: 0, opacity: 1 }}
                  className="text-6xl md:text-8xl font-header font-black uppercase italic tracking-tighter text-red-600 drop-shadow-[0_0_30px_rgba(255,0,0,0.5)]"
                >
                  {t.pages.play.gameOver}
                </motion.h1>
                <p className="text-gray-500 uppercase tracking-[0.4em] font-bold text-sm">{t.pages.play.securityProtocol}</p>
              </div>

              <div className="bg-red-600/10 border border-red-600/30 p-12 rounded-[3rem] backdrop-blur-md relative overflow-hidden">
                <div className="absolute inset-0 bg-gradient-to-b from-red-600/5 to-transparent" />
                <div className="relative z-10 grid md:grid-cols-2 gap-8">
                  <div className="text-left space-y-2">
                    <div className="text-[10px] text-gray-500 uppercase font-black tracking-widest">{t.pages.play.finalScore}</div>
                    <div className="text-5xl font-header font-black text-white">{activeGameState.score.toLocaleString()}</div>
                  </div>
                  <div className="text-right space-y-2">
                    <div className="text-[10px] text-gray-500 uppercase font-black tracking-widest">{t.pages.play.registeredErrors}</div>
                    <div className="text-5xl font-header font-black text-red-500">{activeGameState.mistakes}</div>
                  </div>
                  <div className="col-span-2 pt-8 border-t border-red-600/20">
                    <p className="text-gray-400 text-sm italic">{t.pages.play.degradedMsg}</p>
                  </div>
                </div>
              </div>

              <div className="flex flex-col md:flex-row justify-center gap-6 pt-8">
                {playtestActive ? (
                  <>
                    <Button onClick={handleReturnToEditor} size="lg" className="!bg-neon-cyan text-black font-black px-8 py-5 text-lg hover:scale-105 transition-all flex items-center gap-3">
                      <div className="w-5 h-5">{I.arrowLeft}</div>
                      Volver al editor
                    </Button>
                    <Button onClick={handleRetryPlaytest} variant="outline" size="lg" className="border-white/20 text-white font-black px-8 py-5 text-lg hover:bg-white/5 transition-all flex items-center gap-3">
                      <div className="w-5 h-5">{I.refresh}</div>
                      Reintentar prueba
                    </Button>
                    <Button onClick={requestExitPlaytest} variant="outline" size="lg" className="border-red-400/45 text-red-300 font-black px-8 py-5 text-lg hover:bg-red-500/15 transition-all flex items-center gap-3">
                      <div className="w-5 h-5">{I.stop}</div>
                      Salir
                    </Button>
                  </>
                ) : (
                  <>
                    <Button onClick={() => handleStartGame(selectedTrack)} size="lg" className="!bg-white text-black font-black px-12 py-5 text-lg hover:scale-105 transition-all flex items-center gap-3">
                      <div className="w-5 h-5">{I.refresh}</div>
                      {t.pages.play.retrySim}
                    </Button>
                    <Button onClick={handleAbortGame} variant="outline" size="lg" className="border-white/20 text-white font-black px-12 py-5 text-lg hover:bg-white/5 transition-all flex items-center gap-3">
                      <div className="w-5 h-5">{I.menu}</div>
                      {t.pages.play.backToMenu}
                    </Button>
                  </>
                )}
              </div>
            </motion.div>
          )}

          {/* --- RESULTS PHASE --- */}
          {phase === 'results' && selectedTrack && (
            <motion.div key="results" initial="hidden" animate="visible" exit="exit" variants={sectionVariants} className="max-w-5xl mx-auto w-full my-auto px-4 md:px-6">
              <AfterGameAd />
              {albumRun && (
                <div className="mb-4 rounded-[2rem] border border-fuchsia-300/25 bg-black/65 p-4 shadow-2xl backdrop-blur-2xl">
                  <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                    <p className="inline-flex items-center gap-2 text-[9px] font-black uppercase tracking-[0.25em] text-fuchsia-200">
                      <Icon name="stack" size={13} /> Álbum · {albumRun.album.name}
                    </p>
                    <p className="text-[8px] font-black uppercase tracking-widest text-white/40">
                      Track {Math.min(albumRun.results.length, albumRun.queue.length)} de {albumRun.queue.length}
                      {!albumRun.sane ? ' · Con ventajas (sin récords online)' : ''}
                    </p>
                  </div>
                  <div className="max-h-44 space-y-1 overflow-y-auto pr-1 custom-scrollbar">
                    {albumRun.queue.map((item, index) => {
                      const result = albumRun.results[index];
                      const active = index === albumRun.results.length - 1 && phase === 'results' && selectedTrack?.id === item.track.id;
                      return (
                        <div key={`${item.track.id}:${index}`} className={`flex items-center gap-2 rounded-lg border px-2.5 py-1.5 ${active ? 'border-cyan-300/45 bg-cyan-400/10' : result ? 'border-white/8 bg-white/[0.03]' : 'border-white/5 bg-black/30 opacity-60'}`}>
                          <span className="grid h-5 w-5 shrink-0 place-items-center rounded-md border border-white/10 bg-black/40 text-[7px] font-black text-white/45">{index + 1}</span>
                          <span className="min-w-0 flex-1 truncate text-[8px] font-bold uppercase tracking-wider text-white/75">{item.track.name}</span>
                          {result ? (
                            <>
                              <span className={`shrink-0 rounded-md border px-1.5 py-0.5 text-[7px] font-black ${result.failed ? 'border-rose-400/35 bg-rose-500/10 text-rose-200' : 'border-emerald-400/25 bg-emerald-400/10 text-emerald-200'}`}>{result.failed ? 'Fallado' : result.grade}</span>
                              <span className="shrink-0 text-[8px] font-black tabular-nums text-white/60">{result.score.toLocaleString('es-VE')}</span>
                            </>
                          ) : (
                            <span className="shrink-0 text-[7px] font-black uppercase tracking-widest text-white/30">Pendiente</span>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
              {localDuel && (
                <div className="mb-4 rounded-[2rem] border border-neon-pink/25 bg-black/65 p-4 shadow-2xl backdrop-blur-2xl">
                  <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                    <p className="inline-flex items-center gap-2 text-[9px] font-black uppercase tracking-[0.25em] text-neon-pink">
                      <span className="h-3.5 w-3.5">{I.swords}</span> Versus 1v1 · {localDuel.track.name}
                    </p>
                    <p className="text-[8px] font-black uppercase tracking-widest text-white/40">
                      {localDuel.finished ? 'Duelo finalizado' : localDuel.p1 ? 'Turno de Jugador 2' : 'Turno de Jugador 1'}
                    </p>
                  </div>
                  <div className="grid gap-2 sm:grid-cols-2">
                    {([1, 2] as const).map((player) => {
                      const attempt = player === 1 ? localDuel.p1 : localDuel.p2;
                      const activeTurn = !localDuel.finished && localDuel.turn === player;
                      return (
                        <div
                          key={player}
                          className={`rounded-2xl border p-3 transition ${
                            activeTurn
                              ? 'border-neon-cyan/45 bg-neon-cyan/10'
                              : player === 1
                                ? 'border-neon-cyan/20 bg-white/[0.03]'
                                : 'border-neon-pink/20 bg-white/[0.03]'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className={`inline-flex items-center gap-1.5 text-[8px] font-black uppercase tracking-widest ${player === 1 ? 'text-neon-cyan' : 'text-neon-pink'}`}>
                              <span className="h-3 w-3">{I.user}</span> Jugador {player}
                            </span>
                            {attempt && <span className="rounded-full border border-white/10 bg-black/40 px-2 py-0.5 text-[8px] font-black text-white/65">Rango {attempt.grade}</span>}
                          </div>
                          {attempt ? (
                            <div className="mt-2 grid grid-cols-3 gap-2 text-center">
                              <div>
                                <p className="text-[7px] font-black uppercase tracking-widest text-white/35">Puntos</p>
                                <p className="font-header text-lg font-black text-white">{attempt.score.toLocaleString('es-VE')}</p>
                              </div>
                              <div>
                                <p className="text-[7px] font-black uppercase tracking-widest text-white/35">Precisión</p>
                                <p className="font-header text-lg font-black text-white">{attempt.accuracy}%</p>
                              </div>
                              <div>
                                <p className="text-[7px] font-black uppercase tracking-widest text-white/35">Combo</p>
                                <p className="font-header text-lg font-black text-white">{attempt.maxCombo}x</p>
                              </div>
                            </div>
                          ) : (
                            <p className="mt-2 text-[9px] font-black uppercase tracking-widest text-white/35">
                              {activeTurn ? 'Esperando su turno…' : 'Pendiente'}
                            </p>
                          )}
                        </div>
                      );
                    })}
                  </div>
                  {localDuel.finished && localDuel.p1 && localDuel.p2 && (
                    <p className="mt-3 text-center text-[10px] font-black uppercase tracking-[0.25em] text-amber-200">
                      {localDuel.p1.score === localDuel.p2.score
                        ? '¡Empate!'
                        : localDuel.p1.score > localDuel.p2.score
                          ? '¡Gana Jugador 1!'
                          : '¡Gana Jugador 2!'}
                    </p>
                  )}
                </div>
              )}
              <div className="bg-black/60 backdrop-blur-2xl border border-white/10 rounded-[2.5rem] p-6 md:p-8 shadow-2xl relative overflow-hidden">
                 <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[300px] h-[300px] blur-[100px] rounded-full -z-10"
                   style={accentColors[selectedTrack.id] ? { backgroundColor: `${accentColors[selectedTrack.id]}33` } : { backgroundColor: 'rgba(128,0,255,0.2)' }}
                 />
                 
                 <div className="flex flex-col md:flex-row items-center gap-4 md:gap-6 relative z-10">
                   {/* Grade */}
                   <motion.div 
                     initial={{ scale: 0, rotate: -30 }}
                     animate={{ scale: 1, rotate: 0 }}
                     transition={{ type: 'spring', damping: 12, stiffness: 100, delay: 0.1 }}
                     className="text-[80px] md:text-[120px] leading-none font-header font-black italic shrink-0"
                     style={{ color: getGrade(activeGameState.accuracy).color, textShadow: `0 0 60px ${getGrade(activeGameState.accuracy).color}66` }}
                   >
                     {getGrade(activeGameState.accuracy).rank}
                   </motion.div>
                   
                   {/* Stats Compact Grid */}
                   <div className="flex-1 grid grid-cols-2 md:grid-cols-4 gap-2 w-full">
                     {[
                       { label: 'Partitura', val: activeGameState.score.toLocaleString(), cls: 'text-white', icon: I.stats, iconCls: 'text-neon-cyan' },
                       { label: 'Max Combo', val: `${activeGameState.maxCombo}x`, cls: 'text-neon-pink', icon: I.trophy, iconCls: 'text-yellow-500' },
                       { label: t.pages.play.accuracy, val: `${activeGameState.accuracy}%`, cls: 'text-neon-cyan', icon: I.target, iconCls: 'text-neon-cyan' },
                       { label: 'Errores', val: activeGameState.hits.miss, cls: 'text-red-500', icon: I.circleX, iconCls: 'text-red-400' },
                       { label: 'Punt. Máx', val: activeGameState.maxPotentialScore.toLocaleString(), cls: 'text-gray-300', icon: I.star, iconCls: 'text-yellow-400' },
                       { label: 'KPS', val: `${activeGameState.kps}`, cls: 'text-neon-green', icon: I.zap, iconCls: 'text-neon-green' },
                       { label: 'Vida', val: `${activeGameState.life}%`, cls: activeGameState.life > 50 ? 'text-green-400' : 'text-red-400', icon: I.heart, iconCls: activeGameState.life > 50 ? 'text-green-400' : 'text-red-400' },
                        { label: 'Arrows Scale', val: `${activeGameState.notesHit} / ${activeGameState.totalNotes}`, cls: 'text-neon-purple', icon: I.clock, iconCls: 'text-neon-purple' },
                     ].map((stat, i) => (
                       <motion.div 
                         initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}
                         transition={{ delay: 0.2 + (i * 0.05) }}
                         key={stat.label} 
                         className="bg-black/70 backdrop-blur-sm border border-white/5 p-2 md:p-3 rounded-xl"
                       >
                         <div className="text-[7px] uppercase text-gray-500 font-black tracking-widest flex items-center gap-1">
                           <div className={`w-2 h-2 ${stat.iconCls}`}>{stat.icon}</div>
                           {stat.label}
                         </div>
                         <div className={`text-sm md:text-base font-header font-black ${stat.cls}`}>{stat.val}</div>
                       </motion.div>
                     ))}
                   </div>
                   
                   {/* Grade Label */}
                   <motion.div
                     initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.3 }}
                     className="hidden md:flex flex-col items-center shrink-0"
                   >
                     <div className="text-xs uppercase font-black tracking-[0.3em]"
                       style={{ color: getGrade(activeGameState.accuracy).color }}
                     >
                       {getGrade(activeGameState.accuracy).label}
                     </div>
                   </motion.div>
                 </div>

                 {multiplayerStandings && (
                   <div className="mt-4 rounded-2xl border border-neon-cyan/20 bg-neon-cyan/5 p-3">
                     <div className="mb-2 flex items-center justify-between gap-2">
                       <p className="text-[8px] font-black uppercase tracking-widest text-neon-cyan">Sala online</p>
                       <p className="text-[7px] font-black uppercase tracking-widest text-white/35">{multiplayerStandings.status === 'finished' ? 'Resultados finales' : 'Esperando rivales'}</p>
                     </div>
                     <div className="space-y-1">
                       {[...multiplayerStandings.players].sort((a, b) => b.score - a.score).map((player) => (
                         <div key={player.user_id} className="flex items-center justify-between gap-2 rounded-lg bg-black/30 px-2 py-1.5">
                           <span className="truncate text-[9px] font-bold text-white/75">{player.profile?.display_name || player.profile?.username || player.user_id.slice(0, 8)}</span>
                           <span className="shrink-0 text-[9px] font-black text-neon-cyan">{Number(player.score).toLocaleString('es-VE')} PTS</span>
                         </div>
                       ))}
                     </div>
                   </div>
                 )}

                 {/* Hits Breakdown + Buttons Row */}
                 <div className="flex flex-col md:flex-row items-center gap-3 mt-4 relative z-10">
                   <div className="grid grid-cols-7 gap-1.5 flex-1 w-full">
                     {(['perfect', 'great', 'good', 'meh', 'bad', 'veryBad', 'miss'] as const).map((key, i) => {
                       const labels: Record<string, string> = { perfect: 'PERF', great: 'GREAT', good: 'GOOD', meh: 'MEH', bad: 'BAD', veryBad: 'V.BAD', miss: 'MISS' };
                       const colors: Record<string, string> = { perfect: 'text-neon-cyan', great: 'text-neon-purple', good: 'text-green-400', meh: 'text-yellow-400', bad: 'text-orange-400', veryBad: 'text-red-400', miss: 'text-red-600' };
                       const icons: Record<string, React.ReactNode> = { perfect: I.star, great: I.zap, good: I.heart, meh: I.target, bad: I.flame, veryBad: I.circleX, miss: I.about };
                       const iconColors: Record<string, string> = { perfect: 'text-neon-cyan', great: 'text-neon-purple', good: 'text-green-400', meh: 'text-yellow-400', bad: 'text-orange-400', veryBad: 'text-red-400', miss: 'text-red-600' };
                       return (
                         <motion.div key={key} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.5 + i * 0.03 }}
                           className="bg-black/60 backdrop-blur-sm border border-white/5 p-1.5 rounded-lg text-center"
                         >
                           <div className={`text-xs md:text-sm font-black font-header ${colors[key]}`}>{activeGameState.hits[key]}</div>
                           <div className="flex items-center justify-center gap-0.5 text-[6px] uppercase text-gray-600 font-black tracking-widest">
                             <div className={`w-2 h-2 ${iconColors[key]}`}>{icons[key]}</div>
                             {labels[key]}
                           </div>
                         </motion.div>
                       );
                     })}
                   </div>

                   {/* Buttons */}
                   <div className="flex flex-wrap gap-2 shrink-0 w-full md:w-auto">
                     {localDuel ? (
                       localDuel.finished ? (
                         <>
                           <Button onClick={restartLocalDuel} variant="outline" size="lg" className="border-neon-pink/45 text-neon-pink font-black px-4 py-3 text-xs hover:bg-neon-pink/10 transition-all flex items-center gap-2 flex-1 md:flex-initial">
                             <div className="w-4 h-4">{I.refresh}</div>
                             Reintentar versus
                           </Button>
                           <Button onClick={leaveLocalDuel} size="lg" className="!bg-white text-black font-black px-4 py-3 text-xs shadow-[0_0_30px_rgba(255,255,255,0.4)] hover:scale-105 transition-all flex items-center gap-2 flex-1 md:flex-initial">
                             <div className="w-4 h-4">{I.album}</div>
                             Cambiar canción
                           </Button>
                         </>
                       ) : (
                         <>
                           <Button onClick={startLocalDuelNextTurn} size="lg" className="!bg-cyan-400 text-black font-black px-4 py-3 text-xs shadow-[0_0_30px_rgba(34,211,238,0.4)] hover:scale-105 transition-all flex items-center gap-2 flex-1 md:flex-initial">
                             <div className="w-4 h-4">{I.play}</div>
                             Jugar turno de Jugador 2
                           </Button>
                           <Button onClick={restartLocalDuel} variant="outline" size="lg" className="border-white/20 text-white font-black px-4 py-3 text-xs hover:bg-white/5 transition-all flex items-center gap-2 flex-1 md:flex-initial">
                             <div className="w-4 h-4">{I.refresh}</div>
                             Reiniciar versus
                           </Button>
                           <Button onClick={leaveLocalDuel} variant="outline" size="lg" className="border-red-400/45 text-red-300 font-black px-4 py-3 text-xs hover:bg-red-500/15 transition-all flex items-center gap-2 flex-1 md:flex-initial">
                             <div className="w-4 h-4">{I.stop}</div>
                             Salir del versus
                           </Button>
                         </>
                       )
                     ) : playtestActive ? (
                       <>
                         <Button onClick={handleReturnToEditor} variant="outline" size="lg" className="border-neon-cyan/45 text-neon-cyan font-black px-4 py-3 text-xs hover:bg-neon-cyan/10 transition-all flex items-center gap-2 flex-1 md:flex-initial">
                           <div className="w-4 h-4">{I.arrowLeft}</div>
                           Volver al editor
                         </Button>
                         <Button onClick={handleRetryPlaytest} variant="outline" size="lg" className="border-white/20 text-white font-black px-4 py-3 text-xs hover:bg-white/5 transition-all flex items-center gap-2 flex-1 md:flex-initial">
                           <div className="w-4 h-4">{I.refresh}</div>
                           Reintentar prueba
                         </Button>
                         <Button onClick={requestExitPlaytest} variant="outline" size="lg" className="border-red-400/45 text-red-300 font-black px-4 py-3 text-xs hover:bg-red-500/15 transition-all flex items-center gap-2 flex-1 md:flex-initial">
                           <div className="w-4 h-4">{I.stop}</div>
                           Salir
                         </Button>
                       </>
                     ) : albumRun ? (
                       albumRun.results.length < albumRun.queue.length ? (
                         <>
                           <Button onClick={nextAlbumRunTrack} size="lg" className="!bg-fuchsia-400 text-black font-black px-4 py-3 text-xs shadow-[0_0_30px_rgba(232,121,249,0.4)] hover:scale-105 transition-all flex items-center gap-2 flex-1 md:flex-initial">
                             <div className="w-4 h-4">{I.play}</div>
                             Siguiente del álbum ({albumRun.results.length + 1}/{albumRun.queue.length})
                           </Button>
                           <Button onClick={retryAlbumRunTrack} variant="outline" size="lg" className="border-white/20 text-white font-black px-4 py-3 text-xs hover:bg-white/5 transition-all flex items-center gap-2 flex-1 md:flex-initial">
                             <div className="w-4 h-4">{I.refresh}</div>
                             Reintentar track
                           </Button>
                           <Button onClick={handleAbortGame} variant="outline" size="lg" className="border-red-400/45 text-red-300 font-black px-4 py-3 text-xs hover:bg-red-500/15 transition-all flex items-center gap-2 flex-1 md:flex-initial">
                             <div className="w-4 h-4">{I.stop}</div>
                             Salir del álbum
                           </Button>
                         </>
                       ) : (
                         <>
                           <Button onClick={() => startAlbumRun(albumRun.album, albumRun.config)} size="lg" className="!bg-fuchsia-400 text-black font-black px-4 py-3 text-xs shadow-[0_0_30px_rgba(232,121,249,0.4)] hover:scale-105 transition-all flex items-center gap-2 flex-1 md:flex-initial">
                             <div className="w-4 h-4">{I.refresh}</div>
                             Repetir álbum
                           </Button>
                           <Button onClick={handleAbortGame} variant="outline" size="lg" className="border-white/20 text-white font-black px-4 py-3 text-xs hover:bg-white/5 transition-all flex items-center gap-2 flex-1 md:flex-initial">
                             <div className="w-4 h-4">{I.album}</div>
                             Cambiar álbum
                           </Button>
                         </>
                       )
                     ) : (
                       <>
                         <Button onClick={() => handleStartGame(selectedTrack)} variant="outline" size="lg" className="border-white/20 text-white font-black px-4 py-3 text-xs hover:bg-white/5 transition-all flex items-center gap-2 flex-1 md:flex-initial">
                           <div className="w-4 h-4">{I.refresh}</div>
                           REINTENTAR
                         </Button>
                         <Button onClick={handleAbortGame} size="lg" className="!bg-white text-black font-black px-4 py-3 text-xs shadow-[0_0_30px_rgba(255,255,255,0.4)] hover:scale-105 transition-all flex items-center gap-2 flex-1 md:flex-initial">
                           <div className="w-4 h-4">{I.album}</div>
                           {t.pages.play.selectLabel}
                         </Button>
                       </>
                     )}
                   </div>
                 </div>
              </div>
            </motion.div>
          )}
          
        </AnimatePresence>

          {/* Language selector modal */}
          <AnimatePresence>
            {hubSidebarView === 'lang' && (
              <motion.div initial={{opacity:0}} animate={{opacity:1}} exit={{opacity:0}}
                className="fixed inset-0 z-[110] bg-black/90 backdrop-blur-md flex items-center justify-center"
                onClick={() => setHubSidebarView('main')}
              >
                <motion.div initial={{scale:0.9,y:20}} animate={{scale:1,y:0}} exit={{scale:0.9,y:20}}
                  className="w-full max-w-sm mx-4"
                  onClick={(e: React.MouseEvent) => e.stopPropagation()}
                >
                  <div className="flex items-center justify-between mb-6 px-4">
                    <h3 className="text-lg font-header font-black uppercase tracking-tight text-white">{t.pages.play.selectLanguage}</h3>
                    <button onClick={() => setHubSidebarView('main')} className="w-8 h-8 rounded-lg bg-white/5 flex items-center justify-center text-gray-500 hover:text-white transition-all">{I.close}</button>
                  </div>
                  <div className="grid grid-cols-1 gap-1 max-h-[60vh] overflow-y-auto px-4">
                    {LANGUAGE_OPTIONS.filter((l) => isLangAvailable(l.code)).map((l) => {
                      const unavailable = !isLangAvailable(l.code);
                      return (
                      <button
                        key={l.code}
                        onClick={() => {
                          if (unavailable) {
                            toast(`[SISTEMA]: El idioma ${l.label} no está disponible aún.`, 'error');
                            return;
                          }
                          setLang(l.code as 'es-latam' | 'es-es' | 'en-us' | 'en-uk');
                          updatePreferences({ lang: l.code as 'es-latam' | 'es-es' | 'en-us' | 'en-uk' });
                          setHubSidebarView('main');
                          reloadAfterPrefChange(`[SISTEMA]: Idioma cambiado a ${l.label}.`);
                        }}
                        className={`flex items-center gap-4 px-4 py-3 rounded-xl text-sm font-header font-bold transition-all ${
                          lang === l.code ? 'bg-neon-blue/20 text-neon-cyan border border-neon-blue/30' : 'text-gray-400 hover:text-white hover:bg-white/5 border border-transparent'
                        } ${unavailable ? 'opacity-40 grayscale cursor-not-allowed' : 'cursor-pointer'}`}
                      >
                        <div className="shrink-0 transition-transform duration-300 hover:scale-110 shadow-lg ring-1 ring-white/10 rounded-full">
                          {l.flag}
                        </div>
                        <span className="flex-1 text-left">{l.label}</span>
                        {unavailable && <span className="text-[7px] font-black uppercase tracking-widest px-1.5 py-0.5 rounded bg-neon-pink/20 text-neon-pink">BETA</span>}
                        {lang === l.code && !unavailable && (
                          <svg className="w-4 h-4 text-neon-cyan" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={3}>
                            <polyline points="20 6 9 17 4 12"/>
                          </svg>
                        )}
                      </button>
                      );
                    })}
                  </div>
                </motion.div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* --- CONFIG MODAL (TABBED) --- */}
          <AnimatePresence>
            {isConfigOpen && (
              <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-[100] flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
                <motion.div initial={{ scale: 0.9, y: 20 }} animate={{ scale: 1, y: 0 }} exit={{ scale: 0.9, y: 20 }} className="w-full max-w-4xl max-h-[92vh] flex flex-col bg-[#0a0a0a] border border-white/10 rounded-3xl shadow-2xl relative">
                  
                  {/* Header fijo */}
                  <div className="shrink-0 px-8 pt-6 pb-0">
                    <div className="flex items-center justify-between mb-4">
                      <div className="flex items-center gap-3">
                        <GradientLogo theme={OPTIONS_THEME} variant="logotipo" className="w-24" />
                        <h3 className="text-xl font-header font-black text-white italic uppercase flex items-center gap-3">
                          <div className="w-5 h-5 text-neon-cyan">{I.settings}</div> {tx('Preferencias','Preferences')}
                        </h3>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setRhythmorConfigOpen(true)}
                          className="inline-flex items-center gap-2 rounded-xl border border-neon-cyan/35 bg-neon-cyan/10 px-3 py-2 text-[9px] font-black uppercase tracking-widest text-neon-cyan transition hover:bg-neon-cyan/20"
                        >
                          <Icon name="settings" size={12} /> Config Rhythmor
                        </button>
                        <button onClick={() => setIsConfigOpen(false)} className="w-8 h-8 flex items-center justify-center rounded-full bg-white/5 hover:bg-white/10 text-gray-400 hover:text-white transition-all">
                          <div className="w-4 h-4">{I.circleX}</div>
                        </button>
                      </div>
                    </div>
                    {/* Navegación de pestañas */}
                    <div className="flex items-center gap-1 border-b border-white/5 pb-0">
                      <button onClick={() => {
                        const tabs = ['general','visuals','audio','controls','offset','accessibility','debug'];
                        const idx = tabs.indexOf(configTab);
                        setConfigTab(tabs[(idx - 1 + tabs.length) % tabs.length] as any);
                      }} className="shrink-0 w-8 h-8 flex items-center justify-center rounded-lg text-gray-500 hover:text-white hover:bg-white/5 transition-all">
                        <div className="w-3.5 h-3.5">{I.arrowLeft}</div>
                      </button>
                      <div className="flex gap-1 overflow-x-auto" style={{ scrollbarWidth: 'none', msOverflowStyle: 'none' }}>
                        {([
                          { id: 'general', label: tx('General','General'), icon: I.settings },
                          { id: 'visuals', label: tx('Visuales','Visuals'), icon: I.eye },
                          { id: 'audio', label: 'Audio', icon: I.volume },
                          { id: 'controls', label: tx('Controles','Controls'), icon: I.keyboard },
                          { id: 'offset', label: 'Offset', icon: I.clock },
                          { id: 'accessibility', label: tx('Accesibilidad','Accessibility'), icon: I.accessibility },
                          { id: 'debug', label: 'Debug', icon: I.activity },
                        ] as const).map(tab => (
                          <button
                            key={tab.id}
                            onClick={() => setConfigTab(tab.id)}
                            className={`shrink-0 flex items-center gap-2 px-3 py-2.5 text-[9px] font-black uppercase tracking-widest rounded-t-xl border-t border-l border-r transition-all ${
                              configTab === tab.id
                                ? 'bg-white/5 border-white/10 text-white -mb-px'
                                : 'border-transparent text-gray-500 hover:text-gray-300'
                            }`}
                          >
                            <div className="w-3.5 h-3.5">{tab.icon}</div>
                            {tab.label}
                          </button>
                        ))}
                      </div>
                      <button onClick={() => {
                        const tabs = ['general','visuals','audio','controls','offset','accessibility','debug'];
                        const idx = tabs.indexOf(configTab);
                        setConfigTab(tabs[(idx + 1) % tabs.length] as any);
                      }} className="shrink-0 w-8 h-8 flex items-center justify-center rounded-lg text-gray-500 hover:text-white hover:bg-white/5 transition-all">
                        <div className="w-3.5 h-3.5">{I.chevronRight}</div>
                      </button>
                    </div>
                  </div>

                  {/* Contenedor scrolleable con el contenido activo */}
                  <div className="flex-1 overflow-y-auto px-8 pb-6 pt-6" style={{ scrollbarWidth: 'thin', scrollbarColor: '#ffffff22 transparent' }}>
                  {configTab === 'general' && (
                    <motion.div key="general" initial={{ opacity: 0, x: 10 }} animate={{ opacity: 1, x: 0 }} className="space-y-6">
                      {/* Welcome description */}
                      <div className="bg-gradient-to-br from-neon-cyan/10 via-transparent to-neon-purple/10 p-6 rounded-xl border border-white/5 text-center">
                        <div className="w-14 h-14 mx-auto mb-4 rounded-2xl bg-gradient-to-br from-neon-cyan/20 to-neon-purple/20 flex items-center justify-center">
                          <div className="w-7 h-7 text-neon-cyan">{I.settings}</div>
                        </div>
                        <h4 className="text-lg font-header font-black text-white uppercase tracking-tight mb-2">{t.pages.play.generalPrefs}</h4>
                        <p className="text-[9px] text-gray-500 font-bold uppercase tracking-widest leading-relaxed max-w-sm mx-auto">
                          {t.pages.play.generalPrefsDesc}
                        </p>
                      </div>
                      {/* Fullscreen Toggle */}
                      <div className="bg-white/5 p-5 rounded-xl border border-white/5">
                        <div className="flex items-center gap-2 text-[10px] text-gray-500 uppercase font-black tracking-widest mb-3">
                          <div className="w-4 h-4">{I.maximize}</div>
                          <span>Pantalla</span>
                        </div>
                        <button
                          onClick={toggleFullscreen}
                          className="w-full py-4 text-sm font-black uppercase tracking-widest rounded-xl border border-white/10 bg-white/5 hover:bg-white/10 hover:border-white/20 text-white transition-all flex items-center justify-center gap-3"
                        >
                          <div className="w-4 h-4">{isFullscreen && !launcherRuntime ? I.minimize : I.maximize}</div>
                          {launcherRuntime
                            ? 'MAXIMIZAR / RESTAURAR VENTANA'
                            : isFullscreen
                              ? 'SALIR DE PANTALLA COMPLETA'
                              : 'ACTIVAR PANTALLA COMPLETA'}
                        </button>
                      </div>
                      {/* Language - full list, only EN-US usable */}
                      <div className="bg-white/5 p-5 rounded-xl border border-white/5">
                        <div className="flex items-center gap-2 text-[10px] text-gray-500 uppercase font-black tracking-widest mb-3">
                          <div className="w-4 h-4">{I.globe}</div>
                          <span>Idioma</span>
                        </div>
                        <div className="space-y-1">
                          {LANGUAGE_OPTIONS.filter((l) => isLangAvailable(l.code)).map((l) => {
                            const unavailable = !isLangAvailable(l.code);
                            return (
                            <button key={l.code}
                              onClick={() => {
                                if (unavailable) {
                                  toast(`[SISTEMA]: El idioma ${l.label} no está disponible aún.`, 'error');
                                  return;
                                }
                                setLang(l.code as 'es-latam' | 'es-es' | 'en-us' | 'en-uk');
                                updatePreferences({ lang: l.code as 'es-latam' | 'es-es' | 'en-us' | 'en-uk' });
                                reloadAfterPrefChange(`[SISTEMA]: Idioma cambiado a ${l.label}.`);
                              }}
                              className={`flex items-center gap-3 w-full px-3 py-2 rounded-xl text-xs font-header font-bold transition-all ${
                                lang === l.code ? 'bg-neon-blue/20 text-neon-cyan border border-neon-blue/30' : 'text-gray-400 hover:text-white hover:bg-white/5 border border-transparent'
                              } ${unavailable ? 'opacity-30 grayscale cursor-not-allowed' : 'cursor-pointer'}`}
                            >
                              <div className="w-6 h-6 shrink-0 flex items-center justify-center">{l.flag}</div>
                              <span className="flex-1 text-left">{l.label}</span>
                              {unavailable && <span className="text-[7px] font-black uppercase tracking-widest px-1.5 py-0.5 rounded bg-neon-pink/20 text-neon-pink">BETA</span>}
                              {lang === l.code && !unavailable && (
                                <svg className="w-3.5 h-3.5 text-neon-cyan shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={3}>
                                  <polyline points="20 6 9 17 4 12"/>
                                </svg>
                              )}
                            </button>
                            );
                          })}
                        </div>
                      </div>
                      {/* Seasonal decorations toggle */}
                      <div className="bg-white/5 p-5 rounded-xl border border-white/5">
                        <div className="flex items-center gap-2 text-[10px] text-gray-500 uppercase font-black tracking-widest mb-3">
                          <div className="w-4 h-4">{I.star}</div>
                          <span>{st('seasonalDecorations')}</span>
                        </div>
                        <button
                          type="button"
                          onClick={() => void seasonCtx.setDecorationsOn(!seasonCtx.decorationsOn)}
                          className={`w-full py-4 text-sm font-black uppercase tracking-widest rounded-xl border flex items-center justify-center gap-3 transition-all ${
                            seasonCtx.decorationsOn
                              ? 'border-emerald-400/35 bg-emerald-400/10 text-emerald-200'
                              : 'border-white/10 bg-white/5 text-gray-400 hover:text-white hover:bg-white/10'
                          }`}
                        >
                          {seasonCtx.decorationsOn ? st('seasonalDecorationsOn') : st('seasonalDecorationsOff')}
                        </button>
                        <p className="mt-2 text-center text-[8px] font-bold uppercase tracking-widest text-gray-500">{st('decorationsHint')}</p>
                      </div>
                      {/* Theme Toggle - Auto (oscuro) default, Claro disabled */}
                      <div className="bg-white/5 p-5 rounded-xl border border-white/5">
                        <div className="flex items-center gap-2 text-[10px] text-gray-500 uppercase font-black tracking-widest mb-3">
                          <div className="w-4 h-4">{I.contrast}</div>
                          <span>Tema</span>
                        </div>
                        <div className="flex flex-col gap-2">
                          <button
                            type="button"
                            onClick={() => { setDarkMode(true); updatePreferences({ theme: 'dark' }); }}
                            aria-pressed={darkMode}
                            className={`w-full py-4 text-sm font-black uppercase tracking-widest rounded-xl border flex items-center justify-center gap-3 transition-all ${
                              darkMode
                                ? 'border-neon-cyan/35 bg-neon-cyan/10 text-neon-cyan'
                                : 'border-white/10 bg-white/5 text-gray-400 hover:text-white hover:bg-white/10'
                            }`}
                          >
                            <div className="w-4 h-4">{I.moon}</div>
                            Chanson Dirge (dark)
                            {darkMode && (
                              <svg className="w-4 h-4 text-neon-cyan" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={3}>
                                <polyline points="20 6 9 17 4 12"/>
                              </svg>
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={() => { setDarkMode(false); updatePreferences({ theme: 'light' }); }}
                            aria-pressed={!darkMode}
                            className={`w-full py-4 text-sm font-black uppercase tracking-widest rounded-xl border flex items-center justify-center gap-3 transition-all ${
                              !darkMode
                                ? 'border-amber-300/50 bg-amber-300/10 text-amber-200'
                                : 'border-white/10 bg-white/5 text-gray-400 hover:text-white hover:bg-white/10'
                            }`}
                          >
                            <div className="w-4 h-4">{I.sun}</div>
                            Hymn Chant (light)
                            {!darkMode && (
                              <svg className="w-4 h-4 text-amber-200" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={3}>
                                <polyline points="20 6 9 17 4 12"/>
                              </svg>
                            )}
                          </button>
                          <p className="text-center text-[8px] font-bold uppercase tracking-widest text-gray-500">
                            Automático usa Chanson Dirge (oscuro) por defecto; el tema claro solo se activa si lo eliges.
                          </p>
                        </div>
                      </div>
                    </motion.div>
                  )}
                  {configTab === 'accessibility' && (
                    <motion.div key="accessibility" initial={{ opacity: 0, x: 10 }} animate={{ opacity: 1, x: 0 }} className="space-y-6">
                      <div className="bg-white/5 p-5 rounded-xl border border-white/5 space-y-5">
                        <div>
                          <div className="flex items-center gap-2 text-[10px] text-gray-500 uppercase font-black tracking-widest mb-3">
                            <div className="w-4 h-4">{I.fingerprint}</div>
                            <span>{t.pages.play.colorblindMode}</span>
                          </div>
                          <div className="flex flex-wrap gap-1.5">
                            {[
                              { id: 'none', label: 'Ninguno', icon: I.eye, color: 'border-white/30 bg-white/10' },
                              { id: 'protanopia', label: 'Protanop&iacute;a', icon: I.eyeOff, color: 'border-green-500/60 bg-green-500/20' },
                              { id: 'deuteranopia', label: 'Deuteranopía', icon: I.eyeOff, color: 'border-yellow-500/60 bg-yellow-500/20' },
                              { id: 'tritanopia', label: 'Tritanopía', icon: I.eyeOff, color: 'border-blue-500/60 bg-blue-500/20' },
                              { id: 'achromatopsia', label: 'Acromatopsia', icon: I.contrast, color: 'border-gray-400/60 bg-gray-400/20' },
                            ].map(m => (
                              <button key={m.id} onClick={() => { setColorblindMode(m.id); localStorage.setItem('display_colorblind_mode', m.id); }}
                                className={`px-3 py-2 text-[9px] font-bold uppercase tracking-widest rounded-lg border transition-all flex items-center gap-1.5 ${
                                  colorblindMode === m.id
                                    ? `${m.color} text-white`
                                    : 'bg-white/5 border-transparent text-gray-400 hover:bg-white/10'
                                }`}>
                                <div className="w-3.5 h-3.5">{m.icon}</div>
                                <span>{m.label}</span>
                              </button>
                            ))}
                          </div>
                        </div>
                        <div className="border-t border-white/5 pt-5">
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-2 text-[10px] text-gray-500 uppercase font-black tracking-widest">
                              <div className="w-4 h-4">{I.contrast}</div>
                              <span>{t.pages.play.highContrast}</span>
                            </div>
                            <button onClick={() => { setHighContrast(!highContrast); localStorage.setItem('display_high_contrast', String(!highContrast)); }}
                              className={`relative w-12 h-6 rounded-full transition-all border ${highContrast ? 'bg-yellow-500 border-yellow-400' : 'bg-white/10 border-white/20'}`}>
                              <div className={`absolute top-0.5 w-5 h-5 rounded-full bg-white shadow-md transition-all ${highContrast ? 'left-[26px]' : 'left-[1px]'}`} />
                            </button>
                          </div>
                          <p className="mt-2 text-[9px] text-gray-600 leading-relaxed">{t.pages.play.highContrastDesc}</p>
                        </div>

                      </div>
                    </motion.div>
                  )}
                  {configTab === 'debug' && (
                    <motion.div key="debug" initial={{ opacity: 0, x: 10 }} animate={{ opacity: 1, x: 0 }} className="space-y-6">
                      <div className="bg-white/5 p-5 rounded-xl border border-white/5 space-y-5">
                        {/* Master toggle */}
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2 text-[10px] text-gray-500 uppercase font-black tracking-widest">
                            <div className="w-4 h-4">{I.bug}</div>
                            <span>{t.pages.play.debugMode}</span>
                          </div>
                          <button onClick={() => {
                            const next = !showDebug;
                            setShowDebug(next);
                            localStorage.setItem('debug_enabled', String(next));
                            if (!next) setDebugShowInfoPanel(false);
                          }} className={`relative w-12 h-6 rounded-full transition-all border ${showDebug ? 'bg-neon-cyan border-neon-cyan' : 'bg-white/10 border-white/20'}`}>
                            <div className={`absolute top-0.5 w-5 h-5 rounded-full bg-white shadow-md transition-all ${showDebug ? 'left-[26px]' : 'left-[1px]'}`} />
                          </button>
                        </div>
                        <p className="text-[8px] text-gray-600 font-bold uppercase tracking-wider">{t.pages.play.debugModeDesc}</p>

                        {showDebug && (
                          <>
                            <div className="border-t border-white/5 pt-5 space-y-4">
                              <div className="flex items-center gap-2 text-[10px] text-neon-cyan uppercase font-black tracking-widest">
                                <div className="w-4 h-4">{I.sliders}</div>
                                <span>{t.pages.play.showInPanel}</span>
                              </div>
                              <div className="flex items-center justify-between">
                                <div className="flex items-center gap-2 text-[9px] text-gray-400">
                                  <div className="w-3 h-3">{I.activity}</div>
                                  <span>FPS</span>
                                </div>
                                <button onClick={() => { setDebugShowFps(!debugShowFps); localStorage.setItem('debug_show_fps', String(!debugShowFps)); }}
                                  className={`relative w-12 h-6 rounded-full transition-all border ${debugShowFps ? 'bg-neon-cyan border-neon-cyan' : 'bg-white/10 border-white/20'}`}>
                                  <div className={`absolute top-0.5 w-5 h-5 rounded-full bg-white shadow-md transition-all ${debugShowFps ? 'left-[26px]' : 'left-[1px]'}`} />
                                </button>
                              </div>
                              <div className="flex items-center justify-between">
                                <div className="flex items-center gap-2 text-[9px] text-gray-400">
                                  <div className="w-3 h-3">{I.wifi}</div>
                                  <span>Ping</span>
                                </div>
                                <button onClick={() => { setDebugShowPing(!debugShowPing); localStorage.setItem('debug_show_ping', String(!debugShowPing)); }}
                                  className={`relative w-12 h-6 rounded-full transition-all border ${debugShowPing ? 'bg-neon-purple border-neon-purple' : 'bg-white/10 border-white/20'}`}>
                                  <div className={`absolute top-0.5 w-5 h-5 rounded-full bg-white shadow-md transition-all ${debugShowPing ? 'left-[26px]' : 'left-[1px]'}`} />
                                </button>
                              </div>
                              <div className="flex items-center justify-between">
                                <div className="flex items-center gap-2 text-[9px] text-gray-400">
                                  <div className="w-3 h-3">{I.radio}</div>
                                  <span>Latencia</span>
                                </div>
                                <button onClick={() => { setDebugShowLatency(!debugShowLatency); localStorage.setItem('debug_show_latency', String(!debugShowLatency)); }}
                                  className={`relative w-12 h-6 rounded-full transition-all border ${debugShowLatency ? 'bg-neon-pink border-neon-pink' : 'bg-white/10 border-white/20'}`}>
                                  <div className={`absolute top-0.5 w-5 h-5 rounded-full bg-white shadow-md transition-all ${debugShowLatency ? 'left-[26px]' : 'left-[1px]'}`} />
                                </button>
                              </div>
                            </div>

                            {/* Toggle panel overlay */}
                            <div className="border-t border-white/5 pt-5">
                              <div className="flex items-center justify-between">
                                <div className="flex items-center gap-2 text-[10px] text-gray-500 uppercase font-black tracking-widest">
                                  <div className="w-4 h-4">{I.monitor}</div>
                                  <span>{t.pages.play.overlayPanel}</span>
                                </div>
                                <button onClick={() => setDebugShowInfoPanel(!debugShowInfoPanel)}
                                  className={`px-3 py-1.5 text-[8px] font-black uppercase tracking-widest rounded-lg border transition-all flex items-center gap-1.5 ${debugShowInfoPanel ? 'bg-neon-cyan/20 border-neon-cyan text-neon-cyan' : 'bg-white/5 border-transparent text-gray-400 hover:bg-white/10'}`}>
                                  <div className="w-3 h-3">{debugShowInfoPanel ? I.eye : I.eyeOff}</div>
                                  {debugShowInfoPanel ? 'ACTIVO' : 'INACTIVO'}
                                </button>
                              </div>
                              <p className="text-[8px] text-gray-600 font-bold uppercase tracking-wider mt-2">{t.pages.play.overlayPanelDesc}</p>
                            </div>

                            {/* Staff options */}
                            {(user?.role === 'staff' || user?.role === 'admin') && (
                              <div className="border-t border-white/5 pt-5 space-y-4">
                                <div className="flex items-center gap-2 text-[10px] text-neon-cyan uppercase font-black tracking-widest">
                                  <div className="w-4 h-4">{I.shield}</div>
                                  <span>{t.pages.play.staffAdvanced}</span>
                                </div>
                                <div className="flex items-center justify-between">
                                  <div className="flex items-center gap-2 text-[9px] text-gray-400">
                                    <div className="w-3 h-3">{I.grid}</div>
                                    <span>{t.pages.play.collisionOverlay}</span>
                                  </div>
                                  <button className={`relative w-12 h-6 rounded-full transition-all border bg-white/10 border-white/20`}>
                                    <div className="absolute top-0.5 w-5 h-5 rounded-full bg-white shadow-md left-[1px]" />
                                  </button>
                                </div>
                                <div className="flex items-center justify-between">
                                  <div className="flex items-center gap-2 text-[9px] text-gray-400">
                                    <div className="w-3 h-3">{I.fileText}</div>
                                    <span>{t.pages.play.eventLog}</span>
                                  </div>
                                  <button className={`relative w-12 h-6 rounded-full transition-all border bg-white/10 border-white/20`}>
                                    <div className="absolute top-0.5 w-5 h-5 rounded-full bg-white shadow-md left-[1px]" />
                                  </button>
                                </div>
                                <div className="flex items-center justify-between">
                                  <div className="flex items-center gap-2 text-[9px] text-gray-400">
                                    <div className="w-3 h-3">{I.zap}</div>
                                    <span>{t.pages.play.simulateLag}</span>
                                  </div>
                                  <button className={`relative w-12 h-6 rounded-full transition-all border bg-white/10 border-white/20`}>
                                    <div className="absolute top-0.5 w-5 h-5 rounded-full bg-white shadow-md left-[1px]" />
                                  </button>
                                </div>
                              </div>
                            )}

                            <div className="border-t border-white/5 pt-5">
                              <button onClick={() => {
                                setShowDebug(false); setDebugShowInfoPanel(false);
                                localStorage.removeItem('debug_enabled');
                              }} className="w-full py-2.5 text-[9px] font-black uppercase tracking-widest rounded-lg border border-red-500/30 text-red-400 hover:bg-red-500/10 transition-all flex items-center justify-center gap-2">
                                <div className="w-3 h-3">{I.trash}</div>
                                {t.pages.play.disableDebug}
                              </button>
                            </div>
                          </>
                        )}
                      </div>
                    </motion.div>
                  )}
                  {configTab === 'audio' && (
                    <motion.div key="audio" initial={{ opacity: 0, x: 10 }} animate={{ opacity: 1, x: 0 }} className="space-y-6">
                      <div className="bg-white/5 p-5 rounded-xl border border-white/5 space-y-5">
                        <div>
                          <div className="flex justify-between text-xs font-bold text-white mb-2">
                            <div className="flex items-center gap-2">
                              <div className="w-4 h-4">{I.music}</div>
                              <span>{t.pages.play.musicLabel}</span>
                            </div>
                            <span className="text-neon-cyan">{musicVol}%</span>
                          </div>
                          <div className="relative h-8 flex items-center">
                            <div className="absolute inset-0 rounded-lg overflow-hidden" style={{ background: `linear-gradient(to right, #0891b2 0%, #06b6d4 ${musicVol}%, #374151 ${musicVol}%, #374151 100%)` }} />
                            <input type="range" min="0" max="100" value={musicVol} onChange={e => setMusicVol(Number(e.target.value))}
                              className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-10" />
                            <div className="absolute left-2 flex items-center gap-1 z-0 pointer-events-none">
                              <div className={`w-2 h-2 rounded-full transition-colors ${musicVol === 0 ? 'bg-gray-500' : 'bg-neon-cyan'}`} />
                              <div className={`w-2.5 h-2.5 rounded-full transition-colors ${musicVol < 30 ? 'bg-gray-500' : musicVol < 70 ? 'bg-neon-cyan' : 'bg-cyan-300'}`} />
                              <div className={`w-3 h-3 rounded-full transition-colors ${musicVol < 60 ? 'bg-gray-500' : musicVol < 90 ? 'bg-neon-cyan' : 'bg-cyan-200'}`} />
                            </div>
                            <div className="absolute right-2 text-[8px] font-bold text-white/40 z-0 pointer-events-none">{musicVol}%</div>
                          </div>
                        </div>
                        <div>
                          <div className="flex justify-between text-xs font-bold text-white mb-2">
                            <div className="flex items-center gap-2">
                              <div className="w-4 h-4">{I.volume}</div>
                              <span>{t.pages.play.sfxLabel}</span>
                            </div>
                            <span className="text-neon-pink">{sfxVol}%</span>
                          </div>
                          <div className="relative h-8 flex items-center">
                            <div className="absolute inset-0 rounded-lg overflow-hidden" style={{ background: `linear-gradient(to right, #be185d 0%, #ec4899 ${sfxVol}%, #374151 ${sfxVol}%, #374151 100%)` }} />
                            <input type="range" min="0" max="100" value={sfxVol} onChange={e => setSfxVol(Number(e.target.value))}
                              className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-10" />
                            <div className="absolute right-2 text-[8px] font-bold text-white/40 z-0 pointer-events-none">{sfxVol}%</div>
                          </div>
                        </div>
                        {/* 1. Entrada de Audio (Micrófono) */}
                        <div>
                          <div className="flex items-center gap-2 text-[10px] text-gray-500 uppercase font-black tracking-widest mb-3">
                            <div className="w-4 h-4">{I.mic}</div>
                            <span>{t.pages.play.audioInput}</span>
                          </div>
                          <div className="space-y-3">
                            {/* Volumen micrófono */}
                            <div className="space-y-1.5">
                              <div className="flex items-center justify-between text-[9px] text-gray-500 uppercase font-black tracking-widest">
                                <span>{t.pages.play.micVolume}</span>
                                <span className={!audioInputDevice ? 'text-gray-600' : 'text-neon-cyan'}>{micVolume}%</span>
                              </div>
                              <input type="range" min="0" max="100" value={micVolume}
                                disabled={!audioInputDevice}
                                onChange={e => { const v = Number(e.target.value); setMicVolume(v); localStorage.setItem('audio_mic_vol', String(v)); }}
                                className={`w-full h-1.5 rounded-lg appearance-none cursor-pointer accent-neon-cyan ${!audioInputDevice ? 'opacity-30 cursor-not-allowed' : ''}`}
                              />
                              {!audioInputDevice && (
                                <p className="text-[7px] text-gray-600 font-bold uppercase tracking-wider">{t.pages.play.selectMic}</p>
                              )}
                            </div>
                            <div className="relative">
                              <button onClick={() => setShowInputDeviceDropdown(!showInputDeviceDropdown)}
                                className="w-full py-3 text-[9px] font-black uppercase tracking-widest rounded-xl border border-white/10 bg-white/5 hover:bg-white/10 hover:border-white/20 text-gray-400 transition-all flex items-center justify-center gap-2">
                                <div className="w-4 h-4">{I.mic}</div>
                                {audioInputDevice ? inputDeviceList.find(d => d.deviceId === audioInputDevice)?.label?.replace(/\(.*\)/g,'').trim() || 'Micrófono seleccionado' : 'SELECCIONAR MICRÓFONO'}
                                <div className="w-3 h-3 ml-auto">{showInputDeviceDropdown ? I.chevronUp : I.chevronDown}</div>
                              </button>
                              {showInputDeviceDropdown && (
                                <div className="absolute z-[120] mt-1 w-full bg-[#1a1a2e] border border-white/10 rounded-xl overflow-hidden shadow-xl max-h-48 overflow-y-auto">
                    {scanningDevices && (
                      <div className="px-4 py-3 text-[9px] text-neon-cyan text-center animate-pulse uppercase tracking-widest">{t.pages.play.scanningDevices}</div>
                    )}
                                  {!scanningDevices && inputDeviceList.length === 0 ? (
                                    <div className="px-4 py-3 text-[9px] text-gray-500 text-center space-y-2">
                                      <p>{t.pages.play.noMics}</p>
                                      <button onClick={async () => {
                                        try {
                                          await navigator.mediaDevices.getUserMedia({ audio: true });
                                          const devices = await navigator.mediaDevices.enumerateDevices();
                                          setInputDeviceList(devices.filter(d => d.kind === 'audioinput'));
                                        } catch { setHubError({title:'ERROR DE PERMISOS',desc:'No se pudo acceder al micrófono. Verifica los permisos del navegador.'}); }
                                      }} className="mt-2 text-neon-cyan hover:underline flex items-center justify-center gap-1">
                                        <div className={'w-3 h-3 ' + (scanningDevices ? 'animate-spin' : '')}>{I.refresh}</div> {t.pages.play.requestPermissions}
                                      </button>
                                    </div>
                                  ) : (
                                    <>
                                      <button onClick={() => void rescanDevices('input')} className="w-full px-4 py-2 text-[8px] font-bold uppercase tracking-widest text-neon-cyan hover:bg-white/5 transition-all flex items-center justify-center gap-1 border-b border-white/5">
                                        <div className={'w-3 h-3 ' + (scanningDevices ? 'animate-spin' : '')}>{I.refresh}</div> RE-ESCANEAR
                                      </button>
                                      {inputDeviceList.map(d => (
                                        <button key={d.deviceId} onClick={() => {
                                          setAudioInputDevice(d.deviceId); localStorage.setItem('audio_input_device', d.deviceId);
                                          setShowInputDeviceDropdown(false);
                                        }} className={`w-full px-4 py-2.5 text-[9px] font-bold uppercase tracking-widest text-left hover:bg-white/5 transition-all flex items-center gap-2 ${audioInputDevice === d.deviceId ? 'text-neon-cyan bg-neon-cyan/10' : 'text-gray-400'}`}>
                                          <div className="w-3 h-3 shrink-0">{I.mic}</div>
                                          <span className="truncate">{d.label || 'Micrófono'}</span>
                                        </button>
                                      ))}
                                    </>
                                  )}
                                </div>
                              )}
                            </div>
                          </div>
                        </div>
                        {/* {t.pages.play.audioOutput} */}
                        <div className="border-t border-white/5 pt-4">
                          <div className="flex items-center gap-2 text-[10px] text-gray-500 uppercase font-black tracking-widest mb-3">
                            <div className="w-4 h-4">{I.monitorSpeaker}</div>
                            <span>{t.pages.play.audioOutput}</span>
                          </div>
                          <div className="space-y-3">
                            <div className="flex gap-2">
                              <button onClick={() => { setAudioOutput('stereo'); localStorage.setItem('audio_output', 'stereo'); }}
                                className={`flex-1 py-3 text-xs font-bold uppercase rounded-xl border transition-all flex items-center justify-center gap-2 ${
                                  audioOutput === 'stereo'
                                    ? 'bg-neon-cyan/20 border-neon-cyan text-neon-cyan' : 'bg-white/5 border-transparent text-gray-400 hover:bg-white/10'
                                }`}>
                                <div className="w-4 h-4">{I.radio}</div>
                                {t.pages.play.stereo}
                              </button>
                              <button onClick={() => { setAudioOutput('mono'); localStorage.setItem('audio_output', 'mono'); }}
                                className={`flex-1 py-3 text-xs font-bold uppercase rounded-xl border transition-all flex items-center justify-center gap-2 ${
                                  audioOutput === 'mono'
                                    ? 'bg-neon-purple/20 border-neon-purple text-neon-purple' : 'bg-white/5 border-transparent text-gray-400 hover:bg-white/10'
                                }`}>
                                <div className="w-4 h-4">{I.circle}</div>
                                Mono
                              </button>
                            </div>
                            <div className="relative">
                              <div className="text-[10px] text-gray-500 uppercase font-black tracking-widest mb-2">{t.pages.play.outputDevice}</div>
                              <button onClick={() => setShowAudioDeviceDropdown(!showAudioDeviceDropdown)}
                                className="w-full py-3 text-[9px] font-black uppercase tracking-widest rounded-xl border border-white/10 bg-white/5 hover:bg-white/10 hover:border-white/20 text-gray-400 transition-all flex items-center justify-center gap-2">
                                <div className="w-4 h-4">{I.monitorSpeaker}</div>
                                {audioDevice ? audioDeviceList.find(d => d.deviceId === audioDevice)?.label?.replace(/\(.*\)/g,'').trim() || 'Dispositivo seleccionado' : 'SELECCIONAR DISPOSITIVO'}
                                <div className="w-3 h-3 ml-auto">{showAudioDeviceDropdown ? I.chevronUp : I.chevronDown}</div>
                              </button>
                              {showAudioDeviceDropdown && (
                                <div className="absolute z-[120] mt-1 w-full bg-[#1a1a2e] border border-white/10 rounded-xl overflow-hidden shadow-xl max-h-48 overflow-y-auto">
                    {scanningDevices && (
                      <div className="px-4 py-3 text-[9px] text-neon-cyan text-center animate-pulse uppercase tracking-widest">{t.pages.play.scanningDevices}</div>
                    )}
                                  {!scanningDevices && audioDeviceList.length === 0 ? (
                                    <div className="px-4 py-3 text-[9px] text-gray-500 text-center space-y-2">
                                      <p>{t.pages.play.noOutputs}</p>
                                      <button onClick={() => void rescanDevices('output')} className="mt-2 text-neon-cyan hover:underline flex items-center justify-center gap-1">
                                        <div className={'w-3 h-3 ' + (scanningDevices ? 'animate-spin' : '')}>{I.refresh}</div> Actualizar
                                      </button>
                                    </div>
                                  ) : (
                                    <>
                                      <button onClick={() => void rescanDevices('output')} className="w-full px-4 py-2 text-[8px] font-bold uppercase tracking-widest text-neon-cyan hover:bg-white/5 transition-all flex items-center justify-center gap-1 border-b border-white/5">
                                        <div className={'w-3 h-3 ' + (scanningDevices ? 'animate-spin' : '')}>{I.refresh}</div> RE-ESCANEAR
                                      </button>
                                      {audioDeviceList.map(d => (
                                        <button key={d.deviceId} onClick={() => {
                                          setAudioDevice(d.deviceId); localStorage.setItem('audio_device', d.deviceId);
                                          setShowAudioDeviceDropdown(false);
                                        }} className={`w-full px-4 py-2.5 text-[9px] font-bold uppercase tracking-widest text-left hover:bg-white/5 transition-all flex items-center gap-2 ${audioDevice === d.deviceId ? 'text-neon-cyan bg-neon-cyan/10' : 'text-gray-400'}`}>
                                          <div className="w-3 h-3 shrink-0">{I.monitorSpeaker}</div>
                                          <span className="truncate">{d.label || 'Dispositivo de audio'}</span>
                                        </button>
                                      ))}
                                    </>
                                  )}
                                </div>
                              )}
                            </div>
                          </div>
                        </div>
                        {/* {t.pages.play.hitSound} */}
                        <div className="border-t border-white/5 pt-4">
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-2 text-[10px] text-gray-500 uppercase font-black tracking-widest">
                              <div className="w-4 h-4">{I.zap}</div>
                              <span>{t.pages.play.hitSound}</span>
                            </div>
                            <button onClick={() => {
                              setHitSound(!hitSound);
                            }} className={`relative w-12 h-6 rounded-full transition-all border ${hitSound ? 'bg-neon-cyan border-neon-cyan' : 'bg-white/10 border-white/20'}`}>
                              <div className={`absolute top-0.5 w-5 h-5 rounded-full bg-white shadow-md transition-all ${hitSound ? 'left-[26px]' : 'left-[1px]'}`} />
                            </button>
                          </div>
                          <p className="text-[8px] text-gray-600 font-bold uppercase tracking-wider mt-2">{t.pages.play.hitSoundDesc}</p>
                        </div>
                      </div>
                    </motion.div>
                  )}

                  {configTab === 'controls' && (
                    <motion.div key="controls" initial={{ opacity: 0, x: 10 }} animate={{ opacity: 1, x: 0 }} className="space-y-6">
                      {mobileApp && (
                        <div className="bg-white/5 p-5 rounded-xl border border-white/5 space-y-5">
                          <div>
                            <div className="text-[10px] text-gray-400 uppercase font-black tracking-widest mb-3">Modo teléfono · controles táctiles</div>
                            <p className="text-[9px] font-bold leading-relaxed text-white/45">En la app móvil no hay teclado: juegas siempre con botones táctiles. Configura su tamaño, distribución y altura.</p>
                          </div>
                          <div>
                            <div className="text-[10px] text-gray-500 uppercase font-black tracking-widest mb-2">Tamaño</div>
                            <div className="grid grid-cols-3 gap-2">
                              {[{ label: 'Pequeño', size: 52 }, { label: 'Mediano', size: 64 }, { label: 'Grande', size: 78 }].map((opt) => (
                                <button key={opt.size} type="button" onClick={() => setTouchSize(opt.size)} className={`py-3 text-[9px] font-black uppercase tracking-widest rounded-xl border transition-all ${touchSize === opt.size ? 'bg-neon-cyan/20 border-neon-cyan text-neon-cyan' : 'bg-white/5 border-transparent text-gray-400 hover:bg-white/10'}`}>
                                  {opt.label} · {opt.size}
                                </button>
                              ))}
                            </div>
                          </div>
                          <div>
                            <div className="text-[10px] text-gray-500 uppercase font-black tracking-widest mb-2">Distribución</div>
                            <div className="grid grid-cols-3 gap-2">
                              {[{ id: 'split', label: 'Izquierda / Derecha' }, { id: 'left', label: 'Juntas izquierda' }, { id: 'right', label: 'Juntas derecha' }].map((opt) => (
                                <button key={opt.id} type="button" onClick={() => setTouchLayout(opt.id as 'split' | 'left' | 'right')} className={`py-3 px-2 text-[8px] font-black uppercase tracking-widest rounded-xl border transition-all ${touchLayout === opt.id ? 'bg-neon-purple/20 border-neon-purple text-neon-purple' : 'bg-white/5 border-transparent text-gray-400 hover:bg-white/10'}`}>
                                  {opt.label}
                                </button>
                              ))}
                            </div>
                          </div>
                          <div>
                            <div className="flex items-center justify-between text-[10px] text-gray-500 uppercase font-black tracking-widest mb-2">
                              <span>Altura inferior</span><span className="text-neon-cyan">{touchBottom}px</span>
                            </div>
                            <input type="range" min={8} max={96} value={touchBottom} onChange={(event) => setTouchBottom(Number(event.target.value))} className="w-full accent-neon-cyan" aria-label="Altura de los controles táctiles" />
                          </div>
                          <button type="button" onClick={() => { setTactileControls(true); try { localStorage.setItem('display_tactile', 'true'); } catch { /* noop */ } toast('Controles táctiles activados.', 'success'); }} className="w-full py-3 text-[9px] font-black uppercase tracking-widest rounded-xl border bg-neon-purple/20 border-neon-purple text-neon-purple">
                            Controles táctiles activados
                          </button>
                          <button type="button" onClick={() => setShowTouchSetup(true)} className="w-full py-3 text-[9px] font-black uppercase tracking-widest rounded-xl border border-neon-cyan/35 bg-neon-cyan/10 text-neon-cyan">
                            Abrir asistente de controles
                          </button>
                        </div>
                      )}
                      {!mobileApp && (
                      <div className="bg-white/5 p-5 rounded-xl border border-white/5 space-y-4">
                        <div>
                          <div className="text-[10px] text-gray-500 uppercase font-black tracking-widest mb-3">{t.pages.play.inputType}</div>
                          <div className="flex gap-2">
                            <button onClick={() => saveInputMode('arrows')} className={`flex-1 py-3 text-xs font-bold uppercase rounded-xl border transition-all ${inputMode === 'arrows' ? 'bg-neon-cyan/20 border-neon-cyan text-neon-cyan shadow-neon-cyan/20' : 'bg-white/5 border-transparent text-gray-400 hover:bg-white/10'}`}>
                              Flechas
                            </button>
                            <button onClick={() => saveInputMode('wasd')} className={`flex-1 py-3 text-xs font-bold uppercase rounded-xl border transition-all ${inputMode === 'wasd' ? 'bg-neon-pink/20 border-neon-pink text-neon-pink shadow-neon-pink/20' : 'bg-white/5 border-transparent text-gray-400 hover:bg-white/10'}`}>
                              {t.pages.play.wasdKeys}
                            </button>
                            <button onClick={() => saveInputMode('custom')} className={`flex-1 py-3 text-xs font-bold uppercase rounded-xl border transition-all ${inputMode === 'custom' ? 'bg-neon-purple/20 border-neon-purple text-neon-purple shadow-neon-purple/20' : 'bg-white/5 border-transparent text-gray-400 hover:bg-white/10'}`}>
                              Custom
                            </button>
                          </div>
                          {inputMode === 'custom' && (
                            <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="grid grid-cols-4 gap-2 mt-4">
                              {customKeys.map((key, i) => (
                                <button
                                  key={i}
                                  onClick={() => setEditingKeyIndex(i)}
                                  className={`py-3 text-center rounded-xl border-2 font-black transition-all ${
                                    editingKeyIndex === i
                                    ? 'bg-neon-purple border-white text-white shadow-neon-purple animate-pulse'
                                    : 'bg-black/50 border-neon-purple/30 text-neon-purple hover:border-neon-purple'
                                  }`}
                                >
                                  {editingKeyIndex === i ? '...' : key.replace('Key', '').replace('Arrow', '').toUpperCase()}
                                </button>
                              ))}
                              <p className="col-span-4 text-[9px] text-gray-500 uppercase text-center mt-2 font-bold tracking-widest">{t.pages.play.clickToRebind}</p>
                            </motion.div>
                          )}
                        </div>
                        <div className="border-t border-white/5 pt-4">
                          <div className="flex items-center gap-2 text-[10px] text-gray-500 uppercase font-black tracking-widest mb-3">
                            <div className="w-4 h-4">{I.smartphone}</div>
                            <span>{t.pages.play.touchControls}</span>
                          </div>
                          <button onClick={() => {
                              const next = !tactileControls;
                              setTactileControls(next);
                              localStorage.setItem('display_tactile', String(next));
                              if (next) {
                                setIsTouchDevice(true);
                                if (mobileApp) setInputMode('touch');
                              }
                            }}
                            className={`w-full py-3 text-[9px] font-black uppercase tracking-widest rounded-xl border transition-all flex items-center justify-center gap-2 ${
                              tactileControls ? 'bg-neon-purple/20 border-neon-purple text-neon-purple' : 'bg-white/5 border-transparent text-gray-400 hover:bg-white/10'
                            }`}>
                            <div className="w-4 h-4">{I.smartphone}</div>
                            {tactileControls ? 'ACTIVADOS' : 'DESACTIVADOS'}
                          </button>
                          {!mobileApp && (
                            <p className="mt-2 text-[8px] font-bold uppercase tracking-widest text-white/35">
                              En PC aparecen como botones táctiles clicables durante la partida.
                            </p>
                          )}
                        </div>
                      </div>
                      )}
                    </motion.div>
                  )}

                  {configTab === 'visuals' && (
                    <motion.div key="visuals" initial={{ opacity: 0, x: 10 }} animate={{ opacity: 1, x: 0 }} className="space-y-6">
                      <div className="bg-white/5 p-5 rounded-xl border border-white/5 space-y-5">
                        <div>
                          <div className="flex items-center gap-2 text-[10px] text-gray-500 uppercase font-black tracking-widest mb-3">
                            <div className="w-4 h-4">{I.target}</div>
                            <span>{t.pages.play.hitzones}</span>
                          </div>
                          <button
                            onClick={() => { setShowHitZoneVisuals(!showHitZoneVisuals); activeSetShowHitZones(!showHitZoneVisuals); }}
                            className={`w-full py-4 text-sm font-black uppercase tracking-widest rounded-xl border transition-all flex items-center justify-center gap-3 ${
                              showHitZoneVisuals
                                ? 'bg-neon-cyan/20 border-neon-cyan text-neon-cyan'
                                : 'bg-white/5 border-transparent text-gray-400 hover:bg-white/10'
                            }`}
                          >
                            <div className="w-4 h-4">{showHitZoneVisuals ? I.eye : I.eyeOff}</div>
                            {showHitZoneVisuals ? 'ACTIVADO' : 'DESACTIVADO'}
                          </button>
                        </div>
                        <div>
                          <div className="flex items-center gap-2 text-[10px] text-gray-500 uppercase font-black tracking-widest mb-3">
                            <div className="w-4 h-4">{I.clock}</div>
                            <span>{t.pages.play.precisionMs}</span>
                          </div>
                          <button
                            onClick={() => setShowPrecisionMSState(!showPrecisionMS)}
                            className={`w-full py-4 text-sm font-black uppercase tracking-widest rounded-xl border transition-all flex items-center justify-center gap-3 ${
                              showPrecisionMS
                                ? 'bg-neon-cyan/20 border-neon-cyan text-neon-cyan'
                                : 'bg-white/5 border-transparent text-gray-400 hover:bg-white/10'
                            }`}
                          >
                            <div className="w-4 h-4">{I.clock}</div>
                            {showPrecisionMS ? 'MS ACTIVADO (±0.00ms)' : 'MS DESACTIVADO'}
                          </button>
                        </div>
                        {/* Gráficos */}
                        <div className="border-t border-white/5 pt-5 space-y-5">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex items-center gap-2 text-[10px] text-gray-500 uppercase font-black tracking-widest">
                              <div className="w-4 h-4">{I.layers}</div>
                              <span>{t.pages.play.graphicsQuality}</span>
                            </div>
                            {graphicsLocked && (
                              <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-400/35 bg-amber-400/10 px-2.5 py-1 text-[8px] font-black uppercase tracking-widest text-amber-200">
                                <div className="w-3 h-3">{I.lock}</div>
                                Teléfono · preset 1 bloqueado
                              </span>
                            )}
                          </div>
                          {graphicsLocked && (
                            <p className="rounded-xl border border-white/10 bg-black/30 px-3 py-2 text-[9px] font-bold leading-relaxed text-white/50">
                              En teléfonos se usa siempre el preset 1 (Ahorro) por rendimiento y estabilidad. Los demás niveles y efectos están bloqueados en este dispositivo.
                            </p>
                          )}
                          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                            {([
                              { id: 'very_low', label: '1 · Muy baja / Teléfono', desc: 'Sin blur, partículas, animaciones ni FX', icon: I.circle },
                              { id: 'low', label: '2 · Baja', desc: 'Efectos mínimos para equipos modestos', icon: I.circle },
                              { id: 'medium', label: '3 · Media', desc: 'Equilibrio entre rendimiento y acabados', icon: I.circle },
                              { id: 'high', label: '4 · Alta', desc: 'Blur, partículas, pulsos y FX completos', icon: I.circle },
                              { id: 'ultra', label: '5 · Ultra', desc: 'Máximo detalle visual en PC potente', icon: I.sparkles },
                            ] as const).map((q) => {
                              const locked = graphicsLocked && q.id !== 'very_low';
                              const active = graphicsQuality === q.id;
                              return (
                                <button
                                  key={q.id}
                                  type="button"
                                  disabled={locked}
                                  onClick={() => { if (!locked) applyGraphicsPreset(q.id); }}
                                  className={`rounded-xl border p-3 text-left transition-all ${
                                    active
                                      ? 'border-neon-cyan/60 bg-neon-cyan/15 text-neon-cyan'
                                      : locked
                                        ? 'cursor-not-allowed border-white/5 bg-white/[0.02] text-white/20'
                                        : 'border-white/10 bg-white/5 text-gray-300 hover:border-white/25 hover:bg-white/10'
                                  }`}
                                >
                                  <span className="flex items-center gap-1.5 text-[9px] font-black uppercase tracking-widest">
                                    <span className="h-3 w-3">{locked ? I.lock : q.icon}</span>
                                    {q.label}
                                  </span>
                                  <span className="mt-1 block text-[8px] font-bold leading-snug text-white/40">{q.desc}</span>
                                </button>
                              );
                            })}
                          </div>
                          <div className="flex flex-wrap gap-2">
                            <button
                              type="button"
                              disabled={graphicsLocked}
                              onClick={() => {
                                if (graphicsLocked) return;
                                setGraphicsAutoDetecting(true);
                                setTimeout(() => {
                                  const canvas = document.createElement('canvas');
                                  const gl = canvas.getContext('webgl') || canvas.getContext('experimental-webgl');
                                  const mem = (navigator as any).deviceMemory || 4;
                                  const detected: GraphicsPresetId = !gl || mem < 2 ? 'very_low' : mem < 4 ? 'low' : mem < 8 ? 'medium' : 'high';
                                  applyGraphicsPreset(detected);
                                  setGraphicsAutoDetecting(false);
                                }, 900);
                              }}
                              className="flex flex-1 items-center justify-center gap-2 rounded-xl border border-white/10 px-3 py-2.5 text-[8px] font-black uppercase tracking-widest text-gray-400 transition hover:bg-white/5 hover:text-white disabled:cursor-not-allowed disabled:opacity-30"
                            >
                              <span className="h-3 w-3">{graphicsAutoDetecting ? I.refresh : I.zap}</span>
                              {graphicsAutoDetecting ? 'Detectando…' : 'Detectar automáticamente'}
                            </button>
                          </div>

                          <div className="border-t border-white/5 pt-4">
                            <p className="mb-3 text-[9px] font-black uppercase tracking-[0.25em] text-white/35">Efectos visuales individuales</p>
                            <div className="grid gap-2 sm:grid-cols-2">
                              {([
                                { key: 'blur', label: 'Blur / cristal', desc: 'Desenfoque de paneles y fondos', icon: I.eye, on: gfxBlur, set: setGfxBlur, store: 'graphics_blur' },
                                { key: 'vignette', label: 'Viñetas', desc: 'Oscurecimiento suave en bordes', icon: I.circle, on: gfxVignette, set: setGfxVignette, store: 'graphics_vignette' },
                                { key: 'gradients', label: 'Degradados', desc: 'Fondos y superficies con gradiente', icon: I.layers, on: gfxGradients, set: setGfxGradients, store: 'graphics_gradients' },
                                { key: 'flashes', label: 'Destellos / flashes', desc: 'Flases de acierto y eventos', icon: I.zap, on: gfxFlashes, set: setGfxFlashes, store: 'graphics_flashes' },
                                { key: 'animations', label: 'Animaciones', desc: 'Transiciones y fondos animados', icon: I.refresh, on: gfxAnimations, set: setGfxAnimations, store: 'graphics_animations' },
                                { key: 'pulse', label: 'Pulsos', desc: 'Latidos de luz y elementos pulsantes', icon: I.activity, on: gfxPulse, set: setGfxPulse, store: 'graphics_pulse' },
                                { key: 'particles', label: 'Partículas', desc: 'Notas flotantes y partículas de fondo', icon: I.star, on: gfxParticles, set: setGfxParticles, store: 'graphics_particles' },
                                { key: 'fx', label: 'Efectos FX / glow', desc: 'Brillos, neones y estelas', icon: I.sparkles, on: gfxFx, set: setGfxFx, store: 'graphics_fx' },
                                { key: 'glow', label: 'Glow de juego', desc: 'Resplandor de pista y notas', icon: I.target, on: !disableGlow, set: (value: boolean) => setDisableGlow(!value), store: 'graphics_disable_glow', invert: true },
                                { key: 'bg', label: 'Fondo animado', desc: 'Orbes y patrones del escenario', icon: I.grid, on: !disableBgEffects, set: (value: boolean) => setDisableBgEffects(!value), store: 'graphics_disable_bg', invert: true },
                                { key: 'floating', label: 'Iconos flotantes', desc: 'Símbolos flotando en el menú', icon: I.star, on: !disableFloatingIcons, set: (value: boolean) => setDisableFloatingIcons(!value), store: 'graphics_disable_floating', invert: true },
                              ] as const).map((fx) => (
                                <div key={fx.key} className={`flex items-center justify-between gap-3 rounded-xl border border-white/5 bg-black/25 px-3 py-2.5 ${graphicsLocked ? 'opacity-45' : ''}`}>
                                  <div className="min-w-0">
                                    <div className="flex items-center gap-1.5 text-[9px] font-black uppercase tracking-widest text-white/70">
                                      <span className="h-3 w-3 text-neon-cyan">{fx.icon}</span>
                                      {fx.label}
                                    </div>
                                    <p className="mt-0.5 text-[8px] font-bold leading-snug text-white/35">{fx.desc}</p>
                                  </div>
                                  <button
                                    type="button"
                                    disabled={graphicsLocked}
                                    aria-pressed={Boolean(fx.on)}
                                    onClick={() => {
                                      if (graphicsLocked) return;
                                      const next = !fx.on;
                                      fx.set(next);
                                      try { const invert = Boolean((fx as { invert?: boolean }).invert); localStorage.setItem(fx.store, String(invert ? !next : next)); } catch { /* noop */ }
                                    }}
                                    className={`relative h-6 w-12 shrink-0 rounded-full border transition-all disabled:cursor-not-allowed ${fx.on ? 'border-neon-cyan bg-neon-cyan' : 'border-white/20 bg-white/10'}`}
                                  >
                                    <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow-md transition-all ${fx.on ? 'left-[26px]' : 'left-[1px]'}`} />
                                  </button>
                                </div>
                              ))}
                            </div>
                          </div>

                          <div className="border-t border-white/5 pt-4">
                            <div className="mb-2 flex items-center gap-2 text-[10px] uppercase tracking-widest text-gray-500">
                              <div className="w-4 h-4">{I.monitor}</div>
                              <span>{t.pages.play.renderEngine}</span>
                            </div>
                            <div className="flex flex-wrap gap-1.5">
                              {[
                                { id: 'canvas2d', label: 'Canvas 2D', icon: I.cpu },
                                { id: 'pixi', label: 'Pixi.js', icon: I.layers },
                                { id: 'phaser', label: 'Phaser', icon: I.gamepad },
                              ].map((r) => (
                                <button
                                  key={r.id}
                                  type="button"
                                  disabled={graphicsLocked && r.id !== 'canvas2d'}
                                  onClick={() => {
                                    if (graphicsLocked && r.id !== 'canvas2d') return;
                                    setRenderer(r.id as 'canvas2d' | 'pixi' | 'phaser');
                                    try { localStorage.setItem('renderer', r.id); } catch { /* noop */ }
                                  }}
                                  className={`flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-[9px] font-bold uppercase tracking-widest transition-all disabled:cursor-not-allowed disabled:opacity-30 ${
                                    renderer === r.id ? 'border-neon-purple bg-neon-purple/20 text-neon-purple' : 'border-transparent bg-white/5 text-gray-400 hover:bg-white/10'
                                  }`}
                                >
                                  <span className="h-3 w-3">{r.icon}</span>
                                  {r.label}
                                </button>
                              ))}
                            </div>
                          </div>
                        </div>
                      </div>
                    </motion.div>
                  )}

                  {configTab === 'offset' && (
                    <motion.div key="offset" initial={{ opacity: 0, x: 10 }} animate={{ opacity: 1, x: 0 }} className="space-y-6">
                      <div className="bg-white/5 p-5 rounded-xl border border-white/5 space-y-5">
                        <div className="flex items-center justify-between">
                          <span className="text-[10px] text-gray-500 uppercase font-black tracking-widest flex items-center gap-2">
                            <div className="w-4 h-4">{I.zap}</div>
                            {t.pages.play.earlyLate}
                          </span>
                          <button
                            onClick={() => setShowEarlyLateState(!showEarlyLate)}
                            className={`px-4 py-2 text-[9px] font-black uppercase tracking-widest rounded-xl border transition-all flex items-center gap-1.5 ${
                              showEarlyLate
                                ? 'bg-neon-cyan/20 border-neon-cyan text-neon-cyan'
                                : 'bg-white/5 border-transparent text-gray-500 hover:bg-white/10'
                            }`}
                          >
                            <div className="w-3 h-3">{showEarlyLate ? I.eye : I.eyeOff}</div>
                            {showEarlyLate ? 'ACTIVADO' : 'DESACTIVADO'}
                          </button>
                        </div>

                        {!isCalibrating ? (
                          <>
                            <div>
                              <div className="text-[10px] text-gray-500 uppercase font-black tracking-widest mb-2 flex items-center gap-2">
                                <div className="w-4 h-4">{I.radio}</div>
                                {t.pages.play.audioTest}
                              </div>
                              <button
                                onClick={() => {
                                  try {
                                    const ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
                                    if (ctx.state === 'suspended') ctx.resume();
                                    const osc = ctx.createOscillator();
                                    const gain = ctx.createGain();
                                    osc.type = 'sine';
                                    osc.frequency.setValueAtTime(440, ctx.currentTime);
                                    const sfxFactor = sfxVol / 100;
                                    gain.gain.setValueAtTime(0.3 * sfxFactor, ctx.currentTime);
                                    gain.gain.exponentialRampToValueAtTime(0.01 * sfxFactor, ctx.currentTime + 0.5);
                                    osc.connect(gain);
                                    gain.connect(ctx.destination);
                                    osc.start(ctx.currentTime);
                                    osc.stop(ctx.currentTime + 0.5);
                                  } catch (e) { console.error('Audio test error:', e); }
                                }}
                                className="w-full py-3 text-[9px] font-black uppercase tracking-widest rounded-xl border border-white/10 bg-white/5 hover:bg-white/10 hover:border-white/20 text-gray-400 transition-all flex items-center justify-center gap-2"
                              >
                                <div className="w-4 h-4">{I.headphones}</div>
                                {t.pages.play.testTone}
                              </button>
                            </div>
                            <div>
                              <div className="text-[10px] text-gray-500 uppercase font-black tracking-widest mb-2 flex items-center gap-2">
                                <div className="w-4 h-4">{I.sliders}</div>
                                {t.pages.play.offsetCalibration}
                              </div>
                              <p className="text-[8px] text-gray-600 font-bold uppercase tracking-wider mb-3">{t.pages.play.offsetDesc}</p>
                              <button
                                onClick={() => {
                                  setCalibrationHits(0);
                                  setCalibrationOffsets([]);
                                  setDetectedOffset(null);
                                  setIsCalibrating(true);
                                }}
                                className="w-full py-4 text-[10px] font-black uppercase tracking-widest rounded-xl border border-neon-purple/30 bg-neon-purple/10 hover:bg-neon-purple/20 text-neon-purple transition-all flex items-center justify-center gap-2"
                              >
                                <div className="w-4 h-4">{I.zap}</div>
                                {t.pages.play.startCalibration}
                              </button>
                            </div>
                            {detectedOffset !== null && (
                              <div className="bg-neon-cyan/10 border border-neon-cyan/30 rounded-xl p-4 space-y-3">
                                <div className="text-center">
                                  <div className="text-[9px] text-gray-500 uppercase font-black tracking-widest mb-1">{t.pages.play.offsetDetected}</div>
                                  <div className="text-xl font-header font-black text-neon-cyan">{detectedOffset > 0 ? `+${detectedOffset}` : detectedOffset} ms</div>
                                </div>
                                <div>
                                  <div className="text-[8px] text-gray-500 uppercase font-black tracking-widest mb-1 flex items-center gap-1">
                                    <div className="w-3 h-3">{I.sliders}</div>
                                    {t.pages.play.manualAdjust}
                                  </div>
                                  <input
                                    type="range"
                                    min="-200"
                                    max="200"
                                    value={audioOffset}
                                    onChange={e => activeSetAudioOffsetState(Number(e.target.value))}
                                    className="w-full accent-neon-cyan h-1.5 bg-gray-700 rounded-lg appearance-none cursor-pointer"
                                  />
                                  <div className="text-center text-[10px] font-bold text-gray-400 mt-1">{audioOffset > 0 ? `+${audioOffset}` : audioOffset} ms</div>
                                </div>
                                <div className="flex gap-2">
                                  <button
                                    onClick={() => { activeSetAudioOffsetState(detectedOffset); }}
                                    className="flex-1 py-2 text-[8px] font-black uppercase tracking-widest rounded-xl bg-neon-cyan/20 border border-neon-cyan/40 text-neon-cyan hover:bg-neon-cyan/30 transition-all flex items-center justify-center gap-1"
                                  >
                                    <div className="w-3 h-3">{I.check}</div>
                                    APLICAR
                                  </button>
                                  <button
                                    onClick={() => setDetectedOffset(null)}
                                    className="flex-1 py-2 text-[8px] font-black uppercase tracking-widest rounded-xl border border-white/10 text-gray-400 hover:text-white hover:bg-white/5 transition-all flex items-center justify-center gap-1"
                                  >
                                    <div className="w-3 h-3">{I.circleX}</div>
                                    DESCARTAR
                                  </button>
                                </div>
                              </div>
                            )}
                          </>
                        ) : (
                          <div className="space-y-4">
                            <div className="text-center">
                              <div className="text-[10px] text-gray-500 uppercase font-black tracking-widest mb-2 flex items-center justify-center gap-2">
                                <div className="w-4 h-4">{I.zap}</div>
                                {t.pages.play.calibrating}
                              </div>
                              <div className="flex justify-center gap-1 mb-4">
                                {[0,1,2,3,4].map(i => (
                                  <div key={i} className={`w-4 h-4 rounded-full transition-all duration-300 ${i < calibrationHits ? 'bg-neon-cyan shadow-[0_0_10px_rgba(0,212,255,0.8)]' : 'bg-white/10'}`} />
                                ))}
                              </div>
                              <div className="text-[8px] text-gray-600 font-bold uppercase">{calibrationHits}/5 golpes</div>
                            </div>

                            {/* Barra de pulso infinita */}
                            <div className="relative h-16 bg-black/40 rounded-xl border border-white/10 overflow-hidden">
                              <motion.div
                                key={calibrationHits}
                                initial={{ x: '-100%' }}
                                animate={{ x: '200%' }}
                                transition={{ duration: 1.2, repeat: Infinity, ease: 'linear' }}
                                className="absolute top-0 left-0 w-1/3 h-full bg-gradient-to-r from-transparent via-neon-cyan to-transparent blur-sm"
                              />
                              <div className="absolute inset-0 flex items-center justify-center">
                                <div className="w-0.5 h-full bg-white/20" />
                              </div>
                              <button
                                onClick={() => {
                                  if (calibrationHits >= 5) return;
                                  const now = performance.now();
                                  setCalibrationOffsets(prev => [...prev, now % 1000]);
                                  setCalibrationHits(prev => prev + 1);
                                  // Play calibration tone on hit
                                  try {
                                    const ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
                                    if (ctx.state === 'suspended') ctx.resume();
                                    const osc = ctx.createOscillator();
                                    const gain = ctx.createGain();
                                    osc.type = 'square';
                                    osc.frequency.setValueAtTime(880, ctx.currentTime);
                                    const sfxFactor = sfxVol / 100;
                                    gain.gain.setValueAtTime(0.15 * sfxFactor, ctx.currentTime);
                                    gain.gain.exponentialRampToValueAtTime(0.01 * sfxFactor, ctx.currentTime + 0.2);
                                    osc.connect(gain);
                                    gain.connect(ctx.destination);
                                    osc.start(ctx.currentTime);
                                    osc.stop(ctx.currentTime + 0.2);
                                  } catch {}
                                  // Flash visual
                                  const flash = document.createElement('div');
                                  flash.className = 'fixed inset-0 z-[200] bg-white pointer-events-none';
                                  document.body.appendChild(flash);
                                  setTimeout(() => { flash.style.transition = 'opacity 0.3s'; flash.style.opacity = '0'; }, 80);
                                  setTimeout(() => flash.remove(), 400);

                                  if (calibrationHits >= 4) {
                                    // Calculate average offset after 5 hits
                                    setTimeout(() => {
                                      const avg = Math.round((now % 200) - 100);
                                      setDetectedOffset(avg);
                                      setIsCalibrating(false);
                                    }, 500);
                                  }
                                }}
                                className="absolute inset-0 w-full h-full cursor-pointer z-10"
                              />
                            </div>

                            <button
                              onClick={() => setIsCalibrating(false)}
                              className="w-full py-2 text-[8px] font-black uppercase tracking-widest text-gray-500 hover:text-white transition-all"
                            >
                              {t.pages.play.cancelCalibration}
                            </button>
                          </div>
                        )}
                      </div>
                    </motion.div>
                  )}
                  
                  </div>
                </motion.div>
              </motion.div>
            )}
          </AnimatePresence>

          <RhythmorConfigModal
            open={rhythmorConfigOpen}
            onClose={() => setRhythmorConfigOpen(false)}
          />

          {/* --- HELP MODAL --- */}
          <AnimatePresence>
            {isHelpOpen && (
              <div className="fixed inset-0 z-[100] flex items-center justify-center p-6 bg-black/80 backdrop-blur-md"
                onClick={() => setIsHelpOpen(false)}
              >
                <motion.div initial={{ y: 50 }} animate={{ y: 0 }} exit={{ y: 50 }}
                  className="bg-black border border-white/10 rounded-[2rem] max-w-3xl w-full max-h-[85vh] overflow-y-auto custom-scrollbar shadow-2xl relative p-8"
                  onClick={(e: React.MouseEvent) => e.stopPropagation()}
                >
                  <button onClick={() => setIsHelpOpen(false)} className="absolute top-6 right-6 text-gray-500 hover:text-white transition-colors z-10">
                    <div className="w-5 h-5">{I.circleX}</div>
                  </button>
                  <div className="text-center space-y-4 mb-8">
                    <h2 className="text-2xl font-header font-black uppercase italic tracking-tighter text-white">
                      {t.pages.play.guideOf} <span className="text-neon-cyan">MUZICMANIA</span>
                    </h2>
                    <p className="text-gray-500 text-[10px] font-bold uppercase tracking-widest max-w-xl mx-auto">{t.pages.play.guideSub}</p>
                  </div>
                  <div className="space-y-6">
                    <div className="bg-white/5 p-5 rounded-2xl border border-white/5">
                      <h3 className="text-sm font-header font-black text-white uppercase italic tracking-tight mb-3 flex items-center gap-2">
                        <div className="w-4 h-4 text-neon-cyan">{I.keyboard}</div> Controles
                      </h3>
                      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-center">
                        {[
                          { mode: 'FLECHAS', keys: ['←', '↓', '↑', '→'] },
                          { mode: 'WASD', keys: ['A', 'S', 'W', 'D'] },
                        ].map(group => (
                          <div key={group.mode} className="col-span-2">
                            <div className="text-[8px] text-gray-600 font-black uppercase tracking-widest mb-2">{group.mode}</div>
                            <div className="flex justify-center gap-2">
                              {group.keys.map((k, i) => (
                                <div key={i} className="w-10 h-10 rounded-xl border-2 border-white/10 flex items-center justify-center font-black text-white/70 bg-black/30 text-sm">{k}</div>
                              ))}
                            </div>
                          </div>
                        ))}
                      </div>
                      <div className="mt-3 text-[9px] text-gray-500 font-bold text-center">{t.pages.play.guideHow}</div>
                    </div>
                    <div className="bg-white/5 p-5 rounded-2xl border border-white/5">
                      <h3 className="text-sm font-header font-black text-white uppercase italic tracking-tight mb-3 flex items-center gap-2">
                        <div className="w-4 h-4 text-neon-purple">{I.target}</div> {t.pages.play.scoreLabel}
                      </h3>
                      <div className="space-y-2">
                        {[
                          { grade: 'PERFECT', desc: '+100pts - Sincronizaci&oacute;n exacta (±20ms)', color: 'text-neon-cyan' },
                          { grade: 'GREAT', desc: '+70pts - Ligeramente desviado (±50ms)', color: 'text-neon-purple' },
                          { grade: 'GOOD', desc: '+40pts - Notable pero aceptado (±90ms)', color: 'text-green-400' },
                          { grade: 'MISS', desc: '+0pts - Rompe el combo', color: 'text-red-500' },
                        ].map(item => (
                          <div key={item.grade} className="flex items-center gap-3 p-2 rounded-lg bg-black/30 border border-white/5">
                            <div className={`text-[9px] font-black uppercase tracking-widest px-2 py-1 rounded bg-black/50 border border-white/10 w-[120px] text-center shrink-0 ${item.color}`}>{item.grade}</div>
                            <p className="text-[10px] text-gray-400">{item.desc}</p>
                          </div>
                        ))}
                      </div>
                      <div className="mt-3 grid grid-cols-2 gap-2 text-[9px]">
                        <div className="p-2 rounded-lg bg-black/30 border border-white/5 text-center">
                          <span className="text-neon-cyan font-black">Combo</span>
                          <p className="text-gray-500 font-bold">{t.pages.play.scoreMult}</p>
                        </div>
                        <div className="p-2 rounded-lg bg-black/30 border border-white/5 text-center">
                          <span className="text-neon-pink font-black">KPS</span>
                          <p className="text-gray-500 font-bold">{t.pages.play.npsLabel}</p>
                        </div>
                      </div>
                    </div>
                    <Link href="/help"
                      className="block w-full text-center px-6 py-3 bg-white/5 border border-white/10 rounded-2xl text-[10px] font-black uppercase tracking-widest text-white hover:bg-white/10 hover:border-white/20 transition-all"
                    >{t.pages.play.searchMoreHelp}</Link>
                  </div>
                </motion.div>
              </div>
            )}
          </AnimatePresence>



          {/* CREDITS MODAL */}
          <AnimatePresence>
            {isCreditsOpen && (
              <div className="fixed inset-0 z-[100] flex items-center justify-center p-6 bg-black/80 backdrop-blur-md"
                onClick={() => setIsCreditsOpen(false)}
              >
                <motion.div initial={{ y: 50 }} animate={{ y: 0 }} exit={{ y: 50 }}
                  className="bg-black border border-white/10 rounded-[2rem] p-10 max-w-xl w-full text-center relative shadow-2xl"
                  onClick={(e: React.MouseEvent) => e.stopPropagation()}
                >
                  <button onClick={() => setIsCreditsOpen(false)} className="absolute top-6 right-6 text-gray-500 hover:text-white w-6 h-6">{I.circleX}</button>
                  <div className="w-16 h-16 bg-neon-pink/10 rounded-full flex items-center justify-center text-neon-pink mx-auto mb-6 shadow-[0_0_30px_rgba(255,0,255,0.1)]">
                    <div className="w-8 h-8">{I.starOutline}</div>
                  </div>
                  <h2 className="text-3xl font-header font-black italic uppercase tracking-tighter text-white mb-1">{t.pages.play.creditsSection}</h2>
                  <p className="text-neon-pink text-[9px] font-black uppercase tracking-[0.4em] mb-8 italic">{t.pages.play.teamBehind}</p>
                  <div className="space-y-6 mb-8">
                    <div>
                      <h3 className="text-gray-500 text-[8px] font-black uppercase tracking-widest mb-1">{t.pages.play.founderRole}</h3>
                      <p className="text-white font-bold text-lg">{t.pages.play.creatorName}</p>
                    </div>
                    <div>
                      <h3 className="text-gray-500 text-[8px] font-black uppercase tracking-widest mb-1">{t.pages.play.designUiux}</h3>
                      <p className="text-white font-bold text-sm">{t.pages.play.studioName}</p>
                    </div>
                    <div>
                      <h3 className="text-gray-500 text-[8px] font-black uppercase tracking-widest mb-1">{t.pages.play.gameEngine}</h3>
                      <p className="text-white font-bold text-sm">{t.pages.play.engineName}</p>
                    </div>
                    <div className="pt-4 border-t border-white/5">
                      <p className="text-[9px] text-gray-600 font-black uppercase tracking-widest">{t.pages.play.copyrightMuzic}</p>
                    </div>
                  </div>
                  <Link href="/credits"
                    className="block w-full text-center px-6 py-3 bg-white/5 border border-white/10 rounded-2xl text-[10px] font-black uppercase tracking-widest text-white hover:bg-white/10 hover:border-white/20 transition-all"
                  >{t.pages.play.viewFullCredits}</Link>
                </motion.div>
              </div>
            )}
          </AnimatePresence>

          {/* REDES SOCIALES MODAL */}
          <AnimatePresence>
            {isRedesOpen && (
              <div className="fixed inset-0 z-[100] flex items-center justify-center p-6 bg-black/80 backdrop-blur-md"
                onClick={() => setIsRedesOpen(false)}
              >
                <motion.div initial={{ y: 50 }} animate={{ y: 0 }} exit={{ y: 50 }}
                  className="bg-black border border-white/10 rounded-[2rem] p-8 max-w-sm w-full text-center relative shadow-2xl"
                  onClick={(e: React.MouseEvent) => e.stopPropagation()}
                >
                  <button onClick={() => setIsRedesOpen(false)} className="absolute top-6 right-6 text-gray-500 hover:text-white transition-colors">
                    <div className="w-5 h-5">{I.circleX}</div>
                  </button>
                  <h3 className="text-lg font-header font-black text-white italic uppercase flex items-center gap-2 mb-6 justify-center">
                    <div className="w-5 h-5 text-neon-green">{I.discord}</div> {t.pages.play.socialNetworks}
                  </h3>
                  <div className="flex flex-wrap justify-center gap-4">
                      {[
                        { href: '/', icon: I.globe, label: 'Inicio', color: 'hover:text-neon-cyan hover:border-neon-cyan/50' },
                        { href: 'https://discord.gg/W3kMtMMj6E', icon: I.discord, label: 'Discord', color: 'hover:text-[#5865F2] hover:border-[#5865F2]/50' },
                        { href: 'https://wa.me/584126858111', icon: I.whatsapp, label: 'WhatsApp', color: 'hover:text-[#25D366] hover:border-[#25D366]/50' },
                        { href: 'https://www.instagram.com/ciszunetwork/', icon: I.instagram, label: 'Instagram', color: 'hover:text-neon-pink hover:border-neon-pink/50' },
                        { href: 'https://www.tiktok.com/@ciszunetwork', icon: I.tiktok, label: 'TikTok', color: 'hover:text-white hover:border-white/50' },
                        { href: 'https://www.youtube.com/@CiszuNetwork', icon: I.youtube, label: 'YouTube', color: 'hover:text-[#FF0000] hover:border-[#FF0000]/50' },
                        { href: 'https://x.com/CiszukoAntony', icon: I.x, label: 'X (Twitter)', color: 'hover:text-white hover:border-white/50' },
                      ].map(social => (
                      <a key={social.label} href={social.href} target="_blank" rel="noopener noreferrer"
                        className={`w-16 h-16 rounded-2xl bg-white/5 border border-white/10 flex flex-col items-center justify-center gap-1 text-gray-400 ${social.color} transition-all hover:scale-110 hover:bg-white/10`}
                      >
                        <div className="w-6 h-6">{social.icon}</div>
                        <span className="text-[6px] font-black uppercase tracking-widest">{social.label}</span>
                      </a>
                    ))}
                  </div>
                  <p className="text-center text-[8px] text-gray-700 font-bold uppercase tracking-widest mt-6">{t.pages.play.followUs}</p>
                  <Link href="/contact"
                    className="block w-full text-center mt-4 px-6 py-3 bg-white/5 border border-white/10 rounded-2xl text-[10px] font-black uppercase tracking-widest text-white hover:bg-white/10 hover:border-white/20 transition-all"
                  >CONTACTO</Link>
                </motion.div>
              </div>
            )}
          </AnimatePresence>

          {/* INFO MODAL */}
          <AnimatePresence>
            {isInfoOpen && (
              <div className="fixed inset-0 z-[100] flex items-center justify-center p-6 bg-black/80 backdrop-blur-md"
                onClick={() => setIsInfoOpen(false)}
              >
                <motion.div initial={{ y: 50 }} animate={{ y: 0 }} exit={{ y: 50 }}
                  className="bg-black border border-white/10 rounded-[2rem] p-10 max-w-2xl w-full shadow-2xl relative overflow-hidden"
                  onClick={(e: React.MouseEvent) => e.stopPropagation()}
                >
                  <button onClick={() => setIsInfoOpen(false)} className="absolute top-6 right-6 text-gray-500 hover:text-white w-6 h-6">{I.circleX}</button>
                  <div className="flex items-center gap-6 mb-8">
                    <div className="w-14 h-14 bg-neon-blue/10 rounded-2xl flex items-center justify-center text-neon-blue shadow-[0_0_30px_rgba(0,212,255,0.1)]">
                      <div className="w-7 h-7">{I.about}</div>
                    </div>
                    <div>
                      <h2 className="text-2xl font-header font-black italic uppercase tracking-tighter text-white">{t.pages.play.aboutSection}</h2>
                      <p className="text-neon-blue text-[9px] font-black uppercase tracking-widest italic">{t.pages.play.versionTitle}</p>
                    </div>
                  </div>

                  <div className="space-y-4 text-gray-400 text-xs leading-relaxed mb-8">
                    <p>MuzicMania es un juego r&iacute;tmico desarrollado por CiszuNetwork que combina m&uacute;sica electr&oacute;nica con mec&aacute;nicas de ritmo precisas. Inspirado en los cl&aacute;sicos del g&eacute;nero, ofrece una experiencia &uacute;nica con skins personalizables, part&iacute;culas din&aacute;micas y un sistema de puntuaci&oacute;n avanzado.</p>
                    <div className="p-4 bg-white/5 rounded-2xl border border-white/5 space-y-2">
                      <div className="flex justify-between items-center text-[9px] font-black uppercase tracking-tighter">
                        <span className="text-gray-500">{t.pages.play.versionLabel}</span>
                        <span className="text-white">2.0.0</span>
                      </div>
                      <div className="flex justify-between items-center text-[9px] font-black uppercase tracking-tighter">
                        <span className="text-gray-500">Plataforma</span>
                        <span className="text-white">{t.pages.play.techWeb}</span>
                      </div>
                      <div className="flex justify-between items-center text-[9px] font-black uppercase tracking-tighter">
                        <span className="text-gray-500">Motor</span>
                        <span className="text-white">{t.pages.play.techStack}</span>
                      </div>
                      <div className="flex justify-between items-center text-[9px] font-black uppercase tracking-tighter">
                        <span className="text-gray-500">{t.pages.play.techDb}</span>
                        <span className="text-neon-cyan">Supabase</span>
                      </div>
                    </div>
                  </div>
                  <Link href="/information"
                    className="block w-full text-center px-6 py-3 bg-white/5 border border-white/10 rounded-2xl text-[10px] font-black uppercase tracking-widest text-white hover:bg-white/10 hover:border-white/20 transition-all"
                  >{t.pages.play.moreInfo}</Link>
                </motion.div>
              </div>
            )}
          </AnimatePresence>

          {/* --- PLAYLIST MODAL --- */}
          <AnimatePresence>
            {isPlaylistModalOpen && (
              <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="absolute inset-0 z-[100] flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
                <motion.div initial={{ scale: 0.9, y: 20 }} animate={{ scale: 1, y: 0 }} exit={{ scale: 0.9, y: 20 }} className="w-full max-w-md bg-[#0a0a0a] border border-white/10 rounded-3xl p-6 shadow-2xl relative">
                  <button onClick={() => setIsPlaylistModalOpen(false)} className="absolute top-4 right-4 text-gray-500 hover:text-white transition-colors">
                    <div className="w-5 h-5">{I.circleX}</div>
                  </button>
                  <h3 className="text-lg font-header font-black text-white italic uppercase flex items-center gap-2 mb-4">
                    <div className="w-5 h-5 text-neon-green">{I.album}</div> {t.pages.play.myPlaylists}
                  </h3>

                  {/* Create new playlist */}
                  <div className="flex gap-2 mb-4">
                    <input
                      type="text"
                      value={newPlaylistName}
                      onChange={e => setNewPlaylistName(e.target.value)}
                      placeholder={t.pages.play.phPlaylistName}
                      className="flex-1 bg-black/40 border border-white/10 rounded-xl px-3 py-2 text-[10px] font-bold text-white placeholder-gray-700 focus:outline-none focus:border-neon-green/50 uppercase tracking-widest"
                      onKeyDown={e => { if (e.key === 'Enter') createPlaylist(newPlaylistName); }}
                    />
                    <button
                      onClick={() => createPlaylist(newPlaylistName)}
                      disabled={!newPlaylistName.trim()}
                      className="px-4 py-2 bg-neon-green/20 border border-neon-green/30 text-neon-green rounded-xl text-[9px] font-black uppercase tracking-widest hover:bg-neon-green hover:text-black transition-all disabled:opacity-30"
                    >
                      CREAR
                    </button>
                  </div>

                  {/* Playlist list */}
                  <div className="space-y-2 max-h-64 overflow-y-auto custom-scrollbar">
                    {playlists.length === 0 ? (
                      <p className="text-center text-[10px] text-gray-600 font-bold uppercase py-8">{t.pages.play.noPlaylists}</p>
                    ) : (
                      playlists.map(pl => (
                        <div key={pl.name} className="flex items-center justify-between bg-white/5 rounded-xl px-4 py-3 border border-white/5 group/pl">
                          <div className="flex items-center gap-3 min-w-0">
                            <div className="w-8 h-8 rounded-lg bg-neon-green/10 flex items-center justify-center text-neon-green shrink-0">
                              <div className="w-4 h-4">{I.music}</div>
                            </div>
                            <div className="min-w-0">
                              <div className="text-xs font-black text-white uppercase tracking-wider truncate">{pl.name}</div>
                              <div className="text-[8px] text-gray-600 font-bold uppercase">{pl.tracks.length} tracks</div>
                            </div>
                          </div>
                          <button
                            onClick={() => deletePlaylist(pl.name)}
                            className="p-2 text-gray-600 hover:text-red-500 opacity-0 group-hover/pl:opacity-100 transition-all"
                          >
                            <div className="w-4 h-4">{I.close}</div>
                          </button>
                        </div>
                      ))
                    )}
                  </div>
                </motion.div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* --- LEADERBOARD MODAL --- */}
          <AnimatePresence>
            {isLeaderboardOpen && (
              <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="absolute inset-0 z-[100] flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
                <motion.div initial={{ scale: 0.9, y: 20 }} animate={{ scale: 1, y: 0 }} exit={{ scale: 0.9, y: 20 }} className="w-full max-w-lg max-h-[80vh] overflow-y-auto custom-scrollbar bg-[#0a0a0a] border border-white/10 rounded-3xl p-6 shadow-2xl relative">
                  <button onClick={() => setIsLeaderboardOpen(false)} className="absolute top-4 right-4 text-gray-500 hover:text-white transition-colors">
                    <div className="w-5 h-5">{I.circleX}</div>
                  </button>
                  <h3 className="text-lg font-header font-black text-white italic uppercase flex items-center gap-2 mb-4">
                    <div className="w-5 h-5 text-neon-cyan">{I.trophy}</div> Leaderboard
                  </h3>
                   <p className="text-[8px] text-gray-600 font-bold uppercase tracking-widest mb-4">{selectedTrack?.name}</p>
                  {leaderboardData.length === 0 ? (
                    <div className="text-center py-8">
                      <div className="w-12 h-12 mx-auto mb-3 text-gray-700">{I.trophy}</div>
                      <p className="text-[10px] text-gray-600 font-bold uppercase tracking-widest">{t.pages.play.noScores}</p>
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {leaderboardData.map((entry, i) => (
                        <div key={i} className={`flex items-center justify-between px-4 py-3 rounded-xl border transition-all ${
                          i === 0 ? 'bg-neon-cyan/10 border-neon-cyan/30' : 'bg-white/5 border-white/5'
                        }`}>
                          <div className="flex items-center gap-3">
                            <div className={`w-7 h-7 rounded-lg flex items-center justify-center text-[9px] font-black ${
                              i === 0 ? 'bg-neon-cyan/20 text-neon-cyan' :
                              i === 1 ? 'bg-white/10 text-gray-300' :
                              i === 2 ? 'bg-neon-pink/10 text-neon-pink' :
                              'bg-white/5 text-gray-500'
                            }`}>
                              #{i + 1}
                            </div>
                            <div>
                              <div className="text-xs font-bold text-white truncate max-w-[200px]">{entry.user}</div>
                              <div className="text-[7px] text-gray-600 font-bold uppercase">{new Date(entry.date).toLocaleDateString()}</div>
                            </div>
                          </div>
                          <div className="text-lg font-header font-black text-white">{entry.score.toLocaleString()}</div>
                        </div>
                      ))}
                    </div>
                  )}
                </motion.div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* --- LAST MATCH DETAIL MODAL --- */}
          <AnimatePresence>
            {showLastMatchDetail && selectedTrack && getLastMatch(selectedTrack.id) && (
              <motion.div initial={{opacity:0}} animate={{opacity:1}} exit={{opacity:0}} onClick={() => setShowLastMatchDetail(null)}
                className="absolute inset-0 z-[100] flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm"
              >
                <motion.div initial={{scale:0.9,y:20}} animate={{scale:1,y:0}} exit={{scale:0.9,y:20}}
                  onClick={(e: React.MouseEvent) => e.stopPropagation()}
                  className="bg-[#0a0a1a] border border-white/10 rounded-2xl p-6 max-w-md w-full shadow-2xl"
                >
                  <div className="flex items-center justify-between mb-4">
                    <h3 className="text-sm uppercase tracking-widest font-black text-neon-purple">{t.pages.play.lastMatchDetails}</h3>
                    <button onClick={() => setShowLastMatchDetail(null)} className="w-7 h-7 flex items-center justify-center rounded-full bg-white/5 hover:bg-white/10 text-gray-400 transition-all">
                      <div className="w-3 h-3">{I.close}</div>
                    </button>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    {(() => {
                      const lm = getLastMatch(selectedTrack.id);
                      const modalIcons: Record<string, React.ReactNode> = { 'Puntuación': I.stats, 'Punt. Máxima': I.star, 'Max Combo': I.trophy, '{t.pages.play.accuracy}': I.target, 'Errores': I.circleX, 'KPS': I.zap, 'Vida Final': I.heart, 'Progreso': I.clock, 'Muertes': I.flame };
                      const modalIconColors: Record<string, string> = { 'Puntuación': 'text-neon-cyan', 'Punt. Máxima': 'text-yellow-400', 'Max Combo': 'text-yellow-500', '{t.pages.play.accuracy}': 'text-neon-cyan', 'Errores': 'text-red-400', 'KPS': 'text-neon-green', 'Vida Final': 'text-green-400', 'Progreso': 'text-neon-purple', 'Muertes': 'text-red-500' };
                      return [
                        { label: 'Puntuación', val: lm.score.toLocaleString(), cls: 'text-white' },
                        { label: 'Punt. Máxima', val: lm.maxPotentialScore?.toLocaleString() || '-', cls: 'text-yellow-400' },
                        { label: 'Max Combo', val: `${lm.maxCombo}x`, cls: 'text-white' },
                        { label: t.pages.play.accuracy, val: `${lm.accuracy}%`, cls: 'text-neon-cyan' },
                        { label: 'Errores', val: lm.mistakes, cls: 'text-neon-pink' },
                        { label: 'KPS', val: lm.kps, cls: 'text-neon-green' },
                        { label: 'Vida Final', val: `${lm.life}%`, cls: lm.life > 50 ? 'text-green-400' : 'text-red-400' },
                        { label: 'Arrows Scale', val: `${lm.notesHit || 0} / ${lm.totalNotes || 0}`, cls: 'text-neon-purple' },
                        { label: 'Muertes', val: lm.deaths || 0, cls: 'text-red-500' },
                      ].map(s => (
                        <div key={s.label} className="bg-black/30 rounded-xl p-3 text-center">
                          <div className="text-[7px] uppercase tracking-widest text-gray-500 font-black flex items-center justify-center gap-1">
                            <div className={`w-2 h-2 ${modalIconColors[s.label]}`}>{modalIcons[s.label]}</div>
                            {s.label}
                          </div>
                          <div className={`text-lg font-header font-black ${s.cls}`}>{s.val}</div>
                        </div>
                      ));
                    })()}
                  </div>
                  {getLastMatch(selectedTrack.id).hits && (
                    <div className="mt-3 bg-black/30 rounded-xl p-3">
                      <div className="text-[7px] uppercase tracking-widest text-gray-500 font-black mb-2">{t.pages.play.hitsByType}</div>
                      <div className="grid grid-cols-7 gap-1 text-center">
                        {(['perfect','great','good','meh','bad','veryBad','miss'] as const).map(k => {
                          const dColors: Record<string, string> = { perfect: 'text-neon-cyan', great: 'text-neon-purple', good: 'text-green-400', meh: 'text-yellow-400', bad: 'text-orange-400', veryBad: 'text-red-400', miss: 'text-red-600' };
                          const dIcons: Record<string, React.ReactNode> = { perfect: I.star, great: I.zap, good: I.heart, meh: I.target, bad: I.flame, veryBad: I.circleX, miss: I.about };
                          const dIconColors: Record<string, string> = { perfect: 'text-neon-cyan', great: 'text-neon-purple', good: 'text-green-400', meh: 'text-yellow-400', bad: 'text-orange-400', veryBad: 'text-red-400', miss: 'text-red-600' };
                          return (
                            <div key={k}>
                              <div className={`text-xs font-header font-black ${dColors[k]}`}>{getLastMatch(selectedTrack.id).hits[k]}</div>
                              <div className={`w-3 h-3 mx-auto ${dIconColors[k]}`}>{dIcons[k]}</div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}
                  <div className="text-[7px] text-gray-600 text-center mt-3">
                    {new Date(getLastMatch(selectedTrack.id).date).toLocaleString()}
                  </div>
                </motion.div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* --- INVENTARIO MODAL --- */}
          <AnimatePresence>
            {isInventarioOpen && (
              <div className="fixed inset-0 z-[100] flex items-center justify-center p-6 bg-black/80 backdrop-blur-md"
                onClick={() => setIsInventarioOpen(false)}
              >
                <motion.div initial={{ y: 50 }} animate={{ y: 0 }} exit={{ y: 50 }}
                  className="bg-black border border-white/10 rounded-[2rem] max-w-5xl w-full max-h-[88vh] overflow-y-auto custom-scrollbar shadow-2xl relative"
                  onClick={(e: React.MouseEvent) => e.stopPropagation()}
                >
                  <div className="shrink-0 p-6 pb-4 border-b border-white/5 sticky top-0 z-10 bg-black/95 backdrop-blur-md">
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <p className="text-[8px] font-black uppercase tracking-[0.3em] text-yellow-300">Inventario centralizado</p>
                        <h3 className="text-xl font-header font-black text-white italic uppercase flex items-center gap-3">
                          <div className="w-5 h-5 text-yellow-500">{I.backpack}</div> Inventario
                        </h3>
                      </div>
                      <div className="flex items-center gap-2">
                        <Link href="/inventory" onClick={() => setIsInventarioOpen(false)} className="inline-flex items-center gap-1.5 rounded-xl border border-yellow-300/35 bg-yellow-400/10 px-3 py-1.5 text-[8px] font-black uppercase tracking-widest text-yellow-200 transition hover:bg-yellow-300 hover:text-black">
                          <Icon name="external" size={11} /> Página completa
                        </Link>
                        <button onClick={() => setIsInventarioOpen(false)}
                          aria-label="Cerrar inventario"
                          className="w-8 h-8 flex items-center justify-center rounded-full bg-white/5 hover:bg-white/10 text-gray-400 hover:text-white transition-all">
                          <div className="w-4 h-4">{I.circleX}</div>
                        </button>
                      </div>
                    </div>
                  </div>
                  <div className="p-5">
                    {user ? (
                      <InventorySection
                        key={inventoryInitialCategory ?? 'all'}
                        userId={user.id}
                        isOwnProfile
                        editable
                        embedded
                        initialCategory={inventoryInitialCategory}
                        onEquipArrow={(assetKey) => {
                          setCurrentArrowSkin(assetKey);
                          setOwnedSkinKeys((keys) => (keys.includes(assetKey) ? keys : [...keys, assetKey]));
                          activeSetArrowSkin(assetKey);
                        }}
                      />
                    ) : (
                      <div className="space-y-3">
                        <div className="px-4 py-3 rounded-xl bg-red-500/10 border border-red-500/20 text-center">
                          <p className="text-[9px] text-red-400 font-black uppercase tracking-widest">{t.pages.play.guestSkinNote}</p>
                          <p className="text-[8px] text-gray-500 font-bold mt-1">{t.pages.play.guestSkinDesc}</p>
                        </div>
                        <div className="flex gap-3">
                          <Link href="/login" className="flex-1 px-5 py-3 bg-gradient-to-r from-neon-cyan/30 to-neon-blue/30 border border-neon-cyan/40 rounded-2xl text-[9px] font-black uppercase tracking-widest text-neon-cyan hover:from-neon-cyan/50 hover:to-neon-blue/50 transition-all text-center">{t.pages.play.loginBtn}</Link>
                          <Link href="/register" className="flex-1 px-5 py-3 bg-white/10 border border-white/20 rounded-2xl text-[9px] font-black uppercase tracking-widest text-white hover:bg-white/15 transition-all text-center">REGISTRARSE</Link>
                        </div>
                      </div>
                    )}
                  </div>
                </motion.div>
              </div>
            )}
          </AnimatePresence>

                          <MissionsModal
            open={isMissionsOpen && isRegisteredPlayer}
            onClose={() => setIsMissionsOpen(false)}
            onOpenInventory={(category) => { setIsMissionsOpen(false); setInventoryInitialCategory(category ?? null); setIsInventarioOpen(true); }}
            onOpenShop={() => { setIsMissionsOpen(false); setPhase('tienda'); }}
            onOpenLogin={() => { setIsMissionsOpen(false); navigateApp('/login', 'Iniciar sesión'); }}
            onOpenEvents={() => { setIsMissionsOpen(false); setPhase('eventos'); }}
          />
          <AchievementsModal
            open={isAchievementsOpen}
            onClose={() => setIsAchievementsOpen(false)}
            userId={user?.id ?? null}
          />

          <SeasonNewsModal open={isNewsOpen} onClose={closeSeasonNews} />

          {/* --- CHANGELOG MODAL --- */}
          <AnimatePresence>
            {isChangelogOpen && (
              <div className="fixed inset-0 z-[100] bg-black/60 backdrop-blur-sm flex items-center justify-center p-4"
                onClick={() => setIsChangelogOpen(false)}
              >
                <motion.div initial={{ scale: 0.9, y: 30, opacity: 0 }} animate={{ scale: 1, y: 0, opacity: 1 }} exit={{ scale: 0.9, y: 30, opacity: 0 }}
                  className="w-full max-w-lg max-h-[85vh] overflow-y-auto bg-gradient-to-b from-[#0f0f0f] to-black border border-white/10 rounded-3xl shadow-2xl"
                  onClick={(e: React.MouseEvent) => e.stopPropagation()}
                  style={{ scrollbarWidth: 'thin', scrollbarColor: '#ffffff22 transparent' }}
                >
                  {/* Header */}
                  <div className="sticky top-0 z-10 bg-[#0f0f0f]/90 backdrop-blur-md flex items-center justify-between px-6 py-4 border-b border-white/5">
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-orange-500/20 to-amber-500/10 border border-orange-500/20 flex items-center justify-center">
                        <div className="w-4 h-4 text-orange-400">{I.clock}</div>
                      </div>
                      <div>
                        <h3 className="text-sm font-header font-black text-white italic uppercase tracking-wider">{t.pages.play.changelogLog}</h3>
                        <p className="text-[7px] text-gray-600 font-bold uppercase tracking-widest">{t.pages.play.latestUpdates2}</p>
                      </div>
                    </div>
                    <button onClick={() => setIsChangelogOpen(false)}
                      className="w-7 h-7 flex items-center justify-center rounded-full bg-white/5 hover:bg-white/10 text-gray-500 hover:text-white transition-all">
                      <div className="w-3.5 h-3.5">{I.close}</div>
                    </button>
                  </div>

                  {/* Content */}
                  {(() => {
                    const sorted = [...CHANGELOG_DATA].sort((a,b) => new Date(b.date).getTime() - new Date(a.date).getTime());
                    const top3 = sorted.slice(0, 3);
                    const latest = top3[0];
                    if (!latest) return <div className="p-6 text-[9px] text-gray-500 text-center font-bold">{t.pages.play.noChanges}</div>;

                    return (
                      <div className="p-6 space-y-5">
                        {/* Featured - Latest */}
                        <div className="relative overflow-hidden rounded-2xl border border-orange-500/30 bg-gradient-to-br from-orange-500/[0.08] via-amber-500/[0.03] to-transparent">
                          {/* Glow accent */}
                          <div className="absolute -top-20 -right-20 w-40 h-40 rounded-full bg-orange-500/10 blur-[60px] pointer-events-none" />
                          <div className="relative p-5">
                            <div className="flex items-center gap-2 mb-3">
                              <span className="text-[7px] font-black uppercase tracking-[0.2em] text-orange-400 bg-orange-500/10 px-2 py-0.5 rounded-full border border-orange-500/20">{t.pages.play.mostRecent}</span>
                              <span className="text-[7px] text-gray-600 font-bold">{latest.date}</span>
                            </div>
                            <div className="flex items-start gap-4">
                              <div className="w-12 h-12 shrink-0 rounded-xl bg-gradient-to-br from-orange-500/20 to-amber-500/10 border border-orange-500/20 flex items-center justify-center text-lg">
                                {(() => { const pt = latest.types[0]; const tc = pt ? CHANGELOG_TAGS[pt] : null; return tc ? <div className="w-6 h-6" style={{color: tc.color.replace('text-', '')}}>{tc.icon}</div> : <div className="w-6 h-6 text-orange-400">{CHANGELOG_I.clock}</div>; })()}
                              </div>
                              <div className="min-w-0 flex-1">
                                <div className="flex items-center gap-2 mb-0.5">
                                  <span className="text-sm font-header font-black text-white">{latest.version}</span>
                                  <span className="text-[6px] text-gray-600 font-bold bg-white/5 px-1.5 py-0.5 rounded">{latest.code}</span>
                                </div>
                                <h4 className="text-white font-black text-xs uppercase tracking-wider mb-1">{latest.title}</h4>
                                <p className="text-[8px] text-gray-400 font-bold leading-relaxed">{latest.description}</p>
                                <div className="flex flex-wrap gap-1 mt-2">
                                  {latest.types.map(type => {
                                    const tCfg = CHANGELOG_TAGS[type];
                                    return tCfg ? (
                                      <span key={type} className={`flex items-center gap-1 px-1.5 py-0.5 rounded text-[6px] font-black uppercase tracking-widest ${tCfg.color} bg-white/5 border border-white/10`}>
                                        <div className="w-2 h-2">{tCfg.icon}</div>{tCfg.label}
                                      </span>
                                    ) : null;
                                  })}
                                </div>
                                <ul className="space-y-1 mt-3">
                                  {latest.details.slice(0, 5).map((d, j) => {
                                    const dtCfg = CHANGELOG_TAGS[d.type];
                                    return (
                                      <li key={j} className="text-[8px] text-gray-400 font-bold flex items-start gap-1.5">
                                        <span className={`shrink-0 w-2 h-2 mt-0.5 ${dtCfg?.color || 'text-orange-400'}`}>{dtCfg?.icon || <div className="w-2 h-2 rounded-full bg-orange-400/50" />}</span>
                                        {d.text}
                                      </li>
                                    );
                                  })}
                                </ul>
                                <Link href={`/changelog/${latest.id}`}
                                  className="inline-flex items-center gap-1.5 mt-3 px-3 py-1.5 bg-gradient-to-r from-orange-500/20 to-amber-500/10 border border-orange-500/30 rounded-xl text-[7px] font-black uppercase tracking-widest text-orange-300 hover:text-orange-200 hover:from-orange-500/30 transition-all"
                                ><div className="w-2.5 h-2.5">{CHANGELOG_I.eye}</div> {t.pages.play.exploreVersion} <div className="w-2.5 h-2.5">{I.arrowRight}</div></Link>
                              </div>
                            </div>
                          </div>
                        </div>

                        {/* Previous Updates */}
                        <div>
                          <div className="flex items-center gap-2 text-[8px] text-gray-500 uppercase font-black tracking-widest mb-3">
                            <div className="w-3 h-3">{I.clock}</div>
                            <span>{t.pages.play.olderUpdates}</span>
                          </div>
                          <div className="space-y-2">
                            {top3.slice(1).map((item) => {
                              const primaryType = item.types[0];
                              const tagCfg = primaryType ? CHANGELOG_TAGS[primaryType] : null;
                              return (
                                <Link key={item.id} href={`/changelog/${item.id}`}
                                  className="group block bg-white/5 hover:bg-white/[0.07] border border-white/5 hover:border-white/10 rounded-xl p-3 transition-all"
                                >
                                  <div className="flex items-start gap-3">
                                    <div className={`w-9 h-9 shrink-0 rounded-lg flex items-center justify-center ${tagCfg?.color || 'text-orange-400'} bg-white/5 border border-white/5`}>
                                      <div className="w-4 h-4">{tagCfg?.icon || CHANGELOG_I.clock}</div>
                                    </div>
                                    <div className="min-w-0 flex-1">
                                      <div className="flex items-center gap-2 mb-0.5">
                                        <span className={`text-[10px] font-black font-header ${tagCfg?.color || 'text-orange-400'}`}>{item.version}</span>
                                        <span className="text-[6px] text-gray-600 font-bold">{item.date}</span>
                                        <span className="text-[6px] text-gray-600 font-bold bg-white/5 px-1 py-0.5 rounded">{item.code}</span>
                                      </div>
                                      <h4 className="text-white font-black text-[9px] uppercase tracking-wider truncate group-hover:text-orange-200 transition-colors">{item.title}</h4>
                                      <div className="flex flex-wrap gap-1 mt-1">
                                        {item.types.slice(0, 3).map(type => {
                                          const tCfg = CHANGELOG_TAGS[type];
                                          return tCfg ? (
                                            <span key={type} className={`flex items-center gap-0.5 px-1 py-0.5 rounded text-[5px] font-black uppercase tracking-widest ${tCfg.color} bg-white/5`}>
                                              <div className="w-1.5 h-1.5">{tCfg.icon}</div>{tCfg.label}
                                            </span>
                                          ) : null;
                                        })}
                                      </div>
                                    </div>
                                    <div className="w-3 h-3 text-gray-600 group-hover:text-orange-400 transition-colors shrink-0 mt-1">{I.arrowRight}</div>
                                  </div>
                                </Link>
                              );
                            })}
                          </div>
                        </div>

                        {/* CTA to full changelog */}
                        <div className="grid gap-2 sm:grid-cols-2">
                          <Link href="/changelog"
                            className="block w-full text-center py-3 bg-white/5 border border-white/10 rounded-2xl text-[8px] font-black uppercase tracking-widest text-gray-400 hover:text-white hover:bg-white/10 hover:border-white/20 transition-all"
                          ><div className="flex items-center justify-center gap-2"><div className="w-3 h-3">{I.clock}</div> {t.pages.play.viewFullHistory} <div className="w-3 h-3">{I.arrowRight}</div></div></Link>
                          <button type="button" onClick={() => { setIsChangelogOpen(false); setIsNewsOpen(true); }}
                            className="block w-full text-center py-3 bg-orange-500/10 border border-orange-400/30 rounded-2xl text-[8px] font-black uppercase tracking-widest text-orange-200 hover:bg-orange-500/20 transition-all"
                          ><div className="flex items-center justify-center gap-2"><div className="w-3 h-3">{I.info}</div> {st('news')}</div></button>
                        </div>
                      </div>
                    );
                  })()}
                </motion.div>
              </div>
            )}
          </AnimatePresence>

          </div>
        </div>
      {tactileControls && phase === 'game' && activeGameState.isPlaying && !activeGameState.isPaused && !isLoading && (() => {
        const laneArrow = [3, 1, 2, 0].reduce<Record<number, string>>((acc, lane) => {
          acc[lane] = lane === 3 ? '←' : lane === 1 ? '↓' : lane === 2 ? '↑' : '→';
          return acc;
        }, {});
        const laneButton = (lane: number) => {
          const stagger = touchLayout === 'split' && (lane === 3 || lane === 0);
          return (
            <button
              key={lane}
              type="button"
              data-touch-lane={lane}
              aria-label={`Lane ${lane}`}
              onContextMenu={(e) => e.preventDefault()}
              onPointerDown={(e) => { e.preventDefault(); e.currentTarget.setPointerCapture?.(e.pointerId); activeHandleInput(lane); }}
              onPointerUp={(e) => { e.preventDefault(); activeHandleRelease(lane); }}
              onPointerCancel={(e) => { e.preventDefault(); activeHandleRelease(lane); }}
              onPointerLeave={(e) => { activeHandleRelease(lane); }}
              style={{
                width: touchSize,
                height: touchSize,
                minWidth: 44,
                minHeight: 44,
                marginBottom: stagger ? 24 : 0,
                borderColor: touchLaneColor(lane),
                boxShadow: `0 0 18px ${touchLaneColor(lane)}44`,
                touchAction: 'none',
              }}
              className="pointer-events-auto flex items-center justify-center rounded-2xl border-2 bg-black/60 text-white/90 backdrop-blur-md active:scale-95 active:bg-cyan-400/30 select-none touch-none"
            >
              <span className="text-2xl font-black leading-none">{laneArrow[lane]}</span>
            </button>
          );
        };
        return (
          <div
            data-touch-controls
            data-mobile-app={mobileApp ? 'true' : undefined}
            className="fixed inset-x-0 z-[150] pointer-events-none"
            style={{
              bottom: `calc(${touchBottom}px + env(safe-area-inset-bottom, 0px))`,
              paddingLeft: 'env(safe-area-inset-left, 0px)',
              paddingRight: 'env(safe-area-inset-right, 0px)',
            }}
          >
            {touchLayout === 'right' ? (
              <div className="flex items-end justify-end gap-2 px-3">{[3, 1, 2, 0].map(laneButton)}</div>
            ) : touchLayout === 'left' ? (
              <div className="flex items-end justify-start gap-2 px-3">{[3, 1, 2, 0].map(laneButton)}</div>
            ) : (
              <div className="flex items-end justify-between px-3">
                <div className="flex items-end gap-2">{[3, 1].map(laneButton)}</div>
                <div className="flex items-end gap-2">{[2, 0].map(laneButton)}</div>
              </div>
            )}
          </div>
        );
      })()}
      {phase === 'game' && debugMode.features.cheats && (
        <div className="fixed left-1/2 top-20 z-[220] flex max-w-[96vw] -translate-x-1/2 flex-wrap items-center justify-center gap-2 rounded-2xl border border-emerald-400/30 bg-black/80 px-3 py-2 backdrop-blur-xl">
          <span className="text-[8px] font-black uppercase tracking-widest text-emerald-300">DEBUG CHEATS</span>
          <button type="button" onClick={() => setDebugInvincible((value) => !value)} className={`rounded-lg border px-2.5 py-1 text-[8px] font-black uppercase tracking-widest ${debugInvincible ? 'border-emerald-400/60 bg-emerald-400/20 text-emerald-300' : 'border-white/15 bg-white/5 text-white/45'}`}>
            Vida ∞ {debugInvincible ? 'ON' : 'OFF'}
          </button>
          <button type="button" onClick={() => setDebugAllSkins((value) => !value)} className={`rounded-lg border px-2.5 py-1 text-[8px] font-black uppercase tracking-widest ${debugAllSkins ? 'border-amber-400/60 bg-amber-400/20 text-amber-300' : 'border-white/15 bg-white/5 text-white/45'}`}>
            Skins ∞ {debugAllSkins ? 'ON' : 'OFF'}
          </button>
          <button type="button" onClick={() => activeSetDebugScore((activeGameState.score || 0) + 100_000)} className="rounded-lg border border-cyan-400/40 bg-cyan-400/10 px-2.5 py-1 text-[8px] font-black uppercase tracking-widest text-cyan-300">
            Score +100k
          </button>
          <button type="button" onClick={() => activeSetDebugScore(0)} className="rounded-lg border border-white/15 bg-white/5 px-2.5 py-1 text-[8px] font-black uppercase tracking-widest text-white/45">
            Score 0
          </button>
          <select
            aria-label="Cambiar nivel"
            value={selectedTrack?.id ?? ''}
            onChange={(event) => {
              const track = TRACKS_DATA.find((item) => item.id === event.target.value);
              if (track) handleStartGame(track);
            }}
            className="max-w-[150px] rounded-lg border border-white/15 bg-black/60 px-2 py-1 text-[8px] font-black uppercase tracking-widest text-white"
          >
            {TRACKS_DATA.map((track) => <option key={track.id} value={track.id} className="bg-black">{track.name}</option>)}
          </select>
          <button type="button" onClick={handleDebugSkip} className="rounded-lg border border-amber-400/40 bg-amber-400/10 px-2.5 py-1 text-[8px] font-black uppercase tracking-widest text-amber-300">
            Skip nivel
          </button>
        </div>
      )}
      {phoneMode && showTouchSetup && (
        <div className="fixed inset-0 z-[240] flex items-center justify-center bg-black/88 p-3 backdrop-blur-md" role="dialog" aria-modal="true" aria-label="Configuración de controles táctiles">
          <div className="max-h-[94dvh] w-full max-w-2xl overflow-y-auto rounded-[2rem] border border-cyan-400/35 bg-[#080b12] p-5 shadow-2xl sm:p-6">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-[8px] font-black uppercase tracking-[0.3em] text-cyan-300">Modo teléfono · {mobilePlatform === 'ios' ? 'iOS' : mobilePlatform === 'android' ? 'Android' : 'Móvil'}</p>
                <h3 className="mt-1 font-header text-2xl font-black uppercase italic text-white">Configura tus controles</h3>
                <p className="mt-1 text-[10px] font-bold leading-relaxed text-white/45">Elige cómo quieres los botones táctiles. No hay teclas ni teclado en modo teléfono: jugarás siempre tocando estos botones.</p>
              </div>
              <button type="button" onClick={() => setShowTouchSetup(false)} className="grid h-8 w-8 shrink-0 place-items-center rounded-full border border-white/10 text-white/50 hover:bg-white/10 hover:text-white" aria-label="Cerrar">✕</button>
            </div>
            <div className="mt-4 grid gap-4 md:grid-cols-2">
              <div className="space-y-4">
                <div>
                  <div className="mb-2 text-[9px] font-black uppercase tracking-widest text-white/45">Tamaño del botón</div>
                  <div className="grid grid-cols-3 gap-2">
                    {[{ label: 'Pequeño', size: 52 }, { label: 'Mediano', size: 64 }, { label: 'Grande', size: 78 }].map((opt) => (
                      <button key={opt.size} type="button" onClick={() => setTouchSize(opt.size)} className={`rounded-xl border py-2.5 text-[8px] font-black uppercase tracking-widest ${touchSize === opt.size ? 'border-cyan-300/60 bg-cyan-400/15 text-cyan-100' : 'border-white/10 bg-white/5 text-white/45'}`}>
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>
                <div>
                  <div className="mb-2 text-[9px] font-black uppercase tracking-widest text-white/45">Posición</div>
                  <div className="grid grid-cols-3 gap-2">
                    {[{ id: 'split', label: 'Separados' }, { id: 'left', label: 'Izquierda' }, { id: 'right', label: 'Derecha' }].map((opt) => (
                      <button key={opt.id} type="button" onClick={() => setTouchLayout(opt.id as 'split' | 'left' | 'right')} className={`rounded-xl border py-2.5 text-[8px] font-black uppercase tracking-widest ${touchLayout === opt.id ? 'border-fuchsia-300/60 bg-fuchsia-400/15 text-fuchsia-100' : 'border-white/10 bg-white/5 text-white/45'}`}>
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>
                <div>
                  <div className="mb-2 flex items-center justify-between text-[9px] font-black uppercase tracking-widest text-white/45">
                    <span>Altura inferior</span><span className="text-cyan-200">{touchBottom}px</span>
                  </div>
                  <input type="range" min={8} max={96} value={touchBottom} onChange={(event) => setTouchBottom(Number(event.target.value))} className="w-full accent-cyan-300" aria-label="Altura inferior de controles" />
                </div>
              </div>
              <div className="rounded-2xl border border-white/10 bg-black/40 p-4">
                <div className="mb-2 text-[8px] font-black uppercase tracking-widest text-white/35">Vista previa</div>
                <div className="flex min-h-[150px] flex-col justify-end gap-2">
                  {touchLayout === 'split' ? (
                    <div className="flex items-end justify-between">
                      <div className="flex items-end gap-2">
                        {[3, 1].map((lane) => <span key={lane} className="grid place-items-center rounded-xl border-2 border-cyan-400/50 bg-black/60 font-black text-white" style={{ width: Math.min(touchSize, 52), height: Math.min(touchSize, 52) }}>{lane === 3 ? '←' : '↓'}</span>)}
                      </div>
                      <div className="flex items-end gap-2">
                        {[2, 0].map((lane) => <span key={lane} className="grid place-items-center rounded-xl border-2 border-fuchsia-400/50 bg-black/60 font-black text-white" style={{ width: Math.min(touchSize, 52), height: Math.min(touchSize, 52) }}>{lane === 2 ? '↑' : '→'}</span>)}
                      </div>
                    </div>
                  ) : (
                    <div className={`flex items-end gap-2 ${touchLayout === 'right' ? 'justify-end' : 'justify-start'}`}>
                      {[3, 1, 2, 0].map((lane) => <span key={lane} className="grid place-items-center rounded-xl border-2 border-cyan-400/50 bg-black/60 font-black text-white" style={{ width: Math.min(touchSize, 52), height: Math.min(touchSize, 52) }}>{lane === 3 ? '←' : lane === 1 ? '↓' : lane === 2 ? '↑' : '→'}</span>)}
                    </div>
                  )}
                </div>
                <p className="mt-3 text-[8px] font-bold leading-relaxed text-white/35">Los botones respetan el notch y la zona segura del teléfono (safe-area).</p>
              </div>
            </div>
            <div className="mt-5 flex flex-wrap justify-end gap-2">
              <button type="button" onClick={() => setShowTouchSetup(false)} className="rounded-xl border border-white/15 px-4 py-2.5 text-[9px] font-black uppercase tracking-widest text-white/55">Cancelar</button>
              <button type="button" onClick={() => { if (mobileApp) { try { setTactileControls(true); localStorage.setItem('display_tactile', 'true'); } catch { /* noop */ } } persistTouchSetup(); }} className="rounded-xl border border-cyan-300/45 bg-gradient-to-r from-cyan-400/25 via-fuchsia-500/25 to-amber-300/20 px-5 py-2.5 text-[9px] font-black uppercase tracking-widest text-white">
                Guardar y jugar
              </button>
            </div>
          </div>
        </div>
      )}

      <AnimatePresence>
        {playConfirm && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[310] flex items-center justify-center bg-black/85 p-4 backdrop-blur-md"
            role="dialog"
            aria-modal="true"
            aria-label={playConfirm.title}
            onClick={() => setPlayConfirm(null)}
          >
            <motion.div
              initial={{ scale: 0.92, y: 16 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.92, y: 16 }}
              className="w-full max-w-md rounded-[2rem] border border-white/10 bg-[#090b11] p-6 text-center shadow-2xl"
              onClick={(event: React.MouseEvent) => event.stopPropagation()}
            >
              <div className="mx-auto mb-4 grid h-14 w-14 place-items-center rounded-2xl border border-amber-300/35 bg-amber-400/10 text-amber-300">
                <div className="h-7 w-7">{I.about}</div>
              </div>
              <h3 className="font-header text-xl font-black uppercase italic text-white">{playConfirm.title}</h3>
              <p className="mt-2 text-[11px] font-bold leading-relaxed text-white/55">{playConfirm.message}</p>
              <div className="mt-5 flex flex-col gap-2 sm:flex-row">
                <button
                  type="button"
                  onClick={() => setPlayConfirm(null)}
                  className="flex-1 rounded-xl border border-white/15 bg-white/5 px-4 py-3 text-[9px] font-black uppercase tracking-widest text-white/70 transition hover:bg-white/10 hover:text-white"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const action = playConfirm.onConfirm;
                    setPlayConfirm(null);
                    action();
                  }}
                  className="flex-1 rounded-xl border border-amber-300/45 bg-amber-400/20 px-4 py-3 text-[9px] font-black uppercase tracking-widest text-amber-100 transition hover:bg-amber-400/35"
                >
                  {playConfirm.confirmLabel ?? 'Continuar'}
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {playtestExitConfirm && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[300] flex items-center justify-center bg-black/85 p-4 backdrop-blur-md"
            role="dialog"
            aria-modal="true"
            aria-label="Cambios sin guardar en el editor"
          >
            <motion.div
              initial={{ scale: 0.92, y: 16 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.92, y: 16 }}
              className="w-full max-w-md overflow-hidden rounded-[2rem] border border-amber-300/30 bg-[#090b11] p-6 text-center shadow-2xl"
            >
              <div className="mx-auto mb-4 grid h-14 w-14 place-items-center rounded-2xl border border-amber-300/35 bg-amber-400/10 text-amber-300">
                <div className="h-7 w-7">{I.about}</div>
              </div>
              <p className="text-[8px] font-black uppercase tracking-[0.3em] text-amber-300">Editor · Cambios sin guardar</p>
              <h3 className="mt-1 font-header text-xl font-black uppercase italic text-white">¿Salir de la prueba?</h3>
              <p className="mt-2 text-[11px] font-bold leading-relaxed text-white/55">
                Tienes cambios sin guardar en el editor. Si sales ahora se perderán.
                Vuelve al editor o guarda antes de salir.
              </p>
              <div className="mt-5 flex flex-col gap-2 sm:flex-row">
                <button
                  type="button"
                  onClick={() => setPlaytestExitConfirm(false)}
                  className="flex-1 rounded-xl border border-white/15 bg-white/5 px-4 py-3 text-[9px] font-black uppercase tracking-widest text-white/70 transition hover:bg-white/10 hover:text-white"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  onClick={exitPlaytestForGood}
                  className="flex-1 rounded-xl border border-red-400/45 bg-red-500/20 px-4 py-3 text-[9px] font-black uppercase tracking-widest text-red-200 transition hover:bg-red-500/35"
                >
                  Salir y descartar
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <AuthWarningModal isOpen={isAuthWarningOpen} onClose={() => setIsAuthWarningOpen(false)} />

      {launcherRuntime && presentationMode === 'web' && (
        <button
          type="button"
          onClick={() => applyPresentation('game')}
          className="fixed bottom-6 right-6 z-[150] flex items-center gap-2 rounded-2xl border border-neon-cyan/40 bg-black/85 px-5 py-3 text-[9px] font-black uppercase tracking-widest text-neon-cyan shadow-[0_0_30px_rgba(0,212,255,0.25)] backdrop-blur-xl transition hover:bg-neon-cyan hover:text-black"
        >
          Volver al juego <span className="opacity-50">[ESC]</span>
        </button>
      )}

      <AnimatePresence>
        {gameViewer && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[210] flex items-center justify-center bg-black/80 p-4 backdrop-blur-md"
          >
            <motion.div
              initial={{ y: 30, scale: 0.98 }}
              animate={{ y: 0, scale: 1 }}
              exit={{ y: 30, scale: 0.98 }}
              className="flex h-[88vh] w-[94vw] max-w-6xl flex-col overflow-hidden rounded-[1.75rem] border border-white/10 bg-[#07080d] shadow-2xl"
            >
              <div className="flex items-center justify-between gap-3 border-b border-white/10 px-4 py-3">
                <div className="min-w-0">
                  <p className="text-[8px] font-black uppercase tracking-[0.3em] text-neon-cyan">Visor MuzicMania</p>
                  <h3 className="truncate font-header text-sm font-black uppercase italic text-white">{gameViewer.title}</h3>
                </div>
                <div className="flex items-center gap-2">
                  <button type="button" onClick={closeGameViewer} className="rounded-xl border border-white/10 px-3 py-2 text-[8px] font-black uppercase tracking-widest text-white/55 hover:text-white">Cerrar</button>
                </div>
              </div>
              <iframe
                src={`${gameViewer.url}${gameViewer.url.includes('?') ? '&' : '?'}embed=1`}
                title={gameViewer.title}
                className="h-full w-full flex-1 border-0 bg-black"
                allow="clipboard-write; fullscreen"
              />
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {launcherMenuOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[220] flex items-center justify-center bg-black/80 p-6 backdrop-blur-md"
            onClick={() => setLauncherMenuOpen(false)}
          >
            <motion.div
              initial={{ y: 30, scale: 0.97 }}
              animate={{ y: 0, scale: 1 }}
              exit={{ y: 30, scale: 0.97 }}
              className="w-full max-w-md rounded-[2rem] border border-white/10 bg-[#080b12] p-7 shadow-2xl"
              onClick={(event: React.MouseEvent) => event.stopPropagation()}
            >
              <p className="text-[8px] font-black uppercase tracking-[0.3em] text-neon-cyan">Launcher</p>
              <h3 className="mt-1 font-header text-xl font-black uppercase italic text-white">¿Qué quieres hacer?</h3>
              <p className="mt-2 text-[10px] font-bold uppercase tracking-widest text-white/35">
                ESC pausa en partida; Shift+ESC abre este menú.
              </p>
              <div className="mt-5 grid gap-2">
                <button type="button" onClick={() => { setLauncherMenuOpen(false); applyPresentation('web'); }} className="rounded-xl border border-neon-cyan/35 bg-neon-cyan/10 px-4 py-3 text-left text-[10px] font-black uppercase tracking-widest text-neon-cyan hover:bg-neon-cyan hover:text-black">
                  Cambiar a Modo Web
                </button>
                <button type="button" onClick={() => {
                  setLauncherMenuOpen(false);
                  if (!sendLauncherAction('close')) {
                    window.location.assign(`${window.location.origin}/launcher/close`);
                  }
                }} className="rounded-xl border border-red-400/30 bg-red-400/10 px-4 py-3 text-left text-[10px] font-black uppercase tracking-widest text-red-300 hover:bg-red-400 hover:text-black">
                  Salir de MuzicMania
                </button>
                <button type="button" onClick={() => setLauncherMenuOpen(false)} className="rounded-xl border border-white/10 px-4 py-3 text-left text-[10px] font-black uppercase tracking-widest text-white/55 hover:text-white">
                  Cancelar
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {externalLinkUrl && (
          <div className="fixed inset-0 z-[200] flex items-center justify-center p-6 bg-black/80 backdrop-blur-md"
            onClick={() => setExternalLinkUrl(null)}
          >
            <motion.div initial={{ y: 50 }} animate={{ y: 0 }} exit={{ y: 50 }}
              className="bg-[#0a0a0a] border border-white/10 rounded-[2rem] max-w-sm w-full shadow-2xl relative p-8 text-center"
              onClick={(e: React.MouseEvent) => e.stopPropagation()}
            >
              <div className="w-14 h-14 mx-auto mb-4 rounded-2xl bg-yellow-500/10 border border-yellow-500/20 flex items-center justify-center">
                <svg className="w-7 h-7 text-yellow-500" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
                  <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><polyline points="15 3 21 3 21 9"/><line x1="10" y1="14" x2="21" y2="3"/>
                </svg>
              </div>
              <h3 className="text-lg font-header font-black text-white uppercase italic tracking-tight mb-2">{t.pages.play.externalLink}</h3>
              <p className="text-[10px] text-gray-400 font-bold mb-2">{t.pages.play.externalLinkDesc}</p>
              <p className="text-[9px] text-neon-cyan font-black truncate max-w-full mb-6 px-4 py-2 bg-white/5 rounded-xl border border-white/5">{externalLinkUrl}</p>
              <div className="flex gap-3">
                <button onClick={() => setExternalLinkUrl(null)}
                  className="flex-1 px-5 py-3 bg-white/10 border border-white/20 rounded-2xl text-[9px] font-black uppercase tracking-widest text-white hover:bg-white/15 transition-all"
                >CANCELAR</button>
                <button onClick={() => { openExternalUrl(externalLinkUrl); setExternalLinkUrl(null); }}
                  className="flex-1 px-5 py-3 bg-gradient-to-r from-neon-cyan to-neon-blue rounded-2xl text-[9px] font-black uppercase tracking-widest text-black hover:scale-105 transition-all"
                >CONTINUAR</button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      <MultiplayerGameChat roomId={multiplayerChatRoom} userId={user?.id ?? null} />

      {isAccountOpen && user && (
        <div className="fixed inset-0 z-[175] flex items-center justify-center bg-black/80 p-3 backdrop-blur-md md:p-5" role="dialog" aria-modal="true" aria-label="Configuración de cuenta" onClick={() => setIsAccountOpen(false)}>
          <div className="flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-[2rem] border border-white/10 bg-[#07070d] shadow-2xl" onClick={(event: React.MouseEvent) => event.stopPropagation()}>
            <div className="flex shrink-0 items-center justify-between border-b border-white/10 px-5 py-4">
              <div className="flex items-center gap-3">
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl border border-cyan-300/35 bg-cyan-400/10 text-cyan-200">
                  <svg viewBox="0 0 24 24" width={18} height={18} fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="12" cy="8" r="4" /><path d="M4 21a8 8 0 0 1 16 0" /></svg>
                </span>
                <div>
                  <p className="text-[8px] font-black uppercase tracking-[0.3em] text-neon-cyan">Cuenta</p>
                  <h3 className="font-header text-xl font-black uppercase italic tracking-tight text-white">Configuración de la cuenta</h3>
                </div>
              </div>
              <button type="button" onClick={() => setIsAccountOpen(false)} aria-label="Cerrar configuración de cuenta" className="grid h-9 w-9 place-items-center rounded-full border border-white/10 bg-white/5 text-white/55 hover:text-white">
                <div className="w-3.5 h-3.5">{I.close}</div>
              </button>
            </div>
            <div className="overflow-y-auto p-4 custom-scrollbar md:p-5">
              <SettingsDashboard supabase={supabase as never} site="muzicmania" siteName="MuzicMania" embedded dataRequestEndpoint="/api/account/data-request" />
            </div>
          </div>
        </div>
      )}

      {isPassOpen && isRegisteredPlayer && (
        <div className="fixed inset-0 z-[175] flex items-center justify-center bg-black/80 p-3 backdrop-blur-md md:p-5" role="dialog" aria-modal="true" aria-label="Pase de temporada" onClick={() => { setIsPassOpen(false); setPassFocusLevel(null); }}>
          <div className="flex max-h-[92vh] w-full max-w-6xl flex-col overflow-hidden rounded-[2rem] border border-white/10 bg-[#07070d] shadow-2xl" onClick={(event: React.MouseEvent) => event.stopPropagation()}>
            <div className="flex shrink-0 items-center justify-between border-b border-white/10 px-5 py-4">
              <div className="flex items-center gap-3">
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl border border-cyan-300/35 bg-cyan-400/10 text-cyan-200">
                  <svg viewBox="0 0 24 24" width={18} height={18} fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M8 4h8v5a4 4 0 0 1-8 0V4Z" /><path d="M8 6H5v2a3 3 0 0 0 3 3M16 6h3v2a3 3 0 0 1-3 3M12 13v4M8 20h8M10 17h4" /></svg>
                </span>
                <div>
                  <p className="text-[8px] font-black uppercase tracking-[0.3em] text-cyan-300">Temporada</p>
                  <h3 className="font-header text-xl font-black uppercase italic tracking-tight text-white">Pase de temporada</h3>
                </div>
              </div>
              <button type="button" onClick={() => { setIsPassOpen(false); setPassFocusLevel(null); }} aria-label="Cerrar pase de temporada" className="grid h-9 w-9 place-items-center rounded-full border border-white/10 bg-white/5 text-white/55 hover:text-white">
                <div className="w-3.5 h-3.5">{I.close}</div>
              </button>
            </div>
            <div className="overflow-y-auto p-4 custom-scrollbar md:p-5">
              <SeasonPassClient
                focusLevel={passFocusLevel}
                onOpenPremium={() => { setIsPassOpen(false); setPassFocusLevel(null); setIsPremiumOpen(true); }}
                onOpenEvents={() => { setIsPassOpen(false); setPassFocusLevel(null); setPhase('eventos'); }}
                onPlayEvent={() => { const key = seasonCtx.data?.season?.eventKey; if (key) { setIsPassOpen(false); setPassFocusLevel(null); startSeasonEventLevel(key); } }}
              />
            </div>
          </div>
        </div>
      )}

      {isPremiumOpen && (
        <div className="fixed inset-0 z-[175] flex items-center justify-center bg-black/80 p-3 backdrop-blur-md md:p-5" role="dialog" aria-modal="true" aria-label="Premium" onClick={() => setIsPremiumOpen(false)}>
          <div className="flex h-[90vh] w-full max-w-6xl flex-col overflow-hidden rounded-[2rem] border border-white/10 bg-[#07070d] shadow-2xl" onClick={(event: React.MouseEvent) => event.stopPropagation()}>
            <div className="flex shrink-0 items-center justify-between border-b border-white/10 px-5 py-4">
              <div className="flex items-center gap-3">
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl border border-amber-300/35 bg-amber-400/10 text-amber-200">
                  <svg viewBox="0 0 24 24" width={18} height={18} fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m12 3 2.8 5.8 6.4.9-4.6 4.5 1.1 6.3L12 17.5 6.3 20.5l1.1-6.3L2.8 9.7l6.4-.9L12 3Z" /></svg>
                </span>
                <div>
                  <p className="text-[8px] font-black uppercase tracking-[0.3em] text-amber-300">MuzicMania Premium</p>
                  <h3 className="font-header text-xl font-black uppercase italic tracking-tight text-white">Premium</h3>
                </div>
              </div>
              <button type="button" onClick={() => setIsPremiumOpen(false)} aria-label="Cerrar premium" className="grid h-9 w-9 place-items-center rounded-full border border-white/10 bg-white/5 text-white/55 hover:text-white">
                <div className="w-3.5 h-3.5">{I.close}</div>
              </button>
            </div>
            <iframe src="/premium?embed=1" title="MuzicMania Premium" className="h-full w-full flex-1 border-0 bg-black" allow="clipboard-write; fullscreen" />
          </div>
        </div>
      )}
      <AnimatePresence>
        {completedEvent && (
          <div
            className="fixed inset-0 z-[240] flex items-center justify-center bg-black/85 p-4 backdrop-blur-md"
            role="dialog"
            aria-modal="true"
            aria-label="Evento completado"
            onClick={() => setCompletedEvent(null)}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.9, y: 24 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.92, y: 20 }}
              className="relative w-full max-w-lg overflow-hidden rounded-[2rem] border border-amber-300/35 bg-gradient-to-br from-[#151006] via-[#0b0812] to-[#05050c] shadow-[0_30px_90px_-30px_rgba(251,191,36,0.65)]"
              onClick={(event: React.MouseEvent) => event.stopPropagation()}
            >
              <div className="pointer-events-none absolute inset-0 opacity-70" style={{ background: 'radial-gradient(circle at 50% 0%, rgba(251,191,36,0.28), transparent 52%), radial-gradient(circle at 90% 90%, rgba(34,211,238,0.18), transparent 50%)' }} />
              <button
                type="button"
                aria-label="Cerrar"
                onClick={() => setCompletedEvent(null)}
                className="absolute right-4 top-4 z-10 grid h-8 w-8 place-items-center rounded-full border border-white/15 bg-black/50 text-white/60 hover:text-white"
              >
                <span className="h-3 w-3">{I.close}</span>
              </button>
              <div className="relative p-6 sm:p-8">
                <div className="mx-auto grid h-16 w-16 place-items-center rounded-2xl border border-amber-300/50 bg-amber-300/15 text-amber-200 shadow-[0_0_40px_-10px_rgba(251,191,36,0.8)]">
                  <span className="h-8 w-8">{I.trophy}</span>
                </div>
                <p className="mt-4 text-center text-[9px] font-black uppercase tracking-[0.35em] text-amber-300">{tx('Evento completado', 'Event completed')}</p>
                <h3 className="mt-2 text-center font-header text-3xl font-black uppercase italic tracking-tight text-white">
                  {tx('¡Felicidades por completar el evento!', 'Congratulations on completing the event!')}
                </h3>
                <p className="mt-2 text-center text-[11px] font-bold uppercase tracking-widest text-white/55">
                  {completedEvent.title} · {completedEvent.songTitle}
                </p>
                <div className="mt-4 flex flex-wrap items-center justify-center gap-2 text-[9px] font-black uppercase tracking-widest text-white/60">
                  <span className="rounded-full border border-white/10 bg-black/35 px-3 py-1.5">
                    {tx('Puntuación', 'Score')}: {completedEvent.score.toLocaleString('es-VE')}
                  </span>
                  <span className="rounded-full border border-white/10 bg-black/35 px-3 py-1.5">
                    {tx('Precisión', 'Accuracy')}: {completedEvent.accuracy.toFixed(1)}%
                  </span>
                </div>
                <div className="mt-5 grid grid-cols-3 gap-2">
                  <div className="rounded-2xl border border-amber-300/25 bg-amber-300/10 p-3 text-center">
                    <p className="text-[7px] font-black uppercase tracking-widest text-amber-200/70">XP</p>
                    <p className="mt-1 font-header text-xl font-black text-amber-100">+{completedEvent.xp}</p>
                  </div>
                  <div className="rounded-2xl border border-cyan-300/25 bg-cyan-400/10 p-3 text-center">
                    <p className="text-[7px] font-black uppercase tracking-widest text-cyan-200/70">Beatz</p>
                    <p className="mt-1 inline-flex items-center gap-1 font-header text-xl font-black text-cyan-100"><BeatzIcon size={16} /> +{completedEvent.beatz}</p>
                  </div>
                  <div className="rounded-2xl border border-fuchsia-300/25 bg-fuchsia-400/10 p-3 text-center">
                    <p className="text-[7px] font-black uppercase tracking-widest text-fuchsia-200/70">{tx('Monedas', 'Coins')}</p>
                    <p className="mt-1 font-header text-xl font-black text-fuchsia-100">+{completedEvent.coins}</p>
                  </div>
                </div>
                {completedEvent.items.length > 0 && (
                  <div className="mt-4 rounded-2xl border border-white/10 bg-black/35 p-3">
                    <p className="text-[8px] font-black uppercase tracking-widest text-white/40">{tx('Recompensas desbloqueadas', 'Unlocked rewards')}</p>
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {completedEvent.items.map((item, index) => (
                        <span key={`${item.name}-${index}`} className="inline-flex items-center gap-1.5 rounded-full border border-emerald-300/30 bg-emerald-400/10 px-2.5 py-1 text-[8px] font-black uppercase tracking-widest text-emerald-100">
                          <span className="h-2 w-2 rounded-full bg-emerald-300" /> {item.name}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
                <div className="mt-4 rounded-2xl border border-cyan-300/25 bg-gradient-to-r from-cyan-400/10 via-transparent to-fuchsia-400/10 p-3.5">
                  <p className="flex items-center gap-2 text-[9px] font-black uppercase tracking-widest text-cyan-200">
                    <span className="h-3.5 w-3.5">{I.music}</span> {tx('Desbloqueado en la Librería', 'Unlocked in Library')}
                  </p>
                  <p className="mt-1 text-[10px] font-bold leading-relaxed text-white/55">
                    {tx('La canción del evento ya está disponible para escucharla y jugarla desde tu Librería.', 'The event song is now available to listen and play from your Library.')}
                  </p>
                </div>
                <div className="mt-5 flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => { setCompletedEvent(null); navigateApp('/library', 'Librería'); }}
                    className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl border border-cyan-300/45 bg-cyan-400/15 px-4 py-3 text-[9px] font-black uppercase tracking-widest text-cyan-100 transition hover:bg-cyan-400/25"
                  >
                    <span className="h-3.5 w-3.5">{I.music}</span> {tx('Ir a la Librería', 'Go to Library')}
                  </button>
                  <button
                    type="button"
                    onClick={() => setCompletedEvent(null)}
                    className="inline-flex flex-1 items-center justify-center rounded-xl border border-white/15 bg-white/5 px-4 py-3 text-[9px] font-black uppercase tracking-widest text-white/70 transition hover:text-white"
                  >
                    {tx('Continuar', 'Continue')}
                  </button>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
      <PlayPublicProfileModal
        open={profileModal.open}
        loading={profileModal.loading}
        profile={profileModal.profile}
        fallbackName={profileModal.fallbackName}
        onClose={() => setProfileModal({ open: false, loading: false, profile: null, fallbackName: '' })}
        onOpenFull={openFullTrackProfile}
      />
      <AnimatePresence>
        {stageLoader && <StageLoadingOverlay key={stageLoader.id} info={stageLoader} />}
      </AnimatePresence>
      </div>

      {/* Acceso rápido a pantalla completa fuera del gameplay (sin header/footer) */}
      {!isFullscreen && !launcherRuntime && !mobileApp && (
        <button
          type="button"
          onClick={toggleFullscreen}
          data-play-fullscreen-quick="1"
          aria-label="Activar pantalla completa"
          title="Pantalla completa (modo juego sin header/footer)"
          className="fixed bottom-5 right-5 z-[90] inline-flex items-center gap-2 rounded-full border border-white/20 bg-black/80 px-4 py-2.5 text-[9px] font-black uppercase tracking-widest text-white shadow-[0_0_25px_rgba(0,212,255,0.25)] backdrop-blur-md transition hover:border-neon-cyan/60 hover:bg-neon-cyan/15"
        >
          <span className="h-3.5 w-3.5">{I.maximize}</span>
          Pantalla completa
        </button>
      )}
    </MainLayout>
  );
}

export default function PlayPage() {
  usePageTitle('PLAY');
  return (
    <React.Suspense fallback={<div className="min-h-screen bg-black" />}>
      <PlayPageContent />
    </React.Suspense>
  );
}

