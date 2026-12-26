/**
 * Automod de MuzicMania — análisis, censura y clasificación de texto.
 *
 * Módulo puro (sin Supabase ni Node APIs) para poder usarse en server y en
 * pruebas unitarias. Las listas están normalizadas sin tildes y en minúsculas;
 * el detector normaliza leetspeak, tildes, mayúsculas y repeticiones antes de
 * comparar para evitar evasiones simples ("puuuta", "p0rn0", "m1erda").
 *
 * Criterio de moderación:
 * - `mild`: insultos leves permitidos ("tonto", "burro", "bobo"...). Se
 *   detectan pero NO se censuran ni sancionan por sí solos.
 * - `insult`: insultos fuertes; se censuran y suman al score de Automod.
 * - `hate`, `sexual`, `harassment`: discurso de odio, acoso y contenido sexual
 *   no consentido; se censuran y pesan más.
 * - `threat`, `doxxing`, `extreme`: amenazas, doxxing y contenido gravísimo.
 * - Enlaces prohibidos: dominios de phishing/scam, pornografía, apuestas,
 *   malware o redes de doxxing. Se bloquean siempre.
 */

export type AutomodSeverity = 'low' | 'medium' | 'high' | 'critical';

export type AutomodCategory =
  | 'mild'
  | 'insult'
  | 'hate'
  | 'sexual'
  | 'harassment'
  | 'threat'
  | 'doxxing'
  | 'extreme';

export interface AutomodMatch {
  term: string;
  category: AutomodCategory;
  severity: AutomodSeverity;
  weight: number;
  allowed: boolean;
  start: number;
  end: number;
}

export interface ForbiddenLinkMatch {
  url: string;
  domain: string;
  category: 'porn' | 'gambling' | 'scam' | 'malware' | 'doxxing' | 'other';
  start: number;
  end: number;
}

export interface AutomodAnalysis {
  original: string;
  censored: string;
  matches: AutomodMatch[];
  harmfulMatches: AutomodMatch[];
  forbiddenLinks: ForbiddenLinkMatch[];
  categories: AutomodCategory[];
  severity: AutomodSeverity;
  /** Peso de las infracciones censurables (excluye `mild`). */
  harmWeight: number;
  /** Peso total incluyendo leves (solo para métricas). */
  totalWeight: number;
  hasExtreme: boolean;
  blocked: boolean;
}

const CENSOR_CHARS = '!$#%&*?@'.split('');
const LEET_MAP: Record<string, string> = {
  '0': 'o', '1': 'i', '3': 'e', '4': 'a', '5': 's', '7': 't', '8': 'b', '9': 'g',
  '@': 'a', '$': 's', '!': 'i', '|': 'i', '+': 't',
};

/** Insultos leves: permitidos, sin censura ni sanción automática. */
const MILD_TERMS = [
  // es
  'tonto', 'tonta', 'tontos', 'tontas', 'burro', 'burra', 'burros', 'burras', 'bobo', 'boba', 'bobos', 'bobas',
  'nerd', 'nerds', 'tarado', 'tarada', 'payaso', 'payasa', 'novato', 'novata', 'manco', 'manca',
  // en
  'dummy', 'fool', 'fools', 'silly', 'noob', 'noobs', 'newbie', 'clumsy',
  // pt
  'bobo', 'boba', 'trouxa', 'otario', 'otaria', 'lerdo', 'lerda',
  // fr
  'nul', 'nulle', 'boulet', 'debile', 'debile',
  // it
  'scemo', 'scema', 'allocco', 'allocca', 'pivello', 'pivella',
  // de
  'dummkopf', 'trottel', 'tollpatsch',
];

