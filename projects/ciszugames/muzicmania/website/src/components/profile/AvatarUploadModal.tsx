'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useOverlayPortalTarget } from '@ciszu/ui';
import Cropper from 'react-easy-crop';
import { motion, AnimatePresence } from 'framer-motion';
import { useT } from '@/hooks/useT';
import { supabase } from '@/config/supabase';
import { isTrustedImageUrl } from '@/lib/trustedImageHosts';

const EasyCropper = Cropper as any;

const X = ({ className = 'w-4 h-4' }: { className?: string }) => (
  <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" /></svg>
);
const Check = ({ className = 'w-4 h-4' }: { className?: string }) => (
  <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12" /></svg>
);
const Upload = ({ className = 'w-4 h-4' }: { className?: string }) => (
  <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" /><polyline points="17 8 12 3 7 8" /><line x1="12" x2="12" y1="3" y2="15" /></svg>
);
const RefreshCw = ({ className = 'w-4 h-4' }: { className?: string }) => (
  <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8" /><path d="M21 3v5h-5" /><path d="M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16" /><path d="M3 21v-5h5" /></svg>
);
const RotateLeft = ({ className = 'w-4 h-4' }: { className?: string }) => (
  <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><path d="M3 12a9 9 0 1 0 3-6.7L3 8" /><path d="M3 3v5h5" /></svg>
);
const RotateRight = ({ className = 'w-4 h-4' }: { className?: string }) => (
  <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><path d="M21 12a9 9 0 1 1-3-6.7L21 8" /><path d="M21 3v5h-5" /></svg>
);

type MediaKind = 'avatar' | 'banner';
interface StoredPhoto {
  name: string;
  url: string;
  created_at: string | null;
}

interface AvatarUploadModalProps {
  isOpen: boolean;
  onClose: () => void;
  userId: string;
  onUploadSuccess: (url: string) => void;
  /** 'avatar' (recorte circular 1:1) o 'banner' (recorte panorámico 3:1). */
  variant?: MediaKind;
  /** Imagen actual para abrir el ajuste/recorte sin tener que subir otra. */
  initialImageUrl?: string | null;
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.crossOrigin = 'anonymous';
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error('No se pudo cargar la imagen.'));
    image.src = src;
  });
}

async function cropImageToBlob(
  imageSrc: string,
  cropPixels: { x: number; y: number; width: number; height: number },
  rotation: number,
  outputWidth: number,
  outputHeight: number,
  mime = 'image/jpeg',
): Promise<Blob | null> {
  const image = await loadImage(imageSrc);
  const radians = (rotation * Math.PI) / 180;
  const sin = Math.abs(Math.sin(radians));
  const cos = Math.abs(Math.cos(radians));
  const bBoxWidth = Math.round(image.width * cos + image.height * sin);
  const bBoxHeight = Math.round(image.width * sin + image.height * cos);
  const rotated = document.createElement('canvas');
  rotated.width = bBoxWidth;
  rotated.height = bBoxHeight;
  const rctx = rotated.getContext('2d');
  if (!rctx) return null;
  rctx.translate(bBoxWidth / 2, bBoxHeight / 2);
  rctx.rotate(radians);
  rctx.translate(-image.width / 2, -image.height / 2);
  rctx.drawImage(image, 0, 0);

  const out = document.createElement('canvas');
  out.width = outputWidth;
  out.height = outputHeight;
  const ctx = out.getContext('2d');
  if (!ctx) return null;
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(
    rotated,
    Math.max(0, Math.round(cropPixels.x)),
    Math.max(0, Math.round(cropPixels.y)),
    Math.max(1, Math.round(cropPixels.width)),
    Math.max(1, Math.round(cropPixels.height)),
    0,
    0,
    outputWidth,
    outputHeight,
  );
  return new Promise((resolve) => {
    out.toBlob((blob) => resolve(blob), mime, 0.92);
  });
}

