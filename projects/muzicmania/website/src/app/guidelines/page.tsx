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
  document: <svg viewBox="0 0 24 24" className="w-full h-full" fill="none" stroke="currentColor" strokeWidth={2}><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/><polyline points="10 9 9 9 8 9"/></svg>,
  stamp: <svg viewBox="0 0 24 24" className="w-full h-full" fill="none" stroke="currentColor" strokeWidth={2}><path d="M5 22h14"/><path d="M12 17v-5"/><path d="M12 7a3 3 0 1 0 0-6 3 3 0 0 0 0 6Z"/><path d="M5 17h14v-3a7 7 0 1 0-14 0Z"/></svg>,
};

const ARTICLES = [
  { id: 1, title: "OBJETO DEL PRESENTE DOCUMENTO", content: "MuzicMania se define como un ecosistema técnico y creativo interactivo. El presente documento establece el marco normativo y operativo para todos los usuarios y colaboradores dentro de la plataforma, garantizando la estabilidad y coherencia del sistema." },
  { id: 2, title: "ESTÁNDARES DE NAVEGACIÓN", content: "Para una experiencia óptima libre de micro-stuttering, se prescribe el uso de navegadores basados en el motor Chromium (Google Chrome, Microsoft Edge, Brave). El usuario debe asegurar que la 'Aceleración por Hardware' esté activa en los ajustes del navegador." },
  { id: 3, title: "SINCRONIZACIÓN Y CONECTIVIDAD", content: "MuzicMania requiere una conexión a internet persistente para la validación de récords en el Leaderboard global. Los recursos visuales y de audio se cargan de forma asíncrona para optimizar la latencia." },
  { id: 4, title: "CALIBRACIÓN DE AUDIO (OFFSET)", content: "Debido a las variaciones en hardware de salida (Bluetooth, altavoces, procesadores de audio), el usuario es responsable de utilizar el sistema de calibración manual (Ajustes > Audio) para sincronizar el impacto visual con el auditivo." },
  { id: 5, title: "AJUSTES DE VELOCIDAD (SCROLL SPEED)", content: "La velocidad de despliegue de las notas es configurable mediante las teclas de acceso rápido (F3 y F4). Se recomienda ajustar este valor individualmente según la capacidad de reacción y resolución de pantalla del usuario." },
  { id: 6, title: "SISTEMA DE PERIFÉRICOS", content: "Se recomienda el uso de teclados con tecnología N-Key Rollover (NKRO) para evitar el bloqueo de pulsaciones simultáneas en niveles de dificultad superior o extrema." },
  { id: 7, title: "IDENTIDAD VISUAL Y NEÓN", content: "Toda integración visual debe adherirse a la paleta oficial (Cyan, Púrpura, Rosa, Neón). Queda prohibido el uso de colores estáticos básicos o elementos que rompan la estética Synthwave/Futurista." },
  { id: 8, title: "ICONOGRAFÍA Y VECTORES", content: "El sistema de interfaz utiliza exclusivamente SVG Sprites centralizados. Está estrictamente prohibido el uso de Emojis unicode o librerías externas como FontAwesome para elementos de navegación interna." },
  { id: 9, title: "TIPOGRAFÍA OFICIAL", content: "Se establece 'Exo 2' como fuente principal para encabezados y 'Rajdhani' para cuerpos de texto y botones. El incumplimiento de esta jerarquía invalida cualquier propuesta de diseño oficial." },
  { id: 10, title: "SEMÁNTICA DE CÓDIGO", content: "Toda estructura de la plataforma debe seguir el estándar HTML5 semántico (<main>, <section>, <article>). Esto garantiza la accesibilidad para lectores de pantalla y la indexación profesional en motores de búsqueda." },
  { id: 11, title: "PROPIEDAD INTELECTUAL Y MÚSICA", content: "MuzicMania utiliza música bajo licencias de libre uso (NCS, Creative Commons) o mediante acuerdos directos. Se respeta la autoría original y queda prohibida la redistribución de tracks fuera del entorno del juego. Los niveles de la comunidad solo pueden usar pistas de la biblioteca oficial; no se aceptan archivos de audio subidos por el usuario." },
  { id: 12, title: "CÓDIGO DE CONDUCTA Y USO DEL CHAT", content: "Se prohíbe cualquier conducta de acoso, toxicidad, discriminación o suplantación de identidad en los perfiles y chats de MuzicMania. El chat de sala es un grupo temporal con el máximo de jugadores del modo (2, 4 o 6) y se elimina al cerrar la sala; el chat global, los grupos, los mensajes directos y el blog comparten las mismas normas. Automod censura insultos graves, odio, acoso, amenazas, contenido sexual no consentido y enlaces prohibidos, registrando las detecciones para moderación. Reincidir conlleva silencio temporal en el chat, expulsión de la sala, baneo o eliminación de la cuenta según gravedad e historial. Los mensajes de todos los chats se archivan para auditoría de moderación, incluso si se borran o la sala se cierra." },
  { id: 13, title: "REPORTE DE VULNERABILIDADES", content: "El descubrimiento de fallos críticos o vulnerabilidades debe reportarse de manera privada a través de los canales oficiales de soporte, evitando la difusión pública que pueda comprometer la integridad de la plataforma." },
  { id: 14, title: "INTEGRIDAD DE PUNTUACIONES (ANTI-CHEAT)", content: "El uso de macros, scripts de automatización o cualquier software externo que manipule las pulsaciones reales del usuario resultará en sanciones escalonadas y, en casos graves, el baneo o la eliminación de la cuenta. El servidor evalúa el resultado y el historial; no se sanciona por una única señal débil ni se revelan los umbrales internos. Toda sanción automática puede apelarse desde Soporte." },
  { id: 15, title: "GESTIÓN DE CUENTAS", content: "Los perfiles de usuario pertenecen al ecosistema de Ciszu Network. El usuario es responsable de la seguridad de sus credenciales y de la veracidad de la información proporcionada en su perfil." },
  { id: 16, title: "PRIVACIDAD DE DATOS", content: "Toda información personal recolectada se gestiona mediante protocolos de seguridad avanzada vía Supabase Auth. No se comparten datos con terceros fuera del ámbito operativo de MuzicMania." },
  { id: 17, title: "CONTRIBUCIÓN CREATIVA", content: "Se invita a la comunidad a proponer nuevas canciones ('Charts') y arte conceptual mediante Level Studio. Toda contribución aprobada será acreditada debidamente al autor original en la sección de Créditos. Solo se aceptan charts propios o autorizados y pistas de la biblioteca oficial." },
  { id: 18, title: "CICLO DE ACTUALIZACIONES", content: "MuzicMania se encuentra en un estado de evolución constante. Las funciones existentes pueden ser modificadas o retiradas para mejorar la estabilidad y experiencia general del sistema." },
  { id: 19, title: "COMPATIBILIDAD MÓVIL", content: "Aunque la versión web es responsiva, la experiencia óptima se reserva para equipos de escritorio. Las aplicaciones nativas para iOS y Android están sujetas al Roadmap oficial." },
  { id: 20, title: "SALUD VISUAL Y FOTOSENSIBILIDAD", content: "Dada la naturaleza del juego, se incluye contenido con efectos de luces intermitentes y flashes neón. Se recomienda discreción a usuarios sensibles a estímulos visuales intensos." },
  { id: 21, title: "CANALES DE SOPORTE", content: "El único medio oficial para asistencia técnica directa es la sección de Soporte de la web o el servidor de Discord verificado de Ciszu Network." },
  { id: 22, title: "AUTORIDAD DE GESTIÓN", content: "Ciszuko Antony (Francisco Garcia), como creador de MuzicMania, se reserva el derecho final de interpretación de estas directrices y de la administración de accesos a la plataforma, sin perjuicio de los derechos legales de los usuarios." },
  { id: 23, title: "CREACIÓN Y PUBLICACIÓN DE NIVELES", content: "Cualquier usuario registrado puede crear niveles con Level Studio usando las pistas de la biblioteca oficial. El nivel se guarda como borrador y queda sujeto a revisión antes de publicarse. Debes completar título, descripción, dificultad y BPM de forma veraz. Automod verifica título, descripción y metadatos al crear, editar o publicar: bloquea insultos graves, discurso de odio, amenazas, doxxing, contenido sexual y enlaces prohibidos, y puede sancionar la cuenta si se repite. No se permite publicar niveles duplicados en masa, con relleno, con fines publicitarios o para manipular recompensas. El creador conserva la autoría, pero otorga a MuzicMania una licencia para mostrarlo y distribuirlo dentro de la plataforma." },
  { id: 24, title: "REQUISITOS TÉCNICOS DE LOS CHARTS", content: "Los charts deben usar cuatro carriles, notas con tiempos válidos y un máximo de 5.000 notas. La duración de las notas debe quedar dentro de la pista (0–3.600 segundos), el BPM entre 40 y 400 y el offset entre -30 y +30. No se aceptan charts vacíos, corruptos, con valores fuera de rango, con notas superpuestas imposibles o que alteren la información del track. Los holds deben tener un final posterior a su inicio y los metadatos deben coincidir con la pista seleccionada." },
  { id: 25, title: "FOTOS DE PERFIL Y BANNERS", content: "Los avatares admitidos son JPEG, PNG o WebP con un máximo de 5 MB; los banners, los mismos formatos con hasta 8 MB. Las imágenes se validan por firma real, dimensiones (mínimo 32×32, máximo 8192×8192) y se re-codifican eliminando metadatos para subir solo versiones seguras. No se permite contenido sexual o nudista, violencia gráfica, gore, discurso de odio, acoso, símbolos ilegales, datos personales de terceros, suplantación de identidad, marcas o imágenes protegidas sin autorización, publicidad no solicitada ni enlaces prohibidos. Podemos sustituir avatar/banner por los predeterminados y sancionar la cuenta si incumple estas normas. La reincidencia puede conllevar la pérdida de la función de personalización." },
  { id: 26, title: "MÚSICA, COPYRIGHT Y CONTENIDO DE TERCEROS", content: "No se permite subir audio, extraer pistas de plataformas de streaming, usar remixes no autorizados ni publicar charts con música de terceros sin licencia. La biblioteca oficial y los acuerdos directos cubren el uso dentro de MuzicMania; ese permiso no se extiende a redistribuir la música fuera del juego. Si eres titular de derechos y detectas un uso no autorizado, escribe a ciszunetwork@outlook.com con la obra, la URL, la prueba de titularidad y una declaración de buena fe. Las cuentas reincidentes pueden ser suspendidas." },
  { id: 27, title: "MODERACIÓN, RETIRO Y APELACIÓN", content: "El Staff puede ocultar, archivar o retirar niveles, avatares, banners, comentarios o cualquier contenido que incumpla estas directrices. Las medidas se comunican por los canales oficiales y pueden incluir advertencias, silencios por chat, expulsión de salas, baneos o eliminación de cuenta. Puedes apelar una sanción desde /appeal o Soporte → Apelación de sanción; revisaremos el caso con el historial y la evidencia disponible. La moderación no revela información confidencial de otros usuarios ni detalles internos del anticheat." },
  { id: 28, title: "AUTOMOD, SANCIONES Y REGISTRO DE CHATS", content: "Automod es el bot oficial de moderación de MuzicMania. Analiza los chats (global, salas, grupos, DM, blog y soporte), nombres, bio, enlaces, avatares/banners y niveles. Las palabras ofensivas se censuran con caracteres aleatorios (!$#%) y las detecciones se guardan en un registro de moderación, junto con un archivo atemporal de todos los mensajes, incluso borrados o de salas cerradas. La escala de sanciones va de silencio temporal en un chat concreto a expulsión de sala, baneo temporal, baneo permanente y eliminación de cuenta en casos extremos; las sanciones indican quién las aplicó, motivo, vigencia y apelación. Las denuncias repetidas por motivos iguales pueden activar una sanción temporal automática." },
  { id: 29, title: "ENLACES PROHIBIDOS Y PERFILES", content: "Queda prohibido incluir en chats, bio, nombres visibles, enlaces sociales, banners o niveles enlaces a páginas de phishing, robo de datos, malware, acortadores de estafa, IP loggers, pornografía, apuestas, doxxing o sitios ilegales. Automod bloquea estos enlaces y registra el intento; reincidir conlleva sanciones. Los nombres visibles y la bio tampoco pueden incluir insultos graves, odio, acoso, suplantación ni datos personales de terceros. Usa solo enlaces oficiales de Ciszu Network, redes sociales verificadas o URLs legítimas relacionadas con tu perfil." },
];

