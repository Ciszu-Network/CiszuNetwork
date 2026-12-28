'use client';

import React from 'react';
import { useT } from '@/hooks/useT';
import { motion } from 'framer-motion';
import MainLayout from '@/components/templates/MainLayout';
import QuickDocks from '@/components/molecules/QuickDocks';
import LegalDocNav from '@/components/molecules/LegalDocNav';
import { usePageTitle } from '@/lib/usePageTitle';

// --- Icons Library ---
const I = {
  gavel: <svg viewBox="0 0 24 24" className="w-full h-full" fill="none" stroke="currentColor" strokeWidth={2}><path d="m14.5 12.5-8 8a2.12 2.12 0 0 1-3-3l8-8"/><path d="m16 16 2 2"/><path d="m19.03 12.03 2-2a2.828 2.828 0 1 0-4-4l-2 2"/><path d="m5 11 3 3"/><path d="m15 5 3 3"/></svg>,
  seal: <svg viewBox="0 0 24 24" className="w-full h-full" fill="none" stroke="currentColor" strokeWidth={2}><path d="M12 2a10 10 0 1 0 10 10A10 10 0 0 0 12 2Zm0 18a8 8 0 1 1 8-8 8 8 0 0 1-8 8Z"/><path d="M12 7v5l3 3"/></svg>,
};

