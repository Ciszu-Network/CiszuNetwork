'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { COUNTRIES, countryByCode } from '@/lib/countries';
import { Icon, IconSelect, detectDeviceLabel } from '@ciszu/ui';
import { createTicket } from '@/lib/supportApi';
import { FormField, inputClass } from './SupportField';

const CONTACT_TYPES = [
  'Soporte Técnico General', 'Reporte de Bug', 'Denuncia de Usuario', 'Recomendación',
  'Feedback de Audio', 'Problema de Seguridad', 'Recuperación de Cuenta',
  'Error de Pago', 'Error de Traducción', 'Sugerencia de Función',
  'Asociación / Partnership', 'Consulta de Prensa', 'Asunto Legal',
  'Colaboración', 'Participación en Eventos', 'Solicitud de código de creador / CC', 'Otro',
];

const CATEGORIES = {
  Técnico: ['Servidores', 'Carga de Assets', 'Sincronización Audio', 'Performance'],
  Cuenta: ['Login / Registro', 'Perfil', 'Privacidad', 'Seguridad'],
  Contenido: ['Canciones', 'Mapas / Charts', 'Gráficos', 'Eventos'],
  Comunidad: ['Moderación', 'Foros', 'Competitivo', 'Reportes'],
  'Creador / CC': ['Código de creador', 'Validación de cuenta CC', 'Renovación diaria CC', 'Otro tema CC'],
} as const;

/** Bandera local (PNG 80px) para que se vea igual en Windows, Linux y móvil. */
function CountryFlag({ code, label }: { code: string; label: string }) {
  if (code === 'global') {
    return <span className="text-base leading-none" aria-hidden>🌐</span>;
  }
  return (
    <img
      src={`/flags/${code}.png`}
      alt={label}
      width={28}
      height={20}
      loading="eager"
      decoding="async"
      className="h-full w-full object-cover"
    />
  );
}

export interface TicketFormProps {
  profile: { display_name?: string | null; username?: string | null } | null;
  email: string;
  onCreated: (ticket: { id: string; ref: string }) => void;
  toast: (message: string, type?: 'success' | 'error' | 'info') => void;
}

