import { redirect } from 'next/navigation';

export default function LegacyProfileBillingRedirect() {
  redirect('/settings?tab=billing');
}
