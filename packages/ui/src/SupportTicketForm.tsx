'use client';

import React, { useEffect, useState } from 'react';
import { Icon } from './Icon';
import { IconSelect } from './IconSelect';
import { CountrySelect } from './CountrySelect';
import { detectDeviceLabel } from './countries';
import { DeviceIcon } from './DeviceIcon';
import { useToast } from './Toast';

const CONTACT_TYPES = [
  'Soporte Técnico General', 'Reporte de Bug', 'Denuncia de Usuario', 'Recomendación',
  'Feedback de Audio', 'Problema de Seguridad', 'Recuperación de Cuenta',
  'Error de Pago', 'Error de Traducción', 'Sugerencia de Función',
  'Asociación / Partnership', 'Consulta de Prensa', 'Asunto Legal',
  'Colaboración', 'Participación en Eventos', 'Solicitud de código de creador / CC', 'Otro',
];

const CATEGORIES: Record<string, string[]> = {
  'Técnico': ['Servidores', 'Carga de Assets', 'Sincronización Audio', 'Performance'],
  'Cuenta': ['Login / Registro', 'Perfil', 'Privacidad', 'Seguridad'],
  'Contenido': ['Canciones', 'Mapas / Charts', 'Gráficos', 'Eventos'],
  'Comunidad': ['Moderación', 'Foros', 'Competitivo', 'Reportes'],
  'Creador / CC': ['Código de creador', 'Validación de cuenta CC', 'Renovación diaria CC', 'Otro tema CC'],
};

const CATEGORY_ICONS: Record<string, string> = {
  'Técnico': 'settings', 'Cuenta': 'user', 'Contenido': 'music', 'Comunidad': 'users', 'Creador / CC': 'gift',
};

export interface SupportTicketFormProps {
  site: string;
  getToken: () => Promise<string | null>;
  defaultProfile?: { username?: string | null; displayName?: string | null; email?: string | null } | null;
  onCreated: (ticket: { id: string; ref?: string }) => void;
  className?: string;
}

function FieldLabel({ icon, children, required, hint }: { icon: string; children: React.ReactNode; required?: boolean; hint?: string }) {
  return (
    <label className="ml-2 flex items-center text-[9px] font-black uppercase tracking-widest text-white/55">
      <span className="mr-1.5 inline-flex h-5 w-5 items-center justify-center rounded-md border border-white/10 bg-white/[0.04] text-cyan-300">
        <Icon name={icon} size={11} />
      </span>
      <span>{children}</span>
      {required && <span className="ml-1 text-rose-400" aria-hidden>*</span>}
      {hint && <span className="ml-1 inline-flex h-4 w-4 cursor-help items-center justify-center rounded-full border border-white/20 text-[8px] text-white/40" title={hint}>?</span>}
    </label>
  );
}

const inputCls = 'w-full rounded-2xl border border-white/10 bg-black/50 px-5 py-3.5 text-sm font-bold text-white outline-none transition placeholder:text-white/25 focus:border-cyan-300/55';
const btnCls = 'block w-full text-left';

