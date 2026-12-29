import { useEffect, useState } from 'react'
import { getMedia } from '../storage/db'

export interface MediaFile {
  url: string
  name: string
}

/** undefined while loading, null when the file is missing. */
export function useMedia(id: string | undefined): MediaFile | null | undefined {
  const [loaded, setLoaded] = useState<{ id: string; file: MediaFile | null }>()
  useEffect(() => {
    if (!id) return
    let url: string | undefined
    let cancelled = false
    getMedia(id)
      .catch(() => undefined)
      .then((media) => {
        if (cancelled) return
        if (media) url = URL.createObjectURL(new Blob([media.data], { type: media.type }))
        setLoaded({ id, file: media && url ? { url, name: media.name } : null })
      })
    return () => {
      cancelled = true
      if (url) URL.revokeObjectURL(url)
    }
  }, [id])
  return id && loaded?.id === id ? loaded.file : undefined
}
