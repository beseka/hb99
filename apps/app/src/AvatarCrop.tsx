import { useState, useEffect, useRef } from 'react'
export function AvatarCrop({
  file,
  apply,
  cancel,
}: {
  file: File
  apply: (file: File) => void
  cancel: () => void
}) {
  const ref = useRef<HTMLCanvasElement>(null)
  const [image, load] = useState<HTMLImageElement>()
  const [failed, fail] = useState(false)
  const [x, panX] = useState(50)
  const [y, panY] = useState(50)
  const [zoom, scale] = useState(1)
  useEffect(() => {
    const img = new Image(),
      url = URL.createObjectURL(file)
    img.onload = () => load(img)
    img.onerror = () => fail(true)
    img.src = url
    return () => {
      img.onload = null
      img.onerror = null
      URL.revokeObjectURL(url)
    }
  }, [file])
  useEffect(() => {
    const ctx = ref.current?.getContext('2d')
    if (!ctx || !image) return
    const w = image.naturalWidth,
      h = image.naturalHeight,
      side = Math.min(w, h) / zoom
    ctx.clearRect(0, 0, 512, 512)
    ctx.drawImage(image, ((w - side) * x) / 100, ((h - side) * y) / 100, side, side, 0, 0, 512, 512)
  }, [image, x, y, zoom])
  return (
    <div className="crop">
      <canvas width="512" height="512" aria-label="Profil fotoğrafı önizlemesi" ref={ref} />
      <label>
        Yakınlaştır
        <input
          type="range"
          min="1"
          max="4"
          step=".05"
          value={zoom}
          onChange={(e) => scale(+e.target.value)}
        />
      </label>
      <label>
        Yatay konum
        <input type="range" value={x} onChange={(e) => panX(+e.target.value)} />
      </label>
      <label>
        Dikey konum
        <input type="range" value={y} onChange={(e) => panY(+e.target.value)} />
      </label>
      {failed && <p role="alert">Görsel okunamadı. Başka bir dosya seç.</p>}
      <div className="flex">
        <button className="secondary" onClick={cancel}>
          Vazgeç
        </button>
        <button
          className="primary"
          disabled={!image || failed}
          onClick={() =>
            ref.current?.toBlob(
              (blob) => (blob ? apply(new File([blob], 'avatar.webp', { type: blob.type })) : fail(true)),
              'image/webp',
              0.9,
            )
          }
        >
          Kırpmayı uygula
        </button>
      </div>
    </div>
  )
}
