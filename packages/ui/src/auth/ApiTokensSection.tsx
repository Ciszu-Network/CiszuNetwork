'use client';

/**
 * ApiTokensSection — gestión de API tokens personales desde Seguridad de la cuenta.
 *
 * Se muestra en las 4 webs dentro de `AccountSettingsPanel` (y en la pestaña
 * Seguridad de MuzicMania). Cada token pertenece solo a esta web (`site`),
 * se muestra completo UNA vez al crearlo y siempre exige 2FA al crearse.
 */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { AccountSettingsSupabase } from './AccountSettingsPanel';
import { SmartSaveConfirmModal } from '../smartSave/SmartSave';
import { Icon } from '../Icon';
import CiszuCheckbox from './CiszuCheckbox';
import { useSecurityGate } from './SecurityVerification';
import { describeWebAuthnError, detectWebAuthnCapabilities } from './webauthnSupport';
import {
  SECURITY_FACTOR_META,
  allowedSecurityFactors,
  describeSecurityWait,
  filterSecurityCodeInput,
  isValidSecurityCode,
  normalizeSecurityCode,
  securityCodeFormatError,
  type SecurityFactor,
} from './securityLevels';

interface TokenScope {
  id: string;
  label: string;
  description: string;
  group: string;
  icon?: string;
}

interface TokenRow {
  id: string;
  website: string;
  name: string;
  description: string;
  token_prefix: string;
  scopes: string[];
  expires_at: string | null;
  paused_at: string | null;
  revoked_at: string | null;
  last_used_at: string | null;
  last_used_ip: string | null;
  use_count: number;
  created_mfa_type: string | null;
  created_at: string;
  updated_at: string;
  status: 'active' | 'paused' | 'expired' | 'revoked';
}

interface TokenEvent {
  id: number;
  token_id?: string;
  token_name: string;
  token_prefix: string;
  action: string;
  ip?: string | null;
  created_at: string;
}

interface TokenListPayload {
  success?: boolean;
  error?: string;
  prefix?: string;
  scopes?: TokenScope[];
  expiries?: Array<{ id: string; label: string }>;
  tokens?: TokenRow[];
  events?: TokenEvent[];
}

interface OtpDeliveryState {
  active: boolean;
  resendsRemaining: number | null;
  waitUntil: number;
}

export interface ApiTokensSectionProps {
  supabase: AccountSettingsSupabase;
  site: string;
  siteName?: string;
  apiBase?: string;
}

const box = 'rounded-2xl border border-border bg-card p-5';
const input =
  'w-full rounded-xl border border-border bg-surface px-3 py-2.5 text-sm text-ink outline-none transition focus:border-neon-blue';
const primary =
  'inline-flex items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-neon-blue via-[#6600ff] to-neon-pink px-4 py-2 font-header text-[10px] font-black uppercase tracking-widest text-white transition-transform hover:scale-[1.02] active:scale-95 disabled:opacity-50';
const ghost =
  'inline-flex items-center justify-center gap-1.5 rounded-xl border border-border px-3 py-2 font-header text-[9px] font-black uppercase tracking-widest text-muted transition hover:text-ink disabled:opacity-50';
const smallBtn =
  'inline-flex items-center justify-center gap-1.5 rounded-lg border border-border px-2.5 py-1.5 text-[8px] font-black uppercase tracking-widest text-muted transition hover:text-ink disabled:opacity-40';

const STATUS_LABEL: Record<TokenRow['status'], string> = {
  active: 'Activo',
  paused: 'Pausado',
  expired: 'Expirado',
  revoked: 'Revocado',
};

const STATUS_STYLE: Record<TokenRow['status'], string> = {
  active: 'border-emerald-400/40 bg-emerald-400/10 text-emerald-300',
  paused: 'border-amber-400/40 bg-amber-400/10 text-amber-300',
  expired: 'border-rose-400/35 bg-rose-400/10 text-rose-300',
  revoked: 'border-white/15 bg-white/5 text-muted',
};

const ACTION_LABEL: Record<string, string> = {
  created: 'creado',
  paused: 'pausado',
  resumed: 'reanudado',
  renewed: 'renovado',
  updated: 'editado',
  update: 'editado',
  rollback: 'rollback',
  deleted: 'eliminado',
};

const SCOPE_ICON_BY_ID: Record<string, string> = {
  'profile:read': 'person',
  'profile:write': 'edit',
  'support:write': 'support',
  'contact:write': 'envelope',
  'feedback:write': 'comment',
  'levels:read': 'music',
  'levels:write': 'image',
  'albums:read': 'stack',
  'albums:write': 'palette',
  'likes:write': 'heart',
  'comments:write': 'comment',
  'messages:write': 'message',
  'follows:write': 'people',
  'friends:write': 'handshake',
  'groups:manage': 'group',
  'social:manage': 'settings',
  'reports:write': 'flag',
  'dashboard:read': 'monitor',
  'dashboard:write': 'settings',
  'premium:read': 'crown',
  all: 'shield',
};

const SCOPE_ICON_BY_GROUP: Record<string, string> = {
  General: 'shield',
  Cuenta: 'person',
  Soporte: 'support',
  MuzicMania: 'music',
  Comunidad: 'people',
  CiszuBot: 'robot',
};

const EMPTY_EMAIL_OTP: OtpDeliveryState = { active: false, resendsRemaining: null, waitUntil: 0 };
const SMS_MAX_RESENDS = 3;
const OTP_RESEND_COOLDOWN_MS = 60_000;

function scopeIcon(scope: TokenScope): string {
  return scope.icon || SCOPE_ICON_BY_ID[scope.id] || SCOPE_ICON_BY_GROUP[scope.group] || 'key';
}

function groupIcon(group: string): string {
  return SCOPE_ICON_BY_GROUP[group] || 'key';
}

function scopeEntries(scopes: string[], catalog: TokenScope[]) {
  if (scopes.includes('all')) return [{ id: 'all', label: 'Todo', icon: SCOPE_ICON_BY_ID.all }];
  return scopes.map((id) => {
    const def = catalog.find((scope) => scope.id === id);
    return { id, label: def?.label ?? id, icon: def ? scopeIcon(def) : 'key' };
  });
}

function fmtDate(value: string | null | undefined) {
  if (!value) return '—';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '—' : date.toLocaleString();
}

interface IconSelectOption<T extends string> {
  value: T;
  label: string;
  icon: string;
  hint?: string;
}

