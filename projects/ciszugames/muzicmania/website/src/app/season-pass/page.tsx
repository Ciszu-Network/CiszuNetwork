'use client';

import React from 'react';
import MainLayout from '@/components/templates/MainLayout';
import QuickDocks from '@/components/molecules/QuickDocks';
import { usePageTitle } from '@/lib/usePageTitle';
import SeasonPassClient from '@/components/season/SeasonPassClient';

export default function SeasonPassPage() {
  usePageTitle('SEASON PASS');
  return (
    <MainLayout>
      <main className="relative mx-auto w-full max-w-6xl px-4 py-10">
        <SeasonPassClient />
        <QuickDocks />
      </main>
    </MainLayout>
  );
}
