import { useEffect, useState } from 'react'
import { getPhotoUrl, revokePhotoUrls } from '../utils/photoStore'

export type PhotoUrlMap = Record<string, string | null | undefined>

export function usePhotoUrls(photoIds: string[]): PhotoUrlMap {
  const [urls, setUrls] = useState<PhotoUrlMap>({})
  const photoIdsKey = photoIds.join('|')

  useEffect(() => {
    let active = true
    const ids = photoIdsKey ? photoIdsKey.split('|') : []

    for (const photoId of ids) {
      getPhotoUrl(photoId)
        .then((url) => {
          if (!active) return
          setUrls((current) => ({ ...current, [photoId]: url ?? null }))
        })
        .catch((error: unknown) => {
          console.error(`Failed to load Matchday photo ${photoId}.`, error)
          if (active) {
            setUrls((current) => ({ ...current, [photoId]: null }))
          }
        })
    }

    return () => {
      active = false
      revokePhotoUrls(ids)
    }
  }, [photoIdsKey])

  return urls
}
