import { supabase } from '@/config/supabase';

async function authHeaders(extra: Record<string, string> = {}): Promise<Record<string, string>> {
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  return { ...extra, ...(token ? { Authorization: `Bearer ${token}` } : {}) };
}

async function request<T>(input: string, init: RequestInit = {}): Promise<T> {
  const headers = await authHeaders({
    ...(init.body ? { 'Content-Type': 'application/json' } : {}),
    ...(init.headers as Record<string, string> | undefined),
  });
  const response = await fetch(input, { ...init, headers, cache: 'no-store' });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error(String((data as any)?.message ?? (data as any)?.error ?? 'request_failed')) as Error & { code?: string; status?: number };
    error.code = (data as any)?.error;
    error.status = response.status;
    throw error;
  }
  return data as T;
}

export interface SupportMessage {
  id: string;
  ticket_id: string;
  author_id: string | null;
  author_role: 'user' | 'staff' | 'system';
  author_name: string | null;
  body: string;
  is_internal: boolean;
  created_at: string;
  author?: ProfileSummary | null;
}

export interface ProfileSummary {
  id: string;
  username: string | null;
  display_name: string | null;
  avatar_url: string | null;
  level?: number | null;
  role?: string | null;
}

export interface SupportTicket {
  id: string;
  ref: string;
  user_id: string;
  subject: string;
  username: string | null;
  display_name: string | null;
  email: string | null;
  region: string | null;
  contact_type: string | null;
  category: string | null;
  sub_category: string | null;
  message: string | null;
  status: string;
  priority: string;
  assigned_to: string | null;
  user_unread: boolean;
  staff_unread: boolean;
  user_unread_count?: number;
  staff_unread_count?: number;
  created_at: string;
  updated_at: string;
  last_message_at: string;
  message_count: number;
  last_message: SupportMessage | null;
  reporter?: ProfileSummary | null;
}

export interface ReportRecord {
  id: string;
  reporter_id: string;
  target_id: string | null;
  target_type: string;
  target_ref: string | null;
  reason: string;
  explanation: string;
  evidence_url: string | null;
  status: string;
  priority: string;
  resolution: string | null;
  created_at: string;
  updated_at: string;
  reporter?: ProfileSummary | null;
  target?: ProfileSummary | null;
  appeals: Array<{ id: string; message: string; status: string; created_at: string; resolution?: string | null }>;
}

export function fetchTickets(scope: 'mine' | 'staff', filters: { status?: string; q?: string } = {}) {
  const params = new URLSearchParams({ scope });
  if (filters.status) params.set('status', filters.status);
  if (filters.q) params.set('q', filters.q);
  return request<{ tickets: SupportTicket[] }>(`/api/support/tickets?${params.toString()}`);
}

export function fetchTicket(id: string) {
  return request<{ ticket: SupportTicket; messages: SupportMessage[]; staff: boolean; role: string | null }>(`/api/support/tickets/${id}`);
}

export function createTicket(input: Record<string, unknown>) {
  return request<{ ok: boolean; id: string; ref: string }>('/api/support/tickets', { method: 'POST', body: JSON.stringify(input) });
}

export function sendTicketMessage(id: string, body: string, internal = false) {
  return request<{ ok: boolean; message: SupportMessage }>(`/api/support/tickets/${id}/messages`, {
    method: 'POST',
    body: JSON.stringify({ body, internal }),
  });
}

export function updateTicket(id: string, patch: Record<string, unknown>) {
  return request<{ ok: boolean }>(`/api/support/tickets/${id}`, { method: 'PATCH', body: JSON.stringify(patch) });
}

export function deleteTicket(id: string) {
  return request<{ ok: boolean }>(`/api/support/tickets/${id}`, { method: 'DELETE' });
}

export function fetchReports(scope: 'mine' | 'received' | 'staff', filters: { status?: string; q?: string } = {}) {
  const params = new URLSearchParams({ scope });
  if (filters.status) params.set('status', filters.status);
  if (filters.q) params.set('q', filters.q);
  return request<{ reports: ReportRecord[]; staff: boolean }>(`/api/reports?${params.toString()}`);
}

export function createReport(input: Record<string, unknown>) {
  return request<{ ok: boolean; id: string; strike?: boolean; strike_idx?: number }>('/api/reports', {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

export function updateReport(id: string, patch: Record<string, unknown>) {
  return request<{ ok: boolean }>(`/api/reports/${id}`, { method: 'PATCH', body: JSON.stringify(patch) });
}

export function appealReport(id: string, message: string) {
  return request<{ ok: boolean }>(`/api/reports/${id}/appeal`, { method: 'POST', body: JSON.stringify({ message }) });
}
