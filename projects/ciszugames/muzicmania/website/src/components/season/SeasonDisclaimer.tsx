'use client';

import { useEffect, useRef } from 'react';
import { useDisclaimer, useHeaderChromeActive } from '@ciszu/ui';
import { useSeason } from './SeasonProvider';
import { useSeasonT } from '@/lib/seasonI18n';

/**
 * Disclaimer estacional bajo el header (sistema @ciszu/ui DisclaimerStack).
 * El botón principal redirige al evento de la temporada actual y el secundario
 * al pase de temporada.
 */
export function SeasonDisclaimer() {
  const { data } = useSeason();
  const season = data?.season;
  const { t, lang } = useSeasonT();
  const { push, remove } = useDisclaimer();
  const headerActive = useHeaderChromeActive();
  const pushedRef = useRef<string | null>(null);

  useEffect(() => {
    if (!season || !headerActive) return;
    const id = `season-disclaimer-${season.seasonKey}`;
    if (pushedRef.current === id) return;
    pushedRef.current = id;
    push({
      id,
      kind: 'info',
      message: `${lang.startsWith('es') ? season.disclaimer.title.es : season.disclaimer.title.en} — ${lang.startsWith('es') ? season.disclaimer.body.es : season.disclaimer.body.en}`,
      expiresAt: season.endAt,
      showCountdown: true,
      dismissible: true,
      actions: [
        { label: lang.startsWith('es') ? season.disclaimer.cta.es : season.disclaimer.cta.en, href: '/events' },
        { label: t('openPass'), href: '/season-pass' },
      ],
      onClose: () => remove(id),
    });
    return () => {
      remove(id);
      pushedRef.current = null;
    };
  }, [season?.seasonKey, headerActive]);

  return null;
}
