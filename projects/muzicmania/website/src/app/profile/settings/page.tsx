import { redirect } from 'next/navigation';

export default function LegacyProfileSettingsRedirect() {
  redirect('/settings?tab=profile');
}
