'use client';

import { Icon, Modal } from '@ciszu/ui';
import { INVITE_URL } from '@/lib/i18n';
import { useClientI18n } from '@/hooks/useClientI18n';
import InviteLink from './InviteLink';

const PERMISSION_LABELS: Record<string, string> = {
  ManageChannels: 'permManageChannels',
  ManageRoles: 'permManageRoles',
  ManageGuild: 'permManageGuild',
  ManageMessages: 'permManageMessages',
  KickMembers: 'permKick',
  BanMembers: 'permBan',
};

export interface RequiresPermissionsModalProps {
  open: boolean;
  guildId: string;
  /** Nombre del permiso de Discord (p. ej. `ManageChannels`). */
  permission?: string | null;
  onClose: () => void;
}

/**
 * Modal reutilizable de "Requiere permisos": se muestra SOLO cuando una
 * acción del bot falla por falta de permisos (código `missing_permissions`
 * o Discord 50013/403). Ofrece re-invitar al bot con permisos.
 */
export default function RequiresPermissionsModal({
  open,
  guildId,
  permission,
  onClose,
}: RequiresPermissionsModalProps) {
  const { dict } = useClientI18n();
  const t = dict.guildPage;
  const key = permission ? PERMISSION_LABELS[permission] : null;
  const label = key ? (t[key as keyof typeof t] as string) : permission ?? t.permsTitle;
  const title = t.permsTitle;
  const description = t.permMissing.replace('{perm}', label);
  const inviteHref = `${INVITE_URL}&guild_id=${guildId}`;

  return (
    <Modal open={open} onOpenChange={(next) => { if (!next) onClose(); }} title={title} description={description}>
      <div className="space-y-4">
        <div className="flex items-start gap-3 rounded-xl border border-amber-400/30 bg-amber-400/10 p-3 text-xs text-amber-100">
          <Icon name="shield" size={16} className="mt-0.5 shrink-0 text-amber-300" />
          <div className="space-y-1">
            <p className="font-black uppercase tracking-widest text-amber-300">{label}</p>
            <p className="leading-relaxed text-amber-100/80">{t.statsCreateError}</p>
          </div>
        </div>
        <div className="flex flex-col gap-2 sm:flex-row">
          <InviteLink
            href={inviteHref}
            target="_blank"
            rel="noreferrer"
            className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-neon-blue via-[#6600ff] to-neon-pink px-4 py-2.5 text-[10px] font-black uppercase tracking-widest text-white transition hover:brightness-110"
          >
            <Icon name="refresh" size={13} /> {t.permReinvite}
          </InviteLink>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex flex-1 items-center justify-center rounded-xl border border-white/15 px-4 py-2.5 text-[10px] font-black uppercase tracking-widest text-white/70 transition hover:border-white/30 hover:text-white"
          >
            OK
          </button>
        </div>
      </div>
    </Modal>
  );
}
