/**
 * Archivos subidos, en este orden:
 * 1. Imágenes a Cloudinary si hay CLOUDINARY_URL.
 * 2. Supabase Storage si hay SUPABASE_URL y SUPABASE_SERVICE_ROLE_KEY (como Ficha Tica): documentos de jugadores
 *    en un bucket privado y logos/fondos de torneo en uno público.
 * 3. Disco local (UPLOAD_DIR), solo para desarrollo: en Vercel el disco no se conserva.
 */

import fs from 'node:fs';
import path from 'node:path';
import { pipeline } from 'node:stream/promises';
import type { Readable } from 'node:stream';
import { randomUUID } from 'node:crypto';
import Boom from '@hapi/boom';
import { v2 as cloudinary } from 'cloudinary';

const CLOUDINARY_URL = process.env.CLOUDINARY_URL;
const UPLOAD_DIR = process.env.UPLOAD_DIR || path.join(process.cwd(), 'uploads', 'players');

if (CLOUDINARY_URL) {
  cloudinary.config();
}

const BUCKET_PRIVADO = 'jugadores';
const BUCKET_PUBLICO = 'torneos';
const supabase = () => ({ base: process.env.SUPABASE_URL?.replace(/\/$/, ''), key: process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() });

/** Las claves nuevas (sb_secret_…) no son JWT: solo van en `apikey`; las antiguas (service_role) también en Authorization. */
function cabecerasSupabase(key: string, extra: Record<string, string> = {}): Record<string, string> {
  return key.startsWith('sb_secret_') ? { apikey: key, ...extra } : { apikey: key, Authorization: `Bearer ${key}`, ...extra };
}

export function isSupabaseStorageConfigured(): boolean {
  const { base, key } = supabase();
  return !!base && !!key;
}

async function subirASupabase(bucket: string, publico: boolean, ruta: string, bytes: Buffer, mime: string): Promise<void> {
  const { base, key } = supabase();
  if (!base || !key) throw new Error('Supabase Storage no está configurado');
  // Crea el bucket la primera vez; si ya existe, Supabase responde con error y solo importa si luego falla la subida.
  const creado = await pedirASupabase(`${base}/storage/v1/bucket`, {
    method: 'POST',
    headers: cabecerasSupabase(key, { 'Content-Type': 'application/json' }),
    body: JSON.stringify({ id: bucket, name: bucket, public: publico }),
  });
  const r = await pedirASupabase(`${base}/storage/v1/object/${bucket}/${ruta}`, {
    method: 'POST',
    headers: cabecerasSupabase(key, { 'Content-Type': mime, 'x-upsert': 'true' }),
    body: new Uint8Array(bytes),
  });
  if (!r.ok) {
    console.error(`[storage] bucket ${bucket}: ${creado.status} ${creado.detalle} | archivo: ${r.status} ${r.detalle}`);
    throw Boom.badGateway(`${ERROR_ALMACENAMIENTO} Supabase respondió: ${r.detalle || r.status}.`);
  }
}

const ERROR_ALMACENAMIENTO = 'No se pudo guardar el archivo. Revise SUPABASE_URL y SUPABASE_SERVICE_ROLE_KEY en Vercel.';

/** Llama a Supabase Storage y devuelve el motivo del error, si lo hay. Supabase manda el código real dentro del cuerpo. */
async function pedirASupabase(url: string, init: RequestInit): Promise<{ ok: boolean; status: number; detalle: string }> {
  let r: Response;
  try {
    r = await fetch(url, init);
  } catch (e) {
    console.error('[storage] sin conexión con Supabase:', e);
    throw Boom.badGateway(`${ERROR_ALMACENAMIENTO} No hubo conexión con Supabase.`);
  }
  if (r.ok) return { ok: true, status: r.status, detalle: '' };
  const cuerpo = await r.text().catch(() => '');
  let detalle = cuerpo;
  try {
    const json = JSON.parse(cuerpo) as { message?: string; error?: string };
    detalle = json.message || json.error || cuerpo;
  } catch {
    // No era JSON: se usa el texto tal cual.
  }
  return { ok: false, status: r.status, detalle: detalle.slice(0, 200) };
}

