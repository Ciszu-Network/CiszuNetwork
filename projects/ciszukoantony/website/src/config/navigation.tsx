import React from 'react';
import { assetUrl } from '@ciszunetwork/cdn';
import { SOCIAL_ENTRIES, socialHref } from '@/data/socials';
import { MUSIC_PLATFORMS } from '@/data/music';
import SocialGlyph from '@/components/socials/SocialGlyph';

export const I = {
  home: <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2}><path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/></svg>,
  projects: <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2}><rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="14" y="14" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/></svg>,
  // Portfolio: maletín (icono real de trabajos; reemplaza oficialmente la paleta de pintura).
  portfolio: <svg viewBox="0 0 24 24" className="w-4 h-4" fill="currentColor"><path d="M20 6h-4V4c0-1.11-.89-2-2-2h-4c-1.11 0-2 .89-2 2v2H4c-1.11 0-2 .89-2 2v11c0 1.11.89 2 2 2h16c1.11 0 2-.89 2-2V8c0-1.11-.89-2-2-2zm-6 0h-4V4h4v2z"/></svg>,
  about: <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2}><rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="12" cy="10" r="2.5"/><path d="M7.5 17c.8-2 2.6-3 4.5-3s3.7 1 4.5 3"/></svg>,
  info: <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2}><circle cx="12" cy="12" r="10"/><path d="M12 16v-4"/><circle cx="12" cy="8" r="0.5" fill="currentColor"/></svg>,
  faq: <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2}><circle cx="12" cy="12" r="10"/><path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3"/><circle cx="12" cy="17" r="0.5" fill="currentColor"/></svg>,
  policies: <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2}><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/><polyline points="10 9 9 9 8 9"/></svg>,
  support: <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2}><circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="4"/><line x1="12" y1="2" x2="12" y2="8"/><line x1="12" y1="16" x2="12" y2="22"/><line x1="2" y1="12" x2="8" y2="12"/><line x1="16" y1="12" x2="22" y2="12"/></svg>,
  certificates: <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2}><circle cx="12" cy="8" r="7"/><polyline points="8.21 13.89 7 23 12 20 17 23 15.79 13.88"/></svg>,
  team: <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2}><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>,
  contact: <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2}><path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"/><polyline points="22,6 12,13 2,6"/></svg>,
  search: <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth={2}><circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/></svg>,
  menu: <svg viewBox="0 0 24 24" className="w-6 h-6" fill="none" stroke="currentColor" strokeWidth={2}><line x1="4" y1="6" x2="20" y2="6"/><line x1="4" y1="12" x2="20" y2="12"/><line x1="4" y1="18" x2="20" y2="18"/></svg>,
  close: <svg viewBox="0 0 24 24" className="w-6 h-6" fill="none" stroke="currentColor" strokeWidth={2}><path d="M18 6 6 18M6 6l12 12"/></svg>,
  sun: <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth={2}><circle cx="12" cy="12" r="5"/><path d="M12 1v2M12 21v2M4.22 4.22l1.42 1.42M18.36 18.36l1.42 1.42M1 12h2M21 12h2M4.22 19.78l1.42-1.42M18.36 5.64l1.42-1.42"/></svg>,
  moon: <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth={2}><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>,
  globe: <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth={2}><circle cx="12" cy="12" r="10"/><path d="M2 12h20M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/></svg>,
  chevronDown: <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2}><path d="M6 9l6 6 6-6"/></svg>,
  chevronRight: <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2}><path d="M9 18l6-6-6-6"/></svg>,
  external: <svg viewBox="0 0 24 24" className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth={2}><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><polyline points="15 3 21 3 21 9"/><line x1="10" y1="14" x2="21" y2="3"/></svg>,
  file: <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2}><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/></svg>,
  help: <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2}><circle cx="12" cy="12" r="10"/><path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3"/><circle cx="12" cy="17" r="0.5" fill="currentColor"/></svg>,
  history: <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2}><path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/><path d="M12 7v5l4 2"/></svg>,
  star: <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2}><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>,
  barChart: <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2}><line x1="12" y1="20" x2="12" y2="10"/><line x1="18" y1="20" x2="18" y2="4"/><line x1="6" y1="20" x2="6" y2="16"/></svg>,
  trophy: <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2}><path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6"/><path d="M18 9h1.5a2.5 2.5 0 0 0 0-5H18"/><path d="M4 22h16"/><path d="M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22"/><path d="M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22"/><path d="M18 2H6v7a6 6 0 0 0 12 0V2z"/></svg>,
  messageSquare: <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2}><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>,
  download: <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2}><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>,
  heart: <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2}><path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z" /></svg>,
  feedback: <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2}><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/><line x1="8" y1="9" x2="16" y2="9"/><line x1="8" y1="13" x2="14" y2="13"/></svg>,
  terms: <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2}><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/></svg>,
  shield: <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2}><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>,
  lock: <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2}><rect x="3" y="11" width="18" height="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>,
  credits: <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2}><rect x="3" y="3" width="18" height="18" rx="2" /><path d="M7 8h10" /><path d="M7 12h6" /><path d="M7 16h8" /></svg>,
  // Iconos descriptivos únicos para enlaces legales, soporte y música.
  guidelines: <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2}><path d="M9 6l2 2 4-4"/><path d="M9 12l2 2 4-4"/><path d="M9 18l2 2 4-4"/><path d="M3 6h1M3 12h1M3 18h1"/></svg>,
  privacy: <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2}><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/><path d="m3 3 18 18"/></svg>,
  cookie: <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2}><path d="M12 2a10 10 0 1 0 10 10 4 4 0 0 1-5-5 4 4 0 0 1-5-5z"/><circle cx="8.5" cy="10.5" r=".5" fill="currentColor"/><circle cx="12" cy="15" r=".5" fill="currentColor"/><circle cx="15.5" cy="11.5" r=".5" fill="currentColor"/></svg>,
  legalNotice: <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2}><path d="m14 4 6 6-4 4-6-6z"/><path d="m4 20 6-6"/><path d="m8 16-2 2"/><path d="M13 7l-2 2"/></svg>,
  report: <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2}><path d="M12 9v4"/><circle cx="12" cy="17" r=".5" fill="currentColor"/><path d="M10.3 3.8 2.5 17.3A2 2 0 0 0 4.2 20h15.6a2 2 0 0 0 1.7-2.7L13.7 3.8a2 2 0 0 0-3.4 0z"/></svg>,
  ytmusic: <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2}><circle cx="12" cy="12" r="10"/><polygon points="10 8 16 12 10 16 10 8" fill="currentColor" stroke="none"/></svg>,
  spotify: <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2}><circle cx="12" cy="12" r="10"/><path d="M7 9.5c3.5-1 7-.6 10 1"/><path d="M7.5 13c2.8-.8 5.5-.4 8 1"/><path d="M8.5 16c2-.5 4-.2 5.8.8"/></svg>,
  palette: <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2}><circle cx="13.5" cy="6.5" r=".5" fill="currentColor" /><circle cx="17.5" cy="10.5" r=".5" fill="currentColor" /><circle cx="8.5" cy="7.5" r=".5" fill="currentColor" /><circle cx="6.5" cy="12.5" r=".5" fill="currentColor" /><path d="M12 2C6.5 2 2 6.5 2 12s4.5 10 10 10c.926 0 1.648-.746 1.648-1.688 0-.437-.18-.835-.437-1.125-.29-.289-.438-.652-.438-1.125a1.64 1.64 0 0 1 1.668-1.668h1.996c3.051 0 5.555-2.503 5.555-5.554C21.965 6.012 17.461 2 12 2z" /></svg>,
  money: <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2}><circle cx="12" cy="12" r="10" /><path d="M16 8h-6a2 2 0 1 0 0 4h4a2 2 0 1 1 0 4H8" /><path d="M12 18V6" /></svg>,
  robot: <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2}><path d="M12 8V4H8" /><rect width="16" height="12" x="4" y="8" rx="2" /><path d="M2 14h2M20 14h2M15 13v2M9 13v2" /></svg>,
  gamepad: <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2}><line x1="6" x2="10" y1="12" y2="12" /><line x1="8" x2="8" y1="10" y2="14" /><line x1="15" x2="15.01" y1="13" y2="13" /><line x1="18" x2="18.01" y1="11" y2="11" /><rect width="20" height="12" x="2" y="6" rx="2" /></svg>,
  music: <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2}><path d="M9 18V5l12-2v13" /><circle cx="6" cy="18" r="3" /><circle cx="18" cy="16" r="3" /></svg>,
  play: <svg viewBox="0 0 24 24" className="w-4 h-4" fill="currentColor"><polygon points="6 3 20 12 6 21 6 3" /></svg>,
  socials: <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2}><circle cx="18" cy="5" r="3" /><circle cx="6" cy="12" r="3" /><circle cx="18" cy="19" r="3" /><line x1="8.59" y1="13.51" x2="15.42" y2="17.49" /><line x1="15.41" y1="6.51" x2="8.59" y2="10.49" /></svg>,
  briefcase: <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2}><rect x="2" y="7" width="20" height="14" rx="2" /><path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16" /></svg>,
  graduation: <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2}><path d="M22 10 12 5 2 10l10 5 10-5z" /><path d="M6 12v5c0 1.7 2.7 3 6 3s6-1.3 6-3v-5" /></svg>,
  cv: <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2}><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" /><polyline points="14 2 14 8 20 8" /><line x1="8" y1="13" x2="16" y2="13" /><line x1="8" y1="17" x2="16" y2="17" /></svg>,
  code: <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2}><polyline points="16 18 22 12 16 6" /><polyline points="8 6 2 12 8 18" /></svg>,
  server: <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2}><rect width="20" height="8" x="2" y="2" rx="2" ry="2" /><rect width="20" height="8" x="2" y="14" rx="2" ry="2" /><line x1="6" x2="6.01" y1="6" y2="6" /><line x1="6" x2="6.01" y1="18" y2="18" /></svg>,
  user: <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2}><path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2" /><circle cx="12" cy="7" r="4" /></svg>,
  edit: <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2}><path d="M17 3a2.85 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z" /><path d="m15 5 4 4" /></svg>,
  whatsapp: <svg viewBox="0 0 24 24" className="w-5 h-5" fill="currentColor"><path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 0 1-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 0 1-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 0 1 2.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0 0 12.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 0 0 5.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 0 0-3.48-8.413z"/></svg>,
  discord: <svg viewBox="0 0 24 24" className="w-5 h-5" fill="currentColor"><path d="M20.317 4.3698a19.7913 19.7913 0 0 0-4.8851-1.5152.0741.0741 0 0 0-.0785.0371c-.211.3753-.4447.8648-.6083 1.2495-1.8447-.2762-3.68-.2762-5.4868 0-.1636-.3933-.4058-.8742-.6177-1.2495a.077.077 0 0 0-.0785-.037 19.7363 19.7363 0 0 0-4.8852 1.515.0699.0699 0 0 0-.0321.0277C.5334 9.0458-.319 13.5799.0992 18.0578a.0824.0824 0 0 0 .0312.0561c2.0528 1.5076 4.0413 2.4228 5.9929 3.0294a.0777.0777 0 0 0 .0842-.0276c.4616-.6304.8731-1.2952 1.226-1.9942a.076.076 0 0 0-.0416-.1057c-.6528-.2476-1.2743-.5495-1.8722-.8923a.077.077 0 0 1-.0076-.1277c.1258-.0943.2517-.1923.3718-.2914a.0743.0743 0 0 1 .0776-.0105c3.9278 1.7933 8.18 1.7933 12.0614 0a.0739.0739 0 0 1 .0785.0095c.1202.099.246.1981.3728.2924a.077.077 0 0 1-.0066.1276 12.2986 12.2986 0 0 1-1.873.8914.0766.0766 0 0 0-.0407.1067c.3604.698.7719 1.3628 1.225 1.9932a.076.076 0 0 0 .0842.0286c1.961-.6067 3.9495-1.5219 6.0023-3.0294a.077.077 0 0 0 .0313-.0552c.5004-5.177-.8382-9.6739-3.5485-13.6604a.061.061 0 0 0-.0312-.0286zM8.02 15.3312c-1.1825 0-2.1569-1.0857-2.1569-2.419 0-1.3332.9555-2.4189 2.157-2.4189 1.2108 0 2.1757 1.0952 2.1568 2.419 0 1.3332-.9555 2.4189-2.1569 2.4189zm7.9748 0c-1.1825 0-2.1569-1.0857-2.1569-2.419 0-1.3332.9554-2.4189 2.1569-2.4189 1.2108 0 2.1757 1.0952 2.1568 2.419 0 1.3332-.946 2.4189-2.1568 2.4189Z"/></svg>,
  soundcloud: <svg viewBox="0 0 24 24" className="w-4 h-4" fill="currentColor"><path d="M23.999 14.165c-.052 1.796-1.612 3.169-3.4 3.169h-8.18a.68.68 0 0 1-.675-.683V7.862a.747.747 0 0 1 .452-.724s.75-.513 2.333-.513a5.364 5.364 0 0 1 2.763.755 5.433 5.433 0 0 1 2.57 3.54c.282-.08.574-.121.868-.12.884 0 1.73.358 2.347.992s.948 1.49.922 2.373ZM10.721 8.421c.247 2.98.427 5.697 0 8.672a.264.264 0 0 1-.53 0c-.395-2.946-.22-5.718 0-8.672a.264.264 0 0 1 .53 0ZM9.072 9.448c.285 2.659.37 4.986-.006 7.655a.277.277 0 0 1-.55 0c-.331-2.63-.256-5.02 0-7.655a.277.277 0 0 1 .556 0Zm-1.663-.257c.27 2.726.39 5.171 0 7.904a.266.266 0 0 1-.532 0c-.38-2.69-.257-5.21 0-7.904a.266.266 0 0 1 .532 0Zm-1.647.77a26.108 26.108 0 0 1-.008 7.147.272.272 0 0 1-.542 0 27.955 27.955 0 0 1 0-7.147.275.275 0 0 1 .55 0Zm-1.67 1.769c.421 1.865.228 3.5-.029 5.388a.257.257 0 0 1-.514 0c-.21-1.858-.398-3.549 0-5.389a.272.272 0 0 1 .543 0Zm-1.655-.273c.388 1.897.26 3.508-.01 5.412-.026.28-.514.283-.54 0-.244-1.878-.347-3.54-.01-5.412a.283.283 0 0 1 .56 0Zm-1.668.911c.4 1.268.257 2.292-.026 3.572a.257.257 0 0 1-.514 0c-.241-1.262-.354-2.312-.023-3.572a.283.283 0 0 1 .563 0Z"/></svg>,
  // Isotipo oficial de MuzicMania en gris: usado para la BIBLIOTECA del juego
  // (deja de usar el icono de play genérico en la sección de música).
  muzicmania: <img src={assetUrl('projects/muzicmania/content/logos/images/not-outline/isotype/gradient/color/muzicmania_logo_isotipo_notoutline_degradado_color.svg')} alt="" aria-hidden className="w-4 h-4 object-contain grayscale opacity-80" />,
};

