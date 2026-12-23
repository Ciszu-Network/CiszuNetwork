/**
 * Utilidades compartidas de salas multijugador de MuzicMania.
 *
 * Las salas se limpian en cada lectura/mutación para que nunca queden salas
 * vacías, abandonadas o con jugadores zombis. La función SQL hace el trabajo
 * atómico en la base de datos (migración 20261220000001).
 */

type Admin = any;

export async function cleanupStaleRooms(admin: Admin): Promise<void> {
  try {
    const { error } = await admin.schema('muzicmania').rpc('cleanup_stale_multiplayer_rooms');
    if (!error) return;
  } catch {
    // cae al barrido mínimo de respaldo
  }
  try {
    const stale = new Date(Date.now() - 30 * 60_000).toISOString();
    await admin
      .schema('muzicmania')
      .from('multiplayer_rooms')
      .delete()
      .in('status', ['waiting', 'playing'])
      .lt('updated_at', stale);
  } catch {
    // la limpieza nunca debe tumbar la petición principal
  }
}

/** Actualiza el último pulso del jugador (y con ello el updated_at de la sala). */
export async function pingRoomMember(admin: Admin, roomId: string, userId: string): Promise<void> {
  try {
    const now = new Date().toISOString();
    const { error } = await admin
      .schema('muzicmania')
      .from('multiplayer_room_players')
      .update({ last_seen: now })
      .eq('room_id', roomId)
      .eq('user_id', userId);
    if (!error) {
      await admin
        .schema('muzicmania')
        .from('multiplayer_rooms')
        .update({ updated_at: now })
        .eq('id', roomId);
    }
  } catch {
    // best-effort: el timeout de limpieza actúa igualmente
  }
}

export async function touchRoom(admin: Admin, roomId: string): Promise<void> {
  try {
    await admin
      .schema('muzicmania')
      .from('multiplayer_rooms')
      .update({ updated_at: new Date().toISOString() })
      .eq('id', roomId);
  } catch {
    // noop
  }
}