const RULES_ARTICLES = [
  { id: 1, title: "CONDUCTA Y RESPETO MUTUO", content: "Se prohíbe terminantemente cualquier forma de acoso, discurso de odio o toxicidad dentro del ecosistema de MuzicMania. El respeto hacia otros usuarios y miembros del Staff es la base fundamental de nuestra comunidad." },
  { id: 2, title: "INTEGRIDAD DEL JUEGO (ANTI-CHEAT)", content: "MuzicMania mantiene una política de tolerancia cero ante el uso de bots, macros, scripts de automatización o cualquier software de terceros que manipule el rendimiento real del jugador. El servidor evalúa el resultado y el historial con señales ponderadas; no se sanciona por una única señal débil. El incumplimiento puede conllevar sanciones escalonadas, baneo o eliminación de la cuenta, con derecho a apelación." },
  { id: 3, title: "IDENTIDAD DE USUARIO, NOMBRES Y BIOGRAFÍA", content: "Los nombres de usuario, nombres visibles, biografías y estado no pueden contener insultos graves, lenguaje ofensivo, discurso de odio, acoso, suplantación de identidad, datos personales de terceros ni enlaces prohibidos. Automod analiza estos campos al guardarlos y puede bloquear el cambio; la reincidencia conlleva sanciones. MuzicMania se reserva el derecho de restablecer nombres, bio o perfiles inapropiados y suspender cuentas infractoras." },
  { id: 4, title: "SUPLANTACIÓN DE IDENTIDAD", content: "Queda prohibido fingir ser otro usuario, artista o miembro oficial del equipo de MuzicMania. La suplantación de identidad es considerada una falta grave contra la confianza de la comunidad." },
  { id: 5, title: "REPORTE OBLIGATORIO DE FALLOS", content: "Los usuarios tienen el deber ético de informar cualquier bug crítico o vulnerabilidad técnica mediante los canales oficiales (Soporte o Discord). El reporte de fallos contribuye a la estabilidad del sistema." },
  { id: 6, title: "PROHIBICIÓN DE EXPLOITS Y ABUSO", content: "El uso deliberado de errores de programación ('exploits') para obtener ventajas competitivas o manipular puntuaciones está estrictamente prohibido y será sancionado según la gravedad del acto." },
  { id: 7, title: "POLÍTICA DE CUENTA ÚNICA", content: "Para garantizar la equidad en los rankings globales, cada jugador deberá utilizar una única cuenta principal. El uso de cuentas múltiples ('multi-accounting') para manipular tablas de clasificación no está permitido." },
  { id: 8, title: "PRIVACIDAD Y SEGURIDAD PERSONAL", content: "Está prohibido compartir, difundir o solicitar información personal (Doxxing) de otros miembros de la comunidad. La seguridad de los datos de nuestros usuarios es una prioridad absoluta." },
  { id: 9, title: "AUTORIDAD Y DECISIONES DE MODERACIÓN", content: "Las decisiones tomadas por el equipo de Moderación y Staff son finales. El desacato sistemático a las instrucciones de los moderadores será motivo de sanción disciplinaria." },
  { id: 10, title: "COMPARTICIÓN DE CUENTAS (ACCOUNT SHARING)", content: "Se prohíbe el préstamo o compartición de cuentas con el fin de que terceros suban el récord o 'elo' del propietario original. La cuenta es personal e intransferible." },
  { id: 11, title: "VINCULACIÓN CON COMUNIDADES EXTERNAS", content: "El comportamiento en servidores de Discord oficiales y otras plataformas vinculadas influye directamente en el estatus de la cuenta dentro del juego. Las sanciones en comunidades externas pueden replicarse en la plataforma." },
  { id: 12, title: "COMUNICACIÓN Y USO DEL CHAT", content: "El chat global, el chat temporal de las salas multijugador (grupo del tamaño máximo del modo: 2 en 1v1, 4 en dúos y 6 en tríos; se elimina al cerrarse la sala), los grupos, los mensajes directos, el blog y el chat de soporte deben usarse con respeto. Están prohibidos el spam, las mayúsculas excesivas, el flood, los enlaces maliciosos o de páginas prohibidas (phishing, scam, pornografía, apuestas, malware o doxxing) y cualquier insulto grave, acoso, amenaza, discurso de odio o contenido sexual no consentido. Automod detecta estos mensajes: las palabras ofensivas se censuran reemplazándolas por caracteres aleatorios (!$#%) y se registran para moderación; las infracciones reiteradas se sancionan con silencio temporal en el chat, expulsión de la sala, baneo temporal o permanente y, en infracciones extremas, eliminación de la cuenta. Los insultos leves como tonto, burro o bobo están permitidos y no se sancionan por sí solos." },
  { id: 13, title: "INTEGRIDAD TÉCNICA DEL SISTEMA", content: "Cualquier intento de ingeniería inversa, inyeccion de código o ataques de denegación de servicio (DDoS) contra la infraestructura de MuzicMania será perseguido mediante medidas técnicas y legales." },
  { id: 14, title: "COMERCIO DE CUENTAS Y BIENES", content: "La venta, compra o intercambio de cuentas de MuzicMania por dinero real o bienes externos está estrictamente prohibida. MuzicMania no se hace responsable de transacciones realizadas fuera de su control." },
  { id: 15, title: "REPRESENTACIÓN DE MARCA Y LOGOTIPOS", content: "Queda prohibido el uso de los logotipos e imágenes oficiales de MuzicMania para fines comerciales o de representación engañosa sin el consentimiento explícito de Ciszu Network y Ciszuko Antony." },
  { id: 16, title: "MODIFICADORES Y CLIENTES EXTERNOS", content: "No se permite el uso de versiones modificadas del cliente del juego que alteren la visualización de las notas o la mecánica de juego para obtener ventajas sobre los usuarios del cliente oficial." },
  { id: 17, title: "TRANSPARENCIA EN EL PROCESO DE APELACIÓN", content: "Toda sanción (manual o de Automod: silencio de cuenta o de chat, expulsión de sala, baneo temporal o permanente) puede apelarse desde /appeal o Soporte → Apelación de sanción, indicando la sanción concreta. Las decisiones se notifican en el chat, en las notificaciones de la cuenta y en el estado de la cuenta, indicando motivo, autor, vigencia y si es apelable. Las sanciones de eliminación de cuenta por infracción grave no son apelables automáticamente. Aplicar apelaciones falsas o abusar del sistema también puede sancionarse." },
  { id: 18, title: "SUBIDA DE NIVELES Y CONTENIDO", content: "Solo puedes publicar niveles y charts creados por ti o para los que tengas autorización expresa. No se permite copiar, reclamar como propio o reutilizar el trabajo de otro creador sin crédito y permiso. Los niveles deben usar las pistas de la biblioteca oficial, tener metadatos veraces y no contener contenido ofensivo, violencia, acoso, publicidad, enlaces prohibidos o maliciosos, archivos corruptos ni patrones imposibles. Automod verifica título, descripción y metadatos al crear, editar o publicar un nivel; si detecta lenguaje ofensivo o enlaces prohibidos bloquea la acción y puede sancionar la cuenta. El Staff puede archivar o retirar niveles que incumplan estas reglas o las directrices técnicas. La publicación masiva de duplicados o el spam de niveles puede conllevar sanciones." },
  { id: 19, title: "FOTOS DE PERFIL Y BANNERS", content: "La foto de perfil y el banner deben ser imágenes JPEG, PNG o WebP (avatar hasta 5 MB y banner hasta 8 MB), con dimensiones mínimas de 32×32 px y máximas de 8192×8192 px antes de normalizarse automáticamente. Se rechazan archivos con firma inválida, metadatos maliciosos, imágenes corruptas o formatos no permitidos. No se permite contenido sexual o nudista, violencia gráfica, gore, discurso de odio, acoso, símbolos ilegales, datos personales de terceros, suplantación de identidad, marcas o imágenes protegidas sin permiso, publicidad no solicitada ni enlaces prohibidos. No uses fotos de otra persona sin consentimiento ni imágenes con copyright sin licencia. Podemos restablecer avatar/banner, sancionar la cuenta y retirar la personalización por reincidencia." },
  { id: 20, title: "CANCIONES Y COPYRIGHT", content: "No está permitido subir audio, extraer pistas de servicios de streaming, usar remixes no autorizados ni publicar charts con música de terceros sin licencia. La música de MuzicMania proviene de NCS, Creative Commons o acuerdos directos, y ese permiso no autoriza a redistribuirla fuera del juego. Si eres titular de derechos, envía una reclamación a ciszunetwork@outlook.com con la obra, la URL, la prueba de titularidad y una declaración de buena fe. Podemos retirar el contenido y suspender cuentas reincidentes." },
  { id: 21, title: "AUTOMOD: CENSURA, DETECCIÓN Y SANCIONES", content: "MuzicMania cuenta con el bot oficial Automod para moderar chats, perfiles, enlaces y niveles. Detecta palabras ofensivas y prohibidas en varios idiomas (español, inglés, portugués, francés, italiano y alemán), incluyendo evasiones con mayúsculas, tildes, leetspeak o letras repetidas. Los insultos leves permitidos (tonto, burro, bobo y similares) no se censuran; los insultos fuertes, odio, acoso, contenido sexual, amenazas y doxxing se censuran reemplazando los caracteres por símbolos aleatorios y quedan registrados. La escala de sanciones es: silencio temporal en el chat afectado, expulsión de la sala, baneo temporal, baneo permanente y eliminación de cuenta en casos extremos. La gravedad depende del contenido, la reincidencia, las sanciones activas y los strikes de la cuenta. Las denuncias repetidas de distintos usuarios por motivos similares también pueden activar una sanción temporal automática. Toda sanción se notifica en el chat (mensaje centrado), notificaciones y estado de la cuenta, indicando autor, motivo y vigencia." },
  { id: 22, title: "REGISTRO Y AUDITORÍA DE CHATS (DATOS)", content: "Todos los mensajes enviados en chats globales, salas multijugador, grupos, mensajes directos, blog y soporte se conservan en un archivo atemporal de moderación, incluso si el chat se elimina, la sala se cierra o el mensaje se borra. Este registro se usa exclusivamente para investigar denuncias, detectar reincidencia, aplicar sanciones y atender apelaciones; solo el staff autorizado y los procesos automáticos de moderación pueden consultarlo. El archivo no se muestra a otros usuarios ni se usa para publicidad. Los mensajes censurados se muestran censurados, pero la evidencia original y las detecciones de Automod quedan registradas para revisión de moderación. Los mensajes de las salas multijugador son temporales para los jugadores: desaparecen al cerrarse la sala." },
  { id: 23, title: "ENLACES PROHIBIDOS", content: "Está prohibido publicar enlaces a páginas de phishing, robo de datos, malware, acortadores de estafa, registro de IP, pornografía, apuestas, doxxing, redes anónimas ilegales o cualquier sitio que incumpla las leyes aplicables. Automod bloquea estos enlaces en chats, perfiles, biografías, banners y niveles; el intento queda registrado y puede conllevar sanciones escalonadas. Los enlaces oficiales del ecosistema Ciszu Network y redes sociales verificadas están permitidos." },
];

  const sectionVariants = {
    hidden: { opacity: 0, y: 20 },
    visible: { opacity: 1, y: 0, transition: { duration: 0.6 } }
  };

