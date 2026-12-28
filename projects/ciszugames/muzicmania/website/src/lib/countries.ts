/**
 * Catálogo ISO 3166-1 alpha-2 para los selectores de país de MuzicMania.
 *
 * No escribimos los nombres a mano: `Intl.DisplayNames` los traduce al español
 * y la bandera se deriva de los dos code points regionales. Así el selector
 * cubre todos los países (y territorios) sin listas desincronizadas.
 */

const ISO_CODES = `AD AE AF AG AI AL AM AO AQ AR AS AT AU AW AX AZ BA BB BD BE BF BG BH BI BJ BL BM BN BO BQ BR BS BT BV BW BY BZ CA CC CD CF CG CH CI CK CL CM CN CO CR CU CV CW CX CY CZ DE DJ DK DM DO DZ EC EE EG EH ER ES ET FI FJ FK FM FO FR GA GB GD GE GF GG GH GI GL GM GN GP GQ GR GS GT GU GW GY HK HM HN HR HT HU ID IE IL IM IN IO IQ IR IS IT JE JM JO JP KE KG KH KI KM KN KP KR KW KY KZ LA LB LC LI LK LR LS LT LU LV LY MA MC MD ME MF MG MH MK ML MM MN MO MP MQ MR MS MT MU MV MW MX MY MZ NA NC NE NF NG NI NL NO NP NR NU NZ OM PA PE PF PG PH PK PL PM PN PR PS PT PW PY QA RE RO RS RU RW SA SB SC SD SE SG SH SI SJ SK SL SM SN SO SR SS ST SV SX SY SZ TC TD TF TG TH TJ TK TL TM TN TO TR TT TV TW TZ UA UG UM US UY UZ VA VC VE VG VI VN VU WF WS YE YT ZA ZM ZW XK`.split(/\s+/);

export interface CountryOption {
  code: string;
  name: string;
  flag: string;
}

function flagFor(code: string): string {
  if (code === 'XK') return '🇽🇰';
  if (!/^[A-Z]{2}$/.test(code)) return '🏳️';
  return String.fromCodePoint(
    0x1f1e6 + code.charCodeAt(0) - 65,
    0x1f1e6 + code.charCodeAt(1) - 65,
  );
}

function nameFor(code: string): string {
  try {
    const display = new Intl.DisplayNames(['es'], { type: 'region' });
    return display.of(code) || code;
  } catch {
    return code;
  }
}

export const COUNTRIES: CountryOption[] = ISO_CODES
  .map((code) => ({ code: code.toLowerCase(), name: nameFor(code), flag: flagFor(code) }))
  .sort((a, b) => a.name.localeCompare(b.name, 'es'));

const BY_CODE = new Map(COUNTRIES.map((country) => [country.code, country]));

export function countryByCode(code: string | null | undefined): CountryOption | null {
  if (!code) return null;
  if (code.toLowerCase() === 'global') {
    return { code: 'global', name: 'Internacional', flag: '🌐' };
  }
  return BY_CODE.get(code.toLowerCase()) ?? null;
}

export function countryLabel(code: string | null | undefined): string {
  const country = countryByCode(code);
  return country ? `${country.flag} ${country.name}` : '—';
}

export function countryFlag(code: string | null | undefined): string {
  return countryByCode(code)?.flag ?? '🏳️';
}