export default function AvatarUploadModal({
  isOpen,
  onClose,
  userId,
  onUploadSuccess,
  variant = 'avatar',
  initialImageUrl = null,
}: AvatarUploadModalProps) {
  const t = useT();
  const isBanner = variant === 'banner';
  const endpoint = isBanner ? '/api/profile/banner' : '/api/profile/avatar';
  const aspect = isBanner ? 1200 / 400 : 1;
  const outputWidth = isBanner ? 1200 : 400;
  const outputHeight = isBanner ? 400 : 400;

  const [sourceTab, setSourceTab] = useState<'upload' | 'existing' | 'link'>('upload');
  const [imageSrc, setImageSrc] = useState<string | null>(null);
  const [imageSourceIsRemote, setImageSourceIsRemote] = useState(false);
  const [crop, setCrop] = useState({ x: 0, y: 0 });
  const [zoom, setZoom] = useState(1);
  const [rotation, setRotation] = useState(0);
  const [croppedAreaPixels, setCroppedAreaPixels] = useState<{ x: number; y: number; width: number; height: number } | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [storedPhotos, setStoredPhotos] = useState<StoredPhoto[]>([]);
  const [photosLoading, setPhotosLoading] = useState(false);
  const [linkValue, setLinkValue] = useState('');
  const [confirming, setConfirming] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [error, setError] = useState('');

  const getToken = useCallback(async () => (await supabase.auth.getSession()).data.session?.access_token ?? null, []);

  const resetEditor = useCallback(() => {
    setImageSrc(null);
    setImageSourceIsRemote(false);
    setCrop({ x: 0, y: 0 });
    setZoom(1);
    setRotation(0);
    setCroppedAreaPixels(null);
    setPreviewUrl(null);
    setConfirming(false);
    setError('');
  }, []);

  useEffect(() => {
    if (!isOpen) {
      resetEditor();
      setSourceTab('upload');
      setLinkValue('');
    }
  }, [isOpen, resetEditor]);

  useEffect(() => {
    if (!isOpen) return;
    if (!initialImageUrl) return;
    setImageSrc(initialImageUrl);
    setImageSourceIsRemote(false);
    setSourceTab('upload');
    setZoom(1);
    setRotation(0);
    setCrop({ x: 0, y: 0 });
  }, [initialImageUrl, isOpen]);

  const loadPhotos = useCallback(async () => {
    if (!isOpen) return;
    setPhotosLoading(true);
    try {
      const token = await getToken();
      const res = await fetch(`${endpoint}?kind=${variant}`, {
        headers: token ? { Authorization: `Bearer ${token}` } : undefined,
        cache: 'no-store',
      });
      const data = (await res.json().catch(() => ({}))) as { photos?: StoredPhoto[] };
      setStoredPhotos(Array.isArray(data.photos) ? data.photos : []);
    } catch {
      setStoredPhotos([]);
    } finally {
      setPhotosLoading(false);
    }
  }, [endpoint, getToken, isOpen, variant]);

  useEffect(() => {
    if (isOpen && sourceTab === 'existing') void loadPhotos();
  }, [isOpen, loadPhotos, sourceTab]);

  const pickFile = async (file: File) => {
    setError('');
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      setError('Formato no permitido. Usa JPG, PNG o WebP.');
      return;
    }
    const maxMb = isBanner ? 8 : 5;
    if (file.size > maxMb * 1024 * 1024) {
      setError(`La imagen es muy pesada. Límite: ${maxMb}MB.`);
      return;
    }
    const reader = new FileReader();
    reader.addEventListener('load', () => {
      setImageSrc(reader.result?.toString() || '');
      setImageSourceIsRemote(false);
      setZoom(1);
      setRotation(0);
      setCrop({ x: 0, y: 0 });
      setSourceTab('upload');
    });
    reader.readAsDataURL(file);
  };

  const useExternalLink = () => {
    const clean = linkValue.trim();
    if (!clean) {
      setError('Escribe un enlace de imagen.');
      return;
    }
    if (!isTrustedImageUrl(clean)) {
      setError('Usa un enlace HTTPS de un host de imágenes confiable (Imgur, GitHub, Supabase, Discord, Unsplash…).');
      return;
    }
    setError('');
    setImageSrc(clean);
    setImageSourceIsRemote(true);
    setZoom(1);
    setRotation(0);
    setCrop({ x: 0, y: 0 });
  };

  const onCropComplete = useCallback((_area: unknown, pixels: { x: number; y: number; width: number; height: number }) => {
    setCroppedAreaPixels(pixels);
  }, []);

  // Vista previa en tiempo real del recorte (silueta circular o banner).
  useEffect(() => {
    if (!imageSrc || !croppedAreaPixels) {
      setPreviewUrl(null);
      return;
    }
    let cancelled = false;
    const timer = setTimeout(() => {
      cropImageToBlob(imageSrc, croppedAreaPixels, rotation, isBanner ? 240 : 160, isBanner ? 80 : 160)
        .then((blob) => {
          if (cancelled || !blob) return;
          const url = URL.createObjectURL(blob);
          setPreviewUrl((previous) => {
            if (previous) URL.revokeObjectURL(previous);
            return url;
          });
        })
        .catch(() => {
          if (!cancelled) setPreviewUrl(null);
        });
    }, 120);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [croppedAreaPixels, imageSrc, isBanner, rotation]);

  useEffect(() => () => {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
  }, [previewUrl]);

  const handleSave = async () => {
    if (!imageSrc) return;
    try {
      setIsUploading(true);
      setError('');
      const token = await getToken();
      if (!token) throw new Error('Sesión no disponible.');

      let response: Response | null = null;
      let canCrop = !imageSourceIsRemote;
      let blob: Blob | null = null;
      if (croppedAreaPixels) {
        try {
          blob = await cropImageToBlob(imageSrc, croppedAreaPixels, rotation, outputWidth, outputHeight);
        } catch {
          blob = null;
          canCrop = false;
        }
      }

      if (blob && canCrop) {
        const form = new FormData();
        const name = `${isBanner ? 'banner-' : ''}${userId}_${Date.now()}.jpeg`;
        form.append('file', blob, name);
        response = await fetch(endpoint, {
          method: 'POST',
          headers: { Authorization: `Bearer ${token}` },
          body: form,
        });
      } else {
        // Fotos ya subidas o enlaces externos: se aplica la URL directamente.
        response = await fetch(endpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
          body: JSON.stringify({ url: imageSrc }),
        });
      }

      const data = (await response.json().catch(() => ({}))) as { avatar_url?: string; banner_url?: string; error?: string };
      const savedUrl = data.avatar_url || data.banner_url;
      if (!response.ok || !savedUrl) throw new Error(data.error || 'No se pudo guardar la imagen.');
      onUploadSuccess(String(savedUrl));
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error desconocido.');
      setConfirming(false);
    } finally {
      setIsUploading(false);
    }
  };

  const closeModal = () => {
    if (isUploading) return;
    onClose();
  };

  const title = isBanner ? 'Banner de perfil' : t.pages.misc.profilePhoto;
  const tabs = useMemo(
    () => [
      { id: 'upload' as const, label: 'Subir nueva', icon: <Upload className="h-3.5 w-3.5" /> },
      { id: 'existing' as const, label: 'Mis fotos', icon: <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="4" width="18" height="16" rx="2" /><circle cx="8.5" cy="9.5" r="1.5" /><path d="m21 16-5-5-9 9" /></svg> },
      { id: 'link' as const, label: 'Usar enlace', icon: <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><path d="M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.7" /><path d="M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7" /></svg> },
    ],
    [],
  );

  const portalTarget = useOverlayPortalTarget();
  const portal = portalTarget ?? (typeof document !== 'undefined' ? document.body : null);

  if (!isOpen) return null;

  const content = (
    <AnimatePresence>
      <div className="fixed inset-0 z-[240] flex items-center justify-center bg-black/85 p-3 backdrop-blur-md sm:p-5">
        <motion.div
          initial={{ opacity: 0, scale: 0.94, y: 16 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.94, y: 16 }}
          className="relative flex max-h-[94dvh] w-full max-w-2xl flex-col overflow-hidden rounded-[2rem] border border-white/10 bg-gradient-to-br from-[#0d0b1a] via-[#07070d] to-[#120a18] text-white shadow-[0_40px_120px_-30px_rgba(0,0,0,0.95)]"
          role="dialog"
          aria-modal="true"
          aria-label={title}
        >
          <style>{`
            .media-slider {
              -webkit-appearance: none;
              appearance: none;
              width: 100%;
              height: 10px;
              border-radius: 9999px;
              outline: none;
              cursor: pointer;
              background-color: rgba(255,255,255,0.08);
              background-image: linear-gradient(90deg, #22d3ee 0%, #a855f7 55%, #ff33cc 100%);
              background-repeat: no-repeat;
              background-size: var(--slider-progress, 0%) 100%;
              box-shadow: inset 0 0 0 1px rgba(255,255,255,0.1), 0 0 18px -10px rgba(34,211,238,0.8);
            }
            .media-slider::-webkit-slider-thumb {
              -webkit-appearance: none;
              appearance: none;
              width: 22px;
              height: 22px;
              border-radius: 9999px;
              background: radial-gradient(circle at 35% 30%, #ffffff 0%, #dff8ff 45%, #22d3ee 100%);
              border: 2px solid rgba(255,255,255,0.95);
              box-shadow: 0 0 0 5px rgba(34,211,238,0.14), 0 0 20px rgba(34,211,238,0.8);
              cursor: grab;
              transition: transform .15s ease, box-shadow .15s ease;
            }
            .media-slider::-webkit-slider-thumb:hover { transform: scale(1.14); box-shadow: 0 0 0 6px rgba(255,51,204,0.18), 0 0 24px rgba(255,51,204,0.85); }
            .media-slider::-moz-range-thumb {
              width: 22px; height: 22px; border-radius: 9999px;
              background: radial-gradient(circle at 35% 30%, #ffffff 0%, #dff8ff 45%, #22d3ee 100%);
              border: 2px solid rgba(255,255,255,0.95);
              box-shadow: 0 0 0 5px rgba(34,211,238,0.14), 0 0 20px rgba(34,211,238,0.8);
            }
            .media-slider::-moz-range-track { height: 10px; border-radius: 9999px; background: transparent; }
            .media-cropper .reactEasyCrop_CropArea { border: 2px solid rgba(34,211,238,0.9) !important; box-shadow: 0 0 0 9999em rgba(0,0,0,0.58), 0 0 28px rgba(34,211,238,0.45) !important; }
            .media-cropper .reactEasyCrop_CropAreaRound { border-radius: 9999px !important; }
          `}</style>

          <div className="flex items-center justify-between gap-3 border-b border-white/10 px-5 py-4">
            <div className="flex items-center gap-3">
              <span className="grid h-10 w-10 place-items-center rounded-2xl border border-neon-cyan/35 bg-neon-cyan/10 text-neon-cyan">
                {isBanner ? (
                  <svg viewBox="0 0 24 24" width={19} height={19} fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="5" width="18" height="14" rx="2" /><path d="M3 15l5-4 4 3 4-5 5 6" /></svg>
                ) : (
                  <svg viewBox="0 0 24 24" width={19} height={19} fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="8" r="4" /><path d="M4 21c0-4 3.6-7 8-7s8 3 8 7" /></svg>
                )}
              </span>
              <div>
                <p className="text-[8px] font-black uppercase tracking-[0.3em] text-neon-cyan">{isBanner ? 'Personalización · Banner' : 'Personalización · Avatar'}</p>
                <h3 className="font-header text-xl font-black italic uppercase tracking-tight">{title}</h3>
              </div>
            </div>
            <button onClick={closeModal} className="grid h-9 w-9 place-items-center rounded-full border border-white/10 bg-white/5 text-white/50 transition hover:text-white" aria-label="Cerrar">
              <X className="h-5 w-5" />
            </button>
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto p-5 custom-scrollbar">
            {error && <div className="mb-4 rounded-xl border border-rose-400/30 bg-rose-500/10 px-3 py-2 text-[11px] font-bold text-rose-200">{error}</div>}

            {!imageSrc ? (
              <div className="space-y-4">
                <div className="flex flex-wrap gap-1.5 rounded-2xl border border-white/10 bg-black/30 p-1.5">
                  {tabs.map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => { setSourceTab(tab.id); setError(''); }}
                      className={`inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-[9px] font-black uppercase tracking-widest transition ${
                        sourceTab === tab.id ? 'bg-gradient-to-r from-cyan-400/20 to-fuchsia-500/20 text-white ring-1 ring-cyan-300/30' : 'text-white/40 hover:bg-white/5 hover:text-white/70'
                      }`}
                    >
                      {tab.icon} {tab.label}
                    </button>
                  ))}
                </div>

                {sourceTab === 'upload' && (
                  <label className="relative flex cursor-pointer flex-col items-center justify-center gap-3 rounded-2xl border-2 border-dashed border-white/15 bg-white/[0.02] px-6 py-12 text-center transition hover:border-neon-cyan/50 hover:bg-neon-cyan/5">
                    <input type="file" accept="image/png, image/jpeg, image/webp" className="absolute inset-0 cursor-pointer opacity-0" onChange={(event) => { const file = event.target.files?.[0]; if (file) void pickFile(file); event.currentTarget.value = ''; }} />
                    <span className="grid h-14 w-14 place-items-center rounded-2xl border border-neon-cyan/30 bg-neon-cyan/10 text-neon-cyan"><Upload className="h-7 w-7" /></span>
                    <span className="font-header text-sm font-black uppercase tracking-widest text-white">{t.pages.misc.uploadHint2}</span>
                    <span className="text-[10px] font-bold uppercase tracking-widest text-white/35">{isBanner ? 'JPG, PNG o WebP · máx. 8 MB · se recomienda 1200×400' : `${t.pages.misc.formatsHint} · máx. 5 MB`}</span>
                  </label>
                )}

                {sourceTab === 'existing' && (
                  <div className="space-y-2">
                    <p className="text-[10px] font-bold uppercase tracking-widest text-white/40">Fotos ya subidas por tu cuenta · elige una para reutilizarla</p>
                    {photosLoading ? (
                      <p className="py-8 text-center text-[10px] font-bold uppercase tracking-widest text-white/35">Cargando tus fotos…</p>
                    ) : storedPhotos.length === 0 ? (
                      <p className="rounded-2xl border border-dashed border-white/10 py-8 text-center text-[10px] font-bold uppercase tracking-widest text-white/35">Todavía no tienes fotos subidas.</p>
                    ) : (
                      <div className="grid max-h-72 grid-cols-2 gap-2 overflow-y-auto pr-1 sm:grid-cols-3">
                        {storedPhotos.map((photo) => (
                          <button
                            key={photo.name}
                            type="button"
                            onClick={() => { setImageSrc(photo.url); setImageSourceIsRemote(true); setZoom(1); setRotation(0); setCrop({ x: 0, y: 0 }); }}
                            className="group relative aspect-video overflow-hidden rounded-xl border border-white/10 bg-black transition hover:border-neon-cyan/60"
                            title={photo.created_at ? new Date(photo.created_at).toLocaleString('es-VE') : photo.name}
                          >
                            <img src={photo.url} alt="" className="h-full w-full object-cover transition group-hover:scale-105" />
                            {!isBanner && <span className="pointer-events-none absolute inset-0 rounded-full border-[6px] border-black/40" />}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {sourceTab === 'link' && (
                  <div className="space-y-3 rounded-2xl border border-white/10 bg-black/30 p-4">
                    <label className="block text-[10px] font-black uppercase tracking-widest text-white/45">
                      Enlace directo de la imagen (HTTPS)
                      <input
                        value={linkValue}
                        onChange={(event) => { setLinkValue(event.target.value); if (error) setError(''); }}
                        placeholder="https://i.imgur.com/…"
                        className="mt-1.5 w-full rounded-xl border border-white/10 bg-black/50 px-3.5 py-2.5 text-sm text-white outline-none focus:border-neon-cyan/60"
                      />
                    </label>
                    <p className="text-[10px] leading-relaxed text-white/35">Solo hosts de imágenes confiables (Imgur, GitHub, Supabase, Discord, Unsplash, X/Twitter, etc.).</p>
                    <button type="button" onClick={useExternalLink} className="rounded-xl bg-gradient-to-r from-cyan-400 to-fuchsia-500 px-4 py-2.5 text-[9px] font-black uppercase tracking-widest text-black">
                      Usar este enlace
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <div className="space-y-4">
                <div className="grid gap-4 sm:grid-cols-[1fr_170px]">
                  <div className={`relative h-64 overflow-hidden rounded-2xl border border-white/10 bg-black sm:h-72 ${isBanner ? 'sm:col-span-2' : ''}`}>
                    <span className="pointer-events-none absolute left-3 top-3 z-10 rounded-full border border-white/15 bg-black/65 px-2.5 py-1 text-[8px] font-black uppercase tracking-widest text-white/55">Arrastra la imagen para encuadrar</span>
                    <EasyCropper
                      image={imageSrc}
                      crop={crop}
                      zoom={zoom}
                      rotation={rotation}
                      aspect={aspect}
                      cropShape={isBanner ? 'rect' : 'round'}
                      showGrid={false}
                      onCropChange={setCrop}
                      onCropComplete={onCropComplete}
                      onZoomChange={setZoom}
                      onRotationChange={setRotation}
                      classes={{ containerClassName: 'media-cropper' }}
                    />
                  </div>
                  {!isBanner && (
                    <div className="flex flex-col items-center justify-center gap-3 rounded-2xl border border-white/10 bg-white/[0.02] p-4">
                      <p className="text-[8px] font-black uppercase tracking-[0.25em] text-white/40">Resultado final</p>
                      <div className="relative h-32 w-32 overflow-hidden rounded-full border-2 border-neon-cyan/50 bg-black shadow-[0_0_30px_-10px_rgba(34,211,238,0.8)]">
                        {previewUrl ? <img src={previewUrl} alt="Vista previa circular" className="h-full w-full object-cover" /> : <div className="grid h-full w-full place-items-center text-[9px] font-bold uppercase text-white/35">Ajustando…</div>}
                        <span className="pointer-events-none absolute inset-0 rounded-full ring-1 ring-inset ring-white/30" />
                      </div>
                      <p className="text-center text-[8px] font-bold uppercase tracking-widest text-white/30">Así se verá tu avatar</p>
                    </div>
                  )}
                  {isBanner && (
                    <div className="sm:col-span-2">
                      <p className="mb-1.5 text-[8px] font-black uppercase tracking-[0.25em] text-white/40">Resultado final del banner</p>
                      <div className="relative h-28 w-full overflow-hidden rounded-2xl border border-neon-cyan/40 bg-black shadow-[0_0_30px_-14px_rgba(34,211,238,0.8)] sm:h-32">
                        {previewUrl ? <img src={previewUrl} alt="Vista previa del banner" className="h-full w-full object-cover" /> : <div className="grid h-full w-full place-items-center text-[9px] font-bold uppercase text-white/35">Ajustando…</div>}
                      </div>
                    </div>
                  )}
                </div>

                <div className="grid gap-4 rounded-2xl border border-white/10 bg-black/25 p-4 sm:grid-cols-2">
                  <div>
                    <div className="mb-2 flex items-center justify-between text-[9px] font-black uppercase tracking-widest">
                      <span className="text-white/45">Zoom</span>
                      <span className="rounded-full border border-white/10 bg-white/5 px-2 py-0.5 tabular-nums text-neon-cyan">{Math.round(zoom * 100)}%</span>
                    </div>
                    <input
                      type="range"
                      value={zoom}
                      min={1}
                      max={3}
                      step={0.01}
                      onChange={(event) => setZoom(Number(event.target.value))}
                      aria-label="Zoom"
                      className="media-slider"
                      style={{ ['--slider-progress' as string]: `${((zoom - 1) / 2) * 100}%` }}
                    />
                  </div>
                  <div>
                    <div className="mb-2 flex items-center justify-between text-[9px] font-black uppercase tracking-widest">
                      <span className="text-white/45">Rotación</span>
                      <span className="rounded-full border border-white/10 bg-white/5 px-2 py-0.5 tabular-nums text-fuchsia-300">{Math.round(rotation)}°</span>
                    </div>
                    <input
                      type="range"
                      value={rotation}
                      min={0}
                      max={360}
                      step={1}
                      onChange={(event) => setRotation(Number(event.target.value))}
                      aria-label="Rotación"
                      className="media-slider"
                      style={{ ['--slider-progress' as string]: `${(rotation / 360) * 100}%` }}
                    />
                  </div>
                  <div className="flex flex-wrap items-center gap-2 sm:col-span-2">
                    <button type="button" onClick={() => setRotation((value) => (value + 270) % 360)} className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-[9px] font-black uppercase tracking-widest text-white/70 transition hover:border-neon-cyan/50 hover:text-white">
                      <RotateLeft /> -90°
                    </button>
                    <button type="button" onClick={() => setRotation((value) => (value + 90) % 360)} className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-[9px] font-black uppercase tracking-widest text-white/70 transition hover:border-neon-cyan/50 hover:text-white">
                      <RotateRight /> +90°
                    </button>
                    <button type="button" onClick={() => { setRotation(0); setZoom(1); setCrop({ x: 0, y: 0 }); }} className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-[9px] font-black uppercase tracking-widest text-white/55 transition hover:text-white">
                      <RefreshCw /> Restablecer
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/10 bg-black/30 px-5 py-3.5">
            {imageSrc ? (
              <>
                <button type="button" onClick={() => { setImageSrc(null); setConfirming(false); setError(''); }} disabled={isUploading} className="rounded-xl border border-white/10 px-4 py-2.5 text-[9px] font-black uppercase tracking-widest text-white/60 transition hover:text-white disabled:opacity-40">
                  Cambiar imagen
                </button>
                <div className="flex items-center gap-2">
                  <button type="button" onClick={closeModal} disabled={isUploading} className="rounded-xl border border-white/10 px-4 py-2.5 text-[9px] font-black uppercase tracking-widest text-white/55 transition hover:text-white disabled:opacity-40">
                    Cancelar
                  </button>
                  <button type="button" onClick={() => { setConfirming(true); setError(''); }} disabled={isUploading} className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-cyan-400 to-fuchsia-500 px-5 py-2.5 text-[9px] font-black uppercase tracking-widest text-black disabled:opacity-40">
                    <Check /> Aplicar cambio
                  </button>
                </div>
              </>
            ) : (
              <button type="button" onClick={closeModal} className="ml-auto rounded-xl border border-white/10 px-4 py-2.5 text-[9px] font-black uppercase tracking-widest text-white/55 transition hover:text-white">
                Cancelar
              </button>
            )}
          </div>

          {confirming && (
            <div className="absolute inset-0 z-20 flex items-center justify-center bg-black/80 p-4 backdrop-blur-md">
              <div className="w-full max-w-sm rounded-3xl border border-cyan-300/30 bg-[#0b0918] p-5 text-center shadow-2xl">
                <div className="mx-auto mb-3 grid h-12 w-12 place-items-center rounded-2xl border border-cyan-300/35 bg-cyan-400/10 text-cyan-300">
                  <Check className="h-6 w-6" />
                </div>
                <h4 className="font-header text-lg font-black uppercase italic tracking-tight">¿Confirmar nuevo {isBanner ? 'banner' : 'avatar'}?</h4>
                <p className="mt-1.5 text-[11px] leading-relaxed text-white/50">
                  Se guardará esta imagen en tu perfil. Podrás cambiarla de nuevo cuando quieras.
                </p>
                <div className="mt-4 flex items-center justify-center gap-2">
                  <button type="button" onClick={() => setConfirming(false)} disabled={isUploading} className="rounded-xl border border-white/10 px-4 py-2.5 text-[9px] font-black uppercase tracking-widest text-white/55 disabled:opacity-40">
                    Revisar
                  </button>
                  <button type="button" onClick={() => void handleSave()} disabled={isUploading} className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-cyan-400 to-fuchsia-500 px-5 py-2.5 text-[9px] font-black uppercase tracking-widest text-black disabled:opacity-50">
                    {isUploading ? <RefreshCw className="h-4 w-4 animate-spin" /> : <Check />}
                    {isUploading ? 'Guardando…' : 'Confirmar y guardar'}
                  </button>
                </div>
              </div>
            </div>
          )}
        </motion.div>
      </div>
    </AnimatePresence>
  );
  return portal ? createPortal(content, portal) : content;
}
