'use client';

import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Icon, useToast } from '@ciszu/ui';
import { supabase } from '@/config/supabase';

export type ReportTargetType = 'user' | 'profile' | 'level' | 'album' | 'artist' | 'publisher';

interface ReasonOption { id: string; label: string; description: string; icon: string; color: string }

const ACCOUNT_REASONS: ReasonOption[] = [
  { id: 'spam', label: 'Spam', description: 'Contenido repetitivo o publicidad no deseada.', icon: 'warning', color: '#f59e0b' },
  { id: 'harassment', label: 'Acoso', description: 'Hostigamiento o amenazas contra una persona.', icon: 'flag', color: '#fb7185' },
  { id: 'hate', label: 'Odio', description: 'Discriminación o discurso de odio.', icon: 'shield', color: '#ef4444' },
  { id: 'impersonation', label: 'Suplantación', description: 'Se hace pasar por otra persona o cuenta.', icon: 'user', color: '#a78bfa' },
  { id: 'scam', label: 'Estafa', description: 'Intentos de fraude, phishing o engaño.', icon: 'lock', color: '#f97316' },
  { id: 'other', label: 'Otro', description: 'Otro motivo que no encaja en la lista.', icon: 'info', color: '#94a3b8' },
];

const CONTENT_REASONS: ReasonOption[] = [
  { id: 'copyright', label: 'Copyright', description: 'Uso no autorizado de música, imagen o marca registrada.', icon: 'shield', color: '#f43f5e' },
  { id: 'stolen_content', label: 'Contenido robado', description: 'Copiado o publicado sin permiso de su creador.', icon: 'copy', color: '#a855f7' },
  { id: 'nudity', label: 'Contenido sexual', description: 'Desnudos o contenido sexual no permitido.', icon: 'eye', color: '#ec4899' },
  { id: 'hate', label: 'Odio', description: 'Símbolos, textos o imágenes de odio.', icon: 'flag', color: '#ef4444' },
  { id: 'spam', label: 'Spam', description: 'Publicación engañosa o repetitiva.', icon: 'warning', color: '#f59e0b' },
  { id: 'other', label: 'Otro', description: 'Otro motivo para revisar este contenido.', icon: 'info', color: '#94a3b8' },
];

