import { del, get, set } from 'idb-keyval'
import { LIMITS } from '../constants/limits'

const JPEG_QUALITY = 0.8
const photoUrls = new Map<string, string>()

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

export async function savePhoto(file: File): Promise<string> {
  const photoId = crypto.randomUUID()
  const resizedImage = await resizeImage(file)
  await set(photoId, resizedImage)
  return photoId
}

export async function getPhotoUrl(
  photoId: string,
): Promise<string | undefined> {
  const cachedUrl = photoUrls.get(photoId)
  if (cachedUrl) return cachedUrl

  const photo = await get<Blob>(photoId)
  if (!photo) return undefined

  const url = URL.createObjectURL(photo)
  photoUrls.set(photoId, url)
  return url
}

export async function deletePhotos(photoIds: string[]): Promise<void> {
  await Promise.all(
    photoIds.map(async (photoId) => {
      await del(photoId)
      const url = photoUrls.get(photoId)
      if (url) {
        URL.revokeObjectURL(url)
        photoUrls.delete(photoId)
      }
    }),
  )
}
