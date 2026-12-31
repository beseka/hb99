import { useState } from 'react'
import { measure } from './lib/visits'
import { Select } from './Plan'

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
    const saved = { ...defaults, ...JSON.parse(localStorage.getItem(key) || '{}') } as typeof defaults
    if (!['3×3','9×9'].includes(saved.view)) saved.view = defaults.view
    return saved
  } catch {
    return defaults
  }
}
export function disableSystemTheme() {
  const current = preferences()
  if (!current.system) return false
  try {
    localStorage.setItem(key, JSON.stringify({ ...current, system: false }))
    return true
  } catch {
    return false
  }
}
export function Preferences({ apply, close }: { apply: () => void; close: () => void }) {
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
    <>
      <h3>Bu cihazdaki görünüm</h3>
      <p>Seçimlerin bu tarayıcıda hemen uygulanır.</p>
      <Select
        title="Açılış ekranı"
        value={value.home}
        change={(home) => change({ ...value, home })}
        options={['Genel bakış', 'Panom', 'Bugün', 'Analizler'].map((s) => ({ id: s, title: s }))}
      />
      <Select
        title="Varsayılan pano"
        value={value.view}
        change={(view) => change({ ...value, view })}
        options={['Otomatik', '3×3', '9×9'].map((s) => ({ id: s, title: s }))}
      />
      <div className="display-toggles">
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
      </div>
      {error && <p role="alert">Tercihler kaydedilemedi.</p>}
      {measure && <button type="button" onClick={()=>{
        close()
        window.dispatchEvent(new Event('mandala-analytics-edit'))
      }}>Analiz tercihi</button>}
    </>
  )
}
