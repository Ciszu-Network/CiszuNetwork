'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  describePromoReward,
  formatRelativeEs,
  PROMO_CATEGORY_LABELS,
  PROMO_KIND_LABELS,
  PROMO_WEBSITE_LABELS,
} from '@ciszunetwork/utils/redemption-codes';
import { useToastOptional } from '../Toast';
import { normalizePromoSite } from './promoClient';

export interface PromoStaffPanelProps {
  site: string;
  apiFetch: (input: string, init?: RequestInit) => Promise<Response>;
}

interface CodeSummary {
  id: string;
  code: string;
  kind: string;
  category: string;
  description: string;
  status: string;
  scope_websites: string[];
  rewards: Array<{ type: string; channel?: string; params?: Record<string, unknown> }>;
  starts_at: string;
  expires_at: string | null;
  max_redemptions: number;
  per_account_limit: number;
  daily_reset: boolean;
  max_concurrent_accounts: number;
  allowed_countries: string[];
  blocked_countries: string[];
  allowed_user_ids: string[];
  blocked_user_ids: string[];
  required_tags: string[];
  creator_username: string | null;
  creator_label: string | null;
  created_by_label: string;
  created_by_email: string | null;
  created_by_role: string;
  created_website: string;
  created_via: string;
  created_at: string;
  updated_at: string;
  approval_status: string;
  approved_by_email: string | null;
  approved_at: string | null;
  approval_note: string | null;
  active: boolean;
  expired_at: string | null;
  deleted_at: string | null;
  times_redeemed: number;
}

interface Telemetry {
  totalCodes?: number;
  activeCodes?: number;
  expiredCodes?: number;
  pendingCodes?: number;
  pendingRequests?: number;
  totalRedemptions?: number;
  registeredByUser?: Array<{ created_by: string; label: string; email: string | null; role: string; count: number }>;
}

interface Viewer {
  role?: string;
  rank?: number;
  label?: string;
}

interface TestResult {
  code: string;
  website: string;
  targetUserId: string;
  canRedeem: boolean;
  checks: Array<{ key: string; ok: boolean; detail: string }>;
  summary?: Record<string, unknown>;
}

interface RequestRow {
  [key: string]: unknown;
  id: string;
  website: string;
  kind: string;
  status: string;
  requester_name: string;
  requester_email: string;
  creator_username: string | null;
  creator_url: string | null;
  reason: string;
  user_id: string | null;
  review_note: string | null;
  approved_tag: string | null;
  created_at: string;
}

interface DetailData {
  code: CodeSummary;
  detail: Record<string, unknown>;
  redemptions: Array<Record<string, unknown>>;
  audit: Array<Record<string, unknown>>;
  creatorTelemetry?: { registeredCodes?: number };
}

interface RewardDraft {
  type: string;
  channel: string;
  params: Record<string, string>;
}

interface FormState {
  kind: 'promo' | 'cc';
  code: string;
  category: string;
  description: string;
  expiresAt: string;
  maxRedemptions: string;
  perAccountLimit: string;
  maxConcurrent: string;
  allowedCountries: string;
  blockedCountries: string;
  requiredTags: string;
  creatorUsername: string;
  creatorLabel: string;
  rewards: RewardDraft[];
}

type InnerView = 'active' | 'expired' | 'pending' | 'history' | 'requests' | 'create' | 'detail';

const STATUS_STYLE: Record<string, string> = {
  active: 'border-emerald-400/40 bg-emerald-400/10 text-emerald-200',
  scheduled: 'border-cyan-400/40 bg-cyan-400/10 text-cyan-200',
  expired: 'border-amber-400/40 bg-amber-400/10 text-amber-200',
  inactive: 'border-amber-400/30 bg-amber-400/5 text-amber-200/80',
  pending: 'border-fuchsia-400/40 bg-fuchsia-400/10 text-fuchsia-200',
  rejected: 'border-rose-400/40 bg-rose-400/10 text-rose-200',
  deleted: 'border-white/15 bg-white/5 text-white/40',
};

const STATUS_LABEL: Record<string, string> = {
  active: 'activo',
  scheduled: 'programado',
  expired: 'expirado',
  inactive: 'inactivo',
  pending: 'pendiente',
  rejected: 'rechazado',
  deleted: 'eliminado',
};

const REWARD_TYPE_OPTIONS = [
  { id: 'secret', label: 'Secreto (rebote en página)' },
  { id: 'beatz', label: 'Beatz (vía MuzicMania)' },
  { id: 'item', label: 'Artículo (MuzicMania)' },
  { id: 'discount', label: 'Descuento (%)' },
  { id: 'plan', label: 'Plan Premium' },
  { id: 'creator', label: 'Código de creador' },
];

const CATEGORY_OPTIONS = ['general', 'discount', 'automatic_item', 'secret', 'creator'];
const CHANNEL_OPTIONS = ['all', 'ciszunetwork', 'ciszubot', 'ciszukoantony', 'muzicmania'];

function splitList(value: string): string[] {
  return value
    .split(/[,\n;]+/)
    .map((item) => item.trim())
    .filter(Boolean);
}