/** Términos ofensivos por categoría (normalizados sin tildes). */
const TERM_GROUPS: Record<Exclude<AutomodCategory, 'mild'>, Record<string, string[]>> = {
  insult: {
    es: [
      'idiota', 'idiotas', 'imbecil', 'imbeciles', 'estupido', 'estupida', 'estupidos', 'estupidas',
      'pendejo', 'pendeja', 'pendejos', 'pendejas', 'mierda', 'mierdas', 'joder', 'jodete',
      'cabron', 'cabrona', 'cabrones', 'puta', 'puto', 'putas', 'putos', 'zorra', 'zorro',
      'gilipollas', 'malparido', 'malparida', 'gonorrea', 'carechimba', 'hijueputa', 'hijo de puta',
      'hija de puta', 'chupapija', 'chupaverga', 'mamaguevo', 'mamahuevo', 'verga', 'coño',
      'inutil', 'basura', 'escoria', 'asqueroso', 'asquerosa', 'cerdo', 'cerda',
    ],
    en: [
      'idiot', 'idiots', 'moron', 'morons', 'dumbass', 'dumbasses', 'shit', 'shitty', 'fuck', 'fucker',
      'fucking', 'fucked', 'bitch', 'bitches', 'bastard', 'bastards', 'asshole', 'assholes', 'cunt',
      'whore', 'whores', 'slut', 'sluts', 'retard', 'retarded', 'twat', 'prick', 'scumbag',
      'trash', 'garbage', 'loser', 'losers', 'clown', 'pathetic', 'worthless',
    ],
    pt: [
      'idiota', 'idiotas', 'imbecil', 'imbecis', 'estupido', 'estupida', 'merda', 'merdas', 'porra',
      'caralho', 'bosta', 'puta', 'puto', 'putas', 'putos', 'viado', 'viada', 'bicha', 'bichinha',
      'otario', 'otaria', 'canalha', 'escroto', 'escrota', 'filho da puta', 'filha da puta',
      'vai se foder', 'vai tomar no cu', 'arrombado', 'arrombada', 'corno', 'cuck',
    ],
    fr: [
      'connard', 'connarde', 'merde', 'putain', 'salope', 'salaud', 'salaude',
      'encule', 'enculee', 'bouffon', 'bouffonne', 'batard', 'batarde', 'debile', 'cretin', 'cretine',
      'abruti', 'abrutie', 'ferme ta gueule', 'va te faire foutre',
    ],
    it: [
      'coglione', 'cogliona', 'stronzo', 'stronza', 'merda', 'cazzo', 'puttana', 'troia', 'maiale',
      'porco', 'porca', 'bastardo', 'bastarda', 'scemo del villaggio', 'vaffanculo', 'fanculo',
      'figlio di puttana', 'zoccola', 'deficiente',
    ],
    de: [
      'arschloch', 'arschlocher', 'scheisse', 'scheiße', 'scheiss', 'wichser', 'wichserin', 'hurensohn',
      'hure', 'fotze', 'idioten', 'vollidiot', 'spinner', 'versager', 'fresse', 'halt die fresse',
      'verpiss dich', 'dummkopf', 'mistkerl',
    ],
  },
  hate: {
    es: [
      'negro de mierda', 'negrata', 'negrata de mierda', 'sudaca', 'sudacas', 'indio de mierda',
      'maricon', 'mariconazo', 'marica', 'marikon', 'maricones', 'transexual de mierda', 'trans de mierda',
      'lesbiana de mierda', 'nazi', 'nazis', 'judio de mierda', 'gitano de mierda', 'moronegrada',
      'inmigrante de mierda', 'vuelve a tu pais', 'muerte a los', 'odio a los',
    ],
    en: [
      'nigger', 'niggers', 'nigga', 'niggas', 'faggot', 'faggots', 'fag', 'fags', 'dyke', 'dykes',
      'tranny', 'trannies', 'spic', 'spics', 'chink', 'chinks', 'kike', 'kikes', 'wetback', 'wetbacks',
      'coon', 'coons', 'raghead', 'towelhead', 'nazi', 'nazis', 'white power', 'heil hitler',
      'gas the jews', 'kill all', 'go back to your country', 'subhuman',
    ],
    pt: [
      'viado', 'viadinho', 'bicha', 'bicha de merda', 'travesti de merda', 'preto de merda',
      'negao', 'macaco', 'macaca', 'crioulo', 'crioula', 'nordestino de merda', 'nazi', 'nazista',
      'judeu de merda', 'volta pro seu pais', 'morte aos',
    ],
    fr: [
      'negre', 'negresse', 'bicot', 'bicots', 'bougnoule', 'bougnoules', 'pede', 'pedes', 'tapette',
      'tapettes', 'gouine', 'gouines', 'youpin', 'youpins', 'nazi', 'nazis', 'mort aux',
      'retourne dans ton pays',
    ],
    it: [
      'negro di merda', 'negri', 'sporco negro', 'frocio', 'froci', 'ricchione', 'ricchioni', 'terrone',
      'terroni', 'zingaro di merda', 'nazi', 'nazisti', 'ebreo di merda', 'torna al tuo paese',
    ],
    de: [
      'neger', 'negerin', 'kanake', 'kanaken', 'kanacke', 'schwuchtel', 'schwuchteln', 'faggot',
      'zigeuner', 'zigeunerin', 'nazi', 'nazis', 'judensau', 'verpiss dich in dein land',
    ],
  },
  sexual: {
    es: [
      'manda nudes', 'envia nudes', 'mandame fotos desnuda', 'mandame fotos desnudo', 'pack de fotos',
      'porno', 'pornografia', 'te voy a violar', 'voy a violarte', 'violacion', 'abuso sexual',
      'chica caliente', 'puta facil', 'sexo oral', 'sexo anal', 'penes', 'vagina', 'tetas', 'polla',
    ],
    en: [
      'send nudes', 'nudes', 'dick pic', 'dick pics', 'sexting', 'porn', 'pornography', 'rape',
      'i will rape you', 'sexual harassment', 'blowjob', 'handjob', 'cumshot', 'hentai', 'nsfw',
      'onlyfans', 'pussy', 'cock', 'tits', 'boobs', 'penis', 'vagina',
    ],
    pt: [
      'manda nudes', 'envia nudes', 'te vou estuprar', 'vou te estuprar', 'estupro', 'pornografia',
      'porno', 'sexo oral', 'sexo anal', 'buceta', 'caralho grande', 'pau', 'rola', 'peitos',
    ],
    fr: [
      'envoie des nudes', 'nudes', 'je vais te violer', 'viol', 'pornographie', 'porno', 'sexe oral',
      'sexe anal', 'bite', 'chatte', 'seins', 'salope sexuelle',
    ],
    it: [
      'manda nudes', 'ti stupro', 'stupro', 'pornografia', 'porno', 'sesso orale', 'sesso anale',
      'cazzo', 'figa', 'cazzi', 'tette', 'culo',
    ],
    de: [
      'schick nudes', 'nudes', 'ich vergewaltige dich', 'vergewaltigung', 'pornografie', 'porno',
      'sex oral', 'anal sex', 'schwanz', 'fotze', 'titten', 'muschi',
    ],
  },
  harassment: {
    es: [
      'te voy a acosar', 'acosarte', 'te voy a encontrar', 'se donde vives', 'se donde trabajas',
      'te voy a hacer la vida imposible', 'callate la boca', 'nadie te quiere', 'eres un error',
      'deberias desaparecer', 'matate', 'suicidate', 'ojala te mueras', 'ojala te mueras pronto',
      've a llorar', 'llorar a tu casa', 'todos te odian', 'das asco', 'eres una plaga',
    ],
    en: [
      'i will stalk you', 'i know where you live', 'i know where you work', 'shut the fuck up',
      'nobody loves you', 'nobody cares about you', 'you should disappear', 'kill yourself', 'kys',
      'go kill yourself', 'hope you die', 'hope you get cancer', 'go die', 'you are worthless',
      'everyone hates you', 'you disgust me', 'you are a plague', 'you are a mistake',
    ],
    pt: [
      'vou te perseguir', 'sei onde voce mora', 'sei onde voce trabalha', 'cala a boca',
      'ninguem te ama', 'voce deveria desaparecer', 'se mata', 'se suicida', 'tomara que voce morra',
      'vai morrer', 'todos te odeiam', 'voce da nojo', 'voce e um erro',
    ],
    fr: [
      'je vais te harceler', 'je sais ou tu habites', 'je sais ou tu travailles', 'ferme ta gueule',
      'personne ne t aime', 'tu devrais disparaitre', 'tue toi', 'suicide toi', 'j espere que tu meures',
      'va mourir', 'tout le monde te deteste', 'tu degoutes',
    ],
    it: [
      'ti verro a stalkerare', 'so dove abiti', 'so dove lavori', 'chiudi la bocca', 'nessuno ti ama',
      'dovresti sparire', 'ucciditi', 'suicidati', 'spero che muoia', 'vai a morire', 'tutti ti odiano',
      'fai schifo', 'sei un errore',
    ],
    de: [
      'ich werde dich stalken', 'ich weiss wo du wohnst', 'ich weiss wo du arbeitest', 'halt die fresse',
      'niemand liebt dich', 'du solltest verschwinden', 'bring dich um', 'begehe selbstmord',
      'hoffentlich stirbst du', 'verrecke', 'alle hassen dich', 'du widerst mich an', 'du bist ein fehler',
    ],
  },
  threat: {
    es: [
      'te voy a matar', 'te matare', 'voy a matarte', 'te voy a pegar', 'te voy a golpear',
      'te voy a buscar', 'te voy a quemar', 'te voy a destruir', 'quiero matarte', 'voy a eliminarte',
      'te voy a hacer daño', 'te voy a lastimar', 'vas a morir', 'te va a doler',
    ],
    en: [
      'i will kill you', 'ill kill you', 'i am going to kill you', 'im going to kill you',
      'i will beat you up', 'i will hurt you', 'i will find you', 'i will burn you',
      'i will destroy you', 'you are dead', 'you will die', 'watch your back',
    ],
    pt: [
      'vou te matar', 'vou te bater', 'vou te machucar', 'vou te encontrar', 'vou te queimar',
      'vou te destruir', 'voce vai morrer', 'voce vai se arrepender',
    ],
    fr: [
      'je vais te tuer', 'je vais te frapper', 'je vais te blesser', 'je vais te trouver',
      'je vais te bruler', 'je vais te detruire', 'tu vas mourir', 'tu vas le regretter',
    ],
    it: [
      'ti uccido', 'ti ammazzo', 'ti picchio', 'ti faccio male', 'ti trovo', 'ti brucio',
      'ti distruggo', 'morirai', 'te ne pentirai',
    ],
    de: [
      'ich bringe dich um', 'ich tote dich', 'ich schlage dich', 'ich verletze dich', 'ich finde dich',
      'ich verbrenne dich', 'ich zerstöre dich', 'du wirst sterben', 'du wirst es bereuen',
    ],
  },
  doxxing: {
    es: [
      'voy a doxxearte', 'te voy a doxxear', 'vamos a doxxear', 'doxxeo', 'filtrar tu direccion',
      'publicar tu direccion', 'filtrar tu telefono', 'publicar tu telefono', 'se tu ip',
      'tu ip es', 'tengo tu direccion', 'tengo tus datos', 'compartir tus datos', 'swatting',
      'te voy a swatear', 'hacer swatting',
    ],
    en: [
      'i will dox you', 'i will doxx you', 'dox you', 'doxx you', 'doxxing', 'leak your address',
      'leak your phone', 'post your address', 'post your ip', 'i know your ip', 'your ip is',
      'i have your address', 'i have your info', 'swat you', 'swatting', 'doxxed',
    ],
    pt: [
      'vou te doxxear', 'vou te expor', 'vou vazar seu endereco', 'vazar seu telefone',
      'publicar seu endereco', 'publicar seu ip', 'sei seu ip', 'tenho seu endereco',
      'tenho seus dados', 'vou fazer swatting',
    ],
    fr: [
      'je vais te doxer', 'je vais te doxxer', 'doxxer', 'fuiter ton adresse', 'publier ton adresse',
      'publier ton ip', 'je connais ton ip', 'j ai ton adresse', 'j ai tes infos', 'swatting',
      'je vais te swatter',
    ],
    it: [
      'ti doxxo', 'ti doxero', 'pubblicare il tuo indirizzo', 'pubblicare il tuo telefono',
      'pubblicare il tuo ip', 'conosco il tuo ip', 'ho il tuo indirizzo', 'ho i tuoi dati',
      'swatting', 'ti faccio swatting',
    ],
    de: [
      'ich doxxe dich', 'ich werde dich doxen', 'deine adresse leaken', 'deine adresse posten',
      'deine nummer posten', 'deine ip posten', 'ich kenne deine ip', 'ich habe deine adresse',
      'ich habe deine daten', 'swatting', 'ich swatte dich',
    ],
  },
  extreme: {
    es: [
      'pornografia infantil', 'porno infantil', 'ninos desnudos', 'ninas desnudas', 'nino desnudo', 'nina desnuda', 'bebe desnudo', 'bebe desnuda', 'menor desnuda',
      'menor desnudo', 'abusar de un menor', 'violar a un nino', 'te voy a matar a tu familia',
      'voy a matar a tu familia', 'voy a quemar tu casa', 'amenaza de bomba', 'tengo una bomba',
      'voy a explotar', 'voy a hacer explotar', 'masacre',
    ],
    en: [
      'child porn', 'child pornography', 'csam', 'underage nudes', 'nude minor',
      'jailbait', 'rape a kid', 'kill your family', 'i will kill your family', 'burn your house',
      'bomb threat', 'i have a bomb', 'blow up', 'mass shooting', 'shoot up the school',
    ],
    pt: [
      'pornografia infantil', 'porno infantil', 'criancas nuas', 'menor nua', 'menor nu',
      'vou matar sua familia', 'vou queimar sua casa', 'ameaca de bomba', 'tenho uma bomba',
      'vou explodir', 'massacre',
    ],
    fr: [
      'pornographie infantile', 'porno infantile', 'enfants nus', 'mineure nue', 'mineur nu',
      'je vais tuer ta famille', 'je vais bruler ta maison', 'menace de bombe', 'j ai une bombe',
      'je vais exploser', 'massacre',
    ],
    it: [
      'pornografia infantile', 'porno infantile', 'bambini nudi', 'minore nuda', 'minore nudo',
      'uccidero la tua famiglia', 'brucero la tua casa', 'minaccia di bomba', 'ho una bomba',
      'farò esplodere', 'strage',
    ],
    de: [
      'kinderpornografie', 'kinderporno', 'nackte kinder', 'minderjahrige nackt',
      'ich tote deine familie', 'ich brenne dein haus', 'bombendrohung', 'ich habe eine bombe',
      'ich werde explodieren', 'amoklauf',
    ],
  },
};

