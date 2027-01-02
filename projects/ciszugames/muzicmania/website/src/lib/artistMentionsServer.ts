import 'server-only';

type Admin = any;

/** Crea/actualiza la mención de artista y notifica al artista para que acepte o rechace. */
export async function syncArtistMention(admin: Admin, input: {
  levelId: string;
  levelTitle?: string | null;
  artistUserId?: string | null;
  publisherUserId: string;
  resend?: boolean;
}): Promise<void> {
  const artistUserId = input.artistUserId;
  if (!artistUserId || artistUserId === input.publisherUserId) return;
  try {
    const { data: existing } = await admin.schema('muzicmania').from('artist_mentions')
      .select('id,status').eq('level_id', input.levelId).eq('artist_user_id', artistUserId).maybeSingle();
    if (existing?.status === 'accepted') return;
    if (existing) {
      if (existing.status === 'pending' && !input.resend) return;
      await admin.schema('muzicmania').from('artist_mentions').update({
        status: 'pending',
        publisher_user_id: input.publisherUserId,
        created_at: new Date().toISOString(),
        responded_at: null,
      }).eq('id', existing.id);
    } else {
      await admin.schema('muzicmania').from('artist_mentions').insert({
        level_id: input.levelId,
        artist_user_id: artistUserId,
        publisher_user_id: input.publisherUserId,
        status: 'pending',
      });
    }
    await admin.schema('muzicmania').from('notifications').insert({
      user_id: artistUserId,
      kind: 'social',
      title: input.resend ? 'Mención de artista reenviada' : 'Mención de artista',
      body: `Te mencionaron como artista en el nivel «${String(input.levelTitle ?? 'Sin título')}». Acepta o rechaza el crédito desde tu perfil; si lo ignoras, se pierde en 7 días.`,
      href: '/profile',
      metadata: { level_id: input.levelId, mention: 'artist', action: input.resend ? 'resend' : 'request' },
    });
  } catch { /* nunca bloquear el guardado del nivel */ }
}
