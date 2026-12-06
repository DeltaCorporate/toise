// Documents attached to a child: shared limits and labels (server, MCP and web app).

export const ATTACHMENT_MAX_BYTES = 10 * 1024 * 1024

export const ATTACHMENT_CATEGORIES = [
  { value: 'ordonnance', label: 'Ordonnance' },
  { value: 'compte_rendu', label: 'Compte rendu' },
  { value: 'resultat', label: 'Résultat d\'examen' },
  { value: 'certificat', label: 'Certificat' },
  { value: 'courrier', label: 'Courrier' },
  { value: 'autre', label: 'Autre' },
]

/** Accepted file types. The type is read from the content of the file, never from its name. */
export const ATTACHMENT_TYPES: Record<string, string> = {
  'application/pdf': 'PDF',
  'image/jpeg': 'Image JPEG',
  'image/png': 'Image PNG',
  'image/webp': 'Image WebP',
  'image/heic': 'Photo HEIC',
}

export const ATTACHMENT_ACCEPT = '.pdf,.jpg,.jpeg,.png,.webp,.heic,application/pdf,image/jpeg,image/png,image/webp,image/heic'

/** The real type of a file, from its first bytes; null when it is not an accepted type. */
export function sniffMime(bytes: Uint8Array): string | null {
  const ascii = (from: number, to: number) => String.fromCharCode(...bytes.slice(from, to))
  if (bytes.length < 12) return null
  if (ascii(0, 5) === '%PDF-') return 'application/pdf'
  if (bytes[0] === 0xFF && bytes[1] === 0xD8 && bytes[2] === 0xFF) return 'image/jpeg'
  if (bytes[0] === 0x89 && ascii(1, 4) === 'PNG') return 'image/png'
  if (ascii(0, 4) === 'RIFF' && ascii(8, 12) === 'WEBP') return 'image/webp'
  if (ascii(4, 8) === 'ftyp' && ['heic', 'heix', 'mif1', 'msf1', 'heim', 'heis'].includes(ascii(8, 12))) return 'image/heic'
  return null
}

export function formatSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} o`
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} Ko`
  return `${String(Math.round(bytes / 1024 / 1024 * 10) / 10).replace('.', ',')} Mo`
}
