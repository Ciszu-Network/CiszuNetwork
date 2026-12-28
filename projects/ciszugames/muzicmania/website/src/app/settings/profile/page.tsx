import { redirect } from 'next/navigation';

export default function LegacySettingsProfileRedirect() {
  redirect('/settings?tab=profile');
}