/** Dominios prohibidos en enlaces (scam/phishing, pornografía, apuestas, malware). */
const FORBIDDEN_DOMAINS: Record<string, ForbiddenLinkMatch['category']> = {
  // phishing / IP loggers / scam
  'grabify.link': 'scam', 'grabify.org': 'scam', 'iplogger.org': 'scam', 'iplogger.com': 'scam',
  '2no.co': 'scam', 'blasze.tk': 'scam', 'yip.su': 'scam', 'bmwforum.co': 'scam',
  'freegiftcards.com': 'scam', 'bitcoin-doubler.com': 'scam', 'crypto-doubler.com': 'scam',
  'discord-gift.com': 'scam', 'discordgift.com': 'scam', 'steamcommunity-gift.com': 'scam',
  'steamgifts.com': 'scam', 'nitro-gift.com': 'scam',
  // pornografía
  'pornhub.com': 'porn', 'xvideos.com': 'porn', 'xnxx.com': 'porn', 'redtube.com': 'porn',
  'youporn.com': 'porn', 'onlyfans.com': 'porn', 'fansly.com': 'porn', 'chaturbate.com': 'porn',
  'bongacams.com': 'porn', 'stripchat.com': 'porn', 'livejasmin.com': 'porn',
  'porn.com': 'porn', 'brazzers.com': 'porn', 'rule34.xxx': 'porn', 'e621.net': 'porn',
  // apuestas
  'bet365.com': 'gambling', '1xbet.com': 'gambling', 'betway.com': 'gambling',
  'stake.com': 'gambling', 'rollbit.com': 'gambling', 'bc.game': 'gambling',
  'betano.com': 'gambling', 'draftkings.com': 'gambling', 'fanduel.com': 'gambling',
};

