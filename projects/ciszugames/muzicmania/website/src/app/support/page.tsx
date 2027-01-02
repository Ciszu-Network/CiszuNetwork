'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import Link from 'next/link';
import MainLayout from '@/components/templates/MainLayout';
import QuickDocks from '@/components/molecules/QuickDocks';
import { Icon, IconSelect, SupportPolicy, useDebugMode, useToast } from '@ciszu/ui';
import { supabase } from '@/config/supabase';
import { SOCIALS } from '@/config/navigation';
import { usePageTitle } from '@/lib/usePageTitle';
import { useAppStore } from '@/store/useAppStore';
import { countryLabel } from '@/lib/countries';
import { deleteTicket, fetchTickets, type SupportTicket } from '@/lib/supportApi';
import TicketForm from '@/components/support/TicketForm';
import TicketThread from '@/components/support/TicketThread';
import ReportsPanel from '@/components/support/ReportsPanel';
import ReportModal from '@/components/support/ReportModal';
import ModerationPanel from '@/components/support/ModerationPanel';

type Tab = 'new' | 'list' | 'reports' | 'appeals' | 'staff';

const STATUS_LABEL: Record<string, string> = {
  pending: 'Pendiente',
  open: 'Abierto',
  in_progress: 'En revision',
  closed: 'Cerrado',
  cancelled: 'Cancelado',
};

const STATUS_STYLE: Record<string, string> = {
  pending: 'border-neon-blue/30 bg-neon-blue/10 text-neon-blue',
  open: 'border-emerald-400/30 bg-emerald-400/10 text-emerald-300',
  in_progress: 'border-amber-400/30 bg-amber-400/10 text-amber-300',
  closed: 'border-white/10 bg-white/5 text-white/50',
  cancelled: 'border-white/10 bg-white/5 text-white/40',
};

const PRIORITY_STYLE: Record<string, string> = {
  low: 'text-white/40',
  normal: 'text-neon-blue',
  high: 'text-purple-300',
  critical: 'text-neon-pink',
};