/** Lee un archivo de jugador (`players/<nombre>`) de Supabase Storage o del disco local. */
export async function readPlayerFile(relativeUrl: string): Promise<Buffer | null> {
  const filePath = resolveFilePath(relativeUrl);
  if (isSupabaseStorageConfigured()) {
    const { base, key } = supabase();
    const r = await fetch(`${base}/storage/v1/object/${BUCKET_PRIVADO}/${path.basename(filePath)}`, {
      headers: cabecerasSupabase(key as string),
    });
    return r.ok ? Buffer.from(await r.arrayBuffer()) : null;
  }
  return fs.existsSync(filePath) ? fs.readFileSync(filePath) : null;
}
const ALLOWED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/gif', 'image/webp'];
const ALLOWED_DOC_TYPES = [
  'application/pdf',
  'application/msword', // .doc
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document', // .docx
  'image/jpeg',
  'image/png',
  'image/gif',
  'image/webp',
];

const EXT_BY_MIME: Record<string, string> = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/gif': '.gif',
  'image/webp': '.webp',
  'application/pdf': '.pdf',
  'application/msword': '.doc',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': '.docx',
};

function getExtension(filename: string, mimeType?: string): string {
  const fromMime = mimeType && EXT_BY_MIME[mimeType];
  if (fromMime) return fromMime;
  const ext = path.extname(filename).toLowerCase();
  if (ext && ['.jpg', '.jpeg', '.png', '.gif', '.webp', '.pdf', '.doc', '.docx'].includes(ext)) {
    return ext;
  }
  return '.bin';
}

export function ensureUploadDir(): void {
  if (!fs.existsSync(UPLOAD_DIR)) {
    fs.mkdirSync(UPLOAD_DIR, { recursive: true });
  }
}

export function isAllowedMime(mimeType: string, forPhoto: boolean): boolean {
  if (forPhoto) return ALLOWED_IMAGE_TYPES.includes(mimeType);
  return ALLOWED_DOC_TYPES.includes(mimeType);
}

export function isCloudinaryConfigured(): boolean {
  return !!CLOUDINARY_URL;
}

/** Upload image (data URL or base64) to Cloudinary; returns secure_url. */
export async function uploadImageToCloudinary(
  dataUrlOrBase64: string,
  folder: string,
  publicId?: string
): Promise<string> {
  if (!CLOUDINARY_URL) {
    throw new Error('Cloudinary is not configured (CLOUDINARY_URL)');
  }
  const result = await cloudinary.uploader.upload(dataUrlOrBase64, {
    folder,
    public_id: publicId,
    resource_type: 'image',
  });
  return result.secure_url;
}

export type UploadResult = { url: string; fileName: string; mimeType: string };

export async function saveUploadedFile(
  stream: Readable,
  filename: string,
  mimeType: string,
  documentType: 'photo' | 'player_id_copy' | 'birth_certificate' | 'guardian_id_copy'
): Promise<UploadResult> {
  ensureUploadDir();
  const forPhoto = documentType === 'photo';
  if (!isAllowedMime(mimeType, forPhoto)) {
    throw Boom.badRequest(
      `Tipo de archivo no permitido: ${mimeType}. ${forPhoto ? 'Use JPEG, PNG, GIF o WebP.' : 'Use PDF, Word o imágenes.'}`
    );
  }
  const ext = getExtension(filename, mimeType);
  const safeName = `${randomUUID()}${ext}`;
  const filePath = path.join(UPLOAD_DIR, safeName);
  const writeStream = fs.createWriteStream(filePath);
  await pipeline(stream, writeStream);
  const relativeUrl = `players/${safeName}`;
  return { url: relativeUrl, fileName: filename, mimeType };
}