export default function GuidelinesPage() {
  const t = useT();
  usePageTitle('GUIDELINES');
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
        <div className="absolute top-0 right-0 w-[800px] h-[800px] bg-neon-purple/5 rounded-full blur-[200px]" />
        <div className="absolute bottom-0 left-0 w-[600px] h-[600px] bg-neon-cyan/5 rounded-full blur-[200px]" />
      </div>

      <div className="max-w-4xl mx-auto px-6 pt-0 pb-28 space-y-16">
        
        {/* --- HERO --- */}
        <motion.header id="hero" initial="hidden" animate="visible" variants={itemVariants} className="relative space-y-8 pt-12 text-center">
          <div className="flex flex-col items-center gap-1">
             <div className="flex items-center justify-center gap-6 group">
                <div className="w-12 h-12 text-neon-purple flex items-center justify-center">
                   {I.document}
                </div>
                <h1 className="text-4xl md:text-8xl font-header font-black uppercase tracking-tighter leading-none transition-all group-hover:tracking-normal bg-gradient-to-r from-neon-purple via-white to-neon-purple bg-clip-text text-transparent [-webkit-text-stroke:1px_black]">
                  DIRECTRICES
                </h1>
             </div>
             <p className="text-neon-purple font-black tracking-[0.5em] uppercase text-[10px] md:text-xs">
               {t.pages.misc.guideHero}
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
               <div className="w-8 h-8 text-white/20">{I.stamp}</div>
               <span className="text-[10px] font-black uppercase tracking-[0.4em] text-gray-500">{t.pages.misc.guideDoc}</span>
            </div>

            <div className="space-y-10">
              {ARTICLES.map((art) => (
                <motion.article 
                  key={art.id}
                  variants={itemVariants}
                  className="group"
                >
                  <div className="flex gap-6 md:gap-8">
                    <div className="flex-shrink-0 pt-1">
                      <span className="text-neon-purple font-mono font-bold text-lg opacity-40 group-hover:opacity-100 transition-opacity">
                        {art.id.toString().padStart(2, '0')}
                      </span>
                    </div>
                    <div className="space-y-3">
                      <h2 className="text-xl font-header font-black text-white italic uppercase tracking-tighter group-hover:text-neon-purple transition-colors">
                        ART. {art.id}: {art.title}
                      </h2>
                      <p className="text-gray-400 font-bold leading-relaxed text-sm md:text-base selection:bg-neon-purple/30">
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
                 <p className="text-[10px] font-black uppercase tracking-widest text-white">{t.pages.misc.guideValid}</p>
                 <p className="text-[9px] font-bold text-gray-500 italic">{t.pages.misc.guideFooter}</p>
               </div>
               <div className="w-24 h-1 bg-neon-purple/50 rounded-full" />
            </div>

          </div>
        </motion.div>

        <LegalDocNav />

        <QuickDocks />

      </div>
    </MainLayout>
  );
}


