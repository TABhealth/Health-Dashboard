import type { SupabaseClient } from '@supabase/supabase-js'
import type { Database } from '../../lib/database.types'

export const perspectives = { front: 'Vorne', side: 'Seitlich', back: 'Hinten' } as const
export type Perspective = keyof typeof perspectives
export const photoBucket = 'body-progress-photos'
export const validMonth = (value: string) => /^[1-9]\d{3}-(0[1-9]|1[0-2])$/.test(value)
export const photoTargetBytes = 300_000

async function decodeImage(file: File): Promise<HTMLImageElement> {
  const url = URL.createObjectURL(file)
  try {
    const image = new Image()
    image.src = url
    await image.decode()
    return image
  } finally {
    URL.revokeObjectURL(url)
  }
}

export async function compressProgressPhoto(file: File): Promise<Blob> {
  // SVG images are intentionally excluded. Native HEIC decoding depends on the device.
  if (
    !/\.(jpe?g|png|webp|heic|heif|avif)$/i.test(file.name) ||
    file.type === 'image/svg+xml' ||
    file.size === 0 ||
    file.size > 20_000_000
  )
    throw Error('Bitte ein unterstütztes Foto bis 20 MB auswählen.')
  let bitmap: ImageBitmap | undefined
  const image = await (
    typeof createImageBitmap === 'function'
      ? createImageBitmap(file, { imageOrientation: 'from-image' })
          .then((value) => {
            bitmap = value
            return value
          })
          .catch(() => decodeImage(file))
      : decodeImage(file)
  ).catch(() => {
    throw Error(
      'Das Foto kann auf diesem Gerät nicht gelesen werden. Bitte als JPEG oder PNG auswählen.',
    )
  })
  const canvas = document.createElement('canvas')
  try {
    const width = image instanceof HTMLImageElement ? image.naturalWidth : image.width
    const height = image instanceof HTMLImageElement ? image.naturalHeight : image.height
    if (!width || !height || width * height > 64_000_000)
      throw Error('Die Bildauflösung ist zu groß.')
    const ctx = canvas.getContext('2d', { alpha: false })
    if (!ctx) throw Error('Bildverarbeitung ist nicht verfügbar.')
    let scale = Math.min(1, 1600 / Math.max(width, height))
    for (let attempt = 0; attempt < 5; attempt++) {
      canvas.width = Math.max(1, Math.floor(width * scale))
      canvas.height = Math.max(1, Math.floor(height * scale))
      ctx.fillStyle = '#fff'
      ctx.fillRect(0, 0, canvas.width, canvas.height)
      ctx.drawImage(image, 0, 0, canvas.width, canvas.height)
      for (const quality of [0.86, 0.74, 0.62, 0.5]) {
        const blob = await new Promise<Blob | null>((resolve) =>
          canvas.toBlob(resolve, 'image/jpeg', quality),
        )
        // A new JPEG is encoded from pixels, without the original EXIF or filename.
        if (blob?.type === 'image/jpeg' && blob.size <= photoTargetBytes) return blob
      }
      scale *= 0.78
    }
    throw Error('Das Foto konnte nicht ausreichend komprimiert werden.')
  } finally {
    bitmap?.close()
    canvas.width = 0
    canvas.height = 0
  }
}

export function createPhotoService(client: SupabaseClient<Database>, owner: string) {
  const storage = client.storage.from(photoBucket)
  async function checkSession() {
    const { data } = await client.auth.getSession()
    if (data.session?.user.id !== owner) throw Error('Sitzung abgelaufen.')
  }
  function path(month: string, side: Perspective) {
    if (!validMonth(month) || !Object.hasOwn(perspectives, side))
      throw Error('Ungültiger Fotoplatz.')
    return `${owner}/${month}/${side}.jpg`
  }
  return {
    async months() {
      const months: string[] = []
      for (let offset = 0; ; offset += 100) {
        await checkSession()
        const { data, error } = await storage.list(owner, {
          limit: 100,
          offset,
          sortBy: { column: 'name', order: 'desc' },
        })
        if (error) throw error
        months.push(
          ...data
            .filter((item) => item.id === null && validMonth(item.name))
            .map((item) => item.name),
        )
        if (data.length < 100) return months
      }
    },
    async slots(month: string) {
      if (!validMonth(month)) throw Error('Ungültiger Fotomonat.')
      await checkSession()
      const { data, error } = await storage.list(`${owner}/${month}`, { limit: 10 })
      if (error) throw error
      return (Object.keys(perspectives) as Perspective[]).filter((side) =>
        data.some((item) => item.name === side + '.jpg'),
      )
    },
    async download(month: string, side: Perspective) {
      await checkSession()
      const { data, error } = await storage.download(path(month, side), {}, { cache: 'no-store' })
      if (error) throw error
      await checkSession()
      return data
    },
    async upload(month: string, side: Perspective, file: File) {
      const blob = await compressProgressPhoto(file)
      await checkSession()
      const { error } = await storage.upload(path(month, side), blob, {
        contentType: 'image/jpeg',
        cacheControl: '0',
        upsert: false,
      })
      if (error)
        throw Error(
          'Upload fehlgeschlagen. Prüfe die Verbindung und ob dieser Platz bereits belegt ist.',
        )
    },
    async remove(month: string, side: Perspective) {
      await checkSession()
      const key = path(month, side)
      const { data, error } = await storage.remove([key])
      if (error || !data.some((obj) => obj.name === key))
        throw Error('Die Löschung wurde nicht bestätigt. Bitte aktualisieren.')
    },
  }
}
