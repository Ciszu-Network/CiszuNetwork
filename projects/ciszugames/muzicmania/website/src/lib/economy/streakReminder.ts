import { dayLabel } from '@/lib/plural';

// Cliente admin tipado estructuralmente (evita acoplar la lib al cliente Supabase).
type AdminLike = any;

export interface StreakStatusShape {
  current_days?: number;
  state?: string;
  last_played_date?: string | null;
  freeze_until?: string | null;
  today?: string;
  at_risk?: boolean;
  [key: string]: unknown;
}

/**
 * Crea una notificación (una por día) cuando la racha está a punto de perderse
 * y la cuenta tiene activado el recordatorio de racha.
 */
export async function maybeNotifyStreakReminder(admin: AdminLike, userId: string, streak: StreakStatusShape | null | undefined) {
  if (!streak || !streak.at_risk) return false;
  const days = Number(streak.current_days ?? 0);
  if (days <= 0) return false;
  const today = String(streak.today || new Date().toISOString().slice(0, 10));

  try {
    const { data: prefs } = await admin
      .schema('public')
      .from('notification_preferences')
      .select('streak_reminders_enabled, site_notifications_enabled')
      .eq('user_id', userId)
      .maybeSingle();
    if (prefs && (prefs.streak_reminders_enabled === false || prefs.site_notifications_enabled === false)) {
      return false;
    }

    const { data: existing } = await admin
      .schema('muzicmania')
      .from('notifications')
      .select('id')
      .eq('user_id', userId)
      .eq('kind', 'system')
      .contains('metadata', { streak_reminder_date: today })
      .limit(1);
    if (Array.isArray(existing) && existing.length > 0) return false;

    const frozen = streak.state === 'frozen';
    const title = frozen ? 'Tu racha está congelada' : 'Tu racha está a punto de perderse';
    const body = frozen
      ? `Tu racha de ${dayLabel(days)} está congelada y expira pronto. Reactívala o juega antes de que se pierda.`
      : `Aún estás a tiempo: juega hoy para mantener tu racha de ${dayLabel(days)} y su multiplicador x2.`;

    const { error } = await admin.schema('muzicmania').from('notifications').insert({
      user_id: userId,
      kind: 'system',
      title,
      body,
      href: '/missions',
      metadata: { streak_reminder_date: today, streak_days: days, streak_state: streak.state ?? null },
    });
    return !error;
  } catch {
    return false;
  }
}
