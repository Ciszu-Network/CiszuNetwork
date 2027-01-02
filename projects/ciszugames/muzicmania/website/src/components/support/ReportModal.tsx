'use client';

import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { Icon, IconSelect, useToast } from '@ciszu/ui';
import { createReport } from '@/lib/supportApi';
import { FormField, inputClass } from './SupportField';

const REASONS = [
  { value: 'spam', label: 'Spam o publicidad' },
  { value: 'harassment', label: 'Acoso o intimidacion' },
  { value: 'hate', label: 'Odio o discriminacion' },
  { value: 'nudity', label: 'Contenido sexual o desnudos' },
  { value: 'impersonation', label: 'Suplantacion de identidad' },
  { value: 'cheating', label: 'Trampas o hackeo' },
  { value: 'scam', label: 'Estafa o fraude' },
  { value: 'copyright', label: 'Copyright' },
  { value: 'stolen_content', label: 'Contenido robado' },
  { value: 'other', label: 'Otro motivo' },
];

export default function ReportModal({
  open,
  onClose,
  defaultTarget = '',
  onSubmitted,
}: {
  open: boolean;
  onClose: () => void;
  defaultTarget?: string;
  onSubmitted?: () => void;
}) {
  const { toast } = useToast();
  const [target, setTarget] = useState(defaultTarget);
  const [reason, setReason] = useState('harassment');
  const [explanation, setExplanation] = useState('');
  const [evidence, setEvidence] = useState('');
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (open) setTarget(defaultTarget.replace(/^@/, ''));
  }, [open, defaultTarget]);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (busy) return;
    if (!confirm) {
      toast('Debes confirmar que la denuncia es real antes de enviarla.', 'error');
      return;
    }
    setBusy(true);
    try {
      const result = await createReport({
        target: target.replace(/^@/, '').trim(),
        target_type: 'user',
        reason,
        explanation,
        evidence_url: evidence.trim() || null,
      });
      toast(result.strike
        ? 'Denuncia enviada. El volumen de denuncias activo un strike temporal automatico.'
        : 'Denuncia enviada. Notificamos al usuario denunciado y al equipo de moderacion.', 'success');
      setExplanation('');
      setEvidence('');
      setConfirm(false);
      onSubmitted?.();
      onClose();
    } catch (error) {
      const code = (error as { code?: string }).code;
      const message = code === 'duplicate_report'
        ? 'Ya denunciaste a este usuario hoy. Espera 24 horas para volver a hacerlo.'
        : code === 'report_rate_limited'
          ? 'Limite de denuncias alcanzado (10 en 24 h).'
          : code === 'target_not_found'
            ? 'No encontramos ese usuario. Revisa el @username.'
            : code === 'self_report'
              ? 'No puedes denunciarte a ti mismo.'
              : error instanceof Error ? error.message : 'No se pudo enviar la denuncia.';
      toast(message, 'error');
    } finally {
      setBusy(false);
    }
  };

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[230] flex items-center justify-center bg-black/80 p-4 backdrop-blur-md" onClick={onClose}>
      <motion.div
        initial={{ opacity: 0, y: 24, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: 24 }}
        className="max-h-[92vh] w-full max-w-xl overflow-y-auto rounded-[2.5rem] border border-neon-pink/20 bg-[#08080f] p-6 shadow-[0_0_80px_-20px_rgba(255,0,128,0.55)] custom-scrollbar md:p-8"
        onClick={(event: React.MouseEvent) => event.stopPropagation()}
      >
        <div className="mb-6 flex items-start justify-between gap-4">
          <div>
            <p className="text-[9px] font-black uppercase tracking-[0.35em] text-neon-pink">Moderacion</p>
            <h2 className="mt-1 text-2xl font-header font-black uppercase italic tracking-tight text-white md:text-3xl">Denunciar usuario</h2>
            <p className="mt-2 text-[10px] font-bold uppercase tracking-widest text-gray-500">La denuncia es privada. El denunciado recibe un aviso sin tu identidad publica.</p>
          </div>
          <button type="button" onClick={onClose} className="rounded-full border border-white/10 bg-white/5 p-2 text-white/50 hover:text-white" aria-label="Cerrar">
            <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2}><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
          </button>
        </div>

        <form onSubmit={submit} className="space-y-5">
          <FormField
            label="Usuario denunciado"
            required
            hint="Escribe su @username exacto. Si vienes desde un perfil, ya viene rellenado."
          >
            <input required className={inputClass} value={target} onChange={(e) => setTarget(e.target.value.replace(/^@/, ''))} placeholder="usuario" maxLength={80} />
          </FormField>

          <FormField
            label="Motivo"
            required
            hint="Elige la categoria que mejor describe la conducta. No mezcles varios motivos en una sola denuncia."
          >
            <IconSelect
              value={reason}
              options={REASONS.map((item) => ({
                value: item.value,
                label: item.label,
                icon: <Icon name={item.value === 'copyright' ? 'shield' : item.value === 'stolen_content' ? 'copy' : item.value === 'cheating' ? 'target' : item.value === 'nudity' ? 'eye' : item.value === 'spam' ? 'warning' : 'flag'} size={12} />,
              }))}
              onChange={setReason}
              ariaLabel="Motivo de la denuncia"
              portal
              className="block w-full"
              buttonClassName="!w-full !rounded-2xl !border-white/10 !bg-black/60 !px-5 !py-3.5 !text-sm !font-bold !normal-case !tracking-normal !text-white"
            />
          </FormField>

          <FormField
            label="Que ocurrio"
            required
            hint="Minimo 10 caracteres. Incluye fechas, contexto y que esperabas que pasara. Sin pruebas reales la denuncia puede descartarse."
          >
            <textarea
              required
              minLength={10}
              maxLength={4000}
              rows={5}
              className={`${inputClass} resize-none`}
              value={explanation}
              onChange={(e) => setExplanation(e.target.value)}
              placeholder="Explica el comportamiento, cuando ocurrio y en que pagina o partida..."
            />
          </FormField>

          <FormField
            label="Enlace de prueba"
            hint="Opcional. URL publica a una captura, replay, review o mensaje. No subas datos personales."
          >
            <input type="url" className={inputClass} value={evidence} onChange={(e) => setEvidence(e.target.value)} placeholder="https://..." maxLength={500} />
          </FormField>

          <label className="flex cursor-pointer items-start gap-3 rounded-2xl border border-white/10 bg-white/5 p-4">
            <input type="checkbox" checked={confirm} onChange={(e) => setConfirm(e.target.checked)} className="mt-0.5 h-4 w-4 accent-neon-pink" required />
            <span className="text-[10px] font-bold leading-relaxed text-white/70">
              Confirmo que esta denuncia es real y que no la envio para acosar o saturar la moderacion. Entiendo que las denuncias falsas pueden tener consecuencias.
            </span>
          </label>

          <div className="flex flex-col gap-3 sm:flex-row">
            <button type="button" onClick={onClose} className="flex-1 rounded-xl border border-white/10 bg-white/5 px-5 py-3 text-[10px] font-black uppercase tracking-widest text-white/60 hover:text-white">
              Cancelar
            </button>
            <button type="submit" disabled={busy} className="flex-1 rounded-xl bg-gradient-to-r from-neon-pink to-neon-purple px-5 py-3 text-[10px] font-black uppercase tracking-widest text-white disabled:opacity-50">
              {busy ? 'Enviando...' : 'Enviar denuncia'}
            </button>
          </div>
        </form>
      </motion.div>
    </div>
  );
}
