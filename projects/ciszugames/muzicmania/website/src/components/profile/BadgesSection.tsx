'use client';

import React from 'react';
import AchievementsPanel from './AchievementsPanel';

export default function BadgesSection({ userId, isOwnProfile }: { userId: string; isOwnProfile: boolean }) {
  return <AchievementsPanel userId={userId} isOwnProfile={isOwnProfile} compact />;
}
