import { useState } from 'react'
const defaults = {
  view: 'Otomatik',
  home: 'Genel bakış',
  large: false,
  compact: false,
  cover: true,
  system: false,
}
const key = 'mandala-display-v1'
export function preferences() {
  try {
    return { ...defaults, ...JSON.parse(localStorage.getItem(key) || '{}') } as typeof defaults
  } catch {
    return defaults
  }
}
export function Preferences({ apply }: { apply: () => void }) {
  const [value, set] = useState(preferences)
  const [error, warn] = useState(false)
  function change(next: typeof defaults) {
    set(next)
    try {
      localStorage.setItem(key, JSON.stringify(next))
      apply()
      warn(false)
    } catch {
      warn(true)
    }
  }
  return (
    <details className="display-options">
      <summary>Bu cihazdaki görünüm</summary>
      <p>Seçimlerin bu tarayıcıda hemen uygulanır.</p>
      <label>
        Açılış ekranı
        <select value={value.home} onChange={(e) => change({ ...value, home: e.target.value })}>
          {['Genel bakış', 'Panom', 'Bugün', 'Analizler'].map((s) => (
            <option key={s}>{s}</option>
          ))}
        </select>
      </label>
      <label>
        Varsayılan pano
        <select value={value.view} onChange={(e) => change({ ...value, view: e.target.value })}>
          {['Otomatik', '3×3', '9×9', 'Liste'].map((s) => (
            <option key={s}>{s}</option>
          ))}
        </select>
      </label>
      {(['large', 'compact', 'cover', 'system'] as const).map((field, i) => (
        <label className="toggle" key={field}>
          <input
            type="checkbox"
            checked={value[field]}
            onChange={() => change({ ...value, [field]: !value[field] })}
          />
          {['Büyük yazı', 'Sıkı satır aralığı', 'Karşılama görseli', 'Sistem temasını takip et'][i]}
        </label>
      ))}
      {error && <p role="alert">Tercihler kaydedilemedi.</p>}
    </details>
  )
}
