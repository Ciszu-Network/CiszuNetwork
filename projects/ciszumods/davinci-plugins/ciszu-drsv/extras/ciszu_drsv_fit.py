#!/usr/bin/env python3
"""
Ciszu DRSV — Sync Timeline (audio de la timeline + duración).

Proyecto oficial de Ciszu Network (CiszuMods / DaVinci Plugins).

Qué hace
--------
1. Toma el audio de la pista de audio de la timeline actual (varios clips y
   formatos; también puede usar el clip de video bajo el playhead si no hay
   pista de audio).
2. Lo mezcla/extrae con ffmpeg a un WAV en caché:
   ~/.cache/ciszu-drsv/timeline_<hash>.wav
   y escribe ~/.cache/ciszu-drsv/current.txt apuntando a ese WAV.
3. El Fuse Ciszu DRSV, con «Audio: Auto Timeline» activado (por defecto) y
   «Audio: File Override» vacío, detecta el audio de la timeline por su cuenta
   (proyecto SQLite + ffmpeg) y además lee current.txt si existe. Ejecutar este
   script es opcional: sirve para mezclar varias pistas alineadas al clip,
   ajustar la duración del clip Fusion y escribir current.txt.
4. Si hay un clip Fusion/efecto Ciszu DRSV, extiende su duración hasta el final
   del audio usando TimelineItem.SetEnd() (API oficial de Resolve).

Cómo usarlo
-----------
A. Recomendado: en DaVinci Resolve, Workspace → Scripts →
   «Ciszu DRSV - Sync Timeline» (instalado en Fusion/Scripts/Utility).

B. Consola de DaVinci Resolve: Workspace → Console → Py3:

   exec(open("/ruta/a/ciszu_drsv_fit.py").read())

C. Python externo con scripting de Resolve configurado:

   python3 ciszu_drsv_fit.py [/ruta/audio_opcional.wav]

Variables opcionales:
- CISZU_DRSV_AUDIO: fuerza un archivo de audio concreto.
- CISZU_DRSV_TRIM=1: permite acortar el clip si el audio termina antes.
"""

from __future__ import annotations

import hashlib
import json
import os
import shutil
import subprocess
import sys
import time
from pathlib import Path

CACHE_DIR = Path.home() / ".cache" / "ciszu-drsv"
CURRENT_FILE = CACHE_DIR / "current.txt"
AUDIO_EXTS = (".wav", ".mp3", ".flac", ".ogg", ".oga", ".m4a", ".aac", ".opus", ".wma")


def log(msg: str) -> None:
    print(f"[Ciszu DRSV] {msg}")


def connect_resolve():
    """Devuelve el objeto Resolve desde la consola/menú o desde scripting externo."""
    g = globals()
    for name in ("resolve", "Resolve"):
        obj = g.get(name)
        if obj is not None:
            return obj
    try:
        import DaVinciResolveScript as dvr  # type: ignore

        obj = dvr.scriptapp("Resolve")
        if obj is not None:
            return obj
    except Exception:
        pass
    try:
        import bmd  # type: ignore

        obj = bmd.scriptapp("Resolve")
        if obj is not None:
            return obj
    except Exception:
        pass
    return None


def clip_file_path(timeline_item):
    try:
        mp_item = timeline_item.GetMediaPoolItem()
        if mp_item is None:
            return None
        props = mp_item.GetClipProperty()
        if isinstance(props, dict):
            for key in ("File Path", "FilePath", "File path"):
                if props.get(key):
                    return str(props[key])
    except Exception:
        pass
    return None


def clip_source_start(timeline_item, fps: float) -> float:
    """Segundo dentro del archivo donde empieza el clip en la timeline."""
    for method in ("GetSourceStartTime",):
        try:
            val = getattr(timeline_item, method)()
            if val is not None:
                return max(0.0, float(val))
        except Exception:
            pass
    try:
        val = timeline_item.GetSourceStartFrame()
        if val is not None:
            return max(0.0, float(val) / fps)
    except Exception:
        pass
    return 0.0


def find_ciszu_tools(comp):
    candidates = []
    for name in ("CiszuDRSV1", "CiszuDRSV", "Ciszu DRSV"):
        try:
            t = comp.FindTool(name)
            if t is not None:
                candidates.append(t)
        except Exception:
            pass
    try:
        tools = comp.GetToolList(False) or {}
        for tool in tools.values():
            try:
                attrs = tool.GetAttrs() or {}
                reg = str(attrs.get("TOOLS_RegID", ""))
                name = str(attrs.get("TOOLS_Name", ""))
                if "CiszuDRSV" in reg or "Ciszu DRSV" in name or "CiszuDRSV" in name:
                    candidates.append(tool)
            except Exception:
                continue
    except Exception:
        pass
    unique, seen = [], set()
    for t in candidates:
        if id(t) not in seen:
            seen.add(id(t))
            unique.append(t)
    return unique


