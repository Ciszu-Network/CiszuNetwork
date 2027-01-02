import QRCode from 'qrcode';

/** Genera un QR SVG seguro (sin HTML externo) para compartir enlaces. */
export async function generateShareQrSvg(text: string, width = 240): Promise<string> {
  const clean = String(text ?? '').trim().slice(0, 1500);
  if (!clean) throw new Error('text_required');
  const size = Math.max(140, Math.min(480, Math.round(Number(width) || 240)));
  return QRCode.toString(clean, {
    type: 'svg',
    margin: 1,
    width: size,
    errorCorrectionLevel: 'M',
    color: { dark: '#0b1020', light: '#ffffff' },
  });
}
