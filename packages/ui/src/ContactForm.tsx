'use client';

import { useEffect, useState } from 'react';
import { Icon } from './Icon';
import { CountrySelect } from './CountrySelect';
import { detectDeviceLabel } from './countries';

export interface ContactFormProps {
  site: string;
  endpoint?: string;
  lang?: 'es' | 'en';
  className?: string;
  variant?: 'contact' | 'feedback';
  getToken?: () => Promise<string | null>;
}

function RequiredMark() {
  return <span className="ml-1 text-rose-400" aria-hidden>*</span>;
}

function Hint({ text }: { text: string }) {
  return (
    <span className="group relative ml-1 inline-flex align-middle">
      <span
        tabIndex={0}
        role="button"
        aria-label={`Ayuda: ${text}`}
        className="inline-flex h-4 w-4 cursor-help items-center justify-center rounded-full border border-white/25 text-[8px] font-black text-white/50 outline-none transition-colors hover:border-cyan-300 hover:text-cyan-300 focus:border-cyan-300 focus:text-cyan-300"
      >
        ?
      </span>
      <span className="pointer-events-none absolute bottom-full left-1/2 z-[120] mb-2 w-56 -translate-x-1/2 rounded-xl border border-white/15 bg-[#08080f] px-3 py-2 text-[9px] font-bold normal-case leading-relaxed tracking-normal text-white/80 opacity-0 shadow-2xl transition-opacity group-hover:opacity-100 group-focus-within:opacity-100">
        {text}
      </span>
    </span>
  );
}

function LabelIcon({ name }: { name: string }) {
  return (
    <span className="mr-1.5 inline-flex h-5 w-5 align-middle items-center justify-center rounded-md border border-current/25 bg-white/[0.04] text-cyan-300">
      <Icon name={name} size={11} />
    </span>
  );
}

const COPY = {
  es: {
    contact: {
      eyebrow: 'Contacto oficial',
      title: 'Envíanos un mensaje',
      hint: 'Respondemos al email que indiques. No compartimos tus datos.',
      subjectPlaceholder: '¿Sobre qué quieres escribirnos?',
      send: 'Enviar mensaje',
      sending: 'Enviando…',
      ok: 'Mensaje enviado. Te responderemos pronto.',
      okHint: 'Recibirás una copia en tu correo con la referencia de tu mensaje.',
      error: 'No se pudo enviar el mensaje. Inténtalo de nuevo.',
    },
    feedback: {
      eyebrow: 'Feedback y sugerencias',
      title: 'Envía tu feedback',
      hint: 'Cuéntanos qué mejorarías o qué problema encontraste. Llega directo al equipo.',
      subjectPlaceholder: 'Resumen de tu feedback (ej. Mejora del editor)',
      send: 'Enviar feedback',
      sending: 'Enviando…',
      ok: '¡Feedback enviado!',
      okHint: 'Gracias por ayudar a mejorar la plataforma. Te enviamos una copia por correo.',
      error: 'No se pudo enviar el feedback. Inténtalo de nuevo.',
    },
    name: 'Nombre',
    email: 'Email',
    subject: 'Asunto',
    message: 'Mensaje',
    country: 'País / región',
    device: 'Dispositivo / navegador',
    optional: 'opcional',
    privacy: 'Al enviar aceptas nuestra política de privacidad.',
    hints: {
      name: 'Cómo quieres que te llamemos en la respuesta. Mínimo 2 caracteres.',
      email: 'Aquí respondemos. Revisa que esté bien escrito.',
      subject: 'Un resumen corto del motivo. Mínimo 3 caracteres.',
      message: 'Describe el caso con detalle (mínimo 10 caracteres, máximo 4000). No incluyas contraseñas ni datos sensibles.',
      country: 'Opcional. Ayuda a estadísticas y soporte regional.',
      device: 'Opcional. Se detecta automáticamente; puedes editarlo.',
    },
    placeholders: {
      name: 'Tu nombre',
      email: 'tucorreo@dominio.com',
      message: 'Escribe aquí los detalles…',
      country: 'Selecciona tu país',
      device: 'Ej. Windows 11 · Chrome',
    },
  },
  en: {
    contact: {
      eyebrow: 'Official contact',
      title: 'Send us a message',
      hint: 'We reply to the email you provide. We do not share your data.',
      subjectPlaceholder: 'What would you like to tell us about?',
      send: 'Send message',
      sending: 'Sending…',
      ok: 'Message sent. We will reply soon.',
      okHint: 'You will receive a copy by email with your message reference.',
      error: 'Could not send the message. Try again.',
    },
    feedback: {
      eyebrow: 'Feedback & suggestions',
      title: 'Send your feedback',
      hint: 'Tell us what to improve or what issue you found. It goes straight to the team.',
      subjectPlaceholder: 'Feedback summary (e.g. Editor improvement)',
      send: 'Send feedback',
      sending: 'Sending…',
      ok: 'Feedback sent!',
      okHint: 'Thanks for helping improve the platform. We emailed you a copy.',
      error: 'Could not send the feedback. Try again.',
    },
    name: 'Name',
    email: 'Email',
    subject: 'Subject',
    message: 'Message',
    country: 'Country / region',
    device: 'Device / browser',
    optional: 'optional',
    privacy: 'By sending you accept our privacy policy.',
    hints: {
      name: 'How should we address you in the reply? At least 2 characters.',
      email: 'We reply here. Double-check the address.',
      subject: 'A short summary of the reason. At least 3 characters.',
      message: 'Describe the case in detail (at least 10 characters, max 4000). Do not include passwords or sensitive data.',
      country: 'Optional. Helps regional support and statistics.',
      device: 'Optional. Auto-detected; you can edit it.',
    },
    placeholders: {
      name: 'Your name',
      email: 'you@domain.com',
      message: 'Write the details here…',
      country: 'Select your country',
      device: 'E.g. Windows 11 · Chrome',
    },
  },
} as const;

