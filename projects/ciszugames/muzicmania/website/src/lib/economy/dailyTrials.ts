/**
 * Rotación diaria de tickets de prueba de Twangies.
 *
 * Cada día UTC la tienda elige 1 artículo aleatorio por tipo (flecha/partículas)
 * y entrega a cada usuario 1 ticket de prueba para ese artículo concreto. La
 * notificación diaria se crea una sola vez por usuario y día.
 */
export async function grantDailyTrialForUser(admin: any, userId: string | null | undefined): Promise<void> {
  if (!userId) return;
  try {
    await admin.schema('muzicmania').rpc('grant_daily_trial_for_user', {
      p_user_id: userId,
      p_day: null,
    });
  } catch {
    /* la rotación es opcional: no debe romper la tienda ni las notificaciones */
  }
}