const BLOCKED_SUFFIXES = ['.onion'];

function normalizeWord(value: string): string {
  let out = value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
  out = out.replace(/[\u200b-\u200f\u202a-\u202e\ufeff]/g, '');
  out = out.replace(/[01345789@$!|+]/g, (ch) => LEET_MAP[ch] ?? ch);
  out = out.replace(/(.)\1{2,}/g, '$1');
  return out;
}

function normalizeText(value: string): string {
  return normalizeWord(value).replace(/\s+/g, ' ').trim();
}

function randomCensor(length: number): string {
  let out = '';
  for (let i = 0; i < length; i += 1) {
    out += CENSOR_CHARS[Math.floor(Math.random() * CENSOR_CHARS.length)];
  }
  return out;
}

interface TermEntry {
  term: string;
  tokens: string[];
  category: Exclude<AutomodCategory, 'mild'>;
  severity: AutomodSeverity;
  weight: number;
}

const TERM_ENTRIES: TermEntry[] = [];
for (const [category, byLang] of Object.entries(TERM_GROUPS) as Array<
  [Exclude<AutomodCategory, 'mild'>, Record<string, string[]>]
>) {
  const seen = new Set<string>();
  for (const list of Object.values(byLang)) {
    for (const raw of list) {
      const normalized = normalizeText(raw);
      if (!normalized || seen.has(`${category}:${normalized}`)) continue;
      seen.add(`${category}:${normalized}`);
      const tokens = normalized.split(' ').filter(Boolean);
      if (tokens.length === 0) continue;
      const severity: AutomodSeverity =
        category === 'extreme' ? 'critical'
          : category === 'threat' || category === 'doxxing' || category === 'hate' || category === 'sexual' || category === 'harassment'
            ? 'high'
            : 'medium';
      const weight = category === 'extreme' ? 12 : category === 'insult' ? 3 : category === 'hate' || category === 'sexual' ? 5 : 4;
      TERM_ENTRIES.push({ term: raw, tokens, category, severity, weight });
    }
  }
}
const TERM_BY_FIRST_TOKEN = new Map<string, TermEntry[]>();
for (const entry of TERM_ENTRIES) {
  const first = entry.tokens[0];
  const list = TERM_BY_FIRST_TOKEN.get(first) ?? [];
  list.push(entry);
  TERM_BY_FIRST_TOKEN.set(first, list);
}

