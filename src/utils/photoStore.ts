import { del, get, keys, set } from 'idb-keyval'
import { LIMITS } from '../constants/limits'
import { markPhotosDeleted } from './syncMeta'

const JPEG_QUALITY = 0.8
const photoUrls = new Map<string, string>()
const photoUrlGenerations = new Map<string, number>()

export async function resizeImage(file: File): Promise<Blob> {
  const image = await createImageBitmap(file)
  try {
    const width = Math.min(image.width, LIMITS.photoWidthPixels)
    const height = Math.max(1, Math.round(image.height * (width / image.width)))
    const canvas = document.createElement('canvas')
    canvas.width = width
    canvas.height = height

    const context = canvas.getContext('2d')
    if (!context) throw new Error('Could not create a canvas rendering context.')

    context.fillStyle = '#fff'
    context.fillRect(0, 0, width, height)
    context.drawImage(image, 0, 0, width, height)

    return await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(
        (blob) => {
          if (blob) resolve(blob)
          else reject(new Error('Could not encode the resized photo.'))
        },
        'image/jpeg',
        JPEG_QUALITY,
      )
    })
  } finally {
    image.close()
  }
}

export async function savePhoto(file: File | Blob): Promise<string> {
  const photoId = crypto.randomUUID()
  const resizedImage = file instanceof File ? await resizeImage(file) : file
  await set(photoId, resizedImage)
  return photoId
}

export async function getPhotoUrl(
  photoId: string,
): Promise<string | undefined> {
  const cachedUrl = photoUrls.get(photoId)
  if (cachedUrl) return cachedUrl

  const generation = photoUrlGenerations.get(photoId) ?? 0
  const photo = await get<Blob>(photoId)
  if (!photo) return undefined

  if ((photoUrlGenerations.get(photoId) ?? 0) !== generation) {
    return undefined
  }
  const loadedUrl = photoUrls.get(photoId)
  if (loadedUrl) return loadedUrl

  const url = URL.createObjectURL(photo)
  if ((photoUrlGenerations.get(photoId) ?? 0) !== generation) {
    URL.revokeObjectURL(url)
    return undefined
  }
  photoUrls.set(photoId, url)
  return url
}

export async function deletePhotos(photoIds: string[]): Promise<void> {
  // 계정에 올라간 사진도 다음 동기화 때 같이 지워요.
  markPhotosDeleted(photoIds)
  await Promise.all(
    photoIds.map(async (photoId) => {
      await del(photoId)
    }),
  )
  revokePhotoUrls(photoIds)
}

export function revokePhotoUrls(photoIds: string[]): void {
  for (const photoId of photoIds) {
    photoUrlGenerations.set(
      photoId,
      (photoUrlGenerations.get(photoId) ?? 0) + 1,
    )
    const url = photoUrls.get(photoId)
    if (!url) continue
    URL.revokeObjectURL(url)
    photoUrls.delete(photoId)
  }
}

export async function cleanupOrphanPhotos(
  referencedPhotoIds: string[],
): Promise<number> {
  const referenced = new Set(referencedPhotoIds)
  const photoIds = (await keys()).filter(
    (key): key is string => typeof key === 'string',
  )
  const orphanPhotoIds = photoIds.filter((photoId) => !referenced.has(photoId))
  await deletePhotos(orphanPhotoIds)
  return orphanPhotoIds.length
}

export async function getPhotoBlob(photoId: string): Promise<Blob | undefined> {
  return get<Blob>(photoId)
}

export async function putPhotoBlob(photoId: string, blob: Blob): Promise<void> {
  await set(photoId, blob)
}

export async function hasPhoto(photoId: string): Promise<boolean> {
  return (await get<Blob>(photoId)) !== undefined
}