export default function ReportModal({
  open,
  onClose,
  target,
  targetType,
  targetLabel,
  targetRef,
}: {
  open: boolean;
  onClose: () => void;
  target: string;
  targetType: ReportTargetType;
  targetLabel?: string;
  targetRef?: string;
}) {
  const { toast } = useToast();
  const [mounted, setMounted] = useState(false);
  const [reason, setReason] = useState('copyright');
  const [explanation, setExplanation] = useState('');
  const [evidence, setEvidence] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const isContent = targetType === 'level' || targetType === 'album';
  const reasons = isContent ? CONTENT_REASONS : ACCOUNT_REASONS;

  useEffect(() => { setMounted(true); }, []);
  useEffect(() => {
    if (!open) return;
    setReason(isContent ? 'copyright' : 'spam');
    setExplanation('');
    setEvidence('');
    setError('');
    const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, isContent, onClose]);

  if (!open || !mounted) return null;

  const submit = async () => {
    if (explanation.trim().length < 10) { setError('Explica el motivo con al menos 10 caracteres.'); return; }
    setBusy(true);
    setError('');
    try {
      const { data } = await supabase.auth.getSession();
      const token = data.session?.access_token;
      if (!token) { setError('Inicia sesión para enviar una denuncia.'); return; }
      const response = await fetch('/api/reports', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({
          target,
          target_type: targetType,
          target_ref: targetRef || targetLabel || target,
          reason,
          explanation: explanation.trim(),
          evidence_url: evidence.trim() || null,
        }),
      });
      const body = await response.json().catch(() => ({})) as { error?: string; message?: string; issue?: string };
      if (!response.ok) {
        const map: Record<string, string> = {
          duplicate_report: 'Ya denunciaste esto por el mismo motivo hoy.',
          rate_limited: 'Demasiadas denuncias. Inténtalo más tarde.',
          report_rate_limited: 'Límite diario de denuncias alcanzado.',
          invalid_body: 'Revisa los datos: la explicación debe tener al menos 10 caracteres.',
          self_report: 'No puedes denunciarte a ti mismo.',
        };
        throw new Error(map[body.error ?? ''] || body.message || body.issue || body.error || 'No se pudo enviar la denuncia.');
      }
      toast('Denuncia enviada. El equipo de moderación la revisará.', 'success');
      onClose();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'No se pudo enviar la denuncia.');
    } finally {
      setBusy(false);
    }
  };

  const content = (
    <div
      className="fixed inset-0 z-[290] flex items-center justify-center bg-black/85 p-3 backdrop-blur-md sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-label="Denunciar contenido"
      onClick={(event) => { if (event.target === event.currentTarget) onClose(); }}
    >
      <div className="flex max-h-[92vh] w-full max-w-lg flex-col overflow-hidden rounded-[2rem] border border-rose-400/30 bg-[#080b12] shadow-2xl" onClick={(event) => event.stopPropagation()}>
        <div className="flex items-start justify-between gap-3 border-b border-white/10 p-5">
          <div className="flex items-center gap-3">
            <span className="grid h-11 w-11 place-items-center rounded-2xl border border-rose-400/35 bg-rose-500/10 text-rose-300"><Icon name="flag" size={19} /></span>
            <div>
              <p className="text-[8px] font-black uppercase tracking-[0.3em] text-rose-300">Moderación y denuncias</p>
              <h3 className="font-header text-xl font-black uppercase italic tracking-tight text-white">Denunciar {targetType === 'level' ? 'nivel' : targetType === 'album' ? 'álbum' : targetType === 'artist' ? 'artista' : targetType === 'publisher' ? 'publicador' : 'cuenta'}</h3>
              {targetLabel && <p className="mt-0.5 max-w-[20rem] truncate text-[8px] font-bold uppercase tracking-widest text-white/35">{targetLabel}</p>}
            </div>
          </div>
          <button type="button" onClick={onClose} aria-label="Cerrar denuncia" className="grid h-8 w-8 place-items-center rounded-full border border-white/10 bg-white/5 text-white/55 hover:text-white"><Icon name="close" size={13} /></button>
        </div>

        <div className="min-h-0 flex-1 space-y-3 overflow-y-auto p-5 custom-scrollbar">
          <div>
            <p className="mb-1.5 text-[8px] font-black uppercase tracking-widest text-white/45">Categoría de la denuncia</p>
            <div className="grid gap-1.5 sm:grid-cols-2">
              {reasons.map((option) => {
                const active = reason === option.id;
                return (
                  <button
                    key={option.id}
                    type="button"
                    onClick={() => setReason(option.id)}
                    className={`flex items-start gap-2 rounded-xl border p-2.5 text-left transition ${active ? 'bg-white/[0.06]' : 'border-white/10 bg-white/[0.02] hover:border-white/25'}`}
                    style={active ? { borderColor: `${option.color}99`, boxShadow: `0 0 18px -10px ${option.color}` } : undefined}
                  >
                    <span className="mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-lg border" style={{ color: option.color, borderColor: `${option.color}44`, backgroundColor: `${option.color}14` }}><Icon name={option.icon} size={12} /></span>
                    <span className="min-w-0">
                      <span className="block text-[9px] font-black uppercase tracking-wider text-white/80">{option.label}</span>
                      <span className="mt-0.5 block text-[7px] font-bold leading-snug text-white/35">{option.description}</span>
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
          <label className="block">
            <span className="mb-1 block text-[8px] font-black uppercase tracking-widest text-white/45">Explicación * (mínimo 10 caracteres)</span>
            <textarea
              value={explanation}
              onChange={(event) => setExplanation(event.target.value)}
              rows={4}
              maxLength={4000}
              placeholder={reason === 'copyright' ? 'Describe la obra protegida, el titular y dónde aparece el uso no autorizado…' : 'Describe con detalle lo sucedido…'}
              className="w-full resize-none rounded-xl border border-white/10 bg-black/40 px-3 py-2.5 text-[11px] leading-relaxed text-white outline-none placeholder:text-white/20 focus:border-rose-300/50"
            />
          </label>
          <label className="block">
            <span className="mb-1 block text-[8px] font-black uppercase tracking-widest text-white/45">URL de evidencia (opcional)</span>
            <input
              value={evidence}
              onChange={(event) => setEvidence(event.target.value)}
              placeholder="https://…"
              className="w-full rounded-xl border border-white/10 bg-black/40 px-3 py-2 text-[10px] font-bold text-white outline-none placeholder:text-white/20 focus:border-rose-300/50"
            />
          </label>
          {error && <p className="rounded-xl border border-rose-400/30 bg-rose-500/10 px-3 py-2 text-[9px] font-bold text-rose-200">{error}</p>}
          <p className="text-[7px] font-bold uppercase leading-relaxed tracking-widest text-white/25">
            Las denuncias falsas o abusivas pueden sancionarse. Las denuncias de copyright se revisan manualmente por el equipo.
          </p>
        </div>
        <div className="flex shrink-0 items-center justify-end gap-2 border-t border-white/10 bg-black/30 p-4">
          <button type="button" onClick={onClose} className="rounded-xl border border-white/10 px-4 py-2.5 text-[8px] font-black uppercase tracking-widest text-white/55 hover:text-white">Cancelar</button>
          <button type="button" disabled={busy || explanation.trim().length < 10} onClick={() => void submit()} className="inline-flex items-center gap-1.5 rounded-xl border border-rose-400/45 bg-rose-500/15 px-4 py-2.5 text-[8px] font-black uppercase tracking-widest text-rose-100 transition hover:bg-rose-500/25 disabled:opacity-40">
            <Icon name="flag" size={11} /> {busy ? 'Enviando…' : 'Enviar denuncia'}
          </button>
        </div>
      </div>
    </div>
  );
  return createPortal(content, document.body);
}