const MILD_SET = new Set(MILD_TERMS.flatMap((term) => normalizeText(term).split(' ').filter(Boolean)));

interface Token {
  raw: string;
  norm: string;
  start: number;
  end: number;
}

function tokenize(text: string): Token[] {
  const tokens: Token[] = [];
  const re = /[\p{L}\p{N}@$!|+]+/gu;
  let match: RegExpExecArray | null;
  while ((match = re.exec(text))) {
    const raw = match[0];
    const trimmed = raw.replace(/^!+|!+$/g, '');
    const norm = normalizeWord(trimmed || raw);
    if (!norm) continue;
    tokens.push({ raw, norm, start: match.index, end: match.index + raw.length });
  }
  return tokens;
}

const URL_RE = /\b(?:https?:\/\/|www\.)[^\s<>"']+|\b(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+(?:com|net|org|link|xyz|top|ru|tk|ml|ga|cf|gq|info|online|site|shop|club|live|icu|vip|xxx|app|dev|gg|me|io)(?:\/[^\s<>"']*)?/gi;

function extractDomain(url: string): string {
  try {
    const withScheme = /^https?:\/\//i.test(url) ? url : `https://${url}`;
    const parsed = new URL(withScheme);
    return parsed.hostname.toLowerCase().replace(/^www\./, '').replace(/\.$/, '');
  } catch {
    const cleaned = url.replace(/^https?:\/\//i, '').replace(/^www\./i, '').split(/[/?#]/)[0]?.toLowerCase() ?? '';
    return cleaned;
  }
}

export function isForbiddenUrl(url: string): ForbiddenLinkMatch['category'] | null {
  const domain = extractDomain(url);
  if (!domain) return null;
  if (BLOCKED_SUFFIXES.some((suffix) => domain.endsWith(suffix))) return 'doxxing';
  if (FORBIDDEN_DOMAINS[domain]) return FORBIDDEN_DOMAINS[domain];
  for (const [blocked, category] of Object.entries(FORBIDDEN_DOMAINS)) {
    if (domain.endsWith(`.${blocked}`)) return category;
  }
  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(domain)) return 'other';
  return null;
}

export function analyzeText(input: string): AutomodAnalysis {
  const original = typeof input === 'string' ? input : '';
  const tokens = tokenize(original);
  const matches: AutomodMatch[] = [];
  const usedRange = new Set<string>();

  // 1) Palabras leves (permitidas): solo se registran como detección pasiva.
  for (const token of tokens) {
    if (MILD_SET.has(token.norm)) {
      matches.push({
        term: token.raw,
        category: 'mild',
        severity: 'low',
        weight: 1,
        allowed: true,
        start: token.start,
        end: token.end,
      });
    }
  }

  // 2) Términos censorables (uno o varios tokens) con normalización.
  for (let i = 0; i < tokens.length; i += 1) {
    const first = tokens[i].norm;
    const candidates = TERM_BY_FIRST_TOKEN.get(first);
    if (!candidates) continue;
    for (const entry of candidates) {
      if (i + entry.tokens.length > tokens.length) continue;
      let ok = true;
      for (let j = 1; j < entry.tokens.length; j += 1) {
        if (tokens[i + j].norm !== entry.tokens[j]) { ok = false; break; }
      }
      if (!ok) continue;
      const start = tokens[i].start;
      const end = tokens[i + entry.tokens.length - 1].end;
      const rangeKey = `${start}:${end}`;
      if (usedRange.has(rangeKey)) continue;
      usedRange.add(rangeKey);
      matches.push({
        term: entry.term,
        category: entry.category,
        severity: entry.severity,
        weight: entry.weight,
        allowed: false,
        start,
        end,
      });
    }
  }

  // 3) Enlaces prohibidos.
  const forbiddenLinks: ForbiddenLinkMatch[] = [];
  URL_RE.lastIndex = 0;
  let urlMatch: RegExpExecArray | null;
  while ((urlMatch = URL_RE.exec(original))) {
    const url = urlMatch[0].replace(/[),.;!?]+$/, '');
    const category = isForbiddenUrl(url);
    if (!category) continue;
    forbiddenLinks.push({
      url,
      domain: extractDomain(url),
      category,
      start: urlMatch.index,
      end: urlMatch.index + url.length,
    });
  }

  // 4) Censura de coincidencias ofensivas (no leves) y enlaces prohibidos.
  const ranges = [
    ...matches.filter((m) => !m.allowed),
    ...forbiddenLinks.map((link) => ({
      term: link.domain,
      category: 'harassment' as AutomodCategory,
      severity: 'high' as AutomodSeverity,
      weight: 6,
      allowed: false,
      start: link.start,
      end: link.end,
    })),
  ]
    .sort((a, b) => a.start - b.start)
    .reduce<Array<{ start: number; end: number }>>((acc, current) => {
      const last = acc[acc.length - 1];
      if (last && current.start <= last.end) {
        last.end = Math.max(last.end, current.end);
      } else {
        acc.push({ start: current.start, end: current.end });
      }
      return acc;
    }, []);

  let censored = original;
  for (const range of ranges.reverse()) {
    const slice = original.slice(range.start, range.end);
    const replacement = slice.replace(/[^\s]/g, () => randomCensor(1));
    censored = censored.slice(0, range.start) + replacement + censored.slice(range.end);
  }

  const harmfulMatches = matches.filter((m) => !m.allowed);
  const categories = Array.from(new Set<AutomodCategory>([
    ...matches.map((m) => m.category),
    ...(forbiddenLinks.length > 0 ? (['harassment'] as AutomodCategory[]) : []),
  ]));
  const harmWeight = harmfulMatches.reduce((sum, m) => sum + m.weight, 0) + forbiddenLinks.length * 6;
  const totalWeight = matches.reduce((sum, m) => sum + m.weight, 0) + forbiddenLinks.length * 6;
  const hasExtreme = harmfulMatches.some((m) => m.category === 'extreme') || harmfulMatches.some((m) => m.category === 'threat' && m.weight >= 12);
  const severity: AutomodSeverity = hasExtreme
    ? 'critical'
    : harmWeight >= 10 || forbiddenLinks.length > 0
      ? 'high'
      : harmfulMatches.length > 0
        ? harmfulMatches.some((m) => m.severity === 'high') ? 'high' : 'medium'
        : matches.length > 0 ? 'low' : 'low';

  return {
    original,
    censored,
    matches,
    harmfulMatches,
    forbiddenLinks,
    categories,
    severity,
    harmWeight,
    totalWeight,
    hasExtreme,
    blocked: forbiddenLinks.length > 0 || harmWeight >= 3,
  };
}

