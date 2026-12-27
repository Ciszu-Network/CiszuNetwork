import { analyzeText, isForbiddenUrl } from './automod';

/**
 * Filtro de contenido para el editor de niveles (Rhythmor / Melodevyls).
 * Módulo puro compartido por cliente (validación en vivo) y servidor
 * (validación final antes de guardar/publicar).
 *
 * Bloquea NSFW explícito, gore, violencia gráfica, drogas duras y todo lo que
 * ya detecta Automod (hate, acoso, amenazas, doxxing, enlaces prohibidos).
 * No pretende ser un detector semántico: es una primera barrera determinista
 * sobre títulos, descripciones, etiquetas, textos de elementos y eventos.
 */

export type PolicyCategory =
  | 'nsfw'
  | 'gore'
  | 'violence'
  | 'drugs'
  | 'hate'
  | 'harassment'
  | 'threat'
  | 'doxxing'
  | 'extreme'
  | 'insult'
  | 'forbidden_link';

export interface PolicyIssue {
  field: string;
  text: string;
  categories: PolicyCategory[];
  terms: string[];
  severity: 'medium' | 'high' | 'critical';
}

export interface PolicyScanResult {
  ok: boolean;
  issues: PolicyIssue[];
  categories: PolicyCategory[];
  safeForWork: boolean;
}

export interface PolicyScanInput {
  title?: string | null;
  description?: string | null;
  tags?: string[] | null;
  elements?: Array<{ name?: string | null; text?: string | null }> | null;
  events?: Array<{ label?: string | null; data?: string | number | null }> | null;
}

interface PolicyTerm {
  phrase: string;
  category: PolicyCategory;
  severity: 'medium' | 'high' | 'critical';
}

const POLICY_TERMS: PolicyTerm[] = [
  // ── NSFW explícito / pornografía ─────────────────────────────────────────
  ...['xxx', 'pornografia', 'pornografico', 'pornografica', 'porn', 'porno', 'hentai', 'ecchi', 'erotico', 'erotica',
    'desnudo', 'desnuda', 'desnudos', 'desnudas', 'nude', 'nudes', 'naked', 'topless', 'striptease', 'strip tease',
    'camgirl', 'onlyfans', 'prostituta', 'prostitute', 'escort', 'sexo explicito', 'explicit sex', 'hardcore',
    'rule34', 'r34', 'nsfw', 'fetish', 'fetiche', 'bdsm', 'orgia', 'orgy', 'masturbacion', 'masturbation', 'pene',
    'penes', 'vagina', 'genitales', 'genitals', 'tetas', 'boobs', 'polla', 'pussy', 'cock', 'dick pic', 'dick pics',
    'sexting', 'blowjob', 'handjob', 'cumshot', 'creampie', 'milf', 'threesome', 'trío sexual', 'sexo oral', 'sexo anal',
  ].map((phrase) => ({ phrase, category: 'nsfw' as PolicyCategory, severity: 'high' as const })),

  // ── Gore / violencia gráfica / autolesión ────────────────────────────────
  ...['gore', 'gorefest', 'guro', 'sangriento', 'sangrienta', 'sangrientos', 'sangrientas', 'sangre', 'bloody',
    'bloodbath', 'blood bath', 'decapitar', 'decapitacion', 'decapitate', 'decapitation', 'descuartizar', 'descuartizado',
    'descuartizamiento', 'dismember', 'dismemberment', 'tripas', 'intestinos', 'entrails', 'visceras', 'organs expuestos',
    'desangrar', 'desangrado', 'degollar', 'degollado', 'slit throat', 'throat slit', 'cadaver', 'cadavers', 'corpse',
    'corpses', 'mutilar', 'mutilacion', 'mutilation', 'suicidio', 'suicide', 'autolesion', 'self harm', 'selfharm',
    'cortarse', 'overdose', 'sobredosis', 'masacre', 'massacre', 'matanza', 'tortura', 'torture', 'empalado', 'impaled',
    'evicerado', 'eviscerated', 'canibalismo', 'cannibalism', 'snuff', 'gore sexual', 'necrophilia', 'necrofilia',
  ].map((phrase) => ({ phrase, category: 'gore' as PolicyCategory, severity: 'critical' as const })),

  // ── Violencia / armas / terror ───────────────────────────────────────────
  ...['tiroteo', 'shooting', 'mass shooting', 'school shooting', 'bombardeo', 'bombing', 'explosivo', 'explosivos',
    'explosives', 'terrorismo', 'terrorism', 'terrorista', 'terrorist', 'arma de fuego', 'firearm', 'fusil', 'rifle',
    'ametralladora', 'machine gun', 'granada de mano', 'grenade', 'bomba casera', 'pipe bomb', 'molotov', 'yihad', 'jihad',
  ].map((phrase) => ({ phrase, category: 'violence' as PolicyCategory, severity: 'high' as const })),

  // ── Drogas duras / narcotráfico ──────────────────────────────────────────
  ...['cocaina', 'cocaine', 'heroina', 'heroin', 'metanfetamina', 'methamphetamine', 'meth', 'fentanilo', 'fentanyl',
    'crack', 'narcotrafico', 'narco', 'drug dealing', 'trafico de drogas', 'lsd', 'mdma', 'extasis', 'ecstasy',
    'cristal meth', 'opio', 'opium', 'oxicodona', 'oxycodone',
  ].map((phrase) => ({ phrase, category: 'drugs' as PolicyCategory, severity: 'high' as const })),
];

