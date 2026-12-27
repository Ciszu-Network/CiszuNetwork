'use client';

import React from 'react';
import MainLayout from '@/components/templates/MainLayout';
import { SettingsDashboard } from '@ciszu/ui';
import { supabase } from '@/config/supabase';
import { useT } from '@/hooks/useT';
import { usePageTitle } from '@/lib/usePageTitle';
import SettingsHeader from '@/components/layout/SettingsHeader';
import MuzicmaniaProfilePanel from '@/components/settings/MuzicmaniaProfilePanel';
import MuzicmaniaPrivacyPanel from '@/components/settings/MuzicmaniaPrivacyPanel';
import MuzicmaniaDevicesPanel from '@/components/settings/MuzicmaniaDevicesPanel';
import MuzicmaniaStatusPanel from '@/components/settings/MuzicmaniaStatusPanel';
import MuzicmaniaBillingPanel from '@/components/settings/MuzicmaniaBillingPanel';

export default function SettingsPage() {
  const t = useT();
  usePageTitle('SETTINGS');

  return (
    <MainLayout>
      <div className="relative px-4 pt-10 sm:px-6">
        <SettingsDashboard
          supabase={supabase as never}
          site="muzicmania"
          siteName="MuzicMania"
          title="SETTINGS"
          subtitle={t.pages.profileSettings.configDesc}
          dataRequestEndpoint="/api/account/data-request"
          fallbackActions={<SettingsHeader />}
          profileSlot={<MuzicmaniaProfilePanel />}
          privacySlot={<MuzicmaniaPrivacyPanel />}
          devicesSlot={<MuzicmaniaDevicesPanel />}
          statusSlot={<MuzicmaniaStatusPanel />}
          billingSlot={<MuzicmaniaBillingPanel />}
        />
      </div>
    </MainLayout>
  );
}
