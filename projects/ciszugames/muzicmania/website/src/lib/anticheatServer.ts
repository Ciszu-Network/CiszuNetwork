import {
  MUZICMANIA_PROFILE,
  buildMuzicmaniaSignals,
  evaluate,
  accountWarningEmail,
  sendBrandedEmail,
  sendSms,
  type MuzicScoreSample,
} from '@ciszunetwork/utils';
import { adminClient } from '@/app/api/auth/2fa/_lib';

/**
 * Ciszu Anti-Cheat — evaluación y persistencia server-side para MuzicMania.
 *
 * Se invoca desde `/api/scores/submit` (siempre que se guarda una partida) y
 * desde `/api/anticheat/signals` (compatibilidad). El cliente no decide si se
 * evalúa: el servidor reconstruye el histórico y aplica las señales.
 */
export interface AnticheatEntry {
  trackId: string;
  score: number;
  accuracy: number;
  maxCombo: number;
  difficulty?: string | null;
  durationSeconds?: number;
  createdAtMs?: number;
}

export async function ingestMuzicmaniaAnticheat(input: {
  userId: string;
  email?: string | null;
  entry: AnticheatEntry;
  history?: MuzicScoreSample[];
}): Promise<{ signals: number; escalated: boolean; level: string }> {
  const dbc = adminClient() as any;
  const userId = input.userId;
  let history = input.history;
  if (!history) {
    const { data: rows } = await dbc
      .schema('muzicmania')
      .from('scores')
      .select('track_id, score, accuracy, max_combo, difficulty, created_at')
      .eq('user_id', userId)
      .order('created_at', { ascending: false })
      .limit(10);
    history = ((rows ?? []) as Array<Record<string, unknown>>)
      .map((r) => ({
        trackId: String(r.track_id ?? ''),
        score: Number(r.score ?? 0),
        accuracy: Number(r.accuracy ?? 0),
        maxCombo: Number(r.max_combo ?? 0),
        difficulty: (r.difficulty as string | null) ?? null,
        createdAtMs: Date.parse(String(r.created_at ?? '')) || Date.now(),
      }))
      .reverse();
  }

  const signals = buildMuzicmaniaSignals(
    { ...input.entry, difficulty: input.entry.difficulty ?? null, createdAtMs: input.entry.createdAtMs ?? Date.now() },
    history,
  );
  if (signals.length === 0) {
    return { signals: 0, escalated: false, level: 'clean' };
  }

  const { data: currentRaw } = await dbc
    .schema('anticheat')
    .from('scores')
    .select('score, updated_at')
    .eq('game', MUZICMANIA_PROFILE.game)
    .eq('user_id', userId)
    .maybeSingle();
  const current = (currentRaw ?? null) as { score?: number; updated_at?: string } | null;
  const evalResult = evaluate({
    profile: MUZICMANIA_PROFILE,
    currentScore: Number(current?.score ?? 0),
    lastUpdatedMs: Date.parse(String(current?.updated_at ?? '')) || Date.now(),
    signals,
  });

  await dbc.schema('anticheat').from('signals').insert(
    signals.map((s) => ({
      game: MUZICMANIA_PROFILE.game,
      user_id: userId,
      rule: s.rule,
      weight: s.weight,
      details: s.details ?? {},
    })),
  );
  await dbc.schema('anticheat').from('scores').upsert(
    {
      game: MUZICMANIA_PROFILE.game,
      user_id: userId,
      score: evalResult.score,
      level: evalResult.level,
      updated_at: new Date().toISOString(),
    },
    { onConflict: 'game,user_id' },
  );

  if (!evalResult.escalate) {
    return { signals: signals.length, escalated: false, level: evalResult.level };
  }

  const { data: prevRaw } = await dbc
    .schema('anticheat')
    .from('sanctions')
    .select('type')
    .eq('user_id', userId)
    .eq('game', MUZICMANIA_PROFILE.game);
  const count = ((prevRaw ?? []) as Array<{ type?: string }>).length;
  const type = count === 0 ? 'warn' : count === 1 ? 'mute' : count === 2 ? 'ban' : 'delete';

  const { data: createdRaw } = await dbc
    .schema('anticheat')
    .from('sanctions')
    .insert({
      game: MUZICMANIA_PROFILE.game,
      user_id: userId,
      type,
      reason: 'Actividad anómala detectada por Ciszu Anti-Cheat.',
      issued_by: 'muzicmania_anticheat',
    })
    .select('id')
    .single();
  const created = (createdRaw ?? null) as { id?: string } | null;

  if (type === 'ban' || type === 'delete') {
    const { data: strikesRaw } = await dbc
      .schema('anticheat')
      .from('strikes')
      .select('idx')
      .eq('user_id', userId)
      .gte('expires_at', new Date().toISOString());
    const active = ((strikesRaw ?? []) as unknown[]).length;
    const idx = Math.min(3, active + 1);
    await dbc.schema('anticheat').from('strikes').insert({
      user_id: userId,
      game: MUZICMANIA_PROFILE.game,
      idx,
      reason: 'Zona roja del anticheat.',
      expires_at: new Date(Date.now() + 2 * 365 * 86_400_000).toISOString(),
    });
    if (idx >= 3) {
      await dbc.schema('anticheat').from('sanctions').insert({
        game: MUZICMANIA_PROFILE.game,
        user_id: userId,
        type: 'delete',
        reason: 'Tercer strike activo (2 años): eliminación por sistema.',
        issued_by: 'muzicmania_anticheat',
      });
    }
  }

  await dbc.schema('public').from('account_status_items').upsert(
    {
      user_id: userId,
      website: 'muzicmania',
      key: created?.id ? `anticheat-${created.id}` : 'anticheat-sanction',
      status: 'pending',
      level: type === 'warn' ? 'warning' : 'sanction',
      title: 'Sanción activa de Ciszu Anti-Cheat',
      detail:
        'Se detectó actividad anómala en tu cuenta. Puedes apelar esta sanción desde Soporte → Apelación de sanción.',
      updated_at: new Date().toISOString(),
    },
    { onConflict: 'user_id,website,key' },
  );

  try {
    const to = input.email || '';
    if (to) {
      const mail = accountWarningEmail({
        siteKey: 'muzicmania',
        title: 'Aviso de Ciszu Anti-Cheat',
        intro:
          'Se detectó actividad anómala (puntuaciones o patrones fuera de lo normal) en tu cuenta del juego. ' +
          'Esta es una notificación automática de seguridad del ecosistema Ciszu Network.',
        securityNote:
          'Puedes apelar esta decisión desde tu cuenta → Soporte → Apelación de sanciones. Si no fuiste tú, revisa la seguridad de tu cuenta.',
        recipient: { email: to },
      });
      void sendBrandedEmail({ to, subject: mail.subject, html: mail.html, text: mail.text });
    }
  } catch {
    /* el aviso nunca debe romper la ingesta */
  }

  try {
    const { data: prefs } = await dbc
      .schema('public')
      .from('notification_preferences')
      .select('sms_enabled')
      .eq('user_id', userId)
      .maybeSingle();
    if ((prefs as { sms_enabled?: boolean } | null)?.sms_enabled === true) {
      const authAdmin = adminClient() as unknown as {
        auth: { admin: { getUserById(id: string): Promise<{ data: { user: { user_metadata?: Record<string, unknown> } | null } }> } };
      };
      const authUser = await authAdmin.auth.admin.getUserById(userId);
      const phone = authUser.data.user?.user_metadata?.phone;
      if (typeof phone === 'string' && phone.startsWith('+')) {
        void sendSms({
          to: phone,
          text: 'Ciszu Anti-Cheat: actividad anomala detectada en tu cuenta de MuzicMania. Revisa tu correo y apela desde Soporte si crees que es un error.',
        });
      }
    }
  } catch {
    /* el SMS nunca debe romper la ingesta */
  }

  return { signals: signals.length, escalated: true, level: evalResult.level };
}
