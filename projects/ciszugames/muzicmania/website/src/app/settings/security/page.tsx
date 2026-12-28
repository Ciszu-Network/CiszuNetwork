import { redirect } from 'next/navigation';

export default function LegacySettingsSecurityRedirect() {
  redirect('/settings?tab=devices');
}
