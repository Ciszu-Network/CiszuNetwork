export interface EditorTheme {
  dark: boolean;
  shell: string;
  card: string;
  cardSoft: string;
  cardHover: string;
  border: string;
  borderSoft: string;
  text: string;
  muted: string;
  faint: string;
  input: string;
  button: string;
  buttonPrimary: string;
  buttonDanger: string;
  activeChip: string;
  chip: string;
  timelineBg: string;
  rowA: string;
  rowB: string;
  labelBg: string;
  ruler: string;
  scrollbar: string;
  accentText: string;
}

export function editorTheme(dark: boolean): EditorTheme {
  return dark
    ? {
        dark,
        shell: 'bg-[#070810] text-slate-100',
        card: 'bg-[#0c0f18] border-white/10',
        cardSoft: 'bg-white/[0.035] border-white/10',
        cardHover: 'hover:bg-white/[0.07]',
        border: 'border-white/10',
        borderSoft: 'border-white/5',
        text: 'text-slate-100',
        muted: 'text-slate-400',
        faint: 'text-slate-500',
        input: 'bg-[#080b13] border-white/10 text-slate-100 placeholder:text-slate-600 focus:border-cyan-400/60',
        button: 'bg-white/5 border-white/10 text-slate-200 hover:bg-white/10 hover:border-white/25',
        buttonPrimary: 'bg-gradient-to-r from-cyan-400 to-teal-400 text-black border-transparent hover:brightness-110',
        buttonDanger: 'bg-rose-500/10 border-rose-400/30 text-rose-300 hover:bg-rose-500/20',
        activeChip: 'bg-cyan-400/15 border-cyan-300/50 text-cyan-200',
        chip: 'bg-white/[0.03] border-white/10 text-slate-400 hover:text-slate-100 hover:border-white/25',
        timelineBg: 'bg-[#090c14]',
        rowA: 'bg-white/[0.02]',
        rowB: 'bg-transparent',
        labelBg: 'bg-[#0b0e17]',
        ruler: 'bg-[#0d111c]',
        scrollbar: 'custom-scrollbar',
        accentText: 'text-cyan-300',
      }
    : {
        dark,
        shell: 'bg-[#eef2fa] text-slate-900',
        card: 'bg-white border-slate-200',
        cardSoft: 'bg-slate-50 border-slate-200',
        cardHover: 'hover:bg-slate-100',
        border: 'border-slate-200',
        borderSoft: 'border-slate-100',
        text: 'text-slate-900',
        muted: 'text-slate-600',
        faint: 'text-slate-400',
        input: 'bg-white border-slate-300 text-slate-900 placeholder:text-slate-400 focus:border-sky-500',
        button: 'bg-white border-slate-300 text-slate-700 hover:bg-slate-100 hover:border-slate-400',
        buttonPrimary: 'bg-gradient-to-r from-sky-500 to-teal-500 text-white border-transparent hover:brightness-105',
        buttonDanger: 'bg-rose-50 border-rose-200 text-rose-600 hover:bg-rose-100',
        activeChip: 'bg-sky-100 border-sky-400 text-sky-900',
        chip: 'bg-white border-slate-200 text-slate-500 hover:text-slate-900 hover:border-slate-400',
        timelineBg: 'bg-[#f7f9fd]',
        rowA: 'bg-slate-100/70',
        rowB: 'bg-transparent',
        labelBg: 'bg-white',
        ruler: 'bg-slate-100',
        scrollbar: 'custom-scrollbar',
        accentText: 'text-sky-600',
      };
}
