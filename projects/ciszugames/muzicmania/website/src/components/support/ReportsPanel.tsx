'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Icon, IconSelect, useToast } from '@ciszu/ui';
import { appealReport, fetchReports, updateReport, type ReportRecord } from '@/lib/supportApi';
import { inputClass } from './SupportField';

const REASON_LABEL: Record<string, string> = {
  spam: 'Spam', harassment: 'Acoso', hate: 'Odio', nudity: 'Contenido sexual',
  impersonation: 'Suplantación', cheating: 'Trampas', scam: 'Estafa',
  copyright: 'Copyright', stolen_content: 'Contenido robado', other: 'Otro',
};

const STATUS_LABEL: Record<string, string> = {
  pending: 'Pendiente', reviewing: 'En revision', resolved: 'Resuelta',
  dismissed: 'Descartada', escalated: 'Escalada',
};

const STATUS_STYLE: Record<string, string> = {
  pending: 'border-neon-blue/30 bg-neon-blue/10 text-neon-blue',
  reviewing: 'border-amber-400/30 bg-amber-400/10 text-amber-300',
  resolved: 'border-emerald-400/30 bg-emerald-400/10 text-emerald-300',
  dismissed: 'border-white/10 bg-white/5 text-white/50',
  escalated: 'border-neon-pink/30 bg-neon-pink/10 text-neon-pink',
};

function actorLabel(report: ReportRecord, scope: 'mine' | 'received' | 'staff') {
  if (scope === 'received') return report.reporter?.username ? `@${report.reporter.username}` : 'Usuario';
  return report.target?.username ? `@${report.target.username}` : (report.target_ref ?? '—');
}

