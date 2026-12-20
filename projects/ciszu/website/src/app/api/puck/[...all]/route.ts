import { puckHandler } from "@puckeditor/cloud-client";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const handleRequest = (request: Request) => {
  return puckHandler(request, {
    ai: {
      context:
        "Ciszu Network es un ecosistema digital creado por Ciszuko Antony: red principal en www.ciszu.run.place, portfolio en antony.ciszu.run.place, juego de ritmo MuzicMania en muzicmania.ciszu.run.place y el bot multisocial CiszuBot (Discord, Telegram y WhatsApp) en bot.ciszu.run.place. Identidad visual neon cyan/rosa sobre fondo negro, fuente Geomanist. Crea landing pages y secciones de alta calidad que respeten esa identidad.",
    },
  });
};

export const DELETE = handleRequest;
export const GET = handleRequest;
export const POST = handleRequest;