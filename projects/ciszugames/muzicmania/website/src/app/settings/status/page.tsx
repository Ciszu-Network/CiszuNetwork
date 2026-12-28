import { redirect } from 'next/navigation';

export default function LegacySettingsStatusRedirect() {
  redirect('/settings?tab=status');
}