export type NavItem = {
  name: string;
  href: string;
  icon: React.ReactNode;
  external?: boolean;
  /** Clases responsive: permite ocultar el enlace cuando no hay ancho. */
  hideCls?: string;
};
export type NavGroup = {
  name: string;
  icon: React.ReactNode;
  items: NavItem[];
  /** Si existe, el encabezado del grupo navega a esta página índice. */
  href?: string;
};

/** Subpáginas de redes reales (una por plataforma de `src/data/socials.ts`). */
export const SOCIAL_PAGES: NavItem[] = SOCIAL_ENTRIES.map((social) => ({
  name: social.name,
  href: socialHref(social.id),
  icon: <SocialGlyph social={social} size={16} tone="mono" />,
}));

// Header = productos + secciones de contenido propias del sitio. Las páginas
// de contenido (changelog, reviews, leaderboard, stats, downloads, feedback)
// NO van dentro del desplegable "Information": el desplegable queda para las
// páginas institucionales (about, team, help, faq, contact, legal) y así no se
// mezclan secciones vivas con documentación.
// Los grupos "Music" y "Socials" son secciones con página índice propia
// (/musicboard y /socials) y listan sus páginas internas con su icono real.
// Cada enlace declara sus breakpoints en `hideCls` para que el header no
// desborde a zoom 100% (los desplegables siempre quedan visibles).
export const NAV_MAIN: (NavItem | NavGroup)[] = [
  { name: 'Home', href: '/', icon: I.home, hideCls: 'flex' },
  {
    name: 'Projects', icon: I.projects, href: '/projects',
    items: [
      { name: 'Todos los proyectos', href: '/projects', icon: I.projects },
      { name: 'Ciszuko Antony', href: '/projects/ciszukoantony', icon: I.user },
      { name: 'MusicBoard', href: '/projects/musicboard', icon: I.music },
      { name: 'Francisco García', href: '/projects/francisco-garcia', icon: I.team },
      { name: 'Ciszu Network', href: '/projects/ciszunetwork', icon: I.portfolio },
    ],
  } as NavGroup,
  { name: 'Portfolio', href: '/portfolio', icon: I.portfolio },
  { name: 'Curriculum', href: '/curriculum', icon: I.cv },
  { name: 'Commissions', href: '/commissions', icon: I.money },
  {
    name: 'Music', icon: I.music, href: '/musicboard',
    items: [
      { name: 'Musicboard', href: '/musicboard', icon: I.music },
      { name: 'Biblioteca MuzicMania', href: MUSIC_PLATFORMS.muzicmania, icon: I.muzicmania, external: true },
      { name: 'SoundCloud', href: MUSIC_PLATFORMS.soundcloud, icon: I.soundcloud, external: true },
      { name: 'YouTube', href: MUSIC_PLATFORMS.youtube, icon: I.play, external: true },
      { name: 'YouTube Music', href: MUSIC_PLATFORMS.ytmusic, icon: I.ytmusic, external: true },
      { name: 'Spotify', href: MUSIC_PLATFORMS.spotify, icon: I.spotify, external: true },
    ],
  } as NavGroup,
  { name: 'Certificates', href: '/certificates', icon: I.certificates, hideCls: 'hidden min-[520px]:flex' },
  {
    name: 'Socials', icon: I.socials, href: '/socials',
    items: [
      { name: 'Socials', href: '/socials', icon: I.socials },
      ...SOCIAL_PAGES,
    ],
  } as NavGroup,
  { name: 'Changelog', href: '/changelog', icon: I.history, hideCls: 'hidden min-[900px]:flex' },
  { name: 'Reviews', href: '/reviews', icon: I.star, hideCls: 'hidden min-[980px]:flex' },
  { name: 'About', href: '/about', icon: I.about, hideCls: 'hidden min-[1040px]:flex' },
  { name: 'Downloads', href: '/downloads', icon: I.download, hideCls: 'hidden min-[1180px]:flex' },
  { name: 'Feedback', href: '/feedback', icon: I.feedback, hideCls: 'hidden min-[1280px]:flex' },
  {
    name: 'Information', icon: I.info, href: '/information',
    items: [
      { name: 'Information', href: '/information', icon: I.info },
      { name: 'Team', href: '/team', icon: I.team },
      { name: 'Stats', href: '/stats', icon: I.barChart },
      { name: 'Forum', href: '/forum', icon: I.messageSquare },
      { name: 'Donar', href: '/donate', icon: I.heart },
      { name: 'FAQ', href: '/faq', icon: I.faq },
      { name: 'Support', href: '/support', icon: I.support },
      { name: 'Documentation', href: '/documentation', icon: I.file },
      { name: 'Help', href: '/help', icon: I.help },
      { name: 'Contact', href: '/contact', icon: I.contact },
      { name: 'Policies', href: '/policies', icon: I.policies },
      { name: 'Guidelines', href: '/guidelines', icon: I.guidelines },
      { name: 'Rules', href: '/rules', icon: I.shield },
      { name: 'License', href: '/license', icon: I.certificates },
      { name: 'Policy', href: '/policy', icon: I.lock },
      { name: 'Créditos', href: '/credits', icon: I.credits },
    ],
  } as NavGroup,
];

