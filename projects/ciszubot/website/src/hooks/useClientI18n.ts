'use client';

import { useEffect, useState } from 'react';
import {
  applySiteLang,
  getDict,
  hasCookieLang,
  LANG_CHANGE_EVENT,
  parseLang,
  readCookieLang,
  type Dict,
  type Lang,
} from '@/lib/i18n';
import { loadPreferences } from '@/lib/preferences';

/**
 * Idioma real resuelto en cliente (Fase 3 — STATIC_MIGRATION_PLAN §4.4).
 *
 * El layout raíz ya no lee `cookies()`: el SSR sale siempre en la base
 * `es-latam` y este hook aplica el idioma elegido tras montar, sin romper la
 * hidratación. Escucha `LANG_CHANGE_EVENT` y `storage` para cambiar al
 * instante en todos los componentes montados (sin parpadeo ni recarga).
 */
export function useClientI18n(): { lang: Lang; dict: Dict } {
  const [lang, setLang] = useState<Lang>('es-latam');

  useEffect(() => {
    const read = () => setLang(hasCookieLang() ? readCookieLang() : parseLang(loadPreferences().lang));
    read();
    const onLang = (event: Event) => {
      const detail = (event as CustomEvent<Lang>).detail;
      setLang(detail && parseLang(detail) === detail ? detail : readCookieLang());
    };
    const onStorage = (event: StorageEvent) => {
      if (event.key === null || event.key === 'ciszu_preferences') read();
    };
    const onFocus = () => read();
    window.addEventListener(LANG_CHANGE_EVENT, onLang);
    window.addEventListener('storage', onStorage);
    window.addEventListener('focus', onFocus);
    document.addEventListener('visibilitychange', onFocus);
    return () => {
      window.removeEventListener(LANG_CHANGE_EVENT, onLang);
      window.removeEventListener('storage', onStorage);
      window.removeEventListener('focus', onFocus);
      document.removeEventListener('visibilitychange', onFocus);
    };
  }, []);

  useEffect(() => {
    if (typeof document !== 'undefined') {
      document.documentElement.lang = lang;
    }
  }, [lang]);

  return { lang, dict: getDict(lang) };
}