export function resolveFilePath(relativeUrl: string): string {
  const name = path.basename(relativeUrl);
  if (name.includes('..') || path.dirname(relativeUrl) !== 'players') {
    throw new Error('Invalid path');
  }
  return path.join(UPLOAD_DIR, name);
}

/** Decode base64 (data URL or raw base64) and save; returns URL (Cloudinary or relative) and metadata. */
export async function saveUploadedFileFromBase64(
  dataUrlOrBase64: string,
  filename: string,
  mimeType: string,
  documentType: 'photo' | 'player_id_copy' | 'birth_certificate' | 'guardian_id_copy'
): Promise<UploadResult> {
  const forPhoto = documentType === 'photo';
  const isImage = ALLOWED_IMAGE_TYPES.includes(mimeType);

  if (!isAllowedMime(mimeType, forPhoto)) {
    throw Boom.badRequest(
      `Tipo de archivo no permitido: ${mimeType}. ${forPhoto ? 'Use JPEG, PNG, GIF o WebP.' : 'Use PDF, Word o imágenes.'}`
    );
  }

  if (CLOUDINARY_URL && isImage) {
    const folder = 'players';
    const url = await uploadImageToCloudinary(dataUrlOrBase64, folder);
    return { url, fileName: filename, mimeType };
  }

  const buffer = Buffer.from(dataUrlOrBase64.replace(/^data:[^;]+;base64,/, ''), 'base64');
  const ext = getExtension(filename, mimeType);
  const safeName = `${randomUUID()}${ext}`;
  if (isSupabaseStorageConfigured()) {
    await subirASupabase(BUCKET_PRIVADO, false, safeName, buffer, mimeType);
  } else {
    ensureUploadDir();
    fs.writeFileSync(path.join(UPLOAD_DIR, safeName), buffer);
  }
  const relativeUrl = `players/${safeName}`;
  return { url: relativeUrl, fileName: filename, mimeType };
}

/** Sube el logo o fondo de un torneo, o el logo de un equipo; devuelve su URL pública. */
export async function uploadTournamentImage(
  dataUrlOrBase64: string,
  kind: 'logo' | 'background',
  ownerId: string,
  owner: 'tournaments' | 'teams' = 'tournaments'
): Promise<string> {
  const folder = `${owner}/${ownerId}`;
  const publicId = kind === 'logo' ? 'logo' : 'bg';
  if (CLOUDINARY_URL) return uploadImageToCloudinary(dataUrlOrBase64, folder, publicId);
  if (!isSupabaseStorageConfigured()) {
    // En desarrollo no hace falta Supabase: la imagen queda guardada en la misma columna.
    if (process.env.NODE_ENV !== 'production' && dataUrlOrBase64.startsWith('data:image/')) return dataUrlOrBase64;
    throw Boom.serverUnavailable('Configure CLOUDINARY_URL o Supabase Storage (SUPABASE_URL y SUPABASE_SERVICE_ROLE_KEY) para subir imágenes del torneo.');
  }
  const mime = /^data:([^;]+);base64,/.exec(dataUrlOrBase64)?.[1] ?? 'image/png';
  if (!ALLOWED_IMAGE_TYPES.includes(mime)) throw Boom.badRequest(`Tipo de archivo no permitido: ${mime}. Use JPEG, PNG, GIF o WebP.`);
  const buffer = Buffer.from(dataUrlOrBase64.replace(/^data:[^;]+;base64,/, ''), 'base64');
  // Nombre nuevo en cada subida para que el navegador no muestre la imagen anterior en caché.
  const ruta = `${folder}/${publicId}-${randomUUID()}${EXT_BY_MIME[mime] ?? '.png'}`;
  await subirASupabase(BUCKET_PUBLICO, true, ruta, buffer, mime);
  return `${supabase().base}/storage/v1/object/public/${BUCKET_PUBLICO}/${ruta}`;
}
