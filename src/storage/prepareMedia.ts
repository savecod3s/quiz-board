const MAX_SIDE = 1920
const MAX_IMAGE_BYTES = 20 * 1024 * 1024
const MAX_AUDIO_BYTES = 15 * 1024 * 1024

export type MediaProblem = 'imageType' | 'audioType' | 'imageSize' | 'audioSize'
export class MediaError extends Error {
  constructor(public readonly problem: MediaProblem) {
    super(problem)
  }
}

/** Checks that the browser can show the image, and shrinks photos that are larger than a screen. */
export async function prepareImage(file: File): Promise<Blob> {
  if (!file.type.startsWith('image/')) throw new MediaError('imageType')
  const url = URL.createObjectURL(file)
  try {
    const img = new Image()
    img.src = url
    await img.decode().catch(() => {
      throw new MediaError('imageType')
    })
    const scale = Math.min(1, MAX_SIDE / Math.max(img.naturalWidth, img.naturalHeight))
    const keep = file.type === 'image/gif' || file.type === 'image/svg+xml'
    if (keep || (scale === 1 && file.size < 1_500_000)) {
      if (file.size > MAX_IMAGE_BYTES) throw new MediaError('imageSize')
      return file
    }
    const canvas = document.createElement('canvas')
    canvas.width = Math.round(img.naturalWidth * scale)
    canvas.height = Math.round(img.naturalHeight * scale)
    canvas.getContext('2d')!.drawImage(img, 0, 0, canvas.width, canvas.height)
    // Browsers that cannot write WebP return a PNG here, which also keeps transparency.
    const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, 'image/webp', 0.86))
    return blob ?? file
  } finally {
    URL.revokeObjectURL(url)
  }
}

export async function prepareAudio(file: File): Promise<Blob> {
  if (!file.type.startsWith('audio/')) throw new MediaError('audioType')
  if (file.size > MAX_AUDIO_BYTES) throw new MediaError('audioSize')
  const url = URL.createObjectURL(file)
  try {
    await new Promise<void>((ok, fail) => {
      const audio = new Audio()
      audio.onloadedmetadata = () => ok()
      audio.onerror = () => fail(new MediaError('audioType'))
      audio.src = url
    })
    return file
  } finally {
    URL.revokeObjectURL(url)
  }
}
