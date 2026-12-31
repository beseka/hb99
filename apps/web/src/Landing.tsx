import { Select } from '@mandala/ui/select'
import { useRef, useState } from 'react'
import { ArrowRight } from 'lucide-react'
import { themes } from '@mandala/content'

const steps = [
  [
    'Hedefini ve süreni belirle',
    'Ana hedefini panonun merkezine yaz, bitiş tarihini seç. Çevresine en fazla sekiz alt hedef ekle.',
    'setup',
  ],
  [
    'Bugün ne yapacağını bil',
    'Her adımı ne sıklıkla atacağını seç. O günün listesini aç, yaptıklarını tek dokunuşla işaretle.',
    'daily',
  ],
  [
    'Ne kadar ilerlediğini gör',
    'Haftalık ilerlemeni incele. Gelecek hafta hangi alt hedefe daha çok zaman ayıracağına karar ver.',
    'progress',
  ],
]

export function Sample({
  examples,
  signup,
}: {
  examples: { name: string; rows: readonly string[] }[]
  signup: string
}) {
  const [index, choose] = useState(0)
  const example = examples[index]
  const [completed, toggle] = useState<string[]>([])
  const branches = example.rows.map((row) => row.split('|'))
  const [selected, select] = useState(0)
  const [branch, ...actions] = branches[selected]
  return (
    <section className="sample public-width" id="ornek" aria-labelledby="sample-title">
      <div className="sample-copy">
        <div className="kicker">Örnek pano</div>
        <h2 id="sample-title">
          Hedeften <em>eyleme.</em>
        </h2>
        <p>Bir alt hedef seç ve ilk eylemini işaretle.</p>
        <Select
          compact
          title="Örnek hedef"
          value={String(index)}
          options={examples.map((item, i) => ({ id: String(i), title: item.name }))}
          change={(id) => {
            if (+id === index) return
            choose(+id)
            select(0)
            toggle([])
          }}
        />
        <p role="status">{completed.length} / 64 eylem tamamlandı</p>
        <a className="quiet-action" href={signup + '?ornek=' + (index + 1)}>
          Şablonu kullan <ArrowRight />
        </a>
      </div>
      <div className="sample-pair">
        <div className="sample-grid" role="group" aria-label="Alt hedef seç">
          <strong>{example.name}</strong>
          {branches.map(([name], i) => (
            <button key={name} aria-pressed={selected === i} onClick={() => select(i)}>
              {name}
            </button>
          ))}
        </div>
        <ArrowRight aria-hidden="true" />
        <div aria-live="polite" aria-atomic="true">
          <div className="sample-grid sample-actions" key={branch}>
            <strong>{branch}</strong>
            {actions.map((action) => (
              <button
                key={action}
                aria-pressed={completed.includes(branch + action)}
                onClick={() =>
                  toggle((prev) =>
                    prev.includes(branch + action)
                      ? prev.filter((k) => k !== branch + action)
                      : [...prev, branch + action],
                  )
                }
              >
                <span>
                  {completed.includes(branch + action) ? '✓ ' : ''}
                  {action}
                </span>
              </button>
            ))}
          </div>
        </div>
      </div>
    </section>
  )
}

export function Walk({ signup }: { signup: string }) {
  const [step, show] = useState(0)
  return (
    <div className="public-width">
      <section className="walk" id="nasil">
        <div className="walk-copy">
          <div className="kicker">Nasıl çalışır?</div>
          <h2>
            Üç adımda <em>kendi planın.</em>
          </h2>
          {steps.map(([title, desc], i) => (
            <button key={i} aria-expanded={step === i} onClick={() => show(i)}>
              <span>0{i + 1}</span>
              <div>
                <h3>{title}</h3>
                {step === i && <p>{desc}</p>}
              </div>
            </button>
          ))}
          <a className="quiet-action" href={signup}>
            Panonu oluştur <ArrowRight />
          </a>
        </div>
        <a
          className="capture"
          href={'/screens/' + steps[step][2] + '.jpg'}
          target="_blank"
          rel="noopener noreferrer"
          aria-label="Ekran görüntüsünü büyüt"
        >
          <img
            key={step}
            loading="lazy"
            src={'/screens/' + steps[step][2] + '.jpg'}
            alt={steps[step][0] + ' · Mandala Up uygulama ekranı'}
          />
        </a>
      </section>
    </div>
  )
}

export function Looks({ signup }: { signup: string }) {
  const [selected, pick] = useState(0)
  const touch = useRef<{ x: number; y: number } | null>(null)
  const shift = (from: number, direction: number) => (from + direction + themes.length) % themes.length
  return (
    <section id="temalar" className="looks" aria-labelledby="looks-title">
      <div className="kicker">Temalar</div>
      <h2 id="looks-title">
        Senin panon, <em>senin tarzın.</em>
      </h2>
      <div
        className="look-fan"
        onTouchStart={({ touches }) => {
          touch.current = touches.length === 1 ? { x: touches[0].clientX, y: touches[0].clientY } : null
        }}
        onTouchEnd={({ changedTouches }) => {
          if (!touch.current) return
          const dx = changedTouches[0].clientX - touch.current.x
          const dy = changedTouches[0].clientY - touch.current.y
          touch.current = null
          if (Math.abs(dx) > Math.max(40, Math.abs(dy) * 1.5)) pick(shift(selected, dx < 0 ? 1 : -1))
        }}
      >
        {themes.map(({ name, id }, i) => {
          const active = selected === i
          const url = '/screens/' + id + '.jpg'
          // Keep the other screens in order as the chosen one comes to the front.
          const place = active ? 'front' : i < selected ? i : i - 1
          return (
            <div className={active ? 'look-card look-image' : 'look-card'} data-place={place} key={id}>
              <img
                loading="lazy"
                fetchPriority="low"
                src={url}
                alt={active ? name + ' temasında genel bakış' : ''}
              />
              {active ? (
                <a href={url} target="_blank" rel="noopener noreferrer" aria-label={name + ' temasını büyüt'} />
              ) : (
                <button tabIndex={-1} aria-label={name + ' temasını öne getir'} onClick={() => pick(i)} />
              )}
            </div>
          )
        })}
      </div>
      <div className="look-options" role="group" aria-label="Tema seç">
        {themes.map(({ name, id }, i) => (
          <button
            key={id}
            aria-pressed={i === selected}
            onClick={() => pick(i)}
            onKeyDown={(event) => {
              if (!['ArrowLeft', 'ArrowRight'].includes(event.key)) return
              event.preventDefault()
              const index = shift(i, event.key === 'ArrowLeft' ? -1 : 1)
              pick(index)
              event.currentTarget.parentElement?.querySelectorAll('button')[index]?.focus()
            }}
          >
            <i aria-hidden="true" />
            {name}
          </button>
        ))}
      </div>
      <a className="quiet-action" href={signup + '?tema=' + themes[selected].id}>
        Bu temayla başla <ArrowRight />
      </a>
    </section>
  )
}