def find_fusion_items(timeline):
    items = []
    try:
        video_tracks = timeline.GetTrackCount("video")
        for track in range(1, int(video_tracks) + 1):
            for item in timeline.GetItemListInTrack("video", track) or []:
                try:
                    if item.GetFusionCompCount() > 0:
                        items.append(item)
                except Exception:
                    continue
    except Exception:
        pass
    return items


def item_has_ciszu(item) -> bool:
    try:
        count = int(item.GetFusionCompCount())
    except Exception:
        return False
    for idx in range(1, count + 1):
        try:
            comp = item.GetFusionCompByIndex(idx)
        except Exception:
            continue
        if comp is not None and find_ciszu_tools(comp):
            return True
    return False


def collect_audio_items(timeline):
    result = []
    try:
        audio_tracks = timeline.GetTrackCount("audio")
        for track in range(1, int(audio_tracks) + 1):
            for item in timeline.GetItemListInTrack("audio", track) or []:
                path = clip_file_path(item)
                result.append({
                    "item": item,
                    "path": path,
                    "start": float(item.GetStart() or 0),
                    "end": float(item.GetEnd() or 0),
                })
    except Exception as exc:
        log(f"No se pudieron leer las pistas de audio: {exc}")
    return result


def build_timeline_wav(audio_clips, target_start_frame: float, fps: float, forced_audio=None):
    """Crea el WAV en caché alineado al inicio del clip Fusion y devuelve su ruta."""
    if forced_audio and os.path.isfile(forced_audio):
        CACHE_DIR.mkdir(parents=True, exist_ok=True)
        digest = hashlib.sha1(f"forced:{forced_audio}:{os.path.getmtime(forced_audio)}".encode()).hexdigest()[:12]
        dest = CACHE_DIR / f"timeline_{digest}.wav"
        if not dest.exists() or dest.stat().st_size < 1000:
            tmp = dest.with_name(dest.name + ".part.wav")
            run_ffmpeg_convert(forced_audio, tmp)
            tmp.replace(dest)
        return dest, None

    if not audio_clips:
        return None, "No hay clips de audio en la timeline."

    valid = [c for c in audio_clips if c["path"] and float(c["end"]) > float(c["start"])]
    if not valid:
        return None, "Los clips de audio de la timeline no tienen archivo de origen accesible."

    # Si hay un solo clip y coincide con el inicio del clip Fusion, usar el archivo directo cuando ya es WAV.
    if len(valid) == 1:
        c = valid[0]
        if c["path"].lower().endswith(".wav") and abs(c["start"] - target_start_frame) < 1.0 and abs(clip_source_start(c["item"], fps)) < 0.01:
            try:
                import wave

                with wave.open(c["path"], "rb") as w:
                    if w.getframerate() > 0:
                        return Path(c["path"]), None
            except Exception:
                pass

    if shutil.which("ffmpeg") is None:
        # fallback: primer archivo tal cual (el Fuse puede convertir formatos con ffmpeg si existe)
        if len(valid) == 1:
            log("ffmpeg no está en PATH; usando el archivo de audio directamente.")
            return Path(valid[0]["path"]), None
        return None, "ffmpeg no está instalado y hay varios clips de audio; instala ffmpeg."

    end_frame = max(float(c["end"]) for c in valid)
    if end_frame <= target_start_frame:
        return None, "El audio de la timeline termina antes del clip Fusion."
    total_sec = (end_frame - target_start_frame) / max(fps, 1.0)

    cache_sig = {
        "fps": round(fps, 6),
        "target_start": round(target_start_frame, 3),
        "clips": [],
    }
    inputs = []
    filters = []
    labels = []
    for idx, c in enumerate(valid):
        p = Path(c["path"])
        try:
            stat = p.stat()
            mtime, size = stat.st_mtime, stat.st_size
        except OSError:
            mtime, size = 0, 0
        cache_sig["clips"].append([str(p), mtime, size, round(c["start"], 3), round(c["end"], 3)])
        clip_start = float(c["start"])
        clip_end = float(c["end"])
        src_start = clip_source_start(c["item"], fps)
        if clip_end <= target_start_frame:
            continue
        offset_sec = max(0.0, (target_start_frame - clip_start) / fps)
        delay_ms = max(0.0, (clip_start - target_start_frame) / fps * 1000.0)
        dur_sec = max(0.01, (clip_end - max(clip_start, target_start_frame)) / fps)
        inputs.extend(["-i", str(p)])
        filters.append(
            f"[{idx}:a]atrim=start={src_start + offset_sec:.6f}:duration={dur_sec:.6f},"
            f"asetpts=PTS-STARTPTS,adelay={delay_ms:.0f}|{delay_ms:.0f},"
            f"aresample=48000,aformat=channel_layouts=stereo[a{idx}]"
        )
        labels.append(f"[a{idx}]")
    if not labels:
        return None, "No hay audio solapado con el clip Fusion."
    if len(labels) == 1:
        filter_complex = filters[0].replace(f"[a0]", "[aout]") + ";[aout]apad[aout2]"
        map_label = "[aout2]"
    else:
        filter_complex = ";".join(filters) + ";" + "".join(labels) + f"amix=inputs={len(labels)}:normalize=0,apad[aout2]"
        map_label = "[aout2]"

    digest = hashlib.sha1(json.dumps(cache_sig, sort_keys=True).encode()).hexdigest()[:12]
    CACHE_DIR.mkdir(parents=True, exist_ok=True)
    dest = CACHE_DIR / f"timeline_{digest}.wav"
    if dest.exists() and dest.stat().st_size > 1000:
        return dest, None
    tmp = dest.with_name(dest.name + ".part.wav")
    cmd = [
        "ffmpeg", "-nostdin", "-y", "-v", "error", *inputs,
        "-filter_complex", filter_complex, "-map", map_label,
        "-t", f"{total_sec:.6f}", "-ar", "48000", "-ac", "2",
        "-c:a", "pcm_s16le", "-f", "wav", str(tmp),
    ]
    try:
        subprocess.run(cmd, check=True, timeout=600)
        if tmp.stat().st_size < 1000:
            raise RuntimeError("WAV vacío")
        tmp.replace(dest)
    except Exception as exc:
        try:
            tmp.unlink(missing_ok=True)
        except Exception:
            pass
        # Fallback: usar primer clip directo si es un solo archivo
        if len(valid) == 1:
            log(f"No se pudo mezclar con ffmpeg ({exc}); usando el archivo original.")
            return Path(valid[0]["path"]), None
        return None, f"ffmpeg falló al extraer el audio de la timeline: {exc}"
    return dest, None