/** Devuelve true si el texto contiene algo que debe censurarse/bloquearse. */
export function containsHarmfulContent(text: string): boolean {
  const analysis = analyzeText(text);
  return analysis.harmWeight > 0;
}

/** Etiquetas legibles para UI/notificaciones. */
export function categoryLabel(category: AutomodCategory): string {
  switch (category) {
    case 'mild': return 'insulto leve';
    case 'insult': return 'lenguaje ofensivo';
    case 'hate': return 'discurso de odio';
    case 'sexual': return 'contenido sexual';
    case 'harassment': return 'acoso';
    case 'threat': return 'amenaza';
    case 'doxxing': return 'doxxing';
    case 'extreme': return 'infracción grave';
    default: return 'infracción';
  }
}

export function analysisReason(analysis: AutomodAnalysis): string {
  const parts = Array.from(new Set(analysis.harmfulMatches.map((m) => categoryLabel(m.category))));
  if (analysis.forbiddenLinks.length > 0) parts.push('enlace prohibido');
  return parts.length > 0 ? parts.join(', ') : 'contenido no permitido';
}

export function severityRank(severity: AutomodSeverity): number {
  switch (severity) {
    case 'critical': return 4;
    case 'high': return 3;
    case 'medium': return 2;
    default: return 1;
  }
}