function readStoredSupabaseToken(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL || '';
    const ref = url.match(/https?:\/\/([^.]+)\.supabase\.co/)?.[1];
    if (!ref) return null;
    const raw = window.localStorage.getItem(`sb-${ref}-auth-token`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { access_token?: string; currentSession?: { access_token?: string } } | string;
    if (typeof parsed === 'string') {
      const decoded = JSON.parse(parsed) as { access_token?: string };
      return decoded.access_token ?? null;
    }
    return parsed?.currentSession?.access_token ?? parsed?.access_token ?? null;
  } catch {
    return null;
  }
}

export function ContactForm({ site, endpoint = '/api/contact', lang = 'es', className = '', variant = 'contact', getToken }: ContactFormProps) {
  const t = COPY[lang];
  const variantCopy = t[variant];
  const [form, setForm] = useState({ name: '', email: '', subject: '', message: '', country: 've', device: '', website: '' });
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<'idle' | 'ok' | 'error'>('idle');
  const [error, setError] = useState('');
  const [reference, setReference] = useState('');

  useEffect(() => {
    setForm((current) => current.device ? current : { ...current, device: detectDeviceLabel() });
  }, []);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (busy) return;
    if (form.name.trim().length < 2) { setError('El nombre debe tener al menos 2 caracteres.'); setStatus('error'); return; }
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(form.email.trim())) { setError('Escribe un email válido.'); setStatus('error'); return; }
    if (form.subject.trim().length < 3) { setError('El asunto debe tener al menos 3 caracteres.'); setStatus('error'); return; }
    if (form.message.trim().length < 10) { setError('El mensaje debe tener al menos 10 caracteres.'); setStatus('error'); return; }
    setBusy(true);
    setStatus('idle');
    setError('');
    try {
      const token = await (getToken ? getToken() : Promise.resolve(readStoredSupabaseToken()));
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
        body: JSON.stringify({ ...form, kind: variant, lang }),
      });
      const json = (await res.json().catch(() => ({}))) as { ok?: boolean; reference?: string; error?: string; issue?: string };
      if (!res.ok || !json.ok) {
        setError(json.error === 'rate_limited' ? 'Demasiados intentos. Espera un momento.' : json.issue || variantCopy.error);
        setStatus('error');
        return;
      }
      setReference(json.reference || '');
      setStatus('ok');
      setForm({ name: '', email: '', subject: '', message: '', country: 've', device: detectDeviceLabel(), website: '' });
    } catch {
      setError(variantCopy.error);
      setStatus('error');
    } finally {
      setBusy(false);
    }
  };

  if (status === 'ok') {
    return (
      <div className={'rounded-3xl border border-emerald-400/30 bg-black/40 p-8 text-center md:p-10 ' + className}>
        <span className="mx-auto grid h-16 w-16 place-items-center rounded-full border-2 border-emerald-400/50 bg-emerald-400/10 text-emerald-300 shadow-[0_0_30px_-6px_rgba(52,211,153,0.7)] animate-[pulse_2s_ease-in-out_infinite]">
          <Icon name="check" size={28} />
        </span>
        <h2 className="mt-4 font-header text-2xl font-black uppercase tracking-tight text-white md:text-3xl">{variantCopy.ok}</h2>
        <p className="mx-auto mt-2 max-w-md text-sm text-white/55">{variantCopy.okHint}</p>
        {reference && (
          <p className="mx-auto mt-3 inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/5 px-3 py-1 text-[9px] font-black uppercase tracking-widest text-white/55">
            <Icon name="mail" size={11} className="text-cyan-300" /> Referencia: {reference}
          </p>
        )}
        <div className="mt-6 flex flex-wrap items-center justify-center gap-2">
          <button type="button" onClick={() => { setStatus('idle'); setReference(''); }} className="inline-flex items-center gap-2 rounded-xl border border-emerald-400/40 bg-emerald-400/10 px-4 py-2.5 text-[9px] font-black uppercase tracking-widest text-emerald-200 transition hover:bg-emerald-400/20">
            <Icon name="edit" size={12} /> {t[variant === 'feedback' ? 'feedback' : 'contact'].title}
          </button>
        </div>
      </div>
    );
  }

  const inputClass = 'mt-1.5 w-full rounded-xl border border-white/15 bg-black/30 px-3.5 py-2.5 text-sm text-white outline-none transition placeholder:text-white/25 focus:border-neon-blue';
  const labelClass = 'flex flex-wrap items-center gap-x-1 text-[10px] font-black uppercase tracking-widest text-white/55';

  return (
    <form onSubmit={(event) => void submit(event)} noValidate className={'rounded-3xl border border-white/10 bg-black/40 p-6 md:p-8 ' + className}>
      <p className="inline-flex items-center gap-1.5 rounded-full border border-cyan-300/25 bg-cyan-400/[0.07] px-2.5 py-1 text-[8px] font-black uppercase tracking-[0.25em] text-cyan-200">
        <Icon name={variant === 'feedback' ? 'message' : 'mail'} size={10} /> {variantCopy.eyebrow}
      </p>
      <h2 className="mt-2 font-header text-2xl font-black uppercase tracking-tight text-white md:text-3xl">{variantCopy.title}</h2>
      <p className="mt-1 text-sm text-white/50">{site} · {variantCopy.hint}</p>
      <div className="mt-5 grid gap-4 sm:grid-cols-2">
        <label className="block">
          <span className={labelClass}><LabelIcon name="user" /> {t.name}<RequiredMark /><Hint text={t.hints.name} /></span>
          <input required minLength={2} maxLength={120} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder={t.placeholders.name} autoComplete="name" className={inputClass} />
          <span className="mt-1 flex justify-between text-[8px] font-bold uppercase tracking-widest text-white/25"><span>Mín. 2</span><span>{form.name.length}/120</span></span>
        </label>
        <label className="block">
          <span className={labelClass}><LabelIcon name="mail" /> {t.email}<RequiredMark /><Hint text={t.hints.email} /></span>
          <input required type="email" maxLength={254} value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} placeholder={t.placeholders.email} autoComplete="email" className={inputClass} />
          <span className="mt-1 flex justify-between text-[8px] font-bold uppercase tracking-widest text-white/25"><span>Máx. 254</span><span>{form.email.length}/254</span></span>
        </label>
        <label className="block sm:col-span-2">
          <span className={labelClass}><LabelIcon name={variant === 'feedback' ? 'message' : 'edit'} /> {t.subject}<RequiredMark /><Hint text={t.hints.subject} /></span>
          <input required minLength={3} maxLength={160} value={form.subject} onChange={(e) => setForm({ ...form, subject: e.target.value })} placeholder={variantCopy.subjectPlaceholder} className={inputClass} />
          <span className="mt-1 flex justify-between text-[8px] font-bold uppercase tracking-widest text-white/25"><span>Mín. 3</span><span>{form.subject.length}/160</span></span>
        </label>
        <label className="block">
          <span className={labelClass}><LabelIcon name="globe" /> {t.country} <span className="normal-case tracking-normal text-white/30">({t.optional})</span><Hint text={t.hints.country} /></span>
          <CountrySelect
            value={form.country}
            onChange={(code) => setForm({ ...form, country: code })}
            placeholder={t.placeholders.country}
            className="mt-1.5"
            buttonClassName="w-full rounded-xl border border-white/15 bg-black/30 px-3.5 py-2.5 text-sm text-white outline-none transition hover:border-white/30 focus:border-neon-blue"
          />
        </label>
        <label className="block">
          <span className={labelClass}><LabelIcon name="smartphone" /> {t.device} <span className="normal-case tracking-normal text-white/30">({t.optional})</span><Hint text={t.hints.device} /></span>
          <input maxLength={160} value={form.device} onChange={(e) => setForm({ ...form, device: e.target.value })} placeholder={t.placeholders.device} className={inputClass} />
          <span className="mt-1 flex justify-between text-[8px] font-bold uppercase tracking-widest text-white/25"><span>Máx. 160</span><span>{form.device.length}/160</span></span>
        </label>
        <label className="block sm:col-span-2">
          <span className={labelClass}><LabelIcon name="message" /> {t.message}<RequiredMark /><Hint text={t.hints.message} /></span>
          <textarea required minLength={10} maxLength={4000} rows={5} value={form.message} onChange={(e) => setForm({ ...form, message: e.target.value })} placeholder={t.placeholders.message} className={inputClass + ' resize-y'} />
          <span className="mt-1 flex justify-between text-[8px] font-bold uppercase tracking-widest text-white/25"><span>Mín. 10 · Máx. 4000</span><span className={form.message.length > 3800 ? 'text-amber-300' : ''}>{form.message.length}/4000</span></span>
        </label>
        <input tabIndex={-1} autoComplete="off" value={form.website} onChange={(e) => setForm({ ...form, website: e.target.value })} className="hidden" aria-hidden="true" />
      </div>
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <p className="text-[10px] text-white/35">{t.privacy}</p>
        <button type="submit" disabled={busy} className="inline-flex items-center gap-2 rounded-lg bg-gradient-to-r from-neon-blue via-[#6600ff] to-neon-pink px-4 py-2.5 font-header text-[9px] font-black uppercase tracking-widest text-white transition hover:scale-[1.02] disabled:opacity-50">
          <Icon name={busy ? 'refresh' : 'mail'} size={14} className={busy ? 'animate-spin' : ''} /> {busy ? variantCopy.sending : variantCopy.send}
        </button>
      </div>
      {status === 'error' && (
        <p className="mt-3 flex items-start gap-1.5 rounded-xl border border-rose-400/25 bg-rose-500/10 px-3 py-2 text-xs font-bold text-rose-200">
          <Icon name="warning" size={13} className="mt-0.5 shrink-0" /> {error || variantCopy.error}
        </p>
      )}
    </form>
  );
}

export default ContactForm;