export function SupportTicketForm({ site, getToken, defaultProfile, onCreated, className = '' }: SupportTicketFormProps) {
  const { toast } = useToast();
  const [form, setForm] = useState({
    displayName: defaultProfile?.displayName || '',
    username: (defaultProfile?.username || '').replace(/^@/, ''),
    firstName: '',
    lastName: '',
    email: defaultProfile?.email || '',
    region: 've',
    contactType: 'Soporte Técnico General',
    phone: '',
    device: '',
    category: 'Técnico',
    subCategory: CATEGORIES['Técnico'][0],
    message: '',
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    setForm((prev) => ({
      ...prev,
      displayName: prev.displayName || defaultProfile?.displayName || '',
      username: prev.username || (defaultProfile?.username || '').replace(/^@/, ''),
      email: prev.email || defaultProfile?.email || '',
      device: prev.device || detectDeviceLabel(),
    }));
  }, [defaultProfile?.displayName, defaultProfile?.username, defaultProfile?.email]);

  const set = (patch: Partial<typeof form>) => setForm((prev) => ({ ...prev, ...patch }));

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (busy) return;
    if (!form.email.trim() || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(form.email.trim())) { setError('Escribe un email válido.'); return; }
    if (form.message.trim().length < 20) { setError('El mensaje debe tener al menos 20 caracteres para poder diagnosticarlo.'); return; }
    setBusy(true);
    setError('');
    try {
      const token = await getToken();
      if (!token) { setError('Inicia sesión para abrir un ticket.'); return; }
      const response = await fetch('/api/support/ticket', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify(form),
      });
      const body = await response.json().catch(() => ({})) as { ok?: boolean; id?: string; ticket_id?: string; ref?: string; error?: string; message?: string; issue?: string };
      if (!response.ok || !body.ok) {
        const code = body.error || '';
        setError(code === 'ticket_limit' ? 'Tienes 3 tickets activos. Cierra uno antes de abrir otro.' : code === 'rate_limited' ? 'Demasiados intentos. Espera unos minutos.' : body.message || body.issue || 'No se pudo crear el ticket.');
        return;
      }
      toast(`Ticket creado en ${site}. El equipo responderá en el mismo hilo.`, 'success');
      onCreated({ id: String(body.ticket_id || body.id || ''), ref: body.ref || String(body.id || '') });
    } catch {
      setError('No se pudo crear el ticket. Revisa tu conexión e inténtalo de nuevo.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={(event) => void submit(event)} className={`relative space-y-8 overflow-hidden rounded-[3rem] border border-white/10 bg-doc-dark/80 p-6 shadow-2xl md:p-10 ${className}`}>
      <div className="pointer-events-none absolute right-0 top-0 p-8 text-9xl font-black italic text-cyan-400 opacity-[0.03]">NEW</div>

      <div className="space-y-5">
        <div className="flex items-center gap-2 border-b border-white/5 pb-2">
          <span className="grid h-7 w-7 place-items-center rounded-xl border border-cyan-300/25 bg-cyan-400/10 text-cyan-300"><Icon name="user" size={13} /></span>
          <h3 className="text-xs font-black uppercase tracking-[0.3em] text-white">Identidad del emisor</h3>
        </div>
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
          <div className="space-y-2">
            <FieldLabel icon="user" required hint="Nombre que verá el equipo de soporte en el hilo.">Nombre visible</FieldLabel>
            <input required minLength={2} maxLength={80} className={inputCls} value={form.displayName} onChange={(e) => set({ displayName: e.target.value })} placeholder="Tu nombre en la comunidad" />
          </div>
          <div className="space-y-2">
            <FieldLabel icon="user" required hint="Tu @usuario sin espacios.">Usuario</FieldLabel>
            <input required minLength={2} maxLength={40} className={inputCls} value={form.username} onChange={(e) => set({ username: e.target.value.replace(/^@/, '') })} placeholder="usuario" />
          </div>
          <div className="space-y-2">
            <FieldLabel icon="edit" required>Nombre</FieldLabel>
            <input required maxLength={60} className={inputCls} value={form.firstName} onChange={(e) => set({ firstName: e.target.value })} placeholder="Tu nombre de pila" />
          </div>
          <div className="space-y-2">
            <FieldLabel icon="edit" required>Apellido</FieldLabel>
            <input required maxLength={60} className={inputCls} value={form.lastName} onChange={(e) => set({ lastName: e.target.value })} placeholder="Tu apellido" />
          </div>
          <div className="space-y-2 md:col-span-2">
            <FieldLabel icon="mail" required hint="Aquí recibirás copia de las respuestas y avisos del ticket.">Email</FieldLabel>
            <input type="email" required maxLength={254} className={inputCls} value={form.email} onChange={(e) => set({ email: e.target.value })} placeholder="tucorreo@dominio.com" />
          </div>
        </div>
      </div>

      <div className="space-y-5 pt-2">
        <div className="flex items-center gap-2 border-b border-white/5 pb-2">
          <span className="grid h-7 w-7 place-items-center rounded-xl border border-fuchsia-300/25 bg-fuchsia-400/10 text-fuchsia-300"><Icon name="flag" size={13} /></span>
          <h3 className="text-xs font-black uppercase tracking-[0.3em] text-white">Naturaleza del ticket</h3>
        </div>
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
          <div className="space-y-2">
            <FieldLabel icon="flag" required>Tipo de contacto</FieldLabel>
            <IconSelect
              value={form.contactType}
              options={CONTACT_TYPES.map((type) => ({ value: type, label: type, icon: <Icon name={type.includes('CC') || type.includes('creador') ? 'gift' : type.includes('Bug') ? 'warning' : type.includes('Seguridad') ? 'shield' : type.includes('Pago') ? 'heart' : 'flag'} size={12} /> }))}
              onChange={(value) => set({ contactType: value })}
              ariaLabel="Tipo de contacto"
              portal
              searchable
              className={btnCls}
              buttonClassName="!w-full !rounded-2xl !border-white/10 !bg-black/50 !px-5 !py-3.5 !text-sm !font-bold !normal-case !tracking-normal !text-white"
            />
          </div>
          <div className="space-y-2">
            <FieldLabel icon="globe" required hint="Lista completa de países ISO.">País / región</FieldLabel>
            <CountrySelect
              value={form.region}
              onChange={(code) => set({ region: code })}
              placeholder="Selecciona un país"
              className="mt-0"
              buttonClassName="w-full rounded-2xl border border-white/10 bg-black/50 px-5 py-3.5 text-sm font-bold text-white outline-none transition hover:border-white/25 focus:border-cyan-300/55"
            />
          </div>
          <div className="space-y-2">
            <FieldLabel icon="stack" required>Categoría</FieldLabel>
            <IconSelect
              value={form.category}
              options={Object.keys(CATEGORIES).map((category) => ({ value: category, label: category, icon: <Icon name={CATEGORY_ICONS[category] || 'stack'} size={12} /> }))}
              onChange={(category) => set({ category, subCategory: CATEGORIES[category][0] })}
              ariaLabel="Categoría"
              portal
              className={btnCls}
              buttonClassName="!w-full !rounded-2xl !border-white/10 !bg-black/50 !px-5 !py-3.5 !text-sm !font-bold !normal-case !tracking-normal !text-white"
            />
          </div>
          <div className="space-y-2">
            <FieldLabel icon="target" required>Subcategoría</FieldLabel>
            <IconSelect
              value={form.subCategory}
              options={(CATEGORIES[form.category] || []).map((sub) => ({ value: sub, label: sub, icon: <Icon name="tag" size={12} /> }))}
              onChange={(value) => set({ subCategory: value })}
              ariaLabel="Subcategoría"
              portal
              className={btnCls}
              buttonClassName="!w-full !rounded-2xl !border-white/10 !bg-black/50 !px-5 !py-3.5 !text-sm !font-bold !normal-case !tracking-normal !text-white"
            />
          </div>
          <div className="space-y-2">
            <FieldLabel icon="phone" hint="Opcional. Solo si necesitas contacto por WhatsApp.">Teléfono</FieldLabel>
            <input type="tel" maxLength={40} className={inputCls} value={form.phone} onChange={(e) => set({ phone: e.target.value })} placeholder="+58 412 0000000" />
          </div>
          <div className="space-y-2">
            <FieldLabel icon="smartphone" hint="Se detecta automáticamente; puedes editarlo.">Dispositivo / navegador</FieldLabel>
            <div className="relative">
              <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-cyan-300"><DeviceIcon device={form.device} size={16} /></span>
              <input maxLength={160} className={inputCls + ' !pl-11'} value={form.device} onChange={(e) => set({ device: e.target.value })} placeholder="Windows 11 · Chrome" />
            </div>
          </div>
        </div>
      </div>

      <div className="space-y-5 pt-2">
        <div className="flex items-center gap-2 border-b border-white/5 pb-2">
          <span className="grid h-7 w-7 place-items-center rounded-xl border border-sky-300/25 bg-sky-400/10 text-sky-300"><Icon name="message" size={13} /></span>
          <h3 className="text-xs font-black uppercase tracking-[0.3em] text-white">Detalle y transcripción</h3>
        </div>
        <div className="space-y-2">
          <FieldLabel icon="message" required hint="Mínimo 20 y máximo 4000 caracteres. Describe qué pasó, cuándo y qué esperabas.">Mensaje</FieldLabel>
          <textarea
            required
            minLength={20}
            maxLength={4000}
            rows={6}
            className={inputCls + ' resize-none rounded-3xl'}
            value={form.message}
            onChange={(e) => set({ message: e.target.value })}
            placeholder="Describe el problema con el mayor detalle posible..."
          />
          <div className="flex justify-between px-2 text-[8px] font-bold uppercase tracking-widest text-white/30">
            <span>Mín. 20 · Máx. 4000</span>
            <span className={form.message.length > 3800 ? 'text-amber-300' : ''}>{form.message.length}/4000</span>
          </div>
        </div>
        <p className="flex items-start gap-1.5 text-[9px] font-bold uppercase tracking-widest text-gray-500">
          <Icon name="info" size={11} className="mt-0.5 shrink-0 text-cyan-300" />
          Este ticket abre un chat privado con el staff y se envía al correo interno. Las respuestas quedan en <strong className="text-white/70">Mis tickets</strong>.
        </p>
      </div>

      {error && (
        <p className="flex items-start gap-1.5 rounded-xl border border-rose-400/25 bg-rose-500/10 px-3 py-2 text-[10px] font-bold text-rose-200">
          <Icon name="warning" size={12} className="mt-0.5 shrink-0" /> {error}
        </p>
      )}

      <button
        type="submit"
        disabled={busy}
        className="flex w-full items-center justify-center gap-3 rounded-2xl bg-gradient-to-r from-cyan-400 via-fuchsia-500 to-blue-500 py-3.5 text-[11px] font-black uppercase tracking-widest text-white shadow-[0_0_30px_rgba(34,211,238,0.2)] transition-all hover:brightness-110 disabled:opacity-60"
      >
        {busy ? <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/30 border-t-white" /> : <Icon name="mail" size={15} />}
        {busy ? 'Enviando…' : 'Abrir ticket y chat'}
      </button>
    </form>
  );
}

export default SupportTicketForm;