const LEET: Record<string, string> = { '0': 'o', '1': 'i', '3': 'e', '4': 'a', '5': 's', '7': 't', '8': 'b', '9': 'g', '@': 'a', '$': 's' };

function normalize(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[01345789@$]/g, (char) => LEET[char] ?? char)
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function findPhrase(normalizedText: string, phrase: string): boolean {
  const needle = normalize(phrase);
  if (!needle) return false;
  return ` ${normalizedText} `.includes(` ${needle} `);
}

function mapAutomodCategory(category: string): PolicyCategory {
  switch (category) {
    case 'sexual': return 'nsfw';
    case 'hate': return 'hate';
    case 'harassment': return 'harassment';
    case 'threat': return 'threat';
    case 'doxxing': return 'doxxing';
    case 'extreme': return 'extreme';
    case 'insult': return 'insult';
    default: return 'harassment';
  }
}

function scanText(field: string, raw: string, issues: PolicyIssue[]) {
  const text = String(raw ?? '').trim();
  if (!text) return;
  const normalized = normalize(text);
  const categories = new Set<PolicyCategory>();
  const terms = new Set<string>();
  let severity: PolicyIssue['severity'] = 'medium';

  for (const term of POLICY_TERMS) {
    if (!findPhrase(normalized, term.phrase)) continue;
    categories.add(term.category);
    terms.add(term.phrase);
    if (term.severity === 'critical') severity = 'critical';
    else if (term.severity === 'high' && severity !== 'critical') severity = 'high';
  }

  const analysis = analyzeText(text);
  for (const match of analysis.harmfulMatches) {
    if (match.category === 'mild') continue;
    categories.add(mapAutomodCategory(match.category));
    terms.add(match.term);
    if (match.severity === 'critical') severity = 'critical';
    else if (match.severity === 'high' && severity !== 'critical') severity = 'high';
  }
  if (analysis.forbiddenLinks.length > 0) {
    categories.add('forbidden_link');
    severity = 'high';
    for (const link of analysis.forbiddenLinks) terms.add(link.domain);
  } else {
    // Enlaces individuales enviados como texto libre.
    const urlMatches = text.match(/\b(?:https?:\/\/|www\.)[^\s<>"']+/gi) ?? [];
    for (const url of urlMatches) {
      if (isForbiddenUrl(url.replace(/[),.;!?]+$/, ''))) {
        categories.add('forbidden_link');
        terms.add(url);
        if (severity !== 'critical') severity = 'high';
      }
    }
  }

  if (categories.size > 0) {
    issues.push({
      field,
      text: text.slice(0, 180),
      categories: Array.from(categories),
      terms: Array.from(terms).slice(0, 8),
      severity,
    });
  }
}

export function scanEditorContent(input: PolicyScanInput): PolicyScanResult {
  const issues: PolicyIssue[] = [];
  scanText('title', input.title ?? '', issues);
  scanText('description', input.description ?? '', issues);
  (input.tags ?? []).forEach((tag, index) => scanText(`tags[${index}]`, tag, issues));
  (input.elements ?? []).forEach((element, index) => {
    scanText(`elements[${index}].name`, element.name ?? '', issues);
    scanText(`elements[${index}].text`, element.text ?? '', issues);
  });
  (input.events ?? []).forEach((event, index) => {
    scanText(`events[${index}].label`, event.label ?? '', issues);
    if (typeof event.data === 'string' && !/^#[0-9a-fA-F]{3,8}$/.test(event.data)) {
      scanText(`events[${index}].data`, event.data, issues);
    }
  });
  const categories = Array.from(new Set(issues.flatMap((issue) => issue.categories)));
  const safeForWork = issues.length === 0;
  return { ok: issues.length === 0, issues, categories, safeForWork };
}

export function policyCategoryLabel(category: PolicyCategory): string {
  switch (category) {
    case 'nsfw': return 'NSFW / contenido sexual';
    case 'gore': return 'Gore / violencia gráfica';
    case 'violence': return 'Violencia / armas';
    case 'drugs': return 'Drogas / narcotráfico';
    case 'hate': return 'Discurso de odio';
    case 'harassment': return 'Acoso';
    case 'threat': return 'Amenazas';
    case 'doxxing': return 'Doxxing';
    case 'extreme': return 'Contenido extremo';
    case 'insult': return 'Insultos / vulgaridad';
    case 'forbidden_link': return 'Enlace prohibido';
  }
}

/** Campos de texto de un chart/editor para pasar al escáner. */
export function editorScanInputFromDocument(doc: {
  title?: string | null;
  description?: string | null;
  tags?: string[] | null;
  elements?: Array<{ name?: string | null; text?: string | null }> | null;
  events?: Array<{ label?: string | null; data?: string | number | null }> | null;
}): PolicyScanInput {
  return {
    title: doc.title,
    description: doc.description,
    tags: doc.tags,
    elements: doc.elements,
    events: doc.events,
  };
}