def run_ffmpeg_convert(src: str, dst: Path):
    if shutil.which("ffmpeg") is None:
        shutil.copy2(src, dst)
        return
    subprocess.run(
        ["ffmpeg", "-nostdin", "-y", "-v", "error", "-i", src, "-vn",
         "-acodec", "pcm_s16le", "-ar", "48000", "-ac", "2", str(dst)],
        check=True, timeout=600,
    )


def write_current(path: Path) -> None:
    CACHE_DIR.mkdir(parents=True, exist_ok=True)
    tmp = CURRENT_FILE.with_suffix(".tmp")
    tmp.write_text(str(path) + "\n")
    tmp.replace(CURRENT_FILE)
    # limpiar cachés antiguos timeline_*.wav dejando el actual
    try:
        for old in CACHE_DIR.glob("timeline_*.wav"):
            if old.resolve() != path.resolve() and time.time() - old.stat().st_mtime > 30:
                old.unlink()
    except Exception:
        pass


def main() -> int:
    resolve = connect_resolve()
    if resolve is None:
        log("No se encontró la API de Resolve. Ejecútalo desde Resolve: Workspace > Scripts > «Ciszu DRSV - Sync Timeline» o desde la consola Py3.")
        return 1
    try:
        project = resolve.GetProjectManager().GetCurrentProject()
        timeline = project.GetCurrentTimeline() if project else None
    except Exception as exc:
        log(f"No se pudo obtener el proyecto/timeline actual: {exc}")
        return 1
    if timeline is None:
        log("No hay una timeline activa.")
        return 1
    try:
        fps = float(timeline.GetSetting("timelineFrameRate") or project.GetSetting("timelineFrameRate") or 24)
    except Exception:
        fps = 24.0
    if fps <= 0:
        fps = 24.0
    try:
        tl_name = timeline.GetName()
    except Exception:
        tl_name = "timeline"

    forced_audio = os.environ.get("CISZU_DRSV_AUDIO") or (sys.argv[1] if len(sys.argv) > 1 else None)
    trim = os.environ.get("CISZU_DRSV_TRIM", "0") == "1"

    audio_clips = collect_audio_items(timeline)
    if not audio_clips:
        # Sin pista de audio: intentar el clip de video actual (puede tener audio embebido)
        try:
            current_video = timeline.GetCurrentVideoItem()
        except Exception:
            current_video = None
        if current_video is not None:
            path = clip_file_path(current_video)
            if path:
                try:
                    audio_clips.append({
                        "item": current_video, "path": path,
                        "start": float(current_video.GetStart() or 0),
                        "end": float(current_video.GetEnd() or 0),
                    })
                    log("Sin pista de audio; usando el audio del clip de video actual.")
                except Exception:
                    pass

    fusion_items = find_fusion_items(timeline)
    ciszu_items = [it for it in fusion_items if item_has_ciszu(it)]
    target = None
    if fusion_items:
        target = (ciszu_items or fusion_items)[0]
        if audio_clips:
            try:
                a0 = min(float(c["start"]) for c in audio_clips)
                target = min(ciszu_items or fusion_items, key=lambda it: abs(float(it.GetStart() or 0) - a0))
            except Exception:
                pass

    # Punto de inicio de referencia: el clip Fusion si existe; si no, el primer clip de audio.
    target_start = 0.0
    target_end = None
    if target is not None:
        try:
            target_start = float(target.GetStart() or 0)
            target_end = float(target.GetEnd() or 0)
        except Exception as exc:
            log(f"No se pudo leer el rango del clip Fusion: {exc}")
            target = None
    elif audio_clips:
        try:
            target_start = min(float(c["start"]) for c in audio_clips)
        except Exception:
            target_start = 0.0

    wav_path, err = build_timeline_wav(audio_clips, target_start, fps, forced_audio)
    if not wav_path:
        log(err or "No se pudo preparar el audio de la timeline.")
        return 1
    write_current(wav_path)
    try:
        import wave

        with wave.open(str(wav_path), "rb") as w:
            dur_sec = w.getnframes() / float(w.getframerate() or 48000)
    except Exception:
        dur_sec = None

    log(f"Audio de timeline listo: {wav_path} (current.txt actualizado)")
    if target is None:
        log("No hay clip Fusion/efecto Ciszu DRSV en la timeline; el audio queda listo para cuando lo añadas (Auto Timeline lo detecta solo).")
    elif dur_sec is not None and target_end is not None:
        desired_end = target_start + dur_sec * fps
        if desired_end > target_end + 0.5:
            ok = False
            for args in ((desired_end, False, False), (desired_end,)):
                try:
                    if target.SetEnd(*args):
                        ok = True
                        break
                except Exception:
                    continue
            if ok:
                log(f"Clip Fusion extendido: {target_end:.2f} → {desired_end:.2f} frames (audio {dur_sec:.2f} s).")
            else:
                log(f"No se pudo cambiar el fin del clip por API; ajusta manualmente el fin a {desired_end:.2f} frames.")
        elif desired_end < target_end - 0.5 and trim:
            try:
                target.SetEnd(desired_end, False, False)
                log(f"Clip Fusion recortado a {desired_end:.2f} frames.")
            except Exception:
                pass
        else:
            log(f"Duración del clip Fusion conservada ({target_end:.2f} frames; audio ≈ {desired_end:.2f}).")

    # Asegurar AutoTimeline y dejar WaveFile vacío si apunta a la caché o a un archivo inexistente
    configured = 0
    for item in ciszu_items:
        try:
            count = int(item.GetFusionCompCount())
        except Exception:
            count = 0
        for idx in range(1, count + 1):
            try:
                comp = item.GetFusionCompByIndex(idx)
            except Exception:
                continue
            if comp is None:
                continue
            for tool in find_ciszu_tools(comp):
                for input_id, value in (("AutoTimeline", 1), ("WaveFile", "")):
                    try:
                        tool.SetInput(input_id, value)
                        configured += 1
                    except Exception:
                        pass
    if configured:
        log("Ciszu DRSV configurado en modo Audio: Auto Timeline (sin archivo manual).")
    elif ciszu_items or fusion_items:
        log("No se encontró el nodo Ciszu DRSV dentro del clip Fusion; el audio igualmente queda activo (current.txt + auto detección).")
    log("Listo. El Fuse detecta el audio de la timeline automáticamente; no hace falta subir otro WAV.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