export default function SupportPage() {
  usePageTitle('SUPPORT');
  const { toast } = useToast();
  const debug = useDebugMode();
  const isStaff = Boolean(debug.staff);
  const { user: storeUser } = useAppStore();
  const [userId, setUserId] = useState<string | null>(null);
  const [email, setEmail] = useState('');
  const [profile, setProfile] = useState<{ username?: string | null; display_name?: string | null } | null>(null);
  const [tab, setTab] = useState<Tab>('new');
  const [tickets, setTickets] = useState<SupportTicket[]>([]);
  const [staffTickets, setStaffTickets] = useState<SupportTicket[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedTicket, setSelectedTicket] = useState<string | null>(null);
  const [reportOpen, setReportOpen] = useState(false);
  const [reportTarget, setReportTarget] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [search, setSearch] = useState('');
  const [copied, setCopied] = useState(false);
  const [deleting, setDeleting] = useState<string | null>(null);

  const SUPPORT_EMAIL = 'ciszunetwork@gmail.com';

  const bootstrap = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await supabase.auth.getUser();
      const authUser = data.user;
      setUserId(authUser?.id ?? null);
      setEmail(authUser?.email ?? '');
      if (authUser?.id) {
        const { data: profileData } = await supabase
          .from('profiles')
          .select('username,display_name')
          .eq('id', authUser.id)
          .maybeSingle();
        setProfile(profileData ?? null);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void bootstrap(); }, [bootstrap]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const requestedTab = params.get('tab');
    const ticket = params.get('ticket');
    const report = params.get('report');
    const query = params.get('q');
    if (query) {
      setTab('staff');
      setSearch(query);
    }
    if (requestedTab === 'list' || requestedTab === 'reports' || requestedTab === 'appeals' || requestedTab === 'staff' || requestedTab === 'new') {
      setTab(requestedTab);
    }
    if (ticket) {
      setTab('list');
      setSelectedTicket(ticket);
    }
    if (report) {
      setTab('reports');
      setReportTarget(report);
      setReportOpen(true);
    }
  }, []);

  const loadTickets = useCallback(async () => {
    if (!userId) { setTickets([]); return; }
    try {
      const data = await fetchTickets('mine');
      setTickets(data.tickets);
    } catch (error) {
      toast(error instanceof Error ? error.message : 'No se pudieron cargar tus tickets.', 'error');
    }
  }, [userId, toast]);

  const loadStaff = useCallback(async () => {
    if (!isStaff) return;
    try {
      const data = await fetchTickets('staff', { status: statusFilter, q: search });
      setStaffTickets(data.tickets);
    } catch (error) {
      toast(error instanceof Error ? error.message : 'No se pudo cargar la bandeja staff.', 'error');
    }
  }, [isStaff, statusFilter, search, toast]);

  useEffect(() => { if (userId) void loadTickets(); }, [userId, loadTickets]);
  useEffect(() => { if (tab === 'staff' && isStaff) void loadStaff(); }, [tab, isStaff, loadStaff]);

  const unread = useMemo(() => tickets.filter((ticket) => ticket.user_unread).length, [tickets]);
  const staffUnread = useMemo(() => staffTickets.filter((ticket) => ticket.staff_unread).length, [staffTickets]);
  const activeTickets = useMemo(() => tickets.filter((ticket) => ['pending', 'open', 'in_progress'].includes(ticket.status)).length, [tickets]);

  const copyEmail = async () => {
    try {
      await navigator.clipboard.writeText(SUPPORT_EMAIL);
      setCopied(true);
      toast('Email copiado al portapapeles.', 'success');
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      toast('No se pudo copiar el email.', 'error');
    }
  };

  const removeTicket = async (id: string) => {
    if (!window.confirm('¿Eliminar este ticket y su historial?')) return;
    setDeleting(id);
    try {
      await deleteTicket(id);
      toast('Ticket eliminado.', 'success');
      await loadTickets();
      await loadStaff();
    } catch (error) {
      toast(error instanceof Error ? error.message : 'No se pudo eliminar.', 'error');
    } finally {
      setDeleting(null);
    }
  };

  const tabs: Array<{ id: Tab; label: string; color: string; badge?: number; icon?: React.ReactNode }> = [
    { id: 'new', label: 'Nuevo ticket', color: 'bg-neon-pink text-black', icon: <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth={2}><path d="M12 5v14M5 12h14"/></svg> },
    { id: 'list', label: 'Mis tickets', color: 'bg-neon-purple text-black', badge: unread, icon: <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth={2}><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg> },
    { id: 'reports', label: 'Denuncias', color: 'bg-neon-red text-white', icon: <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth={2}><path d="M4 22V4h11l-1 4h6l-2 5 2 5H9l-1-4H4"/></svg> },
    { id: 'appeals', label: 'Apelaciones', color: 'bg-amber-400 text-black', icon: <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth={2}><path d="M12 3v18M5 7h14M7 7l-3 7h6L7 7zm10 0-3 7h6l-3-7z"/></svg> },
  ];
  if (isStaff) tabs.push({ id: 'staff', label: 'Panel staff', color: 'bg-emerald-400 text-black', badge: staffUnread, icon: <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth={2}><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg> });

  return (
    <MainLayout>
      <div className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
        <div className="absolute left-0 top-1/4 h-[800px] w-[800px] animate-pulse rounded-full bg-neon-purple/5 blur-[200px]" />
        <div className="absolute bottom-0 right-0 h-[700px] w-[700px] rounded-full bg-neon-pink/5 blur-[180px]" />
      </div>

      <div className="mx-auto max-w-7xl space-y-10 px-6 pb-32">
        <motion.header initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} className="space-y-5 pt-12 text-center">
          <div className="flex items-center justify-center gap-5">
            <span className="text-neon-purple">
              <svg viewBox="0 0 24 24" className="h-11 w-11" fill="none" stroke="currentColor" strokeWidth={2}><circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="4"/><line x1="12" y1="2" x2="12" y2="8"/><line x1="12" y1="16" x2="12" y2="22"/><line x1="2" y1="12" x2="8" y2="12"/><line x1="16" y1="12" x2="22" y2="12"/></svg>
            </span>
            <h1 className="bg-gradient-to-r from-neon-pink via-neon-purple to-neon-blue bg-clip-text font-header text-4xl font-black uppercase leading-none tracking-tighter text-transparent md:text-8xl">SOPORTE</h1>
          </div>
          <p className="text-[10px] font-black uppercase tracking-[0.5em] text-neon-pink md:text-xs">
            Chat privado con el nucleo · tickets · denuncias · apelaciones
          </p>
        </motion.header>

        <SupportPolicy mode="support" siteName="MuzicMania" />

        <div className="flex items-center justify-center gap-2">
          <button
            type="button"
            aria-label="Opcion anterior"
            onClick={() => {
              const index = Math.max(0, tabs.findIndex((item) => item.id === tab));
              const next = tabs[(index - 1 + tabs.length) % tabs.length];
              setTab(next.id);
              setSelectedTicket(null);
            }}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-white/10 bg-white/5 text-white/50 hover:text-white"
          >
            <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2}><path d="m15 18-6-6 6-6" /></svg>
          </button>
          <div className="flex flex-wrap justify-center gap-3">
          {tabs.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => { setTab(item.id); setSelectedTicket(null); }}
              className={`relative inline-flex items-center gap-2 rounded-2xl px-5 py-3 text-[9px] font-black uppercase tracking-widest transition-all md:px-7 ${tab === item.id ? item.color : 'bg-white/5 text-gray-500 hover:bg-white/10'}`}
            >
              {item.icon}
              {item.label}
              {Boolean(item.badge) && (
                <span className="ml-2 inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-neon-red px-1.5 text-[8px] font-black text-white">{item.badge}</span>
              )}
            </button>
          ))}
          </div>
          <button
            type="button"
            aria-label="Opcion siguiente"
            onClick={() => {
              const index = Math.max(0, tabs.findIndex((item) => item.id === tab));
              const next = tabs[(index + 1) % tabs.length];
              setTab(next.id);
              setSelectedTicket(null);
            }}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-white/10 bg-white/5 text-white/50 hover:text-white"
          >
            <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2}><path d="m9 18 6-6-6-6" /></svg>
          </button>
        </div>

        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
          <div className="space-y-6 lg:col-span-8">
            <AnimatePresence mode="wait">
              {tab === 'new' && (
                <motion.div key="new" initial={{ opacity: 0, x: -18 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 18 }}>
                  {!userId && !loading ? (
                    <div className="space-y-8 rounded-[3rem] border-2 border-neon-cyan/20 bg-doc-dark p-10 text-center shadow-2xl">
                      <div className="mx-auto h-20 w-20 text-neon-cyan">
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}><circle cx="12" cy="12" r="10"/><line x1="12" y1="7" x2="12" y2="13"/><circle cx="12" cy="17" r="0.5" fill="currentColor"/></svg>
                      </div>
                      <h2 className="font-header text-4xl font-black uppercase italic tracking-tighter text-white">Inicia sesion para abrir un ticket</h2>
                      <p className="mx-auto max-w-lg text-[10px] font-bold uppercase tracking-widest text-gray-500">El ticket queda vinculado a tu cuenta y abre un chat privado con el staff. Sin sesion no podemos garantizar el seguimiento.</p>
                      <div className="flex flex-col justify-center gap-4 pt-4 sm:flex-row">
                        <Link href="/login" className="rounded-2xl bg-white px-10 py-4 text-[10px] font-black uppercase tracking-widest text-black hover:bg-neon-cyan">Iniciar sesion</Link>
                        <Link href="/register" className="rounded-2xl border-2 border-neon-cyan px-10 py-4 text-[10px] font-black uppercase tracking-widest text-neon-cyan hover:bg-neon-cyan/10">Crear cuenta</Link>
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-5">
                      <div className="rounded-2xl border border-white/5 bg-black/40 p-5 text-[10px] font-bold uppercase leading-relaxed tracking-widest text-gray-500">
                        Cada ticket abre un hilo privado. El staff puede responder, cambiar prioridad o cerrarlo; tu recibes la respuesta en <span className="text-white">Mis tickets</span> y por notificacion.
                      </div>
                      <TicketForm
                        profile={profile}
                        email={email}
                        toast={toast}
                        onCreated={(created) => {
                          setSelectedTicket(created.id);
                          setTab('list');
                          void loadTickets();
                          void loadStaff();
                        }}
                      />
                    </div>
                  )}
                </motion.div>
              )}

              {tab === 'list' && (
                <motion.div key="list" initial={{ opacity: 0, x: 18 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -18 }} className="space-y-5">
                  {selectedTicket ? (
                    <TicketThread
                      ticketId={selectedTicket}
                      staffMode={false}
                      currentUserId={userId}
                      onBack={() => { setSelectedTicket(null); void loadTickets(); }}
                      onChanged={() => { void loadTickets(); void loadStaff(); }}
                    />
                  ) : (
                    <>
                      <div className="flex flex-wrap items-end justify-between gap-3">
                        <div>
                          <h2 className="font-header text-3xl font-black uppercase italic tracking-tighter text-white">Mis tickets</h2>
                          <p className="text-[9px] font-bold uppercase tracking-widest text-gray-500">Hilos privados y su estado actual.</p>
                        </div>
                        <div className="min-w-[180px] rounded-2xl border border-white/10 bg-white/5 px-4 py-2">
                          <div className="flex items-center justify-between text-[8px] font-black uppercase tracking-widest text-gray-400">
                            <span>Tickets activos</span><span>{activeTickets}/3</span>
                          </div>
                          <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-white/10">
                            <div className={`h-full rounded-full transition-all ${activeTickets >= 3 ? 'bg-neon-red' : 'bg-neon-cyan'}`} style={{ width: `${Math.min(100, (activeTickets / 3) * 100)}%` }} />
                          </div>
                        </div>
                      </div>

                      {loading ? (
                        <div className="flex min-h-[300px] items-center justify-center"><span className="h-10 w-10 animate-spin rounded-full border-4 border-neon-purple/20 border-t-neon-purple" /></div>
                      ) : tickets.length === 0 ? (
                        <div className="space-y-5 rounded-[3rem] border border-white/10 bg-black/30 py-20 text-center">
                          <p className="font-header text-2xl font-black uppercase italic text-white">Aun no tienes tickets</p>
                          <p className="text-[9px] font-bold uppercase tracking-widest text-gray-500">Cuando abras uno aparecera aqui con su chat.</p>
                          <button type="button" onClick={() => setTab('new')} className="inline-flex items-center gap-2 rounded-xl bg-neon-pink px-6 py-3 text-[9px] font-black uppercase tracking-widest text-black"><Icon name="add" size={12} /> Crear el primero</button>
                        </div>
                      ) : (
                        <div className="space-y-4">
                          {tickets.map((ticket) => (
                            <article key={ticket.id} className="group rounded-[2rem] border border-white/10 bg-doc-dark p-5 transition-all hover:border-white/20 md:p-6">
                              <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
                                <div className="min-w-0 space-y-2">
                                  <div className="flex flex-wrap items-center gap-2">
                                    <span className="inline-flex items-center gap-1 rounded-lg bg-white/5 px-2 py-1 text-[8px] font-black uppercase tracking-widest text-neon-blue"><Icon name="file-text" size={10} /> {ticket.ref}</span>
                                    <span className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[8px] font-black uppercase tracking-widest ${STATUS_STYLE[ticket.status] ?? STATUS_STYLE.closed}`}>
                                      <Icon name={ticket.status === 'pending' ? 'clock' : ticket.status === 'open' ? 'message-square' : ticket.status === 'in_progress' ? 'refresh' : 'check'} size={10} />
                                      {STATUS_LABEL[ticket.status] ?? ticket.status}
                                    </span>
                                    <span className={`inline-flex items-center gap-1 text-[8px] font-black uppercase tracking-widest ${PRIORITY_STYLE[ticket.priority] ?? ''}`}>
                                      <Icon name={ticket.priority === 'critical' ? 'flame' : ticket.priority === 'high' ? 'bolt' : ticket.priority === 'low' ? 'arrow-back' : 'clock'} size={10} />
                                      Prioridad {ticket.priority}
                                    </span>
                                    {ticket.user_unread && (
                                      <span className="inline-flex items-center gap-1 rounded-lg border border-neon-red/40 bg-neon-red/10 px-1.5 py-0.5 text-[8px] font-black uppercase tracking-widest text-neon-red" title="Mensajes sin leer">
                                        <svg viewBox="0 0 24 24" className="h-2.5 w-2.5" fill="none" stroke="currentColor" strokeWidth={2}><path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.7 21a2 2 0 0 1-3.4 0"/></svg>
                                        {Math.max(1, ticket.user_unread_count ?? 1)}
                                      </span>
                                    )}
                                  </div>
                                  <h3 className="truncate font-header text-xl font-black uppercase italic tracking-tight text-white">{ticket.subject}</h3>
                                  <p className="line-clamp-2 text-[11px] font-medium italic text-white/60">&quot;{ticket.last_message?.body ?? ticket.message}&quot;</p>
                                  <div className="flex flex-wrap gap-3 text-[8px] font-bold uppercase tracking-widest text-gray-500">
                                    <span>{countryLabel(ticket.region)}</span>
                                    <span>{ticket.contact_type}</span>
                                    <span>{ticket.message_count} mensajes</span>
                                    <span>{new Date(ticket.last_message_at ?? ticket.created_at).toLocaleString()}</span>
                                  </div>
                                </div>
                                <div className="flex shrink-0 gap-2">
                                  <button type="button" onClick={() => setSelectedTicket(ticket.id)} className="inline-flex items-center gap-1.5 rounded-xl bg-white/10 px-4 py-2.5 text-[9px] font-black uppercase tracking-widest text-white hover:bg-neon-cyan hover:text-black">
                                    <Icon name="message-square" size={12} /> Abrir chat
                                  </button>
                                  <button type="button" disabled={deleting === ticket.id} onClick={() => void removeTicket(ticket.id)} className="inline-flex items-center gap-1.5 rounded-xl border border-neon-pink/30 bg-neon-pink/10 px-3 py-2.5 text-[9px] font-black uppercase tracking-widest text-neon-pink">
                                    <Icon name="delete" size={12} /> Eliminar
                                  </button>
                                </div>
                              </div>
                            </article>
                          ))}
                        </div>
                      )}
                    </>
                  )}
                </motion.div>
              )}

              {(tab === 'reports' || tab === 'appeals') && (
                <motion.div key="reports" initial={{ opacity: 0, x: 18 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -18 }} className="space-y-5">
                  <div className="flex flex-wrap items-end justify-between gap-3">
                    <div>
                      <h2 className={`font-header text-3xl font-black uppercase italic tracking-tighter ${tab === 'appeals' ? 'text-amber-300' : 'text-neon-red'}`}>
                        {tab === 'appeals' ? 'Apelaciones' : 'Denuncias'}
                      </h2>
                      <p className="text-[9px] font-bold uppercase tracking-widest text-gray-500">
                        {tab === 'appeals' ? 'Apelaciones enviadas y recibidas sobre denuncias o strikes.' : 'Enviadas, recibidas, strikes automaticos y estado de moderacion.'}
                      </p>
                    </div>
                    {tab === 'reports' && (
                      <button
                        type="button"
                        onClick={() => { setReportTarget(''); setReportOpen(true); }}
                        className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-neon-red to-rose-600 px-5 py-3 text-[9px] font-black uppercase tracking-widest text-white"
                      >
                        <Icon name="flag" size={13} /> Denunciar usuario
                      </button>
                    )}
                  </div>
                  {userId ? <ReportsPanel onlyAppeals={tab === 'appeals'} /> : (
                    <div className="rounded-[2rem] border border-white/10 bg-black/30 p-10 text-center">
                      <p className="text-[10px] font-bold uppercase tracking-widest text-gray-500">Inicia sesion para ver tus denuncias y apelaciones.</p>
                    </div>
                  )}
                </motion.div>
              )}

              {tab === 'staff' && isStaff && (
                <motion.div key="staff" initial={{ opacity: 0, x: 18 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -18 }} className="space-y-5">
                  {selectedTicket ? (
                    <TicketThread
                      ticketId={selectedTicket}
                      staffMode
                      currentUserId={userId}
                      onBack={() => { setSelectedTicket(null); void loadStaff(); }}
                      onChanged={() => { void loadStaff(); void loadTickets(); }}
                    />
                  ) : (
                    <>
                      <div className="flex flex-wrap items-end justify-between gap-3">
                        <div>
                          <h2 className="font-header text-3xl font-black uppercase italic tracking-tighter text-white">Panel staff</h2>
                          <p className="text-[9px] font-bold uppercase tracking-widest text-gray-500">Tickets de todas las cuentas, con notas internas y prioridad.</p>
                        </div>
                        <span className="rounded-full border border-emerald-400/20 bg-emerald-400/10 px-4 py-2 text-[9px] font-black uppercase text-emerald-300">{staffTickets.length} tickets · {staffUnread} nuevos</span>
                      </div>

                      <div className="flex flex-col gap-2 sm:flex-row">
                        <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Buscar @usuario, asunto o tipo..." className="flex-1 rounded-xl border border-white/10 bg-black/60 px-4 py-2.5 text-[11px] font-bold text-white outline-none focus:border-emerald-400/40" />
                        <IconSelect
                          value={statusFilter}
                          options={[
                            { value: '', label: 'Todos', icon: <Icon name="stack" size={11} /> },
                            { value: 'pending', label: 'Pendientes', icon: <Icon name="clock" size={11} /> },
                            { value: 'open', label: 'Abiertos', icon: <Icon name="message" size={11} /> },
                            { value: 'in_progress', label: 'En revisión', icon: <Icon name="refresh" size={11} /> },
                            { value: 'closed', label: 'Cerrados', icon: <Icon name="check" size={11} /> },
                          ]}
                          onChange={setStatusFilter}
                          ariaLabel="Filtrar tickets por estado"
                          portal
                          buttonClassName="!rounded-xl !border-white/10 !bg-black/60 !px-3 !py-2.5 !text-[9px] !text-white"
                        />
                        <button type="button" onClick={() => void loadStaff()} className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/5 px-4 py-2.5 text-[9px] font-black uppercase tracking-widest text-white/70">
                          <Icon name="search" size={12} /> Filtrar
                        </button>
                      </div>

                      {staffTickets.length === 0 ? (
                        <p className="rounded-2xl border border-white/10 bg-black/30 p-8 text-center text-[10px] font-bold uppercase tracking-widest text-gray-500">No hay tickets con esos filtros.</p>
                      ) : (
                        <div className="space-y-3">
                          {staffTickets.map((ticket) => (
                            <article key={ticket.id} className="rounded-2xl border border-white/10 bg-doc-dark p-5">
                              <div className="flex flex-wrap items-center justify-between gap-3">
                                <div className="flex flex-wrap items-center gap-2">
                                  <span className="inline-flex items-center gap-1 rounded-lg bg-white/5 px-2 py-1 text-[8px] font-black uppercase tracking-widest text-neon-blue"><Icon name="file-text" size={9} /> {ticket.ref}</span>
                                  <span className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[8px] font-black uppercase tracking-widest ${STATUS_STYLE[ticket.status] ?? STATUS_STYLE.closed}`}>
                                    <Icon name={ticket.status === 'pending' ? 'clock' : ticket.status === 'open' ? 'message-square' : ticket.status === 'in_progress' ? 'refresh' : 'check'} size={9} />
                                    {STATUS_LABEL[ticket.status] ?? ticket.status}
                                  </span>
                                  <span className={`inline-flex items-center gap-1 text-[8px] font-black uppercase tracking-widest ${PRIORITY_STYLE[ticket.priority] ?? ''}`}>
                                    <Icon name={ticket.priority === 'critical' ? 'flame' : ticket.priority === 'high' ? 'bolt' : 'clock'} size={9} />
                                    {ticket.priority}
                                  </span>
                                  {ticket.staff_unread && (
                                    <span className="inline-flex items-center gap-1 rounded-lg border border-neon-red/40 bg-neon-red/10 px-1.5 py-0.5 text-[8px] font-black uppercase tracking-widest text-neon-red" title="Mensajes sin leer">
                                      <svg viewBox="0 0 24 24" className="h-2.5 w-2.5" fill="none" stroke="currentColor" strokeWidth={2}><path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.7 21a2 2 0 0 1-3.4 0"/></svg>
                                      {Math.max(1, ticket.staff_unread_count ?? 1)}
                                    </span>
                                  )}
                                </div>
                                <button type="button" onClick={() => setSelectedTicket(ticket.id)} className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-400/15 px-3 py-1.5 text-[8px] font-black uppercase tracking-widest text-emerald-300">
                                  <Icon name="edit" size={11} /> Gestionar
                                </button>
                              </div>
                              <h3 className="mt-2 truncate font-header text-lg font-black uppercase italic text-white">{ticket.subject}</h3>
                              <p className="line-clamp-2 text-[11px] italic text-white/60">&quot;{ticket.last_message?.body ?? ticket.message}&quot;</p>
                              <div className="mt-2 flex flex-wrap gap-3 text-[8px] font-bold uppercase tracking-widest text-gray-500">
                                <span>{ticket.reporter?.display_name ?? ticket.display_name ?? '—'} {ticket.username ? `(@${ticket.username})` : ''}</span>
                                <span>{countryLabel(ticket.region)}</span>
                                <span>{ticket.message_count} mensajes</span>
                                <span>{new Date(ticket.last_message_at ?? ticket.created_at).toLocaleString()}</span>
                              </div>
                            </article>
                          ))}
                        </div>
                      )}
                      <ModerationPanel />
                    </>
                  )}
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          <aside className="space-y-6 lg:col-span-4">
            <div className="space-y-5 rounded-[2.5rem] border border-neon-blue/20 bg-gradient-to-br from-neon-blue/10 to-transparent p-7">
              <div className="flex items-center gap-3">
                <span className="rounded-2xl border border-neon-blue/20 bg-neon-blue/10 p-3 text-neon-blue">
                  <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth={2}><circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="4"/><line x1="12" y1="2" x2="12" y2="8"/><line x1="12" y1="16" x2="12" y2="22"/><line x1="2" y1="12" x2="8" y2="12"/><line x1="16" y1="12" x2="22" y2="12"/></svg>
                </span>
                <div>
                  <h3 className="text-xs font-black uppercase tracking-widest text-white">Contacto directo</h3>
                  <p className="text-[9px] font-black uppercase tracking-[0.2em] text-neon-blue">Ciszuko Antony · CEO</p>
                </div>
              </div>
              <p className="text-[10px] font-bold uppercase leading-relaxed text-gray-500">Si el ticket no es la via adecuada, escribe al correo oficial. Respondemos en horario de Caracas.</p>
              <div className="flex items-center gap-2">
                <a href={`mailto:${SUPPORT_EMAIL}`} className="break-all text-sm lowercase text-white underline">{SUPPORT_EMAIL}</a>
                <button type="button" onClick={() => void copyEmail()} className="rounded-lg border border-white/10 bg-white/5 px-2 py-1 text-[8px] font-black uppercase tracking-widest text-white/60">{copied ? 'Copiado' : 'Copiar'}</button>
              </div>
            </div>

            <div className="space-y-4 rounded-[2.5rem] border border-white/10 bg-doc-dark p-7">
              <h3 className="border-b border-white/10 pb-3 text-xs font-black uppercase tracking-[0.35em] text-white">Prioridades</h3>
              {[
                { label: 'Critica', desc: 'Seguridad o caida del sistema.', color: 'text-neon-pink' },
                { label: 'Alta', desc: 'Cuenta, pagos o perdida de datos.', color: 'text-purple-300' },
                { label: 'Normal', desc: 'Bugs y consultas generales.', color: 'text-neon-blue' },
                { label: 'Baja', desc: 'Sugerencias y mejoras.', color: 'text-white/40' },
              ].map((item) => (
                <div key={item.label} className="flex gap-3">
                  <span className={`mt-1 h-7 w-1 rounded-full bg-current ${item.color}`} />
                  <div>
                    <p className={`text-[9px] font-black uppercase tracking-widest ${item.color}`}>{item.label}</p>
                    <p className="text-[8px] font-bold uppercase text-gray-600">{item.desc}</p>
                  </div>
                </div>
              ))}
            </div>

            <div className="rounded-[2.5rem] border border-emerald-400/20 bg-emerald-400/5 p-7 text-center">
              <p className="font-header text-2xl font-black uppercase italic text-white">Chat privado</p>
              <p className="mt-2 text-[9px] font-bold uppercase leading-relaxed tracking-widest text-gray-500">Cada ticket tiene su propio hilo. El staff y tu veis los mismos mensajes; las notas internas solo las ve el equipo.</p>
            </div>
          </aside>
        </div>

        <section className="space-y-8 rounded-[3rem] border border-white/5 bg-black/40 p-8 md:p-12">
          <div className="text-center">
            <h3 className="font-header text-3xl font-black uppercase italic tracking-tighter text-white">Redes oficiales</h3>
            <p className="text-[9px] font-black uppercase tracking-[0.4em] text-gray-500">Canales verificados de MuzicMania</p>
          </div>
          <div className="flex flex-wrap justify-center gap-3">
            {SOCIALS.filter((social) => social.name !== 'GitHub').map((social) => (
              <button
                key={social.name}
                type="button"
                onClick={() => window.open(social.name === 'Discord' ? 'https://discord.gg/W3kMtMMj6E' : social.href, '_blank')}
                className={`flex items-center gap-3 rounded-2xl border px-6 py-3 text-[10px] font-black uppercase tracking-widest transition-all hover:scale-105 ${social.borderCol} ${social.bgCol} ${social.textCol}`}
              >
                <span className="h-5 w-5">{social.icon}</span>
                {social.name === 'Discord' ? 'Comunidad oficial' : social.name}
              </button>
            ))}
          </div>
        </section>

        <QuickDocks />
      </div>

      <ReportModal
        open={reportOpen}
        onClose={() => setReportOpen(false)}
        defaultTarget={reportTarget}
        onSubmitted={() => { void loadTickets(); void loadStaff(); }}
      />
    </MainLayout>
  );
}