function toLocalInput(iso: string | null): string {
  if (!iso) return '';
  const date = new Date(iso);
  if (!Number.isFinite(date.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function parsePromptDate(input: string | null): string | null {
  if (!input) return null;
  const raw = input.trim();
  if (!raw) return null;
  const normalized = raw.includes('T') ? raw : raw.replace(' ', 'T');
  const date = new Date(normalized);
  if (!Number.isFinite(date.getTime())) return null;
  return date.toISOString();
}

function defaultRewardDraft(type: string, site: string): RewardDraft {
  if (type === 'secret') {
    return { type, channel: 'all', params: { message: '', channel_name: '', url: '', variant: '' } };
  }
  if (type === 'beatz') {
    return { type, channel: 'muzicmania', params: { amount: '100' } };
  }
  if (type === 'item') {
    return { type, channel: 'muzicmania', params: { slug: '', name: '' } };
  }
  if (type === 'discount') {
    return { type, channel: 'all', params: { percent: '10', discount_code: '', applies_to: '' } };
  }
  if (type === 'plan') {
    const channel = site === 'muzicmania' ? 'muzicmania' : 'ciszubot';
    return { type, channel, params: { plan: channel === 'muzicmania' ? 'vip' : 'gold' } };
  }
  if (type === 'creator') {
    return { type, channel: 'all', params: { label: '' } };
  }
  return { type: 'beatz', channel: 'muzicmania', params: { amount: '100' } };
}

function defaultForm(site: string): FormState {
  return {
    kind: 'promo',
    code: '',
    category: 'general',
    description: '',
    expiresAt: '',
    maxRedemptions: '0',
    perAccountLimit: '1',
    maxConcurrent: '0',
    allowedCountries: '',
    blockedCountries: '',
    requiredTags: '',
    creatorUsername: '',
    creatorLabel: '',
    rewards: [defaultRewardDraft('beatz', site)],
  };
}

function categoryLabel(category: string): string {
  return (PROMO_CATEGORY_LABELS as Record<string, string>)[category] ?? category;
}

function siteLabel(site: string): string {
  return (PROMO_WEBSITE_LABELS as Record<string, string>)[site] ?? site;
}

function planOptions(channel: string): string[] {
  return channel === 'muzicmania'
    ? ['vip', 'business']
    : ['gold', 'diamond', 'platinum', 'lifetime'];
}

export function PromoStaffPanel({ site, apiFetch }: PromoStaffPanelProps) {
  const toastCtx = useToastOptional();
  const resolvedSite = normalizePromoSite(site);
  const [innerView, setInnerView] = useState<InnerView>('active');
  const [codes, setCodes] = useState<CodeSummary[]>([]);
  const [telemetry, setTelemetry] = useState<Telemetry>({});
  const [viewer, setViewer] = useState<Viewer>({});
  const [requests, setRequests] = useState<RequestRow[]>([]);
  const [detailData, setDetailData] = useState<DetailData | null>(null);
  const [testResult, setTestResult] = useState<TestResult | null>(null);
  const [form, setForm] = useState<FormState>(() => defaultForm(resolvedSite));
  const [editingCode, setEditingCode] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [tagUserId, setTagUserId] = useState('');
  const [tagValue, setTagValue] = useState('cc');
  const [tagNote, setTagNote] = useState('');

  const notify = useCallback(
    (text: string, type: 'success' | 'error' | 'warning' | 'info' = 'info') => {
      toastCtx?.toast(text, type);
    },
    [toastCtx],
  );

  const apiJson = useCallback(
    async (path: string, init?: RequestInit): Promise<{ res: Response | null; data: Record<string, unknown> }> => {
      try {
        const res = await apiFetch(path, init);
        const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
        return { res, data };
      } catch {
        return { res: null, data: { success: false, error: 'network', message: 'No se pudo conectar con el servidor.' } };
      }
    },
    [apiFetch],
  );

  const errorFrom = (data: Record<string, unknown>, fallback: string): string => {
    const message = typeof data.message === 'string' && data.message ? data.message : '';
    if (message) return message;
    const code = typeof data.error === 'string' ? data.error : '';
    if (code === 'step_up_required') {
      return 'Necesitas una sesión step-up: genera una clave ELEV- en la devcon y verifícala en Configuración.';
    }
    return fallback;
  };

  const handleAuthError = (res: Response | null, data: Record<string, unknown>): boolean => {
    if (res?.status === 401 || res?.status === 403) {
      if (data.error === 'step_up_required' || res.status === 403) {
        setError(errorFrom(data, 'No autorizado para gestionar códigos de canjeo.'));
        return true;
      }
    }
    return false;
  };

  const loadList = useCallback(async () => {
    setLoading(true);
    try {
      const { res, data } = await apiJson('/api/promo/staff?view=list');
      if (handleAuthError(res, data)) return;
      if (!res?.ok || !data.success) {
        setError(errorFrom(data, 'No se pudo cargar la lista de códigos.'));
        return;
      }
      setCodes(Array.isArray(data.codes) ? (data.codes as CodeSummary[]) : []);
      setTelemetry((data.telemetry as Telemetry) ?? {});
      setViewer((data.viewer as Viewer) ?? {});
    } finally {
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [apiJson]);

  const loadRequests = useCallback(async () => {
    setLoading(true);
    try {
      const { res, data } = await apiJson('/api/promo/staff?view=requests');
      if (handleAuthError(res, data)) return;
      if (!res?.ok || !data.success) {
        setError(errorFrom(data, 'No se pudieron cargar las solicitudes.'));
        return;
      }
      setRequests(Array.isArray(data.requests) ? (data.requests as RequestRow[]) : []);
    } finally {
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [apiJson]);

  useEffect(() => {
    void loadList();
  }, [loadList]);

  useEffect(() => {
    if (innerView === 'requests') void loadRequests();
  }, [innerView, loadRequests]);

  const postAction = async (
    payload: Record<string, unknown>,
    fallback: string,
    opts: { refresh?: boolean } = {},
  ): Promise<Record<string, unknown>> => {
    setError('');
    setNotice('');
    const { res, data } = await apiJson('/api/promo/staff', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (handleAuthError(res, data)) return data;
    if (!res?.ok || !data.success) {
      const msg = errorFrom(data, fallback);
      setError(msg);
      notify(msg, 'error');
      return data;
    }
    const message = typeof data.message === 'string' ? data.message : fallback;
    setNotice(message);
    notify(message, 'success');
    if (opts.refresh !== false) {
      await loadList();
      if (innerView === 'requests') await loadRequests();
    }
    return data;
  };

  const resetForm = () => {
    setForm(defaultForm(resolvedSite));
    setEditingCode(null);
  };

  const startCreate = () => {
    resetForm();
    setError('');
    setNotice('');
    setInnerView('create');
  };

  const startEdit = (codeRow: CodeSummary) => {
    setEditingCode(codeRow.code);
    setForm({
      kind: codeRow.kind === 'cc' ? 'cc' : 'promo',
      code: codeRow.code,
      category: codeRow.category || 'general',
      description: codeRow.description || '',
      expiresAt: toLocalInput(codeRow.expires_at),
      maxRedemptions: String(codeRow.max_redemptions ?? 0),
      perAccountLimit: String(codeRow.per_account_limit ?? 1),
      maxConcurrent: String(codeRow.max_concurrent_accounts ?? 0),
      allowedCountries: (codeRow.allowed_countries ?? []).join(', '),
      blockedCountries: (codeRow.blocked_countries ?? []).join(', '),
      requiredTags: (codeRow.required_tags ?? []).filter((t) => t !== 'cc').join(', '),
      creatorUsername: codeRow.creator_username || '',
      creatorLabel: codeRow.creator_label || '',
      rewards:
        codeRow.rewards && codeRow.rewards.length > 0
          ? codeRow.rewards.map((reward) => {
              const params: Record<string, string> = {};
              for (const [key, value] of Object.entries(reward.params ?? {})) {
                if (value === null || value === undefined) continue;
                if (typeof value === 'object') continue;
                params[key] = String(value);
              }
              return {
                type: String(reward.type ?? 'beatz'),
                channel: String(reward.channel ?? 'all'),
                params,
              };
            })
          : [defaultRewardDraft('beatz', resolvedSite)],
    });
    setError('');
    setNotice('');
    setInnerView('create');
  };

  const updateReward = (index: number, patch: Partial<RewardDraft>) => {
    setForm((prev) => ({
      ...prev,
      rewards: prev.rewards.map((reward, i) => (i === index ? { ...reward, ...patch } : reward)),
    }));
  };

  const updateRewardParam = (index: number, key: string, value: string) => {
    setForm((prev) => ({
      ...prev,
      rewards: prev.rewards.map((reward, i) =>
        i === index ? { ...reward, params: { ...reward.params, [key]: value } } : reward,
      ),
    }));
  };

  const submitForm = async () => {
    if (busy) return;
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const rewards = form.rewards.map((draft) => {
        const params: Record<string, unknown> = {};
        for (const [key, value] of Object.entries(draft.params)) {
          if (value === undefined || value === '') continue;
          if (key === 'amount' || key === 'percent') {
            params[key] = Number(value);
          } else {
            params[key] = value;
          }
        }
        return { type: draft.type, channel: draft.channel, params };
      });
      const payload: Record<string, unknown> = {
        action: editingCode ? 'update' : 'create',
        category: form.category,
        description: form.description.trim(),
        expiresAt: form.expiresAt ? new Date(form.expiresAt).toISOString() : null,
        maxRedemptions: Number(form.maxRedemptions || 0),
        allowedCountries: splitList(form.allowedCountries),
        blockedCountries: splitList(form.blockedCountries),
        allowedUserIds: [],
        blockedUserIds: [],
        requiredTags: splitList(form.requiredTags),
        creatorUsername: form.creatorUsername.trim(),
        creatorLabel: form.creatorLabel.trim(),
        rewards,
      };
      if (editingCode) {
        payload.code = editingCode;
      } else {
        payload.kind = form.kind;
        if (form.code.trim()) payload.code = form.code.trim().toUpperCase();
        if (form.kind === 'cc') {
          payload.perAccountLimit = Number(form.perAccountLimit || 1);
          payload.maxConcurrentAccounts = Number(form.maxConcurrent || 0);
        }
      }
      const data = await postAction(
        payload,
        editingCode ? 'No se pudieron guardar los cambios.' : 'No se pudo crear el código.',
      );
      if (!data || data.success !== true) return;
      if (editingCode) {
        resetForm();
        setInnerView('active');
      } else {
        resetForm();
        setInnerView(data.requiresApproval === true ? 'pending' : 'active');
      }
    } finally {
      setBusy(false);
    }
  };

  const viewDetail = async (code: string) => {
    setError('');
    setNotice('');
    setLoading(true);
    try {
      const { res, data } = await apiJson(`/api/promo/staff?view=detail&code=${encodeURIComponent(code)}`);
      if (handleAuthError(res, data)) return;
      if (!res?.ok || !data.success) {
        setError(errorFrom(data, 'No se pudo cargar el detalle del código.'));
        return;
      }
      setDetailData({
        code: data.code as CodeSummary,
        detail: (data.detail as Record<string, unknown>) ?? {},
        redemptions: Array.isArray(data.redemptions) ? (data.redemptions as Array<Record<string, unknown>>) : [],
        audit: Array.isArray(data.audit) ? (data.audit as Array<Record<string, unknown>>) : [],
        creatorTelemetry: (data.creatorTelemetry as { registeredCodes?: number }) ?? undefined,
      });
      setInnerView('detail');
    } finally {
      setLoading(false);
    }
  };

  const testCode = async (code: string) => {
    const target = window.prompt('UUID de la cuenta a probar (vacío = tu propia cuenta):', '');
    if (target === null) return;
    setBusy(true);
    try {
      const res = await apiJson('/api/promo/staff', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'test', code, targetUserId: target.trim() || undefined }),
      });
      if (handleAuthError(res.res, res.data)) return;
      if (!res.res?.ok || res.data.success !== true || !res.data.test) {
        setError(errorFrom(res.data, 'No se pudo probar el código.'));
        return;
      }
      setTestResult(res.data.test as TestResult);
      setNotice('Prueba de escritorio completada (no consume el código).');
    } finally {
      setBusy(false);
    }
  };

  const expireCode = async (code: string) => {
    if (!window.confirm(`¿Expirar manualmente el código ${code}?`)) return;
    setBusy(true);
    try {
      await postAction({ action: 'expire', code }, `No se pudo expirar ${code}.`);
    } finally {
      setBusy(false);
    }
  };

  const reactivateCode = async (code: string) => {
    const input = window.prompt(
      `Nueva fecha de expiración para ${code} (formato YYYY-MM-DD HH:MM o ISO). Debe ser futura:`,
      '',
    );
    if (input === null) return;
    const iso = parsePromptDate(input);
    if (!iso) {
      setError('Fecha inválida. Usa YYYY-MM-DD HH:MM.');
      return;
    }
    setBusy(true);
    try {
      await postAction({ action: 'reactivate', code, expiresAt: iso }, `No se pudo reactivar ${code}.`);
    } finally {
      setBusy(false);
    }
  };

  const deleteCode = async (code: string) => {
    if (
      !window.confirm(
        `¿Eliminar (soft-delete) el código ${code}? Nunca se borran los registros de creación/uso; el código deja de ser canjeable y no puede reactivarse.`,
      )
    ) {
      return;
    }
    setBusy(true);
    try {
      await postAction({ action: 'delete', code }, `No se pudo eliminar ${code}.`);
    } finally {
      setBusy(false);
    }
  };

  const reviewCode = async (code: string, decision: 'approve' | 'reject') => {
    let note = '';
    if (decision === 'reject') {
      const input = window.prompt('Motivo del rechazo (opcional):', '');
      if (input === null) return;
      note = input;
    } else {
      const input = window.prompt('Nota de aprobación (opcional):', '');
      if (input === null) return;
      note = input;
    }
    setBusy(true);
    try {
      await postAction(
        { action: decision, code, note: note.trim() || undefined },
        `No se pudo ${decision === 'approve' ? 'aprobar' : 'rechazar'} ${code}.`,
      );
    } finally {
      setBusy(false);
    }
  };

  const reviewRequest = async (requestId: string, decision: 'approve' | 'reject') => {
    let tag = 'cc';
    let note = '';
    if (decision === 'approve') {
      const input = window.prompt('Etiqueta para cuenta CC (Enter = cc):', 'cc');
      if (input === null) return;
      tag = input.trim() || 'cc';
    } else {
      const input = window.prompt('Motivo del rechazo (opcional):', '');
      if (input === null) return;
      note = input.trim();
    }
    setBusy(true);
    try {
      await postAction(
        {
          action: 'request_review',
          requestId,
          decision,
          tag: decision === 'approve' ? tag : undefined,
          note: note || undefined,
        },
        'No se pudo revisar la solicitud.',
      );
      await loadRequests();
    } finally {
      setBusy(false);
    }
  };

  const tagAccount = async (tagAction: 'add' | 'remove') => {
    if (!tagUserId.trim()) {
      setError('Indica el UUID de la cuenta.');
      return;
    }
    setBusy(true);
    try {
      await postAction(
        {
          action: 'tag_account',
          userId: tagUserId.trim(),
          tag: tagValue.trim().toLowerCase(),
          tagAction,
          note: tagNote.trim() || undefined,
        },
        'No se pudo actualizar la etiqueta de la cuenta.',
      );
    } finally {
      setBusy(false);
    }
  };

  const filteredCodes = useMemo(() => {
    if (innerView === 'active') return codes.filter((c) => c.status === 'active' || c.status === 'scheduled');
    if (innerView === 'expired') return codes.filter((c) => c.status === 'expired' || c.status === 'inactive');
    if (innerView === 'pending') return codes.filter((c) => c.status === 'pending');
    if (innerView === 'history') return codes;
    return [];
  }, [codes, innerView]);

  const isOwner = viewer.role === 'owner';
  const inputCls =
    'w-full rounded-lg border border-white/10 bg-black/50 px-2.5 py-1.5 text-[10px] text-white outline-none placeholder:text-white/20 focus:border-emerald-400/60';
  const labelCls = 'block text-[8px] font-black uppercase tracking-widest text-emerald-300/70';
  const btnCls =
    'rounded-lg border border-emerald-400/40 bg-emerald-400/10 px-2.5 py-1.5 text-[8px] font-black uppercase tracking-widest text-emerald-200 disabled:opacity-40';
  const btnGhost = 'rounded-lg border border-white/15 bg-white/5 px-2.5 py-1.5 text-[8px] font-black uppercase tracking-widest text-white/60 disabled:opacity-40';
  const btnDanger =
    'rounded-lg border border-rose-400/40 bg-rose-400/10 px-2.5 py-1.5 text-[8px] font-black uppercase tracking-widest text-rose-200 disabled:opacity-40';

  const renderCodeCard = (row: CodeSummary) => (
    <article key={row.code} className="rounded-xl border border-white/10 bg-black/35 p-3" data-promo-code={row.code}>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="font-header text-base font-black tracking-widest text-white">{row.code}</span>
            <span className="rounded-full border border-fuchsia-400/30 bg-fuchsia-400/10 px-2 py-0.5 text-[7px] font-black uppercase tracking-widest text-fuchsia-200">
              {PROMO_KIND_LABELS[row.kind as keyof typeof PROMO_KIND_LABELS] ?? row.kind}
            </span>
            <span className="rounded-full border border-white/10 bg-white/5 px-2 py-0.5 text-[7px] font-black uppercase tracking-widest text-white/50">
              {categoryLabel(row.category)}
            </span>
            <span
              className={`rounded-full border px-2 py-0.5 text-[7px] font-black uppercase tracking-widest ${
                STATUS_STYLE[row.status] ?? STATUS_STYLE.inactive
              }`}
            >
              {STATUS_LABEL[row.status] ?? row.status}
            </span>
          </div>
          {row.description && <p className="mt-1 text-[9px] leading-relaxed text-white/50">{row.description}</p>}
        </div>
        <div className="text-right text-[8px] font-bold uppercase tracking-widest text-white/40">
          <p>
            {row.times_redeemed}/{row.max_redemptions > 0 ? row.max_redemptions : '∞'} canjes
          </p>
          <p className="mt-0.5">Alcance: {(row.scope_websites ?? []).map(siteLabel).join(', ')}</p>
        </div>
      </div>

      <div className="mt-2 flex flex-wrap gap-1">
        {(row.rewards ?? []).map((reward, index) => (
          <span
            key={`${row.code}-reward-${index}`}
            className="rounded-full border border-white/10 bg-white/[0.03] px-2 py-0.5 text-[8px] font-bold text-white/60"
          >
            {describePromoReward(reward)}
          </span>
        ))}
      </div>

      <div className="mt-2 space-y-0.5 text-[8px] leading-relaxed text-white/40">
        <p>
          Registrado por <strong className="text-white/65">{row.created_by_label}</strong>
          {row.created_by_email ? ` (${row.created_by_email})` : ''} · rol {row.created_by_role} · vía {row.created_via} ·{' '}
          {row.created_website === 'global' ? 'global' : siteLabel(row.created_website)} ·{' '}
          {new Date(row.created_at).toLocaleString('es-VE')}
        </p>
        {row.expires_at && (
          <p>
            {row.expires_at < new Date().toISOString()
              ? `Expiró ${formatRelativeEs(row.expires_at)} (${new Date(row.expires_at).toLocaleString('es-VE')})`
              : `Expira: ${new Date(row.expires_at).toLocaleString('es-VE')}`}
          </p>
        )}
        {row.expired_at && <p>Expirado manualmente: {new Date(row.expired_at).toLocaleString('es-VE')}</p>}
        {row.deleted_at && <p>Eliminado (soft-delete) el {new Date(row.deleted_at).toLocaleString('es-VE')}</p>}
        {row.approval_status === 'pending' && (
          <p className="text-fuchsia-300/80">
            Pendiente de aprobación por un superior · {row.approval_note || 'Requiere revisión owner'}
          </p>
        )}
        {row.approval_status === 'rejected' && (
          <p className="text-rose-300/80">Rechazado {row.approval_note ? `· ${row.approval_note}` : ''}</p>
        )}
        {row.kind === 'cc' && (
          <p>
            CC diario: {row.per_account_limit} canje(s)/cuenta/día · simultáneos:{' '}
            {row.max_concurrent_accounts > 0 ? row.max_concurrent_accounts : 'sin límite'}
          </p>
        )}
        {(row.required_tags ?? []).length > 0 && <p>Etiquetas requeridas: {row.required_tags.join(', ')}</p>}
        {(row.allowed_countries?.length ?? 0) > 0 && <p>Países permitidos: {row.allowed_countries.join(', ')}</p>}
        {(row.blocked_countries?.length ?? 0) > 0 && <p>Países bloqueados: {row.blocked_countries.join(', ')}</p>}
      </div>

      <div className="mt-2 flex flex-wrap gap-1.5">
        <button type="button" className={btnGhost} onClick={() => void viewDetail(row.code)} disabled={loading}>
          Detalles
        </button>
        <button type="button" className={btnGhost} onClick={() => void testCode(row.code)} disabled={busy}>
          Probar
        </button>
        {row.status !== 'deleted' && row.status !== 'rejected' && (
          <button type="button" className={btnGhost} onClick={() => startEdit(row)} disabled={busy}>
            Editar
          </button>
        )}
        {row.status === 'active' || row.status === 'scheduled' ? (
          <button type="button" className={btnGhost} onClick={() => void expireCode(row.code)} disabled={busy}>
            Expirar
          </button>
        ) : null}
        {row.status === 'expired' && row.approval_status === 'approved' && (
          <button type="button" className={btnCls} onClick={() => void reactivateCode(row.code)} disabled={busy}>
            Reactivar
          </button>
        )}
        {row.status === 'pending' && isOwner && (
          <>
            <button type="button" className={btnCls} onClick={() => void reviewCode(row.code, 'approve')} disabled={busy}>
              Aprobar
            </button>
            <button type="button" className={btnDanger} onClick={() => void reviewCode(row.code, 'reject')} disabled={busy}>
              Rechazar
            </button>
          </>
        )}
        {row.status !== 'deleted' && isOwner && (
          <button type="button" className={btnDanger} onClick={() => void deleteCode(row.code)} disabled={busy}>
            Eliminar
          </button>
        )}
      </div>
    </article>
  );

  return (
    <div className="space-y-3" data-promo-staff-panel data-website={resolvedSite}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-[9px] font-black uppercase tracking-[0.3em] text-emerald-300">
            Códigos PROMO / CC · {siteLabel(resolvedSite)}
          </p>
          <p className="mt-0.5 text-[9px] text-white/40">
            Panel web: alcance solo de esta web. Para alcance global/multi-web usa la devcon. Creación de admin: 1/día
            y aprobación del owner.
          </p>
        </div>
        <div className="flex flex-wrap gap-1.5">
          <button type="button" className={btnCls} onClick={startCreate} disabled={busy}>
            + Crear código
          </button>
          <button type="button" className={btnGhost} onClick={() => void loadList()} disabled={loading}>
            {loading ? '…' : 'Refrescar'}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2 rounded-xl border border-white/10 bg-black/30 p-2.5 text-[8px] font-bold uppercase tracking-widest text-white/45 sm:grid-cols-4">
        <span>Total: <strong className="text-white">{telemetry.totalCodes ?? codes.length}</strong></span>
        <span>Activos: <strong className="text-emerald-300">{telemetry.activeCodes ?? 0}</strong></span>
        <span>Expirados: <strong className="text-amber-300">{telemetry.expiredCodes ?? 0}</strong></span>
        <span>Pendientes: <strong className="text-fuchsia-300">{telemetry.pendingCodes ?? 0}</strong></span>
        <span>Canjes totales: <strong className="text-white">{telemetry.totalRedemptions ?? 0}</strong></span>
        <span className="col-span-2 sm:col-span-3">
          Códigos registrados por usuario:{' '}
          <strong className="text-white">
            {(telemetry.registeredByUser ?? []).length > 0
              ? (telemetry.registeredByUser ?? []).map((entry) => `${entry.label} (${entry.count})`).join(' · ')
              : '—'}
          </strong>
        </span>
      </div>

      <div className="flex flex-wrap gap-1.5">
        {(
          [
            ['active', `Activos (${(telemetry.activeCodes ?? 0) + 0})`],
            ['expired', `Expirados (${telemetry.expiredCodes ?? 0})`],
            ['pending', `Pendientes (${telemetry.pendingCodes ?? 0})`],
            ['history', `Historial (${codes.length})`],
            ['requests', `Solicitudes (${telemetry.pendingRequests ?? 0})`],
            ['create', editingCode ? 'Editar código' : 'Crear código'],
          ] as Array<[InnerView, string]>
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => {
              if (id === 'create') startCreate();
              else {
                setInnerView(id);
                setError('');
                setNotice('');
              }
            }}
            className={`rounded-lg border px-2.5 py-1.5 text-[8px] font-black uppercase tracking-widest transition ${
              innerView === id
                ? 'border-emerald-400/60 bg-emerald-400/15 text-emerald-200'
                : 'border-white/10 bg-white/[0.03] text-white/45 hover:text-white/75'
            }`}
          >
            {id === 'create' && editingCode ? 'Editar código' : label}
          </button>
        ))}
      </div>

      {error && (
        <p className="rounded-lg border border-rose-400/30 bg-rose-400/10 px-2.5 py-2 text-[9px] font-bold text-rose-200" role="alert">
          {error}
        </p>
      )}
      {notice && (
        <p className="rounded-lg border border-emerald-400/30 bg-emerald-400/10 px-2.5 py-2 text-[9px] font-bold text-emerald-200" role="status">
          {notice}
        </p>
      )}

      {testResult && (
        <div className="rounded-xl border border-cyan-400/25 bg-cyan-400/[0.04] p-3 text-[9px]">
          <div className="flex items-start justify-between gap-2">
            <p className="font-black uppercase tracking-widest text-cyan-200">
              Prueba {testResult.code} · {testResult.canRedeem ? 'CANJEABLE' : 'NO CANJEABLE'} en {siteLabel(testResult.website)}
            </p>
            <button type="button" className={btnGhost} onClick={() => setTestResult(null)}>
              Cerrar
            </button>
          </div>
          <ul className="mt-2 space-y-1">
            {testResult.checks.map((check) => (
              <li key={check.key} className={check.ok ? 'text-emerald-200' : 'text-rose-300'}>
                {check.ok ? '✓' : '✗'} <strong>{check.key}</strong>: {check.detail}
              </li>
            ))}
          </ul>
          <p className="mt-1 text-[8px] text-white/35">Cuenta probada: {testResult.targetUserId} · no consume el código.</p>
        </div>
      )}

      {innerView === 'create' && (
        <div className="space-y-3 rounded-xl border border-white/10 bg-black/30 p-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-[9px] font-black uppercase tracking-widest text-emerald-300">
              {editingCode ? `Editando ${editingCode}` : 'Nuevo código'}
            </p>
            <span className="rounded-full border border-white/10 bg-white/5 px-2 py-0.5 text-[8px] font-bold text-white/45">
              Alcance: solo {siteLabel(resolvedSite)}
            </span>
          </div>

          <div className="grid gap-2.5 sm:grid-cols-2">
            <label className={labelCls}>
              Tipo de código (CC Code o PROMO Code)
              <select
                value={form.kind}
                onChange={(event) => setForm((prev) => ({ ...prev, kind: event.target.value as 'promo' | 'cc' }))}
                disabled={Boolean(editingCode)}
                className={`${inputCls} mt-1`}
              >
                <option value="promo">PROMO Code — 1 canje por cuenta, no se reinicia</option>
                <option value="cc">CC Code — canje diario, cuenta CC validada, límites simultáneos</option>
              </select>
            </label>
            <label className={labelCls}>
              Categoría
              <select
                value={form.category}
                onChange={(event) => setForm((prev) => ({ ...prev, category: event.target.value }))}
                className={`${inputCls} mt-1`}
              >
                {CATEGORY_OPTIONS.map((category) => (
                  <option key={category} value={category}>
                    {categoryLabel(category)}
                  </option>
                ))}
              </select>
            </label>
            <label className={labelCls}>
              Código (valor único manual o vacío = aleatorio)
              <input
                value={form.code}
                onChange={(event) =>
                  setForm((prev) => ({
                    ...prev,
                    code: event.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 20),
                  }))
                }
                disabled={Boolean(editingCode)}
                maxLength={20}
                placeholder="2–20 caracteres A-Z 0-9"
                className={`${inputCls} mt-1 font-bold tracking-widest`}
              />
            </label>
            <label className={labelCls}>
              Expira (opcional, fecha futura)
              <input
                type="datetime-local"
                value={form.expiresAt}
                onChange={(event) => setForm((prev) => ({ ...prev, expiresAt: event.target.value }))}
                className={`${inputCls} mt-1`}
              />
            </label>
          </div>
          <label className={labelCls}>
            Descripción / mensaje interno
            <textarea
              value={form.description}
              onChange={(event) => setForm((prev) => ({ ...prev, description: event.target.value }))}
              rows={2}
              maxLength={500}
              className={`${inputCls} mt-1 resize-y`}
            />
          </label>
          {form.kind === 'cc' && (
            <p className="rounded-lg border border-fuchsia-400/20 bg-fuchsia-400/[0.05] px-2.5 py-2 text-[8px] leading-relaxed text-fuchsia-200/80">
              CC Code: se canjea cada día (UTC), exige cuenta con etiqueta <strong>cc</strong> validada por soporte y
              admite límite de uso simultáneo y límite por cuenta. Un PROMO no se puede reutilizar en la misma cuenta.
            </p>
          )}

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <p className="text-[8px] font-black uppercase tracking-widest text-emerald-300/80">
                Recompensas (se entregan automáticamente al canjear)
              </p>
              <button
                type="button"
                className={btnGhost}
                onClick={() =>
                  setForm((prev) => ({
                    ...prev,
                    rewards: [...prev.rewards, defaultRewardDraft('secret', resolvedSite)],
                  }))
                }
                disabled={form.rewards.length >= 12}
              >
                + Recompensa
              </button>
            </div>
            {form.rewards.map((reward, index) => (
              <div key={index} className="rounded-lg border border-white/10 bg-white/[0.02] p-2.5">
                <div className="flex flex-wrap items-end gap-2">
                  <label className={`${labelCls} min-w-[150px] flex-1`}>
                    Tipo
                    <select
                      value={reward.type}
                      onChange={(event) => {
                        const next = defaultRewardDraft(event.target.value, resolvedSite);
                        setForm((prev) => ({
                          ...prev,
                          rewards: prev.rewards.map((item, i) =>
                            i === index ? { ...next, params: { ...next.params } } : item,
                          ),
                        }));
                      }}
                      className={`${inputCls} mt-1`}
                    >
                      {REWARD_TYPE_OPTIONS.map((option) => (
                        <option key={option.id} value={option.id}>
                          {option.label}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className={`${labelCls} min-w-[130px] flex-1`}>
                    Canal de entrega
                    {reward.type === 'beatz' || reward.type === 'item' ? (
                      <input value="MuzicMania (fijo)" disabled className={`${inputCls} mt-1 opacity-60`} />
                    ) : (
                      <select
                        value={reward.channel}
                        onChange={(event) => {
                          const channel = event.target.value;
                          updateReward(index, {
                            channel,
                            ...(reward.type === 'plan'
                              ? { params: { ...reward.params, plan: planOptions(channel)[0] } }
                              : {}),
                          });
                        }}
                        className={`${inputCls} mt-1`}
                      >
                        {(reward.type === 'plan' ? ['muzicmania', 'ciszubot'] : CHANNEL_OPTIONS).map((channel) => (
                          <option key={channel} value={channel}>
                            {channel === 'all' ? 'Todas (global)' : siteLabel(channel)}
                          </option>
                        ))}
                      </select>
                    )}
                  </label>
                  {form.rewards.length > 1 && (
                    <button
                      type="button"
                      className={btnDanger}
                      onClick={() =>
                        setForm((prev) => ({
                          ...prev,
                          rewards: prev.rewards.filter((_, i) => i !== index),
                        }))
                      }
                    >
                      Quitar
                    </button>
                  )}
                </div>

                <div className="mt-2 grid gap-2 sm:grid-cols-2">
                  {reward.type === 'secret' && (
                    <>
                      <label className={labelCls}>
                        Mensaje del secreto
                        <input
                          value={reward.params.message ?? ''}
                          onChange={(event) => updateRewardParam(index, 'message', event.target.value)}
                          placeholder="Secreto desbloqueado: ..."
                          className={`${inputCls} mt-1`}
                        />
                      </label>
                      <label className={labelCls}>
                        Nombre del canal / marca
                        <input
                          value={reward.params.channel_name ?? ''}
                          onChange={(event) => updateRewardParam(index, 'channel_name', event.target.value)}
                          placeholder="Ciszu Network / Ciszuko Antony"
                          className={`${inputCls} mt-1`}
                        />
                      </label>
                      <label className={labelCls}>
                        URL del canal (opcional)
                        <input
                          value={reward.params.url ?? ''}
                          onChange={(event) => updateRewardParam(index, 'url', event.target.value)}
                          placeholder="https://..."
                          className={`${inputCls} mt-1`}
                        />
                      </label>
                      <label className={labelCls}>
                        Variante visual (opcional)
                        <input
                          value={reward.params.variant ?? ''}
                          onChange={(event) => updateRewardParam(index, 'variant', event.target.value)}
                          placeholder="ciszunetwork / ciszukoantony"
                          className={`${inputCls} mt-1`}
                        />
                      </label>
                    </>
                  )}
                  {reward.type === 'beatz' && (
                    <label className={labelCls}>
                      Cantidad de Beatz (MuzicMania)
                      <input
                        type="number"
                        min={1}
                        value={reward.params.amount ?? ''}
                        onChange={(event) => updateRewardParam(index, 'amount', event.target.value)}
                        className={`${inputCls} mt-1`}
                      />
                    </label>
                  )}
                  {reward.type === 'item' && (
                    <>
                      <label className={labelCls}>
                        Slug o asset_key del artículo (MuzicMania)
                        <input
                          value={reward.params.slug ?? ''}
                          onChange={(event) => updateRewardParam(index, 'slug', event.target.value)}
                          placeholder="slug del artículo"
                          className={`${inputCls} mt-1`}
                        />
                      </label>
                      <label className={labelCls}>
                        Nombre visible (opcional)
                        <input
                          value={reward.params.name ?? ''}
                          onChange={(event) => updateRewardParam(index, 'name', event.target.value)}
                          className={`${inputCls} mt-1`}
                        />
                      </label>
                    </>
                  )}
                  {reward.type === 'discount' && (
                    <>
                      <label className={labelCls}>
                        Código de descuento existente (opcional, lo vincula)
                        <input
                          value={reward.params.discount_code ?? ''}
                          onChange={(event) =>
                            updateRewardParam(index, 'discount_code', event.target.value.toUpperCase().replace(/[^A-Z0-9_-]/g, '').slice(0, 40))
                          }
                          placeholder="BETA-CISZUBOT-GOLD / descuento particular"
                          className={`${inputCls} mt-1`}
                        />
                      </label>
                      <label className={labelCls}>
                        Porcentaje si no vincula código (1-100)
                        <input
                          type="number"
                          min={1}
                          max={100}
                          value={reward.params.percent ?? ''}
                          onChange={(event) => updateRewardParam(index, 'percent', event.target.value)}
                          className={`${inputCls} mt-1`}
                        />
                      </label>
                      <label className={labelCls}>
                        Aplica a (opcional para porcentaje inline)
                        <input
                          value={reward.params.applies_to ?? ''}
                          onChange={(event) => updateRewardParam(index, 'applies_to', event.target.value)}
                          placeholder="tienda / premium / general"
                          className={`${inputCls} mt-1`}
                        />
                      </label>
                    </>
                  )}
                  {reward.type === 'plan' && (
                    <label className={labelCls}>
                      Plan a otorgar
                      <select
                        value={reward.params.plan ?? planOptions(reward.channel)[0]}
                        onChange={(event) => updateRewardParam(index, 'plan', event.target.value)}
                        className={`${inputCls} mt-1`}
                      >
                        {planOptions(reward.channel).map((plan) => (
                          <option key={plan} value={plan}>
                            {plan}
                          </option>
                        ))}
                      </select>
                    </label>
                  )}
                  {reward.type === 'creator' && (
                    <label className={labelCls}>
                      Etiqueta del código de creador
                      <input
                        value={reward.params.label ?? ''}
                        onChange={(event) => updateRewardParam(index, 'label', event.target.value)}
                        className={`${inputCls} mt-1`}
                      />
                    </label>
                  )}
                </div>
              </div>
            ))}
          </div>

          <div className="grid gap-2.5 sm:grid-cols-3">
            <label className={labelCls}>
              Límite máximo de canjes (0 = sin límite)
              <input
                type="number"
                min={0}
                value={form.maxRedemptions}
                onChange={(event) => setForm((prev) => ({ ...prev, maxRedemptions: event.target.value }))}
                className={`${inputCls} mt-1`}
              />
            </label>
            {form.kind === 'cc' && (
              <>
                <label className={labelCls}>
                  Límite por cuenta (diario)
                  <input
                    type="number"
                    min={1}
                    value={form.perAccountLimit}
                    onChange={(event) => setForm((prev) => ({ ...prev, perAccountLimit: event.target.value }))}
                    className={`${inputCls} mt-1`}
                  />
                </label>
                <label className={labelCls}>
                  Límite de cuentas simultáneas (0 = sin límite)
                  <input
                    type="number"
                    min={0}
                    value={form.maxConcurrent}
                    onChange={(event) => setForm((prev) => ({ ...prev, maxConcurrent: event.target.value }))}
                    className={`${inputCls} mt-1`}
                  />
                </label>
              </>
            )}
          </div>

          {form.category === 'creator' && (
            <div className="grid gap-2.5 sm:grid-cols-2">
              <label className={labelCls}>
                Usuario del creador
                <input
                  value={form.creatorUsername}
                  onChange={(event) => setForm((prev) => ({ ...prev, creatorUsername: event.target.value }))}
                  className={`${inputCls} mt-1`}
                />
              </label>
              <label className={labelCls}>
                Nombre visible del creador
                <input
                  value={form.creatorLabel}
                  onChange={(event) => setForm((prev) => ({ ...prev, creatorLabel: event.target.value }))}
                  className={`${inputCls} mt-1`}
                />
              </label>
            </div>
          )}

          <details className="rounded-lg border border-white/10 bg-black/20 p-2.5">
            <summary className="cursor-pointer text-[8px] font-black uppercase tracking-widest text-emerald-300/80">
              Filtros y etiquetas (país, IDs, tags)
            </summary>
            <div className="mt-2 grid gap-2.5 sm:grid-cols-2">
              <label className={labelCls}>
                Países permitidos (coma, ej. VE, US)
                <input
                  value={form.allowedCountries}
                  onChange={(event) => setForm((prev) => ({ ...prev, allowedCountries: event.target.value }))}
                  className={`${inputCls} mt-1`}
                />
              </label>
              <label className={labelCls}>
                Países bloqueados (coma)
                <input
                  value={form.blockedCountries}
                  onChange={(event) => setForm((prev) => ({ ...prev, blockedCountries: event.target.value }))}
                  className={`${inputCls} mt-1`}
                />
              </label>
              <label className={labelCls}>
                Etiquetas de cuenta requeridas (coma; cc se añade en CC)
                <input
                  value={form.requiredTags}
                  onChange={(event) => setForm((prev) => ({ ...prev, requiredTags: event.target.value }))}
                  placeholder="cc, creador, ..."
                  className={`${inputCls} mt-1`}
                />
              </label>
              <div className="rounded-lg border border-white/10 bg-white/[0.02] px-2.5 py-2 text-[8px] leading-relaxed text-white/40">
                Listas de IDs permitidos/bloqueados: se gestionan desde devcon (CLI) por ser datos sensibles. En el panel
                web crea con alcance solo de esta web.{' '}
                {editingCode
                  ? 'Al editar se conservan los IDs existentes.'
                  : 'Sin filtros de IDs al crear desde el panel.'}
              </div>
            </div>
          </details>

          <div className="flex flex-wrap gap-2">
            <button type="button" className={btnCls} onClick={() => void submitForm()} disabled={busy}>
              {busy ? 'Guardando…' : editingCode ? 'Guardar cambios' : 'Crear código'}
            </button>
            {editingCode && (
              <button
                type="button"
                className={btnGhost}
                onClick={() => {
                  resetForm();
                  setInnerView('active');
                }}
                disabled={busy}
              >
                Cancelar edición
              </button>
            )}
          </div>
        </div>
      )}

      {innerView === 'detail' && detailData && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="font-header text-lg font-black tracking-widest text-white">{detailData.code.code}</p>
            <button type="button" className={btnGhost} onClick={() => {
              setInnerView('active');
              setDetailData(null);
            }}>
              Volver
            </button>
          </div>
          <div className="grid gap-1.5 rounded-xl border border-white/10 bg-black/30 p-3 text-[9px] leading-relaxed text-white/55 sm:grid-cols-2">
            <p><strong className="text-white">Tipo:</strong> {PROMO_KIND_LABELS[detailData.code.kind as keyof typeof PROMO_KIND_LABELS] ?? detailData.code.kind} · {categoryLabel(detailData.code.category)}</p>
            <p><strong className="text-white">Estado:</strong> {STATUS_LABEL[detailData.code.status] ?? detailData.code.status} · {detailData.code.times_redeemed} canje(s) · límite {detailData.code.max_redemptions || '∞'}</p>
            <p><strong className="text-white">Creado por:</strong> {detailData.code.created_by_label} ({detailData.code.created_by_email || 'sistema'}) · {detailData.code.created_by_role} · {detailData.code.created_via} · {detailData.code.created_website === 'global' ? 'global' : siteLabel(detailData.code.created_website)}</p>
            <p><strong className="text-white">Fecha creación:</strong> {new Date(detailData.code.created_at).toLocaleString('es-VE')} · <strong className="text-white">Alcance:</strong> {(detailData.code.scope_websites ?? []).map(siteLabel).join(', ')}</p>
            <p><strong className="text-white">Aprobación:</strong> {detailData.code.approval_status} {detailData.code.approved_at ? `· ${new Date(detailData.code.approved_at).toLocaleString('es-VE')} · ${detailData.code.approved_by_email || ''}` : ''} {detailData.code.approval_note ? `· ${detailData.code.approval_note}` : ''}</p>
            <p><strong className="text-white">Códigos registrados por el creador:</strong> {detailData.creatorTelemetry?.registeredCodes ?? '—'}</p>
            <p><strong className="text-white">Expiración:</strong> {detailData.code.expires_at ? new Date(detailData.code.expires_at).toLocaleString('es-VE') : 'sin fecha'}{detailData.code.expired_at ? ` · expirado manual ${new Date(detailData.code.expired_at).toLocaleString('es-VE')}` : ''}{detailData.code.deleted_at ? ` · eliminado ${new Date(detailData.code.deleted_at).toLocaleString('es-VE')}` : ''}</p>
            <p><strong className="text-white">Recompensas:</strong> {(detailData.code.rewards ?? []).map((r, i) => `${i + 1}) ${describePromoReward(r)}`).join(' · ') || '—'}</p>
          </div>
          <div>
            <p className="text-[8px] font-black uppercase tracking-widest text-emerald-300/80">
              Registros de uso ({detailData.redemptions.length})
            </p>
            {detailData.redemptions.length === 0 ? (
              <p className="mt-1 text-[9px] text-white/35">Sin canjes todavía.</p>
            ) : (
              <ul className="mt-1.5 max-h-48 space-y-1.5 overflow-y-auto pr-1">
                {detailData.redemptions.map((row) => (
                  <li key={String(row.id)} className="rounded-lg border border-white/10 bg-black/30 px-2.5 py-1.5 text-[8px] text-white/50">
                    <span className="font-bold text-white/75">{String(row.username || row.user_id)}</span> · {String(row.website)} ·{' '}
                    {new Date(String(row.created_at)).toLocaleString('es-VE')} · {String(row.kind)} · {String(row.country || 'sin país')}
                    <span className="block text-white/35">
                      ID: {String(row.user_id)} · recompensas: {Array.isArray(row.rewards_snapshot) ? (row.rewards_snapshot as Array<Record<string, unknown>>).map((r) => describePromoReward(r as { type: string; channel?: string; params?: Record<string, unknown> })).join(' · ') : '—'}
                    </span>
                  </li>
                ))}
              </ul>
            )}
            <p className="mt-2 text-[8px] font-black uppercase tracking-widest text-emerald-300/80">
              Auditoría ({detailData.audit.length})
            </p>
            <ul className="mt-1.5 max-h-40 space-y-1 overflow-y-auto pr-1">
              {detailData.audit.map((row) => (
                <li key={String(row.id)} className="text-[8px] text-white/40">
                  <strong className="text-white/70">{String(row.action)}</strong> · {String(row.actor_label || row.actor_email || 'sistema')}
                  {row.actor_role ? ` (${String(row.actor_role)})` : ''} · {new Date(String(row.created_at)).toLocaleString('es-VE')}
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}

      {innerView === 'requests' && (
        <div className="space-y-3">
          <div className="rounded-xl border border-white/10 bg-black/30 p-3">
            <p className="text-[8px] font-black uppercase tracking-widest text-cyan-300/80">
              Validación de cuenta CC / etiquetas (soporte)
            </p>
            <p className="mt-1 text-[8px] text-white/40">
              Añade o quita etiquetas de cuenta (ej. <strong>cc</strong>) para habilitar códigos CC a cuentas validadas
              por soporte. También se añaden al aprobar una solicitud de cuenta CC con usuario vinculado.
            </p>
            <div className="mt-2 grid gap-2 sm:grid-cols-4">
              <input
                value={tagUserId}
                onChange={(event) => setTagUserId(event.target.value)}
                placeholder="UUID de la cuenta"
                className={`${inputCls} sm:col-span-2`}
              />
              <input
                value={tagValue}
                onChange={(event) => setTagValue(event.target.value.toLowerCase())}
                placeholder="Etiqueta (cc)"
                className={inputCls}
              />
              <input
                value={tagNote}
                onChange={(event) => setTagNote(event.target.value)}
                placeholder="Nota (opcional)"
                className={inputCls}
              />
            </div>
            <div className="mt-2 flex flex-wrap gap-1.5">
              <button type="button" className={btnCls} onClick={() => void tagAccount('add')} disabled={busy}>
                Añadir etiqueta
              </button>
              <button type="button" className={btnGhost} onClick={() => void tagAccount('remove')} disabled={busy}>
                Quitar etiqueta
              </button>
            </div>
          </div>

          {requests.length === 0 ? (
            <p className="text-[9px] text-white/35">Sin solicitudes de {siteLabel(resolvedSite)} todavía.</p>
          ) : (
            requests.map((row) => (
              <article key={row.id} className="rounded-xl border border-white/10 bg-black/35 p-3 text-[9px]">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="font-bold text-white/85">
                    {row.kind === 'cc_account' ? 'Validación de cuenta CC' : 'Código de creador'} ·{' '}
                    <span className="text-white/50">{row.requester_name} ({row.requester_email})</span>
                  </p>
                  <span
                    className={`rounded-full border px-2 py-0.5 text-[7px] font-black uppercase tracking-widest ${
                      row.status === 'pending'
                        ? 'border-fuchsia-400/40 bg-fuchsia-400/10 text-fuchsia-200'
                        : row.status === 'approved'
                          ? 'border-emerald-400/40 bg-emerald-400/10 text-emerald-200'
                          : 'border-rose-400/40 bg-rose-400/10 text-rose-200'
                    }`}
                  >
                    {row.status}
                  </span>
                </div>
                <p className="mt-1 text-white/50">
                  Web: {siteLabel(row.website)} · {new Date(row.created_at).toLocaleString('es-VE')}
                  {row.creator_username ? ` · @${row.creator_username}` : ''}
                  {row.creator_url ? ` · ${row.creator_url}` : ''}
                  {row.user_id ? ` · cuenta: ${row.user_id}` : ' · solicitante anónimo'}
                </p>
                <p className="mt-1 whitespace-pre-wrap text-white/60">{row.reason}</p>
                {row.review_note && <p className="mt-1 text-white/40">Nota de revisión: {row.review_note}</p>}
                {row.status === 'pending' && (
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    <button
                      type="button"
                      className={btnCls}
                      onClick={() => void reviewRequest(row.id, 'approve')}
                      disabled={busy}
                    >
                      Aprobar
                    </button>
                    <button
                      type="button"
                      className={btnDanger}
                      onClick={() => void reviewRequest(row.id, 'reject')}
                      disabled={busy}
                    >
                      Rechazar
                    </button>
                  </div>
                )}
              </article>
            ))
          )}
        </div>
      )}

      {(innerView === 'active' || innerView === 'expired' || innerView === 'pending' || innerView === 'history') && (
        <div className="space-y-2">
          {loading && codes.length === 0 ? (
            <p className="text-[9px] font-bold text-white/40">Cargando códigos…</p>
          ) : filteredCodes.length === 0 ? (
            <p className="rounded-lg border border-dashed border-white/10 px-3 py-4 text-center text-[9px] text-white/35">
              {innerView === 'active'
                ? 'Sin códigos activos. Crea uno o revisa Pendientes.'
                : innerView === 'expired'
                  ? 'Sin códigos expirados.'
                  : innerView === 'pending'
                    ? 'Sin códigos pendientes de aprobación.'
                    : 'Sin códigos registrados.'}
            </p>
          ) : (
            filteredCodes.map(renderCodeCard)
          )}
        </div>
      )}
    </div>
  );
}

export default PromoStaffPanel;
