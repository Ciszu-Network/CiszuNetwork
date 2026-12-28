'use client';

import React from 'react';
import MainLayout from '@/components/templates/MainLayout';
import QuickDocks from '@/components/molecules/QuickDocks';
import { usePageTitle } from '@/lib/usePageTitle';
import EventsClient from '@/components/season/EventsClient';

export default function EventsPage() {
  usePageTitle('EVENTS');
  return (
    <MainLayout>
      <main className="relative mx-auto w-full max-w-6xl px-4 py-10">
        <EventsClient />
        <QuickDocks />
      </main>
    </MainLayout>
  );
}