export default function RulesPage() {
  const t = useT();
  usePageTitle('RULES');
  const containerVariants = {
    hidden: { opacity: 0 },
    visible: { opacity: 1, transition: { staggerChildren: 0.1 } }
  };

  const itemVariants = {
    hidden: { opacity: 0, x: -20 },
    visible: { opacity: 1, x: 0 }
  };

  return (
    <MainLayout>
      {/* Background Ambience */}
      <div className="fixed inset-0 pointer-events-none -z-10 overflow-hidden">
        <div className="absolute top-0 left-0 w-[800px] h-[800px] bg-neon-red/5 rounded-full blur-[200px]" />
        <div className="absolute bottom-0 right-0 w-[600px] h-[600px] bg-neon-blue/5 rounded-full blur-[200px]" />
      </div>

      <div className="max-w-4xl mx-auto px-6 pt-0 pb-28 space-y-16">
        
        {/* --- HERO --- */}
        <motion.header id="hero" initial="hidden" animate="visible" variants={sectionVariants} className="relative space-y-8 pt-12">
          <div className="flex flex-col items-center gap-1 text-center">
             <div className="flex items-center gap-6 group">
                <div className="w-12 h-12 text-neon-red flex items-center justify-center">
                   {I.gavel}
                </div>
                <h1 className="text-4xl md:text-8xl font-header font-black uppercase tracking-tighter leading-none transition-all group-hover:tracking-normal bg-gradient-to-r from-neon-red via-white to-neon-red bg-clip-text text-transparent [-webkit-text-stroke:1px_black]">
                  REGLAS
                </h1>
             </div>
             <p className="text-neon-red font-black tracking-[0.5em] uppercase text-[10px] md:text-xs">
               {t.pages.misc.rulesHero}
             </p>
          </div>
        </motion.header>

        {/* --- DOCUMENT CONTAINER --- */}
        <motion.div 
          initial="hidden"
          animate="visible"
          variants={containerVariants}
          className="relative bg-doc-dark border border-white/5 rounded-[3rem] p-8 md:p-16 shadow-2xl overflow-hidden"
        >
          {/* Subtle Document Lines */}
          <div className="absolute inset-0 opacity-[0.02] pointer-events-none" 
               style={{ backgroundImage: 'linear-gradient(#fff 1px, transparent 1px)', backgroundSize: '100% 3rem' }} />

          <div className="relative space-y-12">
            
            <div className="flex items-center gap-4 pb-8 border-b border-white/5 opacity-50">
               <div className="w-8 h-8 text-white/20">{I.seal}</div>
               <span className="text-[10px] font-black uppercase tracking-[0.4em] text-gray-500">{t.pages.misc.rulesDoc}</span>
            </div>

            <div className="space-y-10">
              {RULES_ARTICLES.map((art) => (
                <motion.article 
                  key={art.id}
                  variants={itemVariants}
                  className="group"
                >
                  <div className="flex gap-6 md:gap-8">
                    <div className="flex-shrink-0 pt-1">
                      <span className="text-neon-red font-mono font-bold text-lg opacity-40 group-hover:opacity-100 transition-opacity">
                        {art.id.toString().padStart(2, '0')}
                      </span>
                    </div>
                    <div className="space-y-3">
                      <h2 className="text-xl font-header font-black text-white italic uppercase tracking-tighter group-hover:text-neon-red transition-colors">
                        ART. {art.id}: {art.title}
                      </h2>
                      <p className="text-gray-400 font-bold leading-relaxed text-sm md:text-base selection:bg-neon-red/30">
                        {art.content}
                      </p>
                    </div>
                  </div>
                </motion.article>
              ))}
            </div>

            {/* Footer Sign-off */}
            <div className="pt-16 mt-16 border-t border-white/5 flex flex-col md:flex-row justify-between items-center gap-8 opacity-40">
               <div className="space-y-1 text-center md:text-left">
                 <p className="text-[10px] font-black uppercase tracking-widest text-white">{t.pages.misc.rulesJuris}</p>
                 <p className="text-[9px] font-bold text-gray-500 italic">{t.pages.misc.rulesUpdated}</p>
               </div>
               <div className="w-24 h-1 bg-neon-red/50 rounded-full" />
            </div>

          </div>
        </motion.div>

        <LegalDocNav />

        <QuickDocks />

      </div>
    </MainLayout>
  );
}

