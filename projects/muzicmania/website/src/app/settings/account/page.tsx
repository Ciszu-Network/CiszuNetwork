import { redirect } from 'next/navigation';

export default function LegacySettingsAccountRedirect() {
  redirect('/settings?tab=security');
}