export default function TicketForm({ profile, email, onCreated, toast }: TicketFormProps) {
  const [form, setForm] = useState({
    displayName: profile?.display_name ?? '',
    username: profile?.username ?? '',
    firstName: '',
    lastName: '',
    email,
    region: 've',
    contactType: 'Soporte Técnico General',
    phone: '',
    device: '',
    category: 'Técnico' as keyof typeof CATEGORIES,
    subCategory: CATEGORIES.Técnico[0] as string,
    message: '',
  });
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setForm((prev) => ({
      ...prev,
      displayName: prev.displayName || profile?.display_name || '',
      username: prev.username || (profile?.username ?? '').replace(/^@/, ''),
      email: prev.email || email || '',
      device: prev.device || detectDeviceLabel(),
    }));
  }, [profile?.display_name, profile?.username, email]);
  const [countryOpen, setCountryOpen] = useState(false);
  const [countrySearch, setCountrySearch] = useState('');
  const countryBoxRef = useRef<HTMLDivElement | null>(null);

  const countries = useMemo(() => [{ code: 'global', name: 'Internacional', flag: '🌐' }, ...COUNTRIES], []);
  const selectedCountry = countryByCode(form.region);
  const filteredCountries = useMemo(() => {
    const term = countrySearch.trim().toLowerCase();
    if (!term) return countries;
    return countries.filter((country) => country.name.toLowerCase().includes(term) || country.code.toLowerCase().includes(term));
  }, [countries, countrySearch]);

  useEffect(() => {
    if (!countryOpen) return;
    const onPointerDown = (event: MouseEvent) => {
      if (countryBoxRef.current && !countryBoxRef.current.contains(event.target as Node)) setCountryOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => { if (event.key === 'Escape') setCountryOpen(false); };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [countryOpen]);

  const set = (patch: Partial<typeof form>) => setForm((prev) => ({ ...prev, ...patch }));

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (busy) return;
    if (form.message.trim().length < 20) {
      toast('El mensaje debe tener al menos 20 caracteres para poder diagnosticarlo.', 'error');
      return;
    }
    setBusy(true);
    try {
      const created = await createTicket(form);
      toast(`Ticket ${created.ref} creado. El equipo respondera en el mismo hilo.`, 'success');
      setForm((prev) => ({ ...prev, message: '' }));
      onCreated(created);
    } catch (error) {
      const code = (error as { code?: string }).code;
      const message = code === 'ticket_limit'
        ? 'Tienes 3 tickets activos. Cierra uno antes de abrir otro.'
        : code === 'rate_limited'
          ? 'Demasiados intentos. Espera unos minutos.'
          : error instanceof Error ? error.message : 'No se pudo crear el ticket.';
      toast(message, 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className="relative space-y-8 overflow-hidden rounded-[3rem] border border-white/10 bg-doc-dark p-7 shadow-2xl md:p-10">
      <div className="pointer-events-none absolute right-0 top-0 p-8 text-9xl font-black italic text-neon-pink opacity-[0.02]">NEW</div>

      <div className="space-y-5">
        <div className="flex items-center gap-3 border-b border-white/5 pb-2">
          <span className="h-2 w-2 rounded-full bg-neon-pink" />
          <h3 className="text-xs font-black uppercase tracking-[0.3em] text-white">Identidad del emisor</h3>
        </div>
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
          <FormField label="Nombre visible" required icon="user" hint="Es el nombre que vera el equipo de soporte en el hilo.">
            <input required className={inputClass} value={form.displayName} onChange={(e) => set({ displayName: e.target.value })} placeholder="Tu nombre en MuzicMania" maxLength={80} />
          </FormField>
          <FormField label="Usuario" required icon="user" hint="Tu @usuario de MuzicMania, sin espacios. Se usa para vincularte al ticket.">
            <input required className={inputClass} value={form.username} onChange={(e) => set({ username: e.target.value.replace(/^@/, '') })} placeholder="ciszuko" maxLength={40} />
          </FormField>
          <FormField label="Nombre" required icon="edit" hint="Tu nombre de pila. No se publica; solo lo ve el staff.">
            <input required className={inputClass} value={form.firstName} onChange={(e) => set({ firstName: e.target.value })} placeholder="Francisco" maxLength={60} />
          </FormField>
          <FormField label="Apellido" required icon="edit" hint="Tu apellido. Se usa para identificar la cuenta si hay varias con el mismo usuario.">
            <input required className={inputClass} value={form.lastName} onChange={(e) => set({ lastName: e.target.value })} placeholder="Garcia" maxLength={60} />
          </FormField>
          <FormField label="Email" required icon="mail" hint="Aqui recibiras copia de las respuestas y avisos del ticket." className="md:col-span-2">
            <input type="email" required className={inputClass} value={form.email} onChange={(e) => set({ email: e.target.value })} placeholder="tucorreo@dominio.com" maxLength={254} />
          </FormField>
        </div>
      </div>

      <div className="space-y-5 pt-2">
        <div className="flex items-center gap-3 border-b border-white/5 pb-2">
          <span className="h-2 w-2 rounded-full bg-neon-purple" />
          <h3 className="text-xs font-black uppercase tracking-[0.3em] text-white">Naturaleza del ticket</h3>
        </div>
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
          <FormField label="Tipo de contacto" required icon="flag" hint="Elige el canal que mejor describe tu caso.">
            <IconSelect
              value={form.contactType}
              options={CONTACT_TYPES.map((type) => ({ value: type, label: type, icon: <Icon name="flag" size={12} /> }))}
              onChange={(value) => set({ contactType: value })}
              ariaLabel="Tipo de contacto"
              portal
              searchable
              className="block w-full"
              buttonClassName="!w-full !rounded-2xl !border-white/10 !bg-black/60 !px-5 !py-3.5 !text-sm !font-bold !normal-case !tracking-normal !text-white"
            />
          </FormField>
          <FormField label="Pais / region" required icon="globe" hint="Todos los paises ISO. Se usa para enrutar el ticket y estadisticas.">
            <div ref={countryBoxRef} className="relative">
              <button
                type="button"
                onClick={() => setCountryOpen((value) => !value)}
                aria-haspopup="listbox"
                aria-expanded={countryOpen}
                className={`${inputClass} flex items-center gap-3 text-left`}
              >
                <span className="flex h-5 w-7 shrink-0 items-center justify-center overflow-hidden rounded-[3px] border border-white/10 bg-black/30">
                  {selectedCountry?.code === 'global' || !selectedCountry
                    ? <span className="text-base leading-none">🌐</span>
                    : <CountryFlag code={selectedCountry.code} label={selectedCountry.name} />}
                </span>
                <span className="min-w-0 flex-1 truncate">{selectedCountry?.name ?? 'Selecciona un pais'}</span>
                <svg viewBox="0 0 24 24" className={`h-4 w-4 shrink-0 text-white/40 transition-transform ${countryOpen ? 'rotate-180' : ''}`} fill="none" stroke="currentColor" strokeWidth={2}><path d="m6 9 6 6 6-6" /></svg>
              </button>
              {countryOpen && (
                <div className="absolute left-0 right-0 top-full z-[150] mt-2 overflow-hidden rounded-2xl border border-white/15 bg-[#08080f] shadow-2xl">
                  <div className="border-b border-white/10 p-2">
                    <input
                      autoFocus
                      value={countrySearch}
                      onChange={(event) => setCountrySearch(event.target.value)}
                      placeholder="Buscar pais..."
                      className="w-full rounded-xl border border-white/10 bg-black/50 px-3 py-2 text-[11px] font-bold text-white outline-none placeholder:text-gray-600 focus:border-neon-cyan/50"
                    />
                  </div>
                  <div role="listbox" className="max-h-64 overflow-y-auto p-1 custom-scrollbar">
                    {filteredCountries.length === 0 ? (
                      <p className="px-3 py-6 text-center text-[9px] font-bold uppercase tracking-widest text-gray-600">Sin resultados</p>
                    ) : filteredCountries.map((country) => (
                      <button
                        key={country.code}
                        type="button"
                        role="option"
                        aria-selected={form.region === country.code}
                        onClick={() => {
                          set({ region: country.code });
                          setCountryOpen(false);
                          setCountrySearch('');
                        }}
                        className={`flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left text-[11px] font-bold transition-colors ${form.region === country.code ? 'bg-neon-cyan/15 text-neon-cyan' : 'text-white/75 hover:bg-white/5 hover:text-white'}`}
                      >
                        <span className="flex h-5 w-7 shrink-0 items-center justify-center overflow-hidden rounded-[3px] border border-white/10 bg-black/30">
                          {country.code === 'global'
                            ? <span className="text-base leading-none">🌐</span>
                            : <CountryFlag code={country.code} label={country.name} />}
                        </span>
                        <span className="min-w-0 flex-1 truncate">{country.name}</span>
                        <span className="text-[8px] font-black uppercase tracking-widest text-white/25">{country.code === 'global' ? 'INT' : country.code.toUpperCase()}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </FormField>
          <FormField label="Categoria" required icon="stack" hint="Agrupa el ticket por area para asignarlo al especialista correcto.">
            <IconSelect
              value={form.category}
              options={(Object.keys(CATEGORIES) as Array<keyof typeof CATEGORIES>).map((category) => ({
                value: category,
                label: category,
                icon: <Icon name={category === 'Técnico' ? 'settings' : category === 'Cuenta' ? 'user' : category === 'Contenido' ? 'music' : category === 'Comunidad' ? 'users' : 'gift'} size={12} />,
              }))}
              onChange={(category) => set({ category, subCategory: CATEGORIES[category][0] })}
              ariaLabel="Categoría"
              portal
              className="block w-full"
              buttonClassName="!w-full !rounded-2xl !border-white/10 !bg-black/60 !px-5 !py-3.5 !text-sm !font-bold !normal-case !tracking-normal !text-white"
            />
          </FormField>
          <FormField label="Subcategoria" required icon="settings" hint="Concreta el area. Si no encaja, elige 'Otro' en la categoria y explicalo abajo.">
            <IconSelect
              value={form.subCategory}
              options={CATEGORIES[form.category].map((sub) => ({ value: sub, label: sub, icon: <Icon name="tag" size={12} /> }))}
              onChange={(value) => set({ subCategory: value })}
              ariaLabel="Subcategoría"
              portal
              className="block w-full"
              buttonClassName="!w-full !rounded-2xl !border-white/10 !bg-black/60 !px-5 !py-3.5 !text-sm !font-bold !normal-case !tracking-normal !text-white"
            />
          </FormField>
          <FormField label="Telefono" icon="phone" hint="Opcional. Solo si necesitas que te contactemos por WhatsApp.">
            <input className={inputClass} value={form.phone} onChange={(e) => set({ phone: e.target.value })} placeholder="+58 412 0000000" maxLength={40} />
          </FormField>
          <FormField label="Dispositivo / navegador" icon="smartphone" hint="Opcional, pero acelera el diagnostico de bugs (Windows, Android, Chrome...).">
            <input className={inputClass} value={form.device} onChange={(e) => set({ device: e.target.value })} placeholder="Windows 11 · Chrome 131" maxLength={160} />
          </FormField>
        </div>
      </div>

      <div className="space-y-5 pt-2">
        <div className="flex items-center gap-3 border-b border-white/5 pb-2">
          <span className="h-2 w-2 rounded-full bg-neon-blue" />
          <h3 className="text-xs font-black uppercase tracking-[0.3em] text-white">Detalle y transcripcion</h3>
        </div>
        <FormField
          label="Mensaje"
          required
          icon="message"
          hint="Minimo 20 caracteres. Describe que paso, cuando y que esperabas que ocurriera. Puedes adjuntar enlaces en el texto."
        >
          <textarea
            required
            minLength={20}
            maxLength={4000}
            rows={6}
            className={`${inputClass} resize-none rounded-3xl placeholder:text-gray-800`}
            value={form.message}
            onChange={(e) => set({ message: e.target.value })}
            placeholder="Describe el problema con el mayor detalle posible..."
          />
        </FormField>
        <p className="text-[9px] font-bold uppercase tracking-widest text-gray-500">
          Este ticket abre un chat privado con el staff. Las respuestas quedan guardadas en <strong className="text-white/70">Mis tickets</strong>.
        </p>
      </div>

      <button
        type="submit"
        disabled={busy}
        className="flex w-full items-center justify-center gap-3 rounded-2xl border-none bg-gradient-to-r from-neon-pink via-neon-purple to-neon-blue py-3 text-[11px] font-black uppercase tracking-widest text-white shadow-[0_0_30px_rgba(255,0,255,0.2)] transition-all hover:shadow-[0_0_50px_rgba(255,0,255,0.4)] disabled:opacity-60"
      >
        {busy ? <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/30 border-t-white" /> : (
          <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2}><line x1="22" y1="2" x2="11" y2="13"/><polygon points="22 2 15 22 11 13 2 9 22 2"/></svg>
        )}
        {busy ? 'TRANSMITIENDO...' : 'ABRIR TICKET Y CHAT'}
      </button>
    </form>
  );
}