function IconSelect<T extends string>({
  value,
  options,
  onChange,
  ariaLabel,
  className = '',
}: {
  value: T;
  options: Array<IconSelectOption<T>>;
  onChange: (value: T) => void;
  ariaLabel: string;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    if (!open) return;
    const onDoc = (event: PointerEvent) => {
      if (ref.current && !ref.current.contains(event.target as Node)) setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    document.addEventListener('pointerdown', onDoc);
    window.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onDoc);
      window.removeEventListener('keydown', onKey);
    };
  }, [open]);
  const current = options.find((option) => option.value === value) ?? options[0];
  return (
    <div ref={ref} className={`relative ${className}`}>
      <button
        type="button"
        aria-label={ariaLabel}
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => setOpen((state) => !state)}
        className="flex w-full items-center gap-2 rounded-xl border border-border bg-black/20 px-2.5 py-2 text-left text-[10px] font-bold uppercase tracking-widest text-ink outline-none transition hover:border-neon-blue/50 focus-visible:border-neon-blue"
      >
        <Icon name={current?.icon ?? 'sort'} size={13} className="shrink-0 text-neon-blue" />
        <span className="min-w-0 flex-1 truncate">{current?.label ?? 'Seleccionar'}</span>
        <svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" strokeWidth="2.5" className={`shrink-0 text-muted transition-transform ${open ? 'rotate-180' : ''}`} aria-hidden="true">
          <polyline points="6 9 12 15 18 9" />
        </svg>
      </button>
      {open && (
        <div role="listbox" aria-label={ariaLabel} className="absolute right-0 z-[70] mt-1 min-w-[220px] overflow-hidden rounded-xl border border-border bg-[#0a0c14] p-1 shadow-[0_18px_50px_rgba(0,0,0,0.65)]">
          {options.map((option) => {
            const selected = option.value === value;
            return (
              <button
                key={option.value}
                type="button"
                role="option"
                aria-selected={selected}
                onClick={() => {
                  onChange(option.value);
                  setOpen(false);
                }}
                className={`flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left transition ${
                  selected ? 'bg-neon-blue/15 text-ink' : 'text-muted hover:bg-white/5 hover:text-ink'
                }`}
              >
                <span className={`grid h-6 w-6 shrink-0 place-items-center rounded-md border ${selected ? 'border-neon-blue/50 bg-neon-blue/15 text-neon-blue' : 'border-border/70 bg-black/20 text-muted'}`}>
                  <Icon name={option.icon} size={12} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-[9px] font-black uppercase tracking-widest">{option.label}</span>
                  {option.hint && <span className="mt-0.5 block text-[8px] font-medium normal-case tracking-normal text-muted">{option.hint}</span>}
                </span>
                {selected && <Icon name="check" size={12} className="shrink-0 text-neon-blue" />}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

/* ── Selector de alcances (crear/editar token) ──────────────────────────── */

type ScopeSort = 'group' | 'az' | 'za';

interface ScopeSelectorProps {
  site?: string;
  catalog: TokenScope[];
  allDefinition?: TokenScope;
  selected: Set<string>;
  allSelected: boolean;
  disabled?: boolean;
  onAllChange: (checked: boolean) => void;
  onToggle: (id: string) => void;
}

function ScopeSelector({
  site,
  catalog,
  allDefinition,
  selected,
  allSelected,
  disabled = false,
  onAllChange,
  onToggle,
}: ScopeSelectorProps) {
  const [query, setQuery] = useState('');
  const [sortBy, setSortBy] = useState<ScopeSort>('group');
  const [groupFilter, setGroupFilter] = useState<Set<string> | null>(null);
  const [onlySelected, setOnlySelected] = useState(false);

  const groups = useMemo(() => {
    const map = new Map<string, TokenScope[]>();
    for (const scope of catalog) {
      const group = scope.group || 'General';
      const list = map.get(group);
      if (list) list.push(scope);
      else map.set(group, [scope]);
    }
    return Array.from(map.entries()).map(([name, scopes]) => ({ name, scopes, icon: groupIcon(name) }));
  }, [catalog]);

  const groupNames = useMemo(() => groups.map((group) => group.name), [groups]);

  const groupStats = useMemo(() => {
    const stats = new Map<string, { total: number; selected: number }>();
    for (const group of groups) {
      const total = group.scopes.length;
      const selectedCount = allSelected ? total : group.scopes.filter((scope) => selected.has(scope.id)).length;
      stats.set(group.name, { total, selected: selectedCount });
    }
    return stats;
  }, [groups, selected, allSelected]);

  const normalizedQuery = query.trim().toLowerCase();

  const filteredGroups = useMemo(() => {
    const matches = (scope: TokenScope) => {
      if (onlySelected && !allSelected && !selected.has(scope.id)) return false;
      if (!normalizedQuery) return true;
      return [scope.label, scope.description, scope.id, scope.group].some((value) =>
        String(value || '').toLowerCase().includes(normalizedQuery),
      );
    };
    let list = groups
      .filter((group) => groupFilter === null || groupFilter.has(group.name))
      .map((group) => ({ ...group, scopes: group.scopes.filter(matches) }))
      .filter((group) => group.scopes.length > 0);
    if (sortBy === 'az') {
      list = list
        .map((group) => ({ ...group, scopes: [...group.scopes].sort((a, b) => a.label.localeCompare(b.label, 'es')) }))
        .sort((a, b) => a.name.localeCompare(b.name, 'es'));
    } else if (sortBy === 'za') {
      list = list
        .map((group) => ({ ...group, scopes: [...group.scopes].sort((a, b) => b.label.localeCompare(a.label, 'es')) }))
        .sort((a, b) => b.name.localeCompare(a.name, 'es'));
    }
    return list;
  }, [groups, groupFilter, normalizedQuery, onlySelected, selected, allSelected, sortBy]);

  const visibleCount = filteredGroups.reduce((total, group) => total + group.scopes.length, 0);
  const totalSelected = allSelected ? catalog.length : selected.size;

  const toggleGroup = (name: string, checked: boolean) => {
    setGroupFilter((prev) => {
      const next = prev === null ? new Set(groupNames) : new Set(prev);
      if (checked) next.add(name);
      else next.delete(name);
      return next;
    });
  };

  const clearFilters = () => {
    setQuery('');
    setGroupFilter(null);
    setOnlySelected(false);
  };

  return (
    <div className="mt-4 rounded-2xl border border-border bg-surface/40 p-3">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="flex flex-wrap items-center gap-2 text-[10px] font-black uppercase tracking-widest text-ink">
            <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-lg border border-neon-blue/40 bg-neon-blue/10 text-neon-blue">
              <Icon name="shield" size={13} />
            </span>
            Alcances
            <span className="rounded-full border border-border bg-black/20 px-2 py-0.5 text-[8px] font-black tracking-widest text-muted">
              {totalSelected}/{catalog.length}
            </span>
          </p>
          {allDefinition && <p className="mt-1 max-w-xl text-[9px] leading-relaxed text-muted">{allDefinition.description}</p>}
        </div>
        <CiszuCheckbox
          site={site}
          checked={allSelected}
          disabled={disabled}
          onChange={(event) => onAllChange(event.target.checked)}
          className="rounded-xl border border-border bg-card/70 px-3 py-2 transition hover:border-neon-blue/50"
          label={
            <span className="inline-flex items-center gap-1.5 text-[10px] font-black uppercase tracking-widest text-ink">
              <Icon name="verified" size={13} className="text-neon-blue" />
              Todo
            </span>
          }
        />
      </div>

      <div className="mt-3 grid gap-2 md:grid-cols-[minmax(0,1fr)_auto]">
        <div className="relative">
          <span className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-muted">
            <Icon name="search" size={13} />
          </span>
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Buscar permisos por nombre, descripción o ID…"
            aria-label="Buscar alcances"
            className="w-full rounded-xl border border-border bg-black/20 py-2 pl-8 pr-8 text-[11px] text-ink outline-none transition focus:border-neon-blue"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              aria-label="Limpiar búsqueda"
              className="absolute right-2 top-1/2 -translate-y-1/2 rounded-md p-1 text-muted transition hover:text-ink"
            >
              <Icon name="close" size={11} />
            </button>
          )}
        </div>
        <IconSelect
          value={sortBy}
          onChange={setSortBy}
          ariaLabel="Ordenar alcances"
          className="min-w-[170px]"
          options={[
            { value: 'group', label: 'Por sección', icon: 'stack', hint: 'Agrupar por tipo de permiso' },
            { value: 'az', label: 'Nombre A-Z', icon: 'sort', hint: 'Orden alfabético ascendente' },
            { value: 'za', label: 'Nombre Z-A', icon: 'refresh', hint: 'Orden alfabético descendente' },
          ]}
        />
      </div>

      <div className="mt-2 rounded-xl border border-border/70 bg-black/10 p-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="flex items-center gap-1.5 text-[9px] font-black uppercase tracking-widest text-muted">
            <Icon name="settings" size={11} /> Filtrar por tipo
          </p>
          <div className="flex flex-wrap items-center gap-1">
            <button
              type="button"
              onClick={() => setOnlySelected((value) => !value)}
              aria-pressed={onlySelected}
              className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[8px] font-black uppercase tracking-widest transition ${
                onlySelected
                  ? 'border-neon-blue/60 bg-neon-blue/15 text-ink'
                  : 'border-border text-muted hover:text-ink'
              }`}
            >
              <Icon name="check" size={10} /> Solo seleccionados
            </button>
            {groupFilter !== null && (
              <button
                type="button"
                onClick={() => setGroupFilter(null)}
                className="inline-flex items-center gap-1 rounded-full border border-border px-2 py-0.5 text-[8px] font-black uppercase tracking-widest text-muted transition hover:text-ink"
              >
                <Icon name="check" size={10} /> Todos los tipos
              </button>
            )}
          </div>
        </div>
        <div className="mt-2 grid gap-1.5 sm:grid-cols-2 lg:grid-cols-3">
          {groups.map((group) => {
            const stats = groupStats.get(group.name) ?? { total: 0, selected: 0 };
            const checked = groupFilter === null || groupFilter.has(group.name);
            return (
              <CiszuCheckbox
                key={group.name}
                site={site}
                checked={checked}
                onChange={(event) => toggleGroup(group.name, event.target.checked)}
                className="w-full rounded-lg border border-border/70 bg-card/50 px-2.5 py-1.5 transition hover:border-neon-blue/40"
                labelClassName="flex-1"
                label={
                  <span className="flex w-full items-center gap-1.5 text-[9px] font-bold text-ink">
                    <Icon name={group.icon} size={12} className="shrink-0 text-neon-blue" />
                    <span className="truncate">{group.name}</span>
                    <span className="ml-auto rounded-full border border-border bg-black/20 px-1.5 py-0.5 text-[8px] font-black text-muted">
                      {stats.selected}/{stats.total}
                    </span>
                  </span>
                }
              />
            );
          })}
        </div>
      </div>

      <div className="mt-2.5 flex flex-wrap items-center justify-between gap-1.5 text-[9px] font-bold uppercase tracking-widest text-muted">
        <span>
          {visibleCount} permiso{visibleCount === 1 ? '' : 's'} visibles
        </span>
        {(query || groupFilter !== null || onlySelected) && (
          <button
            type="button"
            onClick={clearFilters}
            className="inline-flex items-center gap-1 rounded-full border border-border px-2 py-0.5 text-[8px] font-black text-muted transition hover:text-ink"
          >
            <Icon name="refresh" size={10} /> Limpiar filtros
          </button>
        )}
      </div>

      {allSelected && (
        <p className="mt-2 flex items-start gap-1.5 rounded-lg border border-neon-blue/25 bg-neon-blue/5 px-2 py-1.5 text-[9px] text-muted">
          <Icon name="info" size={11} className="mt-0.5 shrink-0 text-neon-blue" />
          <span>«Todo» incluye todos los permisos de esta web. Desmárcalo para elegir permisos individuales.</span>
        </p>
      )}

      {filteredGroups.length === 0 ? (
        <div className="mt-3 rounded-xl border border-dashed border-border p-4 text-center text-[10px] text-muted">
          <Icon name="search" size={16} className="mx-auto mb-1 opacity-50" />
          <p>No hay permisos que coincidan con la búsqueda o los filtros.</p>
          <button
            type="button"
            onClick={clearFilters}
            className="mt-2 inline-flex items-center gap-1 rounded-lg border border-border px-2.5 py-1 text-[8px] font-black uppercase tracking-widest text-ink transition hover:border-neon-blue/50"
          >
            <Icon name="refresh" size={11} /> Limpiar filtros
          </button>
        </div>
      ) : (
        <div className="mt-3 space-y-3">
          {filteredGroups.map((group) => (
            <section key={group.name} aria-label={`Permisos de ${group.name}`}>
              <div className="mb-1.5 flex items-center gap-2">
                <span className="inline-flex h-6 w-6 items-center justify-center rounded-lg border border-border bg-black/25 text-neon-blue">
                  <Icon name={group.icon} size={12} />
                </span>
                <h4 className="text-[9px] font-black uppercase tracking-[0.2em] text-muted">{group.name}</h4>
                <span className="h-px flex-1 bg-border/70" />
                <span className="rounded-full border border-border bg-black/20 px-2 py-0.5 text-[8px] font-black text-muted">
                  {group.scopes.length}
                </span>
              </div>
              <div className="grid gap-1.5 sm:grid-cols-2">
                {group.scopes.map((scope) => {
                  const isChecked = allSelected || selected.has(scope.id);
                  const isLocked = disabled || allSelected;
                  return (
                    <CiszuCheckbox
                      key={scope.id}
                      site={site}
                      disabled={isLocked}
                      checked={isChecked}
                      onChange={() => onToggle(scope.id)}
                      className={`w-full rounded-xl border p-2.5 transition ${
                        isChecked ? 'border-neon-blue/40 bg-neon-blue/[0.06]' : 'border-border/70 bg-card/40'
                      } ${isLocked ? 'cursor-not-allowed' : 'hover:border-neon-blue/50 hover:bg-surface/70'}`}
                      align="start"
                      labelClassName="flex-1"
                      label={
                        <span className="flex min-w-0 items-start gap-2.5">
                          <span
                            className={`mt-0.5 inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border ${
                              isChecked
                                ? 'border-neon-blue/50 bg-neon-blue/15 text-neon-blue'
                                : 'border-border bg-black/20 text-muted'
                            }`}
                          >
                            <Icon name={scopeIcon(scope)} size={14} />
                          </span>
                          <span className="min-w-0">
                            <span className="flex flex-wrap items-center gap-1.5 text-[10px] font-bold text-ink">
                              {scope.label}
                              <code className="rounded border border-border/60 bg-black/20 px-1 py-0.5 font-mono text-[8px] text-muted">
                                {scope.id}
                              </code>
                            </span>
                            <span className="mt-0.5 block text-[9px] leading-snug text-muted">{scope.description}</span>
                          </span>
                        </span>
                      }
                    />
                  );
                })}
              </div>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}

/* ── Componente principal ───────────────────────────────────────────────── */

export default function ApiTokensSection({
  supabase,
  site,
  siteName = 'CISZU ID',
  apiBase = '/api/account/api-tokens',
}: ApiTokensSectionProps) {
  const [data, setData] = useState<TokenListPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [confirmTokenAction, setConfirmTokenAction] = useState<{ kind: 'rollback' | 'delete'; token: TokenRow } | null>(null);
  const security = useSecurityGate({ supabase, siteName });

  // Crear
  const [createOpen, setCreateOpen] = useState(false);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [expiresIn, setExpiresIn] = useState('1d');
  const [selectedScopes, setSelectedScopes] = useState<Set<string>>(() => new Set());
  const [allScopes, setAllScopes] = useState(false);
  const [mfaMethods, setMfaMethods] = useState<SecurityFactor[]>([]);
  const [mfaLoading, setMfaLoading] = useState(false);
  const [mfaMethod, setMfaMethod] = useState<SecurityFactor | ''>('');
  const [mfaCode, setMfaCode] = useState('');
  const [mfaChallengeId, setMfaChallengeId] = useState('');
  const [mfaHint, setMfaHint] = useState('');
  const [mfaError, setMfaError] = useState('');
  const [mfaSending, setMfaSending] = useState(false);
  const [createError, setCreateError] = useState('');
  const [emailOtp, setEmailOtp] = useState<OtpDeliveryState>(EMPTY_EMAIL_OTP);
  const [smsOtp, setSmsOtp] = useState<OtpDeliveryState>(EMPTY_EMAIL_OTP);
  const [clock, setClock] = useState(0);

  // Token recién creado (se muestra una sola vez)
  const [createdToken, setCreatedToken] = useState<{ token: string; tokenInfo: TokenRow } | null>(null);
  const [copied, setCopied] = useState(false);

  // Renovar
  const [renewToken, setRenewToken] = useState<TokenRow | null>(null);
  const [renewExpiry, setRenewExpiry] = useState('7d');

  // Editar
  const [editToken, setEditToken] = useState<TokenRow | null>(null);
  const [editName, setEditName] = useState('');
  const [editDescription, setEditDescription] = useState('');
  const [editScopes, setEditScopes] = useState<Set<string>>(() => new Set());
  const [editAll, setEditAll] = useState(false);

  const authHeaders = useCallback(async (json = false): Promise<Record<string, string>> => {
    const { data: sessionData } = await supabase.auth.getSession();
    const token = sessionData.session?.access_token;
    if (!token) throw new Error('Sesión no disponible. Vuelve a iniciar sesión.');
    return {
      ...(json ? { 'Content-Type': 'application/json' } : {}),
      Authorization: `Bearer ${token}`,
    };
  }, [supabase]);

  const apiCall = useCallback(async (path = '', init: RequestInit = {}) => {
    const headers = await authHeaders(Boolean(init.body));
    const res = await fetch(`${apiBase}${path}`, { ...init, headers: { ...headers, ...(init.headers || {}) } });
    const payload = (await res.json().catch(() => ({}))) as Record<string, any>;
    if (!res.ok || payload.success === false) {
      const err = new Error(String(payload.detail || payload.error || `HTTP ${res.status}`)) as Error & { code?: string };
      err.code = String(payload.error || `http_${res.status}`);
      throw err;
    }
    return payload;
  }, [apiBase, authHeaders]);

  const refresh = useCallback(async () => {
    setError(null);
    try {
      const payload = (await apiCall()) as TokenListPayload;
      setData(payload);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'No se pudieron cargar los API tokens.');
    } finally {
      setLoading(false);
    }
  }, [apiCall]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  useEffect(() => {
    if (!createOpen && !renewToken) return;
    const timer = window.setInterval(() => setClock(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [createOpen, renewToken]);

  const catalog = useMemo(() => (data?.scopes ?? []).filter((scope) => scope.id !== 'all'), [data?.scopes]);
  const allDefinition = useMemo(() => (data?.scopes ?? []).find((scope) => scope.id === 'all'), [data?.scopes]);
  const expiries = data?.expiries ?? [
    { id: '1d', label: '1 día' },
    { id: '7d', label: '7 días' },
    { id: '30d', label: '30 días' },
    { id: '90d', label: '90 días' },
    { id: '365d', label: '1 año' },
    { id: 'never', label: 'Nunca (requiere 2FA)' },
  ];
  const expiryIcon = (id: string) => (id === '1d' ? 'timer' : id === '7d' ? 'calendar' : id === 'never' ? 'shield' : id === '365d' ? 'star' : 'clock');

  const loadEmailOtpStatus = useCallback(async () => {
    try {
      const headers = await authHeaders();
      const res = await fetch('/api/auth/2fa/status', { headers });
      const payload = (await res.json().catch(() => ({}))) as {
        success?: boolean;
        active?: boolean;
        state?: string;
        resendWaitMs?: number;
        resendsRemaining?: number;
      };
      if (!res.ok || payload.success === false) return;
      const active = payload.active === true && payload.state === 'valid';
      const waitMs = Math.max(0, Number(payload.resendWaitMs ?? 0) || 0);
      setEmailOtp({
        active,
        resendsRemaining:
          typeof payload.resendsRemaining === 'number' ? payload.resendsRemaining : active ? 3 : null,
        waitUntil: active && waitMs > 0 ? Date.now() + waitMs : 0,
      });
    } catch {
      /* el estado se sincroniza al pulsar enviar/reenviar */
    }
  }, [authHeaders]);

  const loadMfaMethods = useCallback(async () => {
    setMfaLoading(true);
    try {
      const headers = await authHeaders();
      const res = await fetch('/api/auth/mfa/status', { headers });
      const payload = (await res.json().catch(() => ({}))) as {
        available?: string[];
        recoveryRemaining?: number;
        factors?: Array<{ type?: string; label?: string }>;
      };
      const raw = Array.isArray(payload.available) ? payload.available.map(String) : [];
      const available: SecurityFactor[] = [];
      for (const method of ['email', 'totp', 'sms', 'webauthn'] as const) {
        if (raw.includes(method)) available.push(method);
      }
      const hasAnyFactor = raw.length > 0 || (payload.factors?.length ?? 0) > 0;
      const recoveryRemaining = Number(payload.recoveryRemaining ?? 0) || 0;
      if (hasAnyFactor && recoveryRemaining > 0) available.push('recovery');
      // Creación/renovación «Nunca» de API tokens = importancia 2 (niveles 2–4 con fallback).
      const methods = allowedSecurityFactors(available, 2);
      setMfaMethods(methods);
      setMfaMethod((current) =>
        current && methods.includes(current) ? current : methods[0] ?? '',
      );
      if (methods.includes('email')) void loadEmailOtpStatus();
    } catch {
      setMfaMethods([]);
    } finally {
      setMfaLoading(false);
    }
  }, [authHeaders, loadEmailOtpStatus]);

  const resetMfaDelivery = () => {
    setEmailOtp(EMPTY_EMAIL_OTP);
    setSmsOtp(EMPTY_EMAIL_OTP);
    setMfaHint('');
    setMfaError('');
    setMfaSending(false);
    setClock(Date.now());
  };

  const openCreate = () => {
    setName('');
    setDescription('');
    setExpiresIn('1d');
    setSelectedScopes(new Set());
    setAllScopes(false);
    setMfaMethod('');
    setMfaCode('');
    setMfaChallengeId('');
    setCreateError('');
    resetMfaDelivery();
    setCreateOpen(true);
    void loadMfaMethods();
  };

  const selectMfaMethod = (method: SecurityFactor) => {
    if (mfaSending) return;
    setMfaMethod(method);
    setMfaCode('');
    setMfaChallengeId('');
    setMfaHint('');
    setMfaError('');
    setSmsOtp(EMPTY_EMAIL_OTP);
    setEmailOtp(EMPTY_EMAIL_OTP);
    if (method === 'email') void loadEmailOtpStatus();
  };

  const handleMfaCodeChange = (raw: string) => {
    setMfaCode(filterSecurityCodeInput(mfaMethod, raw));
  };

  const sendMfaCode = async () => {
    if (!mfaMethod || mfaSending) return;
    setMfaSending(true);
    setMfaError('');
    setMfaHint('');
    try {
      const headers = await authHeaders(true);
      if (mfaMethod === 'email') {
        const isResend = emailOtp.active;
        const res = await fetch(isResend ? '/api/auth/2fa/resend' : '/api/auth/2fa/generate', { method: 'POST', headers });
        const payload = (await res.json().catch(() => ({}))) as {
          success?: boolean;
          error?: string;
          message?: string;
          state?: string;
          waitMs?: number;
          suspendedForMs?: number;
          resendsRemaining?: number;
        };
        if (!res.ok || payload.success === false) {
          const waitMs = Number(payload.waitMs ?? 0) || Number(payload.suspendedForMs ?? 0) || 0;
          if (waitMs > 0) {
            setEmailOtp((prev) => ({
              ...prev,
              active: isResend || payload.state === 'cooldown' ? true : prev.active,
              resendsRemaining:
                typeof payload.resendsRemaining === 'number' ? payload.resendsRemaining : prev.resendsRemaining,
              waitUntil: Date.now() + waitMs,
            }));
          }
          throw new Error(
            payload.message ||
              payload.error ||
              (isResend ? 'No se pudo reenviar el código al correo.' : 'No se pudo enviar el código al correo.'),
          );
        }
        setEmailOtp({
          active: true,
          resendsRemaining: typeof payload.resendsRemaining === 'number' ? payload.resendsRemaining : null,
          waitUntil: Date.now() + OTP_RESEND_COOLDOWN_MS,
        });
        setMfaHint(
          isResend
            ? 'Código reenviado a tu correo. Revisa tu bandeja de entrada.'
            : 'Código enviado a tu correo (formato C-123 434). Revisa tu bandeja de entrada.',
        );
      } else if (mfaMethod === 'sms') {
        const isResend = smsOtp.active;
        const res = await fetch('/api/auth/mfa/sms/challenge', { method: 'POST', headers });
        const payload = (await res.json().catch(() => ({}))) as {
          success?: boolean;
          error?: string;
          challengeId?: string;
          phoneHint?: string;
        };
        if (!res.ok || payload.success === false || !payload.challengeId) {
          throw new Error(payload.error || 'No se pudo enviar el SMS.');
        }
        setMfaChallengeId(payload.challengeId);
        const remaining = isResend ? Math.max(0, (smsOtp.resendsRemaining ?? SMS_MAX_RESENDS) - 1) : SMS_MAX_RESENDS;
        setSmsOtp({ active: true, resendsRemaining: remaining, waitUntil: Date.now() + OTP_RESEND_COOLDOWN_MS });
        setMfaHint(
          isResend
            ? `Código SMS reenviado al teléfono ${payload.phoneHint || ''}.`
            : `Código enviado al teléfono ${payload.phoneHint || ''}.`,
        );
      }
    } catch (cause) {
      setMfaError(cause instanceof Error ? cause.message : 'No se pudo enviar el código 2FA.');
    } finally {
      setMfaSending(false);
    }
  };

  const buildVerificationPayload = async (method: SecurityFactor): Promise<Record<string, unknown>> => {
    if (method === 'webauthn') {
      const caps = await detectWebAuthnCapabilities();
      if (!caps.supported) throw new Error(caps.message || 'Este navegador no soporta passkeys/WebAuthn.');
      const headers = await authHeaders(true);
      const optRes = await fetch('/api/auth/mfa/webauthn/assert/options', {
        method: 'POST',
        headers,
        body: JSON.stringify({ platform_authenticator_available: caps.platformAuthenticatorAvailable }),
      });
      const optPayload = (await optRes.json().catch(() => ({}))) as {
        success?: boolean;
        error?: string;
        challengeId?: string;
        options?: unknown;
      };
      if (!optRes.ok || optPayload.success === false || !optPayload.challengeId) {
        throw new Error(optPayload.error || 'No se pudo iniciar la verificación con passkey.');
      }
      let response: unknown;
      try {
        const { startAuthentication } = await import('@simplewebauthn/browser');
        response = await startAuthentication({ optionsJSON: optPayload.options as never });
      } catch (cause) {
        throw new Error(describeWebAuthnError(cause, caps));
      }
      return {
        mfa_type: 'webauthn',
        mfa_code: '',
        mfa_challenge_id: String(optPayload.challengeId),
        mfa_response: response,
      };
    }
    return {
      mfa_type: method,
      mfa_code: normalizeSecurityCode(method, mfaCode),
      mfa_challenge_id: mfaChallengeId || undefined,
    };
  };

  const submitCreate = async () => {
    setCreateError('');
    if (!name.trim()) return setCreateError('Ponle un nombre al token.');
    const scopes = allScopes ? ['all'] : Array.from(selectedScopes);
    if (scopes.length === 0) return setCreateError('Selecciona al menos un alcance o marca «Todo».');
    if (!mfaMethod) return setCreateError('Activa y elige un método de verificación en dos pasos.');
    if (mfaMethod !== 'webauthn') {
      if (!mfaCode.trim()) return setCreateError('Introduce el código 2FA.');
      if (!isValidSecurityCode(mfaMethod, mfaCode)) return setCreateError(securityCodeFormatError(mfaMethod));
    }
    setBusy('create');
    try {
      const verification = await buildVerificationPayload(mfaMethod);
      const payload = await apiCall('', {
        method: 'POST',
        body: JSON.stringify({
          name: name.trim(),
          description: description.trim(),
          scopes,
          expires_in: expiresIn,
          ...verification,
        }),
      });
      setCreateOpen(false);
      setCreatedToken({ token: String(payload.token), tokenInfo: payload.tokenInfo as TokenRow });
      setCopied(false);
      setMessage('Token creado. Cópialo ahora: no se volverá a mostrar.');
      await refresh();
    } catch (cause) {
      const code = (cause as { code?: string }).code;
      const map: Record<string, string> = {
        mfa_invalid: 'Código 2FA incorrecto o caducado.',
        mfa_required: 'Verificación 2FA obligatoria.',
        mfa_not_configured: 'Activa un método de verificación en dos pasos (correo/OTP, TOTP, SMS o passkey) antes de crear API tokens.',
        mfa_not_available: 'Ese método 2FA no está disponible en tu cuenta.',
        invalid_scopes: 'Alcance inválido.',
        invalid_expiry: 'Expiración inválida.',
        token_limit_reached: 'Llegaste al límite de tokens activos.',
        rate_limited: 'Demasiados intentos. Espera un momento antes de volver a intentarlo.',
      };
      const fallbackMessage = cause instanceof Error ? cause.message : 'No se pudo crear el token.';
      setCreateError(
        code === 'mfa_invalid' && mfaMethod === 'webauthn'
          ? fallbackMessage
          : map[code || ''] || fallbackMessage,
      );
    } finally {
      setBusy(null);
    }
  };

  const toggleScope = (id: string) => {
    setSelectedScopes((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const copyCreated = async () => {
    if (!createdToken) return;
    try {
      await navigator.clipboard.writeText(createdToken.token);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setCreateError('No se pudo copiar al portapapeles; selecciónalo manualmente.');
    }
  };

  const pauseResume = async (token: TokenRow) => {
    if (!(await security.verify(1))) return;
    setBusy(`toggle:${token.id}`);
    setError(null);
    setMessage(null);
    try {
      await apiCall(`/${token.id}`, { method: 'PATCH', body: JSON.stringify({ action: token.paused_at ? 'resume' : 'pause' }) });
      setMessage(token.paused_at ? 'Token reanudado.' : 'Token pausado.');
      await refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'No se pudo actualizar el token.');
    } finally {
      setBusy(null);
    }
  };

  const rollback = async (token: TokenRow) => {
    if (!(await security.verify(1))) return;
    setBusy(`rollback:${token.id}`);
    setError(null);
    setMessage(null);
    try {
      await apiCall(`/${token.id}`, { method: 'PATCH', body: JSON.stringify({ action: 'rollback' }) });
      setMessage('Último cambio revertido.');
      await refresh();
    } catch (cause) {
      const code = (cause as { code?: string }).code;
      setError(code === 'nothing_to_rollback' ? 'No hay cambios previos para revertir.' : (cause instanceof Error ? cause.message : 'No se pudo hacer rollback.'));
    } finally {
      setBusy(null);
    }
  };

  const deleteToken = async (token: TokenRow) => {
    if (!(await security.verify(2))) return;
    setBusy(`delete:${token.id}`);
    setError(null);
    setMessage(null);
    try {
      await apiCall(`/${token.id}`, { method: 'DELETE' });
      setMessage('Token eliminado.');
      await refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'No se pudo eliminar el token.');
    } finally {
      setBusy(null);
    }
  };

  const submitRenew = async () => {
    if (!renewToken) return;
    setError(null);
    if (renewExpiry === 'never') {
      if (mfaMethods.length === 0) return setError('Activa un método 2FA antes de renovar a «Nunca».');
      if (!mfaMethod) return setError('Verifica 2FA para renovar este token como «Nunca».');
      if (mfaMethod !== 'webauthn') {
        if (!mfaCode.trim()) return setError('Verifica 2FA para renovar este token como «Nunca».');
        if (!isValidSecurityCode(mfaMethod, mfaCode)) return setError(securityCodeFormatError(mfaMethod));
      }
    } else if (!(await security.verify(1))) {
      return;
    }
    setBusy(`renew:${renewToken.id}`);
    try {
      const verification =
        renewExpiry === 'never' && mfaMethod ? await buildVerificationPayload(mfaMethod) : {};
      await apiCall(`/${renewToken.id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          action: 'renew',
          expires_in: renewExpiry,
          ...(renewExpiry === 'never' ? verification : {}),
        }),
      });
      setRenewToken(null);
      setMfaCode('');
      setMfaChallengeId('');
      setMessage('Token renovado.');
      await refresh();
    } catch (cause) {
      const code = (cause as { code?: string }).code;
      const map: Record<string, string> = {
        mfa_invalid: 'Código 2FA incorrecto o caducado.',
        mfa_required: 'Verificación 2FA obligatoria para renovar a «Nunca».',
        mfa_not_configured: 'Activa un método 2FA (correo/OTP, TOTP o SMS) antes de renovar a «Nunca».',
        mfa_not_available: 'Ese método 2FA no está disponible en tu cuenta.',
      };
      setError(map[code || ''] || (cause instanceof Error ? cause.message : 'No se pudo renovar el token.'));
    } finally {
      setBusy(null);
    }
  };

  const openRenew = (token: TokenRow) => {
    setRenewToken(token);
    setRenewExpiry('7d');
    setMfaMethod('');
    setMfaCode('');
    setMfaChallengeId('');
    resetMfaDelivery();
    void loadMfaMethods();
  };

  const openEdit = (token: TokenRow) => {
    setEditToken(token);
    setEditName(token.name);
    setEditDescription(token.description || '');
    const isAll = token.scopes.includes('all');
    setEditAll(isAll);
    setEditScopes(new Set(isAll ? [] : token.scopes));
  };

  const submitEdit = async () => {
    if (!editToken) return;
    if (!(await security.verify(2))) return;
    setBusy(`edit:${editToken.id}`);
    setError(null);
    try {
      const scopes = editAll ? ['all'] : Array.from(editScopes);
      if (!editName.trim()) throw new Error('El nombre es obligatorio.');
      if (scopes.length === 0) throw new Error('Selecciona al menos un alcance.');
      await apiCall(`/${editToken.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ action: 'update', name: editName.trim(), description: editDescription.trim(), scopes }),
      });
      setEditToken(null);
      setMessage('Token actualizado.');
      await refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'No se pudo actualizar el token.');
    } finally {
      setBusy(null);
    }
  };

  const renderMfaVerification = (title = 'Verificación 2FA obligatoria') => {
    const nowMs = clock || Date.now();
    const emailWaitMs = Math.max(0, emailOtp.waitUntil - nowMs);
    const smsWaitMs = Math.max(0, smsOtp.waitUntil - nowMs);
    const emailNoResends = emailOtp.active && emailOtp.resendsRemaining === 0;
    const smsNoResends = smsOtp.active && smsOtp.resendsRemaining === 0;
    const emailDisabled = mfaSending || emailWaitMs > 0 || emailNoResends;
    const smsDisabled = mfaSending || smsWaitMs > 0 || smsNoResends;
    const emailLabel = mfaSending
      ? 'Enviando…'
      : !emailOtp.active
        ? 'Enviar código al correo'
        : emailWaitMs > 0
          ? `Reenviar en ${describeSecurityWait(emailWaitMs)}`
          : emailNoResends
            ? 'Sin reenvíos disponibles'
            : 'Reenviar código al correo';
    const smsLabel = mfaSending
      ? 'Enviando…'
      : !smsOtp.active
        ? 'Enviar código SMS'
        : smsWaitMs > 0
          ? `Reenviar en ${describeSecurityWait(smsWaitMs)}`
          : smsNoResends
            ? 'Sin reenvíos disponibles'
            : 'Reenviar código SMS';
    const sendIcon =
      mfaMethod === 'email'
        ? emailOtp.active
          ? 'refresh'
          : 'mail'
        : smsOtp.active
          ? 'refresh'
          : 'smartphone';

    return (
      <div className="mt-4 rounded-2xl border border-amber-400/30 bg-amber-400/5 p-3">
        <p className="flex items-center gap-1.5 text-[10px] font-black uppercase tracking-widest text-amber-200">
          <Icon name="security" size={12} /> {title}
        </p>
        {mfaLoading ? (
          <p className="mt-2 flex items-center gap-2 text-xs text-muted">
            <Icon name="refresh" size={13} className="animate-spin" /> Comprobando métodos 2FA…
          </p>
        ) : mfaMethods.length === 0 ? (
          <div className="mt-2 space-y-2 text-xs leading-relaxed text-amber-100/80">
            <p className="flex items-start gap-2">
              <Icon name="warning" size={14} className="mt-0.5 shrink-0 text-amber-300" />
              <span>
                No tienes un método de verificación compatible configurado. El <strong>correo (OTP)</strong> cuenta como
                2FA: actívalo en Seguridad → <strong>Activar OTP</strong>, confirma el primer código que llegue a tu
                email y quedará guardado en esta cuenta. También puedes usar TOTP, passkey/llave USB, SMS o códigos de
                recuperación.
              </span>
            </p>
            <a href="/settings?tab=security" className="inline-flex items-center gap-1.5 rounded-lg border border-amber-300/45 bg-amber-300/10 px-3 py-1.5 text-[9px] font-black uppercase tracking-widest text-amber-100 transition hover:bg-amber-300/20">
              <Icon name="security" size={12} /> Activar verificación en dos pasos
            </a>
          </div>
        ) : (
          <>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {mfaMethods.map((method) => {
                const meta = SECURITY_FACTOR_META[method];
                return (
                  <button
                    key={method}
                    type="button"
                    disabled={mfaSending}
                    onClick={() => selectMfaMethod(method)}
                    className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-[9px] font-black uppercase tracking-widest transition disabled:opacity-50 ${
                      mfaMethod === method
                        ? 'border-neon-blue/60 bg-neon-blue/15 text-ink'
                        : 'border-border text-muted hover:text-ink'
                    }`}
                  >
                    <Icon name={meta.icon} size={12} /> {meta.short}
                  </button>
                );
              })}
            </div>
            {(mfaMethod === 'email' || mfaMethod === 'sms') && (
              <div className="mt-2 flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  className={ghost}
                  disabled={mfaMethod === 'email' ? emailDisabled : smsDisabled}
                  onClick={() => void sendMfaCode()}
                >
                  <Icon name={sendIcon} size={13} />
                  {mfaMethod === 'email' ? emailLabel : smsLabel}
                </button>
                {mfaMethod === 'email' && emailOtp.active && emailOtp.resendsRemaining !== null && (
                  <span className="inline-flex items-center gap-1 text-[9px] font-bold uppercase tracking-widest text-muted">
                    <Icon name="timer" size={11} /> Reenvíos restantes: {emailOtp.resendsRemaining}
                  </span>
                )}
                {mfaMethod === 'sms' && smsOtp.active && smsOtp.resendsRemaining !== null && (
                  <span className="inline-flex items-center gap-1 text-[9px] font-bold uppercase tracking-widest text-muted">
                    <Icon name="timer" size={11} /> Reenvíos restantes: {smsOtp.resendsRemaining}
                  </span>
                )}
              </div>
            )}
            {mfaHint && (
              <p className="mt-1.5 flex items-start gap-1.5 text-[10px] font-bold text-emerald-300">
                <Icon name="check" size={12} className="mt-0.5 shrink-0" />
                <span>{mfaHint}</span>
              </p>
            )}
            {mfaError && (
              <p className="mt-1.5 flex items-start gap-1.5 text-[10px] font-bold text-rose-300">
                <Icon name="error" size={12} className="mt-0.5 shrink-0" />
                <span>{mfaError}</span>
              </p>
            )}
            {mfaMethod === 'webauthn' ? (
              <p className="mt-2 flex items-start gap-2 rounded-xl border border-border/70 bg-surface/50 p-3 text-[10px] leading-relaxed text-muted">
                <Icon name="security" size={14} className="mt-0.5 shrink-0 text-neon-blue" />
                <span>Se te pedirá confirmar con tu passkey o llave de seguridad al pulsar «Verificar 2FA y crear token».</span>
              </p>
            ) : (
              <>
                <input
                  className={`${input} mt-2 text-center ${mfaMethod === 'email' ? 'tracking-[0.18em]' : mfaMethod === 'recovery' ? 'tracking-[0.2em]' : 'tracking-[0.3em]'}`}
                  value={mfaCode}
                  onChange={(event) => handleMfaCodeChange(event.target.value)}
                  maxLength={mfaMethod === 'email' ? 12 : mfaMethod === 'recovery' ? 11 : 6}
                  placeholder={mfaMethod === 'email' ? 'C-132 722' : mfaMethod === 'recovery' ? 'XXXXX-XXXXX' : '000000'}
                  inputMode={mfaMethod === 'email' || mfaMethod === 'recovery' ? 'text' : 'numeric'}
                  autoComplete="one-time-code"
                  autoCapitalize="characters"
                  spellCheck={false}
                  aria-label="Código 2FA"
                />
                <p className="mt-1 flex items-start gap-1.5 text-[9px] text-muted">
                  <Icon name="info" size={11} className="mt-0.5 shrink-0" />
                  <span>
                    {mfaMethod === 'email' && 'Pide el código y escríbelo con o sin el prefijo C- (ej. C-132 722 o 132722).'}
                    {mfaMethod === 'totp' && 'Código actual de tu app autenticadora.'}
                    {mfaMethod === 'sms' && 'Envía el SMS y escribe el código recibido.'}
                    {mfaMethod === 'recovery' && 'Usa un código de recuperación sin usar.'}
                  </span>
                </p>
              </>
            )}
          </>
        )}
      </div>
    );
  };

  const tokens = data?.tokens ?? [];
  const events = data?.events ?? [];

  return (
    <section className={box} data-testid="api-tokens-section">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="font-header text-sm font-black uppercase tracking-widest text-ink">API tokens · {siteName}</h3>
          <p className="mt-1 text-xs leading-relaxed text-muted">
            Tokens personales para usar las APIs de <strong className="text-ink">{siteName}</strong> sin exponer tu contraseña ni tu sesión.
            Cada token solo funciona en esta web. El valor completo se muestra una sola vez.
          </p>
        </div>
        <button type="button" className={primary} onClick={openCreate}>
          <Icon name="add" size={13} /> Crear token
        </button>
      </div>

      {data?.prefix && (
        <p className="mt-2 text-[10px] font-bold uppercase tracking-widest text-muted">
          Prefijo de esta web: <span className="text-ink">{data.prefix}-</span> · Formato <span className="text-ink">czak&lt;letra&gt;-...</span>
        </p>
      )}
      {error && <p className="mt-3 rounded-xl border border-rose-400/25 bg-rose-400/5 px-3 py-2 text-xs font-bold text-rose-300">{error}</p>}
      {message && <p className="mt-3 rounded-xl border border-emerald-400/25 bg-emerald-400/5 px-3 py-2 text-xs font-bold text-emerald-300">{message}</p>}

      <details className="mt-4 rounded-xl border border-border bg-surface/50 p-3">
        <summary className="cursor-pointer text-[10px] font-black uppercase tracking-widest text-ink">Guía de uso</summary>
        <div className="mt-3 space-y-2 text-[11px] leading-relaxed text-muted">
          <p>Envía el token en la cabecera <code className="rounded bg-black/30 px-1 text-ink">Authorization: Bearer czak...-...</code> contra las APIs de esta web.</p>
          <pre className="overflow-x-auto rounded-xl border border-border bg-black/40 p-3 text-[10px] text-emerald-200">{`curl -H "Authorization: Bearer ${data?.prefix || 'czakm'}-..." \\\n  ${typeof window !== 'undefined' ? window.location.origin : ''}/api/albums`}</pre>
          <ul className="list-disc space-y-1 pl-5">
            <li>El token solo sirve en <strong className="text-ink">{siteName}</strong>; en otra web del ecosistema es rechazado.</li>
            <li>Los alcances limitan qué acciones puede hacer. «Todo» no permite jugar, reclamar recompensas, comprar ni gestionar tu cuenta.</li>
            <li>Al crear un token siempre se exige 2FA. La expiración por defecto es 1 día; «Nunca» solo se permite tras verificar 2FA.</li>
            <li>El valor completo no vuelve a mostrarse: cópialo y guárdalo en un lugar seguro. Si se pierde, elimina el token y crea otro.</li>
            <li>Puedes pausarlo, renovarlo (extender su expiración), revertir su último cambio (rollback), editarlo o eliminarlo.</li>
          </ul>
        </div>
      </details>

      {loading ? (
        <p className="mt-4 flex items-center gap-2 text-xs text-muted">
          <Icon name="refresh" size={13} className="animate-spin" /> Cargando tokens…
        </p>
      ) : tokens.length === 0 ? (
        <p className="mt-4 rounded-xl border border-dashed border-border p-4 text-center text-xs text-muted">Aún no tienes API tokens en {siteName}.</p>
      ) : (
        <div className="mt-4 space-y-2">
          {tokens.map((token) => (
            <article key={token.id} className="rounded-xl border border-border bg-surface/40 p-3">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-sm font-bold text-ink">{token.name}</p>
                    <span className={`rounded-full border px-2 py-0.5 text-[8px] font-black uppercase tracking-widest ${STATUS_STYLE[token.status]}`}>{STATUS_LABEL[token.status]}</span>
                  </div>
                  {token.description && <p className="mt-0.5 text-[11px] text-muted">{token.description}</p>}
                  <p className="mt-1 text-[10px] font-mono text-muted">{token.token_prefix}…</p>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  <button type="button" className={smallBtn} disabled={busy !== null || token.status === 'expired'} onClick={() => void pauseResume(token)}>
                    <Icon name={token.paused_at ? 'play' : 'pause'} size={11} />
                    {token.paused_at ? 'Reanudar' : 'Pausar'}
                  </button>
                  <button type="button" className={smallBtn} disabled={busy !== null || token.status === 'expired'} onClick={() => openRenew(token)}>
                    <Icon name="refresh" size={11} /> Renovar
                  </button>
                  <button type="button" className={smallBtn} disabled={busy !== null} onClick={() => setConfirmTokenAction({ kind: 'rollback', token })}>
                    <Icon name="history" size={11} /> Rollback
                  </button>
                  <button type="button" className={smallBtn} disabled={busy !== null} onClick={() => openEdit(token)}>
                    <Icon name="edit" size={11} /> Editar
                  </button>
                  <button type="button" className={`${smallBtn} !text-rose-300`} disabled={busy !== null} onClick={() => setConfirmTokenAction({ kind: 'delete', token })}>
                    <Icon name="delete" size={11} /> Eliminar
                  </button>
                </div>
              </div>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {scopeEntries(token.scopes, catalog).map((entry) => (
                  <span key={entry.id} className="inline-flex items-center gap-1 rounded-full border border-border bg-black/20 px-2 py-0.5 text-[8px] font-black uppercase tracking-widest text-muted">
                    <Icon name={entry.icon} size={10} /> {entry.label}
                  </span>
                ))}
              </div>
              <p className="mt-2 text-[9px] font-bold uppercase tracking-widest text-muted">
                Creado: {fmtDate(token.created_at)} · Expira: {token.expires_at ? fmtDate(token.expires_at) : 'Nunca (con 2FA)'} · Último uso: {token.last_used_at ? fmtDate(token.last_used_at) : 'Nunca'} · Usos: {token.use_count}
              </p>
            </article>
          ))}
        </div>
      )}

      {events.length > 0 && (
        <details className="mt-4 rounded-xl border border-border bg-surface/40 p-3">
          <summary className="cursor-pointer text-[10px] font-black uppercase tracking-widest text-ink">Historial de tokens ({events.length})</summary>
          <div className="mt-2 space-y-1.5">
            {events.map((event) => (
              <div key={event.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border/70 px-2.5 py-1.5 text-[10px] text-muted">
                <span>
                  <strong className="text-ink">{event.token_name || event.token_prefix}</strong> · {ACTION_LABEL[event.action] || event.action}
                  {event.ip ? ` · ${event.ip}` : ''}
                </span>
                <span>{fmtDate(event.created_at)}</span>
              </div>
            ))}
          </div>
        </details>
      )}

      {/* Modal crear token */}
      {createOpen && (
        <div className="fixed inset-0 z-[260] flex items-center justify-center bg-black/75 p-4 backdrop-blur-md" role="dialog" aria-modal="true" aria-label="Crear API token" onClick={() => setCreateOpen(false)}>
          <div className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-3xl border border-border bg-card p-5 shadow-2xl" onClick={(event) => event.stopPropagation()}>
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="text-[9px] font-black uppercase tracking-[0.25em] text-brand-300">API tokens · {siteName}</p>
                <h3 className="flex items-center gap-2 font-header text-xl font-black uppercase tracking-widest text-ink">
                  <Icon name="key" size={18} className="text-neon-blue" /> Crear token
                </h3>
              </div>
              <button type="button" className={ghost} onClick={() => setCreateOpen(false)}>
                <Icon name="close" size={12} /> Cerrar
              </button>
            </div>

            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <label className="block">
                <span className="mb-1 flex items-center gap-1.5 text-[9px] font-black uppercase tracking-widest text-muted"><Icon name="key" size={11} className="text-neon-blue" /> Nombre *</span>
                <div className="relative">
                  <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted"><Icon name="key" size={13} /></span>
                  <input className={`${input} pl-9`} value={name} onChange={(event) => setName(event.target.value)} maxLength={80} placeholder="Ej. CI automática / Script de subida" />
                </div>
              </label>
              <div className="block">
                <span className="mb-1 flex items-center gap-1.5 text-[9px] font-black uppercase tracking-widest text-muted"><Icon name="calendar" size={11} className="text-neon-blue" /> Expiración</span>
                <IconSelect
                  value={expiresIn}
                  onChange={setExpiresIn}
                  ariaLabel="Expiración del token"
                  options={expiries.map((option) => ({
                    value: option.id,
                    label: `${option.label}${option.id === '1d' ? ' (por defecto)' : ''}`,
                    icon: expiryIcon(option.id),
                    hint: option.id === 'never' ? 'Requiere verificación 2FA' : option.id === '1d' ? 'Recomendado por defecto' : 'Duración del token',
                  }))}
                />
              </div>
            </div>
            <label className="mt-3 block">
              <span className="mb-1 flex items-center gap-1.5 text-[9px] font-black uppercase tracking-widest text-muted"><Icon name="message" size={11} className="text-neon-blue" /> Descripción</span>
              <div className="relative">
                <span className="pointer-events-none absolute left-3 top-3 text-muted"><Icon name="message" size={13} /></span>
                <textarea className={`${input} resize-none pl-9`} rows={2} value={description} onChange={(event) => setDescription(event.target.value)} maxLength={300} placeholder="¿Para qué lo vas a usar?" />
              </div>
            </label>

            <ScopeSelector
              site={site}
              catalog={catalog}
              allDefinition={allDefinition}
              selected={selectedScopes}
              allSelected={allScopes}
              onAllChange={(checked) => {
                setAllScopes(checked);
                if (checked) setSelectedScopes(new Set());
              }}
              onToggle={toggleScope}
            />

            {renderMfaVerification()}

            {createError && <p className="mt-3 rounded-xl border border-rose-400/25 bg-rose-400/5 px-3 py-2 text-xs font-bold text-rose-300">{createError}</p>}
            <div className="mt-4 flex flex-wrap justify-end gap-2">
              <button type="button" className={ghost} onClick={() => setCreateOpen(false)}>
                <Icon name="close" size={12} /> Cancelar
              </button>
              <button type="button" className={primary} disabled={busy === 'create' || mfaMethods.length === 0} onClick={() => void submitCreate()}>
                <Icon name={busy === 'create' ? 'refresh' : 'verified'} size={13} className={busy === 'create' ? 'animate-spin' : ''} />
                {busy === 'create' ? 'Creando…' : 'Verificar 2FA y crear token'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal token recién creado (única vez) */}
      {createdToken && (
        <div className="fixed inset-0 z-[270] flex items-center justify-center bg-black/80 p-4 backdrop-blur-md" role="dialog" aria-modal="true" aria-label="Token creado">
          <div className="w-full max-w-xl rounded-3xl border border-emerald-400/35 bg-card p-5 shadow-2xl">
            <p className="flex items-center gap-1.5 text-[9px] font-black uppercase tracking-[0.25em] text-emerald-300">
              <Icon name="verified" size={12} /> Token creado
            </p>
            <h3 className="mt-1 font-header text-lg font-black uppercase tracking-widest text-ink">{createdToken.tokenInfo?.name}</h3>
            <p className="mt-1 text-xs leading-relaxed text-muted">
              Copia este token ahora. Por seguridad <strong className="text-ink">no volverá a mostrarse</strong> cuando cierres este modal.
            </p>
            <div className="mt-3 flex items-center gap-2 rounded-xl border border-border bg-black/40 p-3">
              <code className="min-w-0 flex-1 break-all text-xs text-emerald-200">{createdToken.token}</code>
              <button type="button" className={primary} onClick={() => void copyCreated()}>
                <Icon name={copied ? 'check' : 'copy'} size={13} /> {copied ? '¡Copiado!' : 'Copiar'}
              </button>
            </div>
            <p className="mt-2 text-[10px] font-bold uppercase tracking-widest text-muted">
              Expira: {createdToken.tokenInfo?.expires_at ? fmtDate(createdToken.tokenInfo.expires_at) : 'Nunca (verificado con 2FA)'} · Alcances: {scopeEntries(createdToken.tokenInfo?.scopes ?? [], catalog).map((entry) => entry.label).join(', ')}
            </p>
            <div className="mt-4 flex justify-end">
              <button type="button" className={primary} onClick={() => { setCreatedToken(null); setCopied(false); }}>
                <Icon name="check" size={13} /> Ya lo copié, cerrar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal renovar */}
      {renewToken && (
        <div className="fixed inset-0 z-[260] flex items-center justify-center bg-black/75 p-4 backdrop-blur-md" role="dialog" aria-modal="true" onClick={() => setRenewToken(null)}>
          <div className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-3xl border border-border bg-card p-5 shadow-2xl" onClick={(event) => event.stopPropagation()}>
            <h3 className="flex items-center gap-2 font-header text-lg font-black uppercase tracking-widest text-ink">
              <Icon name="refresh" size={16} className="text-neon-blue" /> Renovar token
            </h3>
            <p className="mt-1 text-xs text-muted">«{renewToken.name}» ({renewToken.token_prefix}…). Renovar extiende la expiración sin cambiar el valor del token.</p>
            <div className="mt-3 block">
              <span className="mb-1 flex items-center gap-1.5 text-[9px] font-black uppercase tracking-widest text-muted"><Icon name="timer" size={11} className="text-neon-blue" /> Nueva duración</span>
              <IconSelect
                value={renewExpiry}
                onChange={setRenewExpiry}
                ariaLabel="Nueva duración del token"
                options={expiries.map((option) => ({
                  value: option.id,
                  label: option.label,
                  icon: expiryIcon(option.id),
                  hint: option.id === 'never' ? 'Requiere verificación 2FA' : 'Extiende la expiración',
                }))}
              />
            </div>
            {renewExpiry === 'never' && renderMfaVerification('Verificación 2FA obligatoria para «Nunca»')}
            {error && <p className="mt-3 rounded-xl border border-rose-400/25 bg-rose-400/5 px-3 py-2 text-xs font-bold text-rose-300">{error}</p>}
            <div className="mt-4 flex justify-end gap-2">
              <button type="button" className={ghost} onClick={() => setRenewToken(null)}>
                <Icon name="close" size={12} /> Cancelar
              </button>
              <button type="button" className={primary} disabled={busy !== null} onClick={() => void submitRenew()}>
                <Icon name="refresh" size={13} /> Renovar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal editar */}
      {editToken && (
        <div className="fixed inset-0 z-[260] flex items-center justify-center bg-black/75 p-4 backdrop-blur-md" role="dialog" aria-modal="true" onClick={() => setEditToken(null)}>
          <div className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-3xl border border-border bg-card p-5 shadow-2xl" onClick={(event) => event.stopPropagation()}>
            <h3 className="flex items-center gap-2 font-header text-lg font-black uppercase tracking-widest text-ink">
              <Icon name="edit" size={16} className="text-neon-blue" /> Editar token
            </h3>
            <p className="mt-1 text-xs text-muted">Cambia nombre, descripción o alcances de «{editToken.token_prefix}…». El valor del token no cambia.</p>
            <label className="mt-3 block">
              <span className="mb-1 flex items-center gap-1.5 text-[9px] font-black uppercase tracking-widest text-muted"><Icon name="key" size={11} className="text-neon-blue" /> Nombre</span>
              <input className={input} value={editName} onChange={(event) => setEditName(event.target.value)} maxLength={80} placeholder="Nombre del token" />
            </label>
            <label className="mt-3 block">
              <span className="mb-1 flex items-center gap-1.5 text-[9px] font-black uppercase tracking-widest text-muted"><Icon name="message" size={11} className="text-neon-blue" /> Descripción</span>
              <textarea className={`${input} resize-none`} rows={2} value={editDescription} onChange={(event) => setEditDescription(event.target.value)} maxLength={300} placeholder="Descripción o uso del token" />
            </label>
            <ScopeSelector
              site={site}
              catalog={catalog}
              allDefinition={allDefinition}
              selected={editScopes}
              allSelected={editAll}
              onAllChange={(checked) => {
                setEditAll(checked);
                if (checked) setEditScopes(new Set());
              }}
              onToggle={(id) =>
                setEditScopes((prev) => {
                  const next = new Set(prev);
                  if (next.has(id)) next.delete(id);
                  else next.add(id);
                  return next;
                })
              }
            />
            <div className="mt-4 flex justify-end gap-2">
              <button type="button" className={ghost} onClick={() => setEditToken(null)}>
                <Icon name="close" size={12} /> Cancelar
              </button>
              <button type="button" className={primary} disabled={busy !== null} onClick={() => void submitEdit()}>
                <Icon name={busy !== null ? 'refresh' : 'check'} size={13} className={busy !== null ? 'animate-spin' : ''} /> Guardar cambios
              </button>
            </div>
          </div>
        </div>
      )}

      {security.modal}
      <SmartSaveConfirmModal
        open={Boolean(confirmTokenAction)}
        title={confirmTokenAction?.kind === 'delete' ? 'Eliminar API token' : 'Revertir último cambio del token'}
        description={
          confirmTokenAction?.kind === 'delete'
            ? `¿Eliminar definitivamente el token «${confirmTokenAction.token.name}»? Las integraciones que lo usen dejarán de funcionar.`
            : `¿Revertir el último cambio del token «${confirmTokenAction?.token.name ?? ''}»?`
        }
        confirmLabel={confirmTokenAction?.kind === 'delete' ? 'Eliminar token' : 'Revertir'}
        danger={confirmTokenAction?.kind === 'delete'}
        busy={busy !== null}
        onCancel={() => setConfirmTokenAction(null)}
        onConfirm={() => {
          const action = confirmTokenAction;
          setConfirmTokenAction(null);
          if (!action) return;
          if (action.kind === 'delete') void deleteToken(action.token);
          else void rollback(action.token);
        }}
      />
    </section>
  );
}