export const ALL_PAGES: NavItem[] = [
  { name: 'Home', href: '/', icon: I.home },
  { name: 'Information', href: '/information', icon: I.info },
  { name: 'About', href: '/about', icon: I.about },
  { name: 'Team', href: '/team', icon: I.team },
  { name: 'Créditos', href: '/credits', icon: I.credits },
  { name: 'FAQ', href: '/faq', icon: I.faq },
  { name: 'Support', href: '/support', icon: I.support },
  { name: 'Policies', href: '/policies', icon: I.policies },
  { name: 'Guidelines', href: '/guidelines', icon: I.guidelines },
  { name: 'Rules', href: '/rules', icon: I.shield },
  { name: 'License', href: '/license', icon: I.certificates },
  { name: 'Policy', href: '/policy', icon: I.lock },
  { name: 'Documentation', href: '/documentation', icon: I.file },
  { name: 'Help', href: '/help', icon: I.help },
  { name: 'Contact', href: '/contact', icon: I.contact },
  { name: 'Changelog', href: '/changelog', icon: I.history },
  { name: 'Reviews', href: '/reviews', icon: I.star },
  { name: 'Stats', href: '/stats', icon: I.barChart },
  { name: 'Forum', href: '/forum', icon: I.messageSquare },
  { name: 'Projects', href: '/projects', icon: I.projects },
  { name: 'Portfolio', href: '/portfolio', icon: I.portfolio },
  { name: 'Curriculum', href: '/curriculum', icon: I.cv },
  { name: 'Commissions', href: '/commissions', icon: I.money },
  { name: 'Ciszuko Antony', href: '/projects/ciszukoantony', icon: I.user },
  { name: 'MusicBoard (proyecto musical)', href: '/projects/musicboard', icon: I.music },
  { name: 'Francisco García (persona)', href: '/projects/francisco-garcia', icon: I.team },
  { name: 'Ciszu Network (empresa)', href: '/projects/ciszunetwork', icon: I.portfolio },
  { name: 'Musicboard', href: '/musicboard', icon: I.music },
  { name: 'Certificates', href: '/certificates', icon: I.certificates },
  { name: 'Socials', href: '/socials', icon: I.socials },
  ...SOCIAL_PAGES,
  { name: 'Feedback', href: '/feedback', icon: I.feedback },
  { name: 'Downloads', href: '/downloads', icon: I.download },
  { name: 'Donar', href: '/donate', icon: I.heart },
];