export default function ReportsPanel({ staffMode = false, onlyAppeals = false }: { staffMode?: boolean; onlyAppeals?: boolean }) {
  const { toast } = useToast();
  const [scope, setScope] = useState<'mine' | 'received' | 'staff'>(onlyAppeals ? 'received' : staffMode ? 'staff' : 'mine');
  const [status, setStatus] = useState('');
  const [reports, setReports] = useState<ReportRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);
  const [appealFor, setAppealFor] = useState<string | null>(null);
  const [appealText, setAppealText] = useState('');
  const [resolution, setResolution] = useState<Record<string, string>>({});

  useEffect(() => {
    if (staffMode) setScope('staff');
    else if (onlyAppeals) setScope('received');
    else setScope('mine');
  }, [staffMode, onlyAppeals]);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const data = await fetchReports(scope, { status });
      setReports(data.reports);
    } catch (error) {
      toast(error instanceof Error ? error.message : 'No se pudieron cargar las denuncias.', 'error');
    } finally {
      setLoading(false);
    }
  }, [scope, status, toast]);

  useEffect(() => { void load(); }, [load]);

  const patch = async (id: string, values: Record<string, unknown>) => {
    setBusy(id);
    try {
      await updateReport(id, values);
      toast('Denuncia actualizada.', 'success');
      await load();
    } catch (error) {
      toast(error instanceof Error ? error.message : 'No se pudo actualizar.', 'error');
    } finally {
      setBusy(null);
    }
  };

  const submitAppeal = async (id: string) => {
    if (appealText.trim().length < 10) {
      toast('La apelacion debe explicar el contexto (minimo 10 caracteres).', 'error');
      return;
    }
    setBusy(id);
    try {
      await appealReport(id, appealText.trim());
      toast('Apelacion enviada. El equipo la revisara.', 'success');
      setAppealFor(null);
      setAppealText('');
      await load();
    } catch (error) {
      const code = (error as { code?: string }).code;
      toast(code === 'appeal_exists' ? 'Ya apelaste esta denuncia.' : error instanceof Error ? error.message : 'No se pudo apelar.', 'error');
    } finally {
      setBusy(null);
    }
  };

  const visibleReports = onlyAppeals ? reports.filter((report) => report.appeals.length > 0) : reports;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          {!staffMode && !onlyAppeals && (
            <>
              <button type="button" onClick={() => setScope('mine')} className={`rounded-xl px-4 py-2 text-[9px] font-black uppercase tracking-widest ${scope === 'mine' ? 'bg-neon-pink text-black' : 'bg-white/5 text-gray-500'}`}>Enviadas</button>
              <button type="button" onClick={() => setScope('received')} className={`rounded-xl px-4 py-2 text-[9px] font-black uppercase tracking-widest ${scope === 'received' ? 'bg-neon-blue text-black' : 'bg-white/5 text-gray-500'}`}>Recibidas</button>
            </>
          )}
          {staffMode && <span className="rounded-xl bg-emerald-400/10 px-4 py-2 text-[9px] font-black uppercase tracking-widest text-emerald-300">Bandeja de moderacion</span>}
        </div>
        <div className="flex items-center gap-2">
          <IconSelect
            value={status}
            options={[
              { value: '', label: 'Todos los estados', icon: <Icon name="stack" size={11} /> },
              { value: 'pending', label: 'Pendientes', icon: <Icon name="clock" size={11} /> },
              { value: 'reviewing', label: 'En revisión', icon: <Icon name="refresh" size={11} /> },
              { value: 'escalated', label: 'Escaladas', icon: <Icon name="bolt" size={11} /> },
              { value: 'resolved', label: 'Resueltas', icon: <Icon name="check" size={11} /> },
              { value: 'dismissed', label: 'Descartadas', icon: <Icon name="close" size={11} /> },
            ]}
            onChange={setStatus}
            ariaLabel="Filtrar denuncias por estado"
            portal
            buttonClassName="!rounded-xl !border-white/10 !bg-black/60 !px-3 !py-2 !text-[9px] !text-white"
          />
          <button type="button" onClick={() => void load()} className="rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-[9px] font-black uppercase tracking-widest text-white/60 hover:text-white">Actualizar</button>
        </div>
      </div>

      {loading ? (
        <div className="flex min-h-[300px] flex-col items-center justify-center gap-4">
          <span className="h-9 w-9 animate-spin rounded-full border-4 border-neon-pink/20 border-t-neon-pink" />
          <span className="text-[10px] font-black uppercase tracking-[0.4em] text-gray-500">Cargando denuncias...</span>
        </div>
      ) : visibleReports.length === 0 ? (
        <div className="rounded-[2.5rem] border border-white/10 bg-black/30 p-12 text-center">
          <p className="text-sm font-black uppercase tracking-widest text-white/50">No hay denuncias en esta bandeja.</p>
          <p className="mt-2 text-[9px] font-bold uppercase tracking-widest text-gray-600">Las denuncias enviadas y recibidas se guardan aqui.</p>
        </div>
      ) : (
        <div className="space-y-4">
          {visibleReports.map((report) => (
            <article key={report.id} className="rounded-[2rem] border border-white/10 bg-doc-dark p-5 md:p-6">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className={`rounded-lg border px-2 py-1 text-[8px] font-black uppercase tracking-widest ${STATUS_STYLE[report.status] ?? STATUS_STYLE.pending}`}>{STATUS_LABEL[report.status] ?? report.status}</span>
                    <span className="rounded-lg bg-white/5 px-2 py-1 text-[8px] font-black uppercase tracking-widest text-neon-pink">{REASON_LABEL[report.reason] ?? report.reason}</span>
                    <span className="text-[9px] font-bold uppercase tracking-widest text-gray-500">{new Date(report.created_at).toLocaleString()}</span>
                  </div>
                  <h3 className="text-sm font-black uppercase tracking-wide text-white">
                    {scope === 'received' ? 'Denuncia recibida' : scope === 'staff' ? `Caso ${String(report.id).slice(0, 8).toUpperCase()}` : 'Denuncia enviada'}
                    <span className="ml-3 text-neon-cyan">{actorLabel(report, scope)}</span>
                  </h3>
                  <p className="max-w-3xl whitespace-pre-wrap text-[11px] font-medium leading-relaxed text-white/70">{report.explanation}</p>
                  {report.evidence_url && (
                    <a href={report.evidence_url} target="_blank" rel="noreferrer" className="inline-block text-[9px] font-black uppercase tracking-widest text-neon-blue underline">Ver prueba</a>
                  )}
                  {report.resolution && <p className="text-[9px] font-bold uppercase tracking-widest text-emerald-300">Resolucion: {report.resolution}</p>}
                </div>
                {staffMode && (
                  <div className="flex flex-wrap items-center gap-2">
                    <IconSelect
                      value={report.priority}
                      options={[
                        { value: 'low', label: 'Baja', icon: <Icon name="arrow-back" size={10} /> },
                        { value: 'normal', label: 'Normal', icon: <Icon name="clock" size={10} /> },
                        { value: 'high', label: 'Alta', icon: <Icon name="bolt" size={10} /> },
                        { value: 'critical', label: 'Crítica', icon: <Icon name="flame" size={10} /> },
                      ]}
                      onChange={(value) => { if (busy !== report.id) void patch(report.id, { priority: value }); }}
                      ariaLabel="Prioridad de la denuncia"
                      disabled={busy === report.id}
                      portal
                      buttonClassName="!rounded-lg !border-white/10 !bg-black/60 !px-2 !py-1 !text-[8px] !text-white"
                    />
                    <IconSelect
                      value={report.status}
                      options={[
                        { value: 'pending', label: 'Pendiente', icon: <Icon name="clock" size={10} /> },
                        { value: 'reviewing', label: 'Revisando', icon: <Icon name="eye" size={10} /> },
                        { value: 'resolved', label: 'Resuelta', icon: <Icon name="check" size={10} /> },
                        { value: 'dismissed', label: 'Descartada', icon: <Icon name="close" size={10} /> },
                        { value: 'escalated', label: 'Escalada', icon: <Icon name="bolt" size={10} /> },
                      ]}
                      onChange={(value) => { if (busy !== report.id) void patch(report.id, { status: value }); }}
                      ariaLabel="Estado de la denuncia"
                      disabled={busy === report.id}
                      portal
                      buttonClassName="!rounded-lg !border-white/10 !bg-black/60 !px-2 !py-1 !text-[8px] !text-white"
                    />
                    <button type="button" disabled={busy === report.id} onClick={() => void patch(report.id, { strike: true })} className="rounded-lg border border-neon-red/30 bg-neon-red/10 px-2 py-1 text-[8px] font-black uppercase tracking-widest text-neon-red">Aplicar strike</button>
                  </div>
                )}
              </div>

              {staffMode && (
                <div className="mt-4 flex flex-col gap-2 md:flex-row">
                  <input
                    className={`${inputClass} py-2 text-[11px]`}
                    value={resolution[report.id] ?? ''}
                    onChange={(e) => setResolution((prev) => ({ ...prev, [report.id]: e.target.value }))}
                    placeholder="Resolucion / nota de moderacion..."
                  />
                  <button type="button" disabled={busy === report.id} onClick={() => void patch(report.id, { status: 'resolved', resolution: resolution[report.id] ?? '' })} className="rounded-xl bg-emerald-400/20 px-4 py-2 text-[9px] font-black uppercase tracking-widest text-emerald-300">Resolver</button>
                </div>
              )}

              {report.appeals.length > 0 && (
                <div className="mt-4 space-y-2 rounded-xl border border-amber-400/20 bg-amber-400/5 p-3">
                  <p className="text-[8px] font-black uppercase tracking-widest text-amber-300">Apelaciones</p>
                  {report.appeals.map((appeal) => (
                    <div key={appeal.id} className="text-[10px] text-white/70">
                      <span className="font-black uppercase tracking-widest text-amber-300">{appeal.status}</span> · {appeal.message}
                    </div>
                  ))}
                </div>
              )}

              {!staffMode && scope === 'received' && report.appeals.length === 0 && (
                appealFor === report.id ? (
                  <div className="mt-4 space-y-2">
                    <textarea rows={3} className={`${inputClass} resize-none`} value={appealText} onChange={(e) => setAppealText(e.target.value)} placeholder="Explica por que la denuncia es incorrecta..." />
                    <div className="flex gap-2">
                      <button type="button" onClick={() => setAppealFor(null)} className="rounded-xl border border-white/10 px-4 py-2 text-[9px] font-black uppercase tracking-widest text-white/50">Cancelar</button>
                      <button type="button" disabled={busy === report.id} onClick={() => void submitAppeal(report.id)} className="rounded-xl bg-amber-400/20 px-4 py-2 text-[9px] font-black uppercase tracking-widest text-amber-300">Enviar apelacion</button>
                    </div>
                  </div>
                ) : (
                  <button type="button" onClick={() => { setAppealFor(report.id); setAppealText(''); }} className="mt-4 rounded-xl border border-amber-400/30 bg-amber-400/10 px-4 py-2 text-[9px] font-black uppercase tracking-widest text-amber-300">
                    Apelar esta denuncia
                  </button>
                )
              )}
            </article>
          ))}
        </div>
      )}
    </div>
  );
}

