import { useState } from 'react'
import { ArrowRight } from 'lucide-react'
import { themes } from '@mandala/content'

const steps = [
  [
    'Hedefini ve süreni belirle',
    'Ana hedefini yaz ve kendine bir süre ver. Hareket, uyku veya okuma gibi alt hedefler seç. Eylemlerinin hepsi aynı dönemi paylaşır.',
    'setup',
  ],
  [
    'Bugün ne yapacağını bil',
    '“Daha çok okuyacağım” yerine her gün 20 sayfa okumayı planla. Kitabını kapattığında Bugün listesinden tek dokunuşla işaretle.',
    'daily',
  ],
  [
    'Ne kadar ilerlediğini gör',
    'Yaptığın her eylem hedefinin yüzdesini günceller. Son 7 veya 30 güne bakarak hangi günler ritmini koruduğunu gör.',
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
        <p>Bir alt hedef seç, sonra bir eyleme dokunarak tamamla. Denemelerin kaydedilmez.</p>
        <select
          aria-label="Örnek hedef"
          value={index}
          onChange={(e) => {
            choose(+e.target.value)
            select(0)
            toggle([])
          }}
        >
          {examples.map((x, i) => (
            <option value={i} key={x.name}>
              {x.name}
            </option>
          ))}
        </select>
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
            Hedeften <em>günlük plana.</em>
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
          rel="noopener"
          aria-label="Ekran görüntüsünü büyüt"
        >
          <img
            key={step}
            loading="lazy"
            src={'/screens/' + steps[step][2] + '.jpg'}
            alt={steps[step][0] + ' · Mandala uygulama ekranı'}
          />
        </a>
      </section>
    </div>
  )
}
export function Looks({ signup }: { signup: string }) {
  const [selected, pick] = useState(0)
  return (
    <section id="temalar" className="looks">
      <div className="public-width">
        <div className="kicker">Temalar</div>
        <h2>
          Senin panon, <em>senin tarzın.</em>
        </h2>
        <div className="look-options">
          {themes.map(({ name, id }, i) => (
            <button key={id} aria-label={name} aria-pressed={i === selected} onClick={() => pick(i)}>
              <i />
              {name}
            </button>
          ))}
          <a className="quiet-action" href={signup + '?tema=' + themes[selected].id}>
            Bu temayla başla <ArrowRight />
          </a>
        </div>
        <a
          className="look-image"
          href={'/screens/' + themes[selected].id + '.jpg'}
          target="_blank"
          rel="noopener"
          aria-label="Temayı büyüt"
        >
          <img
            fetchPriority="low"
            key={selected}
            alt={themes[selected].name + ' temasında genel bakış'}
            src={'/screens/' + themes[selected].id + '.jpg'}
          />
        </a>
      </div>
    </section>
  )
}