export const SOCIALS = [
  { name: 'GitHub', href: 'https://github.com/CiszukoAntony', icon: <svg viewBox="0 0 24 24" className="w-5 h-5" fill="currentColor"><path d="M12 0c-6.626 0-12 5.373-12 12 0 5.302 3.438 9.8 8.207 11.387.599.111.793-.261.793-.577v-2.234c-3.338.726-4.033-1.416-4.033-1.416-.546-1.387-1.333-1.756-1.333-1.756-1.089-.745.083-.729.083-.729 1.205.084 1.839 1.237 1.839 1.237 1.07 1.834 2.807 1.304 3.492.997.107-.775.418-1.305.762-1.604-2.665-.305-5.467-1.334-5.467-5.931 0-1.311.469-2.381 1.236-3.221-.124-.303-.535-1.524.117-3.176 0 0 1.008-.322 3.301 1.23.957-.266 1.983-.399 3.003-.404 1.02.005 2.047.138 3.006.404 2.291-1.552 3.297-1.23 3.297-1.23.653 1.653.242 2.873.118 3.176.77.84 1.235 1.911 1.235 3.221 0 4.609-2.807 5.624-5.479 5.921.43.372.823 1.102.823 2.222v3.293c0 .319.192.694.801.576 4.765-1.589 8.199-6.086 8.199-11.386 0-6.627-5.373-12-12-12z"/></svg> },
  { name: 'YouTube', href: 'https://www.youtube.com/@CiszukoAntony', icon: <svg viewBox="0 0 24 24" className="w-5 h-5" fill="currentColor"><path d="M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z"/></svg> },
  { name: 'Instagram', href: 'https://www.instagram.com/itz.ciszukoant0nyz/', icon: <svg viewBox="0 0 24 24" className="w-5 h-5" fill="currentColor"><path d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zM12 0C8.741 0 8.333.014 7.053.072 2.695.272.273 2.69.073 7.052.014 8.333 0 8.741 0 12c0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98C8.333 23.986 8.741 24 12 24c3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98C15.668.014 15.259 0 12 0zm0 5.838a6.162 6.162 0 1 0 0 12.324 6.162 6.162 0 0 0 0-12.324zM12 16a4 4 0 1 1 0-8 4 4 0 0 1 0 8zm6.406-11.845a1.44 1.44 0 1 0 0 2.881 1.44 1.44 0 0 0 0-2.881z"/></svg> },
  { name: 'Facebook', href: 'https://www.facebook.com/ciszukoantony', icon: <svg viewBox="0 0 24 24" className="w-5 h-5" fill="currentColor"><path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z"/></svg> },
  { name: 'X', href: 'https://x.com/CiszukoAntony', icon: <svg viewBox="0 0 24 24" className="w-5 h-5" fill="currentColor"><path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"/></svg> },
  { name: 'TikTok', href: 'https://www.tiktok.com/@ciszukoantonY', icon: <svg viewBox="0 0 24 24" className="w-5 h-5" fill="currentColor"><path d="M12.525.02c1.31-.02 2.61-.01 3.91-.02.08 1.53.63 3.09 1.75 4.17 1.12 1.11 2.7 1.62 4.24 1.79v4.03c-1.44-.05-2.89-.35-4.2-.97-.57-.26-1.1-.59-1.62-.93-.01 2.92.01 5.84-.02 8.75-.08 1.4-.54 2.79-1.35 3.94-1.31 1.92-3.58 3.17-5.91 3.21-1.43.08-2.86-.31-4.08-1.03-2.02-1.19-3.44-3.37-3.65-5.71-.02-.5-.03-1-.01-1.49.18-1.9 1.12-3.72 2.58-4.96 1.66-1.44 3.98-2.13 6.15-1.72.02 1.48-.04 2.96-.04 4.44-.99-.32-2.15-.23-3.02.37-.63.41-1.11 1.04-1.36 1.75-.21.51-.15 1.07-.14 1.61.24 1.64 1.82 3.02 3.5 2.87 1.12-.01 2.19-.66 2.77-1.61.19-.33.4-.67.41-1.06.1-1.79.06-3.57.07-5.36.01-4.03-.01-8.05.02-12.07z"/></svg> },
  { name: 'Discord', href: 'https://discord.com/invite/W3kMtMMj6E', icon: <svg viewBox="0 0 24 24" className="w-5 h-5" fill="currentColor"><path d="M20.317 4.3698a19.7913 19.7913 0 0 0-4.8851-1.5152.0741.0741 0 0 0-.0785.0371c-.211.3753-.4447.8648-.6083 1.2495-1.8447-.2762-3.68-.2762-5.4868 0-.1636-.3933-.4058-.8742-.6177-1.2495a.077.077 0 0 0-.0785-.037 19.7363 19.7363 0 0 0-4.8852 1.515.0699.0699 0 0 0-.0321.0277C.5334 9.0458-.319 13.5799.0992 18.0578a.0824.0824 0 0 0 .0312.0561c2.0528 1.5076 4.0413 2.4228 5.9929 3.0294a.0777.0777 0 0 0 .0842-.0276c.4616-.6304.8731-1.2952 1.226-1.9942a.076.076 0 0 0-.0416-.1057c-.6528-.2476-1.2743-.5495-1.8722-.8923a.077.077 0 0 1-.0076-.1277c.1258-.0943.2517-.1923.3718-.2914a.0743.0743 0 0 1 .0776-.0105c3.9278 1.7933 8.18 1.7933 12.0614 0a.0739.0739 0 0 1 .0785.0095c.1202.099.246.1981.3728.2924a.077.077 0 0 1-.0066.1276 12.2986 12.2986 0 0 1-1.873.8914.0766.0766 0 0 0-.0407.1067c.3604.698.7719 1.3628 1.225 1.9932a.076.076 0 0 0 .0842.0286c1.961-.6067 3.9495-1.5219 6.0023-3.0294a.077.077 0 0 0 .0313-.0552c.5004-5.177-.8382-9.6739-3.5485-13.6604a.061.061 0 0 0-.0312-.0286zM8.02 15.3312c-1.1825 0-2.1569-1.0857-2.1569-2.419 0-1.3332.9555-2.4189 2.157-2.4189 1.2108 0 2.1757 1.0952 2.1568 2.419 0 1.3332-.9555 2.4189-2.1569 2.4189zm7.9748 0c-1.1825 0-2.1569-1.0857-2.1569-2.419 0-1.3332.9554-2.4189 2.1569-2.4189 1.2108 0 2.1757 1.0952 2.1568 2.419 0 1.3332-.946 2.4189-2.1568 2.4189Z"/></svg> },
  { name: 'Twitch', href: 'https://www.twitch.tv/ciszukoantony_', icon: <svg viewBox="0 0 24 24" className="w-5 h-5" fill="currentColor"><path d="M11.571 4.714h1.715v5.143H11.57zm4.715 0H18v5.143h-1.714zM6 0L1.714 4.286v15.428h5.143V24l4.286-4.286h3.428L22.286 12V0zm14.571 11.143l-3.428 3.428h-3.428l-3 3v-3H6.857V1.714h13.714Z"/></svg> },
  { name: 'LinkedIn', href: 'https://linkedin.com/in/ciszukoantony', icon: <svg viewBox="0 0 24 24" className="w-5 h-5" fill="currentColor"><path d="M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433c-1.144 0-2.063-.926-2.063-2.065 0-1.138.92-2.063 2.063-2.063 1.14 0 2.064.925 2.064 2.063 0 1.139-.925 2.065-2.064 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z"/></svg> },
  { name: 'WhatsApp', href: 'https://wa.me/584126858111', icon: <svg viewBox="0 0 24 24" className="w-5 h-5" fill="currentColor"><path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 0 1-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 0 1-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 0 1 2.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0 0 12.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 0 0 5.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 0 0-3.48-8.413z"/></svg> },
  { name: 'Pinterest', href: 'https://es.pinterest.com/ciszukoantony', icon: <svg viewBox="0 0 24 24" className="w-5 h-5" fill="currentColor"><path d="M12.017 0C5.396 0 .029 5.367.029 11.987c0 5.079 3.158 9.417 7.618 11.162-.105-.949-.199-2.403.041-3.439.219-.937 1.406-5.957 1.406-5.957s-.359-.72-.359-1.781c0-1.663.967-2.911 2.168-2.911 1.024 0 1.518.769 1.518 1.688 0 1.029-.653 2.567-.992 3.992-.285 1.22.604 2.184 1.824 2.184 2.136 0 3.776-2.25 3.776-5.5 0-2.873-2.063-4.883-5.008-4.883-3.41 0-5.409 2.562-5.409 5.199 0 1.033.394 2.143.889 2.741.099.12.112.225.085.345-.09.375-.293 1.199-.334 1.363-.053.225-.172.271-.401.165-1.495-.698-2.433-2.878-2.433-4.646 0-3.776 2.748-7.252 7.92-7.252 4.158 0 7.392 2.967 7.392 6.923 0 4.135-2.607 7.462-6.233 7.462-1.214 0-2.354-.629-2.758-1.379l-.749 2.848c-.269 1.045-1.004 2.352-1.498 3.146 1.123.345 2.306.535 3.55.535 6.607 0 11.985-5.365 11.985-11.987C23.97 5.39 18.592.026 11.985.026L12.017 0z"/></svg> },
  { name: 'Spotify', href: 'https://open.spotify.com/user/317nxlvcrrlwfxjogyirixsqjmfi?si=50c43b75eb6e47db', icon: <svg viewBox="0 0 24 24" className="w-5 h-5" fill="currentColor"><path d="M12 0C5.4 0 0 5.4 0 12s5.4 12 12 12 12-5.4 12-12S18.66 0 12 0zm5.521 17.34c-.24.359-.66.48-1.021.24-2.82-1.74-6.36-2.101-10.561-1.141-.418.122-.779-.179-.899-.539-.12-.421.18-.78.54-.9 4.56-1.021 8.52-.6 11.64 1.32.42.18.479.659.301 1.02zm1.44-3.3c-.301.42-.841.6-1.262.3-3.239-1.98-8.159-2.58-11.939-1.38-.479.12-1.02-.12-1.14-.6-.12-.48.12-1.021.6-1.141C9.6 9.9 15 10.561 18.72 12.84c.361.181.54.78.241 1.2zm.12-3.36C15.24 8.4 8.82 8.16 5.16 9.301c-.6.179-1.2-.181-1.38-.721-.18-.601.18-1.2.72-1.381 4.26-1.26 11.28-1.02 15.721 1.621.539.3.719 1.02.419 1.56-.299.421-1.02.599-1.559.3z"/></svg> },
];

/**
 * Columnas del footer. Cada enlace vive en UNA sola sección: antes el footer
 * repetía help/faq/contact/feedback/downloads/donate/credits en dos columnas a
 * la vez y la columna "Navigate" cargaba con las 37 rutas del sitio.
 */
export const FOOTER_SECTIONS = [
  { label: 'Navigate', icon: I.home, links: [
    { name: 'Home', href: '/', icon: I.home },
    { name: 'Projects', href: '/projects', icon: I.projects },
    { name: 'Portfolio', href: '/portfolio', icon: I.portfolio },
    { name: 'Curriculum', href: '/curriculum', icon: I.cv },
    { name: 'Certificates', href: '/certificates', icon: I.certificates },
    { name: 'Changelog', href: '/changelog', icon: I.history },
    { name: 'Reviews', href: '/reviews', icon: I.star },
    { name: 'Stats', href: '/stats', icon: I.barChart },
    { name: 'Commissions', href: '/commissions', icon: I.money },
  ]},
  { label: 'Explore', icon: I.info, links: [
    { name: 'Information', href: '/information', icon: I.info },
    { name: 'About', href: '/about', icon: I.about },
    { name: 'Team', href: '/team', icon: I.team },
    { name: 'Documentation', href: '/documentation', icon: I.file },
    { name: 'Downloads', href: '/downloads', icon: I.download },
    { name: 'Forum', href: '/forum', icon: I.messageSquare },
    { name: 'Créditos', href: '/credits', icon: I.credits },
    { name: 'Donar', href: '/donate', icon: I.heart },
  ]},
  // Sección de música: obra propia (musicboard) y canales oficiales reales.
  { label: 'Music', icon: I.music, links: [
    { name: 'Musicboard', href: '/musicboard', icon: I.music },
    { name: 'SoundCloud', href: MUSIC_PLATFORMS.soundcloud, icon: I.soundcloud },
    { name: 'YouTube', href: MUSIC_PLATFORMS.youtube, icon: I.play },
    { name: 'YouTube Music', href: MUSIC_PLATFORMS.ytmusic, icon: I.ytmusic },
    { name: 'Spotify', href: MUSIC_PLATFORMS.spotify, icon: I.spotify },
    { name: 'Biblioteca MuzicMania', href: MUSIC_PLATFORMS.muzicmania, icon: I.muzicmania },
  ]},
  { label: 'Socials', icon: I.socials, links: [
    { name: 'Socials', href: '/socials', icon: I.socials },
    ...SOCIAL_PAGES,
  ]},
  { label: 'Support', icon: I.support, links: [
    { name: 'Help Center', href: '/help', icon: I.help },
    { name: 'FAQ', href: '/faq', icon: I.faq },
    { name: 'Support', href: '/support', icon: I.support },
    { name: 'Contact', href: '/contact', icon: I.contact },
    { name: 'Feedback', href: '/feedback', icon: I.feedback },
    { name: 'Report Issue', href: '/support#report', icon: I.report },
  ]},
  { label: 'Legal', icon: I.terms, links: [
    { name: 'Policies', href: '/policies', icon: I.policies },
    { name: 'Guidelines', href: '/guidelines', icon: I.guidelines },
    { name: 'Rules', href: '/rules', icon: I.shield },
    { name: 'License', href: '/license', icon: I.certificates },
    { name: 'Policy', href: '/policy', icon: I.lock },
    { name: 'Terms & Conditions', href: '/policies#terms', icon: I.terms },
    { name: 'Privacy Policy', href: '/policies#privacy', icon: I.privacy },
    { name: 'Cookie Policy', href: '/policies#cookies', icon: I.cookie },
    { name: 'Legal Notice', href: '/policies#legal', icon: I.legalNotice },
  ]},
];

export const PAGE_TITLES: Record<string, { title: string; desc: string }> = {
  '/': { title: 'Ciszuko Antony | CEO of Ciszu Network', desc: 'Official portfolio of Ciszuko Antony — CEO & Founder of Ciszu Network.' },
  '/about': { title: 'About | Ciszuko Antony', desc: 'Learn more about Ciszuko Antony (Francisco Garcia Antonio M.), CEO & Founder of Ciszu Network.' },
  '/projects': { title: 'Projects | Ciszuko Antony', desc: 'Personal projects of Ciszuko Antony — content, music and development.' },
  '/portfolio': { title: 'Portfolio | Ciszuko Antony', desc: 'Portfolio of Ciszuko Antony: web, bots, game, community, content and tools.' },
  '/curriculum': { title: 'Curriculum | Ciszuko Antony', desc: 'Curriculum of Ciszuko Antony: the 2 versiones de CVs in PDF with on-screen preview, plus experience, education, skills, languages and certifications.' },
  '/socials': { title: 'Socials | Ciszuko Antony', desc: 'Official social networks of Ciszuko Antony: YouTube, Twitch, GitHub, Discord, X, Instagram, TikTok, Facebook, Spotify, LinkedIn, Pinterest and WhatsApp.' },
  '/musicboard': { title: 'Musicboard | Ciszuko Antony', desc: 'Music by Ciszuko Antony: integrated player with sidebar for the studio album FL Studio Track Practice 2024 (own work) and the Genesis Neon soundtrack for MuzicMania, plus the official podcast and playlists, with real links to SoundCloud, YouTube Music, Spotify and the game library.' },
  '/commissions': { title: 'Commissions | Ciszuko Antony', desc: 'Commission Ciszuko Antony: web development, bots, games, visual identity and automation.' },
  '/projects/ciszukoantony': { title: 'Ciszuko Antony | Ciszuko Antony', desc: 'Ciszuko Antony: youtuber, streamer and developer.' },
  '/projects/musicboard': { title: 'MusicBoard | Ciszuko Antony', desc: 'MusicBoard: the music project of Ciszuko Antony — studio album FL Studio Track Practice 2024 and the Genesis Neon soundtrack.' },
  '/projects/francisco-garcia': { title: 'Francisco García | Ciszuko Antony', desc: 'Francisco García: the person behind the artist — 2 versiones de CVs, verifiable certificates and professional trajectory.' },
  '/projects/ciszunetwork': { title: 'Ciszu Network | Ciszuko Antony', desc: 'Ciszu Network: the digital innovation company founded by Ciszuko Antony — four websites, multisocial bot and rhythm game.' },
  '/team': { title: 'Team | Ciszuko Antony', desc: 'Meet the team behind Ciszu Network.' },
  '/contact': { title: 'Contact | Ciszuko Antony', desc: 'Get in touch with Ciszuko Antony and the Ciszu Network team.' },
  '/faq': { title: 'FAQ | Ciszuko Antony', desc: 'Frequently asked questions about Ciszu Network and its projects.' },
  '/policies': { title: 'Policies | Ciszuko Antony', desc: 'Terms of Service, Privacy Policy, Cookie Policy and Legal Notice.' },
  '/support': { title: 'Support | Ciszuko Antony', desc: 'Get help and support for Ciszu Network projects.' },
  '/certificates': { title: 'Certificates | Ciszuko Antony', desc: 'Certifications and achievements of Ciszuko Antony.' },
  '/feedback': { title: 'Feedback | Ciszuko Antony', desc: 'Send feedback and report problems about Ciszu Network projects.' },
  '/downloads': { title: 'Downloads | Ciszuko Antony', desc: 'Install Ciszuko Antony as a desktop app (PDWA): what it is and installation steps.' },
  '/changelog': { title: 'Changelog | Ciszuko Antony', desc: 'Latest updates and changes to Ciszu Network projects.' },
  '/reviews': { title: 'Reviews | Ciszuko Antony', desc: 'Reviews and testimonials from the Ciszu Network community.' },
  '/stats': { title: 'Stats | Ciszuko Antony', desc: 'Statistics and metrics for Ciszu Network projects.' },
  '/forum': { title: 'Forum | Ciszuko Antony', desc: 'Community discussions and forum for Ciszu Network.' },
  '/documentation': { title: 'Documentation | Ciszuko Antony', desc: 'Official documentation and guides for Ciszu Network projects.' },
  '/help': { title: 'Help | Ciszuko Antony', desc: 'Help center and support resources for Ciszu Network.' },
  // Una entrada de metadata por red real (misma fuente: src/data/socials.ts).
  ...Object.fromEntries(
    SOCIAL_ENTRIES.map((social) => [
      `/socials/${social.id}`,
      {
        title: `${social.name} | Ciszuko Antony`,
        desc: `${social.name} (${social.handle}) — ${social.tagline}. ${social.about}`,
      },
    ]),
  ),
};

export const SEARCH_INDEX = ALL_PAGES.map(p => ({
  title: p.name,
  href: p.href,
  keywords: [p.name, ...p.href.split('/').filter(Boolean)],
}));
