'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Icon, shareContent, useToast } from '@ciszu/ui';

export interface ShareTarget {
  url: string;
  title: string;
  text: string;
}

/**
 * Modal reutilizable de compartir: copiar enlace, QR, abrir enlace y volver a
 * lanzar la hoja de compartir del sistema. Al abrirse también dispara el
 * compartir nativo del sistema de forma independiente.
 */
export default function ShareModal({
  target,
  onClose,
  autoSystemShare = true,
}: {
  target: ShareTarget | null;
  onClose: () => void;
  autoSystemShare?: boolean;
}) {
  const { toast } = useToast();
  const [mounted, setMounted] = useState(false);
  const [copied, setCopied] = useState(false);
  const [qrSvg, setQrSvg] = useState('');
  const [qrError, setQrError] = useState(false);
  const [sharing, setSharing] = useState(false);

  useEffect(() => { setMounted(true); }, []);
  useEffect(() => {
    if (!target) return;
    setCopied(false);
    setQrSvg('');
    setQrError(false);
    const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [target, onClose]);

  useEffect(() => {
    if (!target) return;
    let alive = true;
    setQrSvg('');
    setQrError(false);
    fetch(`/api/share/qr?text=${encodeURIComponent(target.url)}&size=260`, { cache: 'force-cache' })
      .then((response) => (response.ok ? response.json() : null))
      .then((body: { svg?: string } | null) => {
        if (!alive) return;
        if (body?.svg) setQrSvg(body.svg);
        else setQrError(true);
      })
      .catch(() => { if (alive) setQrError(true); });
    return () => { alive = false; };
  }, [target]);

  useEffect(() => {
    if (!target || !autoSystemShare) return;
    // La acción de compartir del sistema se abre aparte, sin esperar al modal.
    void shareContent({ title: target.title, text: target.text, url: target.url }).then((result) => {
      if (result === 'copied') toast('Enlace copiado al portapapeles.', 'success');
    }).catch(() => undefined);
  }, [target, autoSystemShare, toast]);

  const copy = useCallback(async () => {
    if (!target) return;
    try {
      await navigator.clipboard.writeText(target.url);
      setCopied(true);
      toast('Enlace copiado.', 'success');
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      toast('No se pudo copiar el enlace. Selecciónalo manualmente.', 'error');
    }
  }, [target, toast]);

  const systemShare = useCallback(async () => {
    if (!target || sharing) return;
    setSharing(true);
    try {
      const result = await shareContent({ title: target.title, text: target.text, url: target.url });
      if (result === 'copied') toast('Enlace copiado al portapapeles.', 'success');
      else if (result === 'failed') toast('No se pudo abrir el compartir del sistema.', 'error');
    } finally {
      setSharing(false);
    }
  }, [sharing, target, toast]);

  if (!target || !mounted) return null;

  const content = (
    <div
      className="fixed inset-0 z-[300] flex items-center justify-center bg-black/85 p-4 backdrop-blur-md"
      role="dialog"
      aria-modal="true"
      aria-label={`Compartir ${target.title}`}
      onClick={(event) => { if (event.target === event.currentTarget) onClose(); }}
    >
      <div className="w-full max-w-md overflow-hidden rounded-[2rem] border border-cyan-300/25 bg-[#080b13] shadow-2xl" onClick={(event) => event.stopPropagation()}>
        <div className="flex items-start justify-between gap-3 border-b border-white/10 p-5">
          <div className="min-w-0">
            <p className="inline-flex items-center gap-1.5 text-[8px] font-black uppercase tracking-[0.3em] text-cyan-300"><Icon name="share" size={11} /> Compartir</p>
            <h3 className="mt-1 truncate font-header text-xl font-black uppercase italic tracking-tight text-white">{target.title}</h3>
            <p className="mt-0.5 line-clamp-2 text-[9px] font-bold uppercase tracking-widest text-white/35">{target.text}</p>
          </div>
          <button type="button" onClick={onClose} aria-label="Cerrar compartir" className="grid h-9 w-9 shrink-0 place-items-center rounded-full border border-white/10 bg-white/5 text-white/55 hover:text-white">
            <Icon name="close" size={13} />
          </button>
        </div>
        <div className="space-y-3 p-5">
          <div className="flex flex-col items-center gap-2 rounded-2xl border border-white/10 bg-white/[0.03] p-4">
            {qrSvg ? (
              <img src={`data:image/svg+xml;utf8,${encodeURIComponent(qrSvg)}`} alt="Código QR para compartir" className="h-44 w-44 rounded-2xl border border-white/10 bg-white object-contain p-2" />
            ) : qrError ? (
              <span className="grid h-44 w-44 place-items-center rounded-2xl border border-dashed border-white/10 text-center text-[8px] font-black uppercase tracking-widest text-white/35">QR no disponible</span>
            ) : (
              <span className="h-44 w-44 animate-pulse rounded-2xl border border-white/10 bg-white/5" />
            )}
            <p className="text-[7px] font-black uppercase tracking-widest text-white/35">Escanea el QR para abrir este enlace en otro dispositivo</p>
          </div>
          <div className="flex items-center gap-2 rounded-xl border border-white/10 bg-black/40 p-2">
            <span className="min-w-0 flex-1 truncate px-1 text-[10px] font-bold text-white/60">{target.url}</span>
            <button
              type="button"
              onClick={() => void copy()}
              className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg border px-3 py-2 text-[8px] font-black uppercase tracking-widest transition ${copied ? 'border-emerald-400/45 bg-emerald-400/15 text-emerald-200' : 'border-cyan-300/40 bg-cyan-400/10 text-cyan-100 hover:bg-cyan-400/20'}`}
            >
              <Icon name={copied ? 'check' : 'copy'} size={11} /> {copied ? 'Copiado' : 'Copiar enlace'}
            </button>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              disabled={sharing}
              onClick={() => void systemShare()}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-white/10 bg-white/5 px-3 py-2.5 text-[8px] font-black uppercase tracking-widest text-white/65 transition hover:border-white/25 hover:text-white disabled:opacity-40"
            >
              <Icon name="share" size={11} /> Compartir con sistema
            </button>
            <a
              href={target.url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-white/10 bg-white/5 px-3 py-2.5 text-[8px] font-black uppercase tracking-widest text-white/65 transition hover:border-white/25 hover:text-white"
            >
              <Icon name="external" size={11} /> Abrir enlace
            </a>
          </div>
        </div>
      </div>
    </div>
  );
  return createPortal(content, document.body);
}
