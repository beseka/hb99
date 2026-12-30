import { useMemo } from 'react'
import { ArrowUpRight, Plus } from 'lucide-react'
import { BoardView } from './BoardView'
import { actionRatio, boardRatio, completions, precise, shortDate, target, type Cell } from './model'
import { summary } from './Plan'
import { sampleBoard, templates } from './templates'
import { Drawer, Mini, Progress } from './ui'

type EntryProps = {
  today: string
  start: () => void
  inspect: () => void
}

export function FirstBoard({ today, start, inspect }: EntryProps) {
  const example = useMemo(() => sampleBoard(today), [today])
  return (
    <>
      <section className="panel first-board" aria-label="İlk panon">
        <button type="button" className="sample-card" onClick={inspect} aria-label="Örneği incele">
          <Mini board={example} />
          <span className="sample-summary">
            <span className="eyebrow">Örnek pano</span>
            <strong>{example.name}</strong>
            <span>8 alt hedef · 64 eylem</span>
            <span className="secondary">
              Örneği incele <ArrowUpRight />
            </span>
          </span>
        </button>
        <button type="button" className="create-board" onClick={start} aria-label="Pano oluştur ve başla">
          <span className="create-icon">
            <Plus aria-hidden="true" />
          </span>
          <strong>Pano oluştur ve başla</strong>
          <span>Sıfırdan başla veya bir şablon seç. Tek bir eylem yeterli.</span>
        </button>
      </section>
      <ol className="welcome-steps" aria-label="Pano oluşturma adımları">
        <li>
          <h2>Ana hedefini yaz</h2>
          <p>Neye ulaşmak istediğini ve kendine ne kadar süre vereceğini seç.</p>
        </li>
        <li>
          <h2>Alt hedeflere böl</h2>
          <p>Seni hedefine yaklaştıracak alanları belirle. Bir tanesiyle başlayabilirsin.</p>
        </li>
        <li>
          <h2>Eylemlerini planla</h2>
          <p>Ne sıklıkla adım atacağını seç. Her işaretlemede ilerlemeni gör.</p>
        </li>
      </ol>
    </>
  )
}

type SampleProps = {
  today: string
  sampleIndex: number
  onSelectSample: (index: number) => void
  focus?: number
  setFocus: (index?: number) => void
  full: boolean
  toggleFull: () => void
  home: () => void
  selected?: Cell
  open: (cell: Cell) => void
  close: () => void
  onUseTemplate: (index: number) => void
}

// Only the template index reaches setup. Example dates and logs stay in this view.
export function SamplePreview({
  today,
  sampleIndex,
  onSelectSample,
  selected,
  close,
  onUseTemplate,
  ...view
}: SampleProps) {
  const example = useMemo(() => sampleBoard(today, sampleIndex), [today, sampleIndex])
  const branch = selected?.b === undefined ? undefined : example.branches[selected.b]
  const action = selected?.a === undefined ? undefined : branch?.actions[selected.a]
  const ratio = action ? actionRatio(action, example) : boardRatio(example)
  return (
    <>
      {!view.full && (
        <div className="sample-tabs" role="tablist" aria-label="Örnek panolar">
          {templates.map((t, i) => (
            <button
              key={t.name}
              type="button"
              role="tab"
              aria-selected={i === sampleIndex}
              className={i === sampleIndex ? 'active' : undefined}
              onClick={() => onSelectSample(i)}
            >
              {t.name}
            </button>
          ))}
        </div>
      )}
      <BoardView
        board={example}
        editing={selected}
        onUseTemplate={() => onUseTemplate(sampleIndex)}
        {...view}
      />
      {selected && (
        <Drawer
          title={action ? 'Örnek eylem' : 'Örnek ana hedef'}
          close={close}
          footer={
            <button className="primary" onClick={() => onUseTemplate(sampleIndex)}>
              Şablonu kullan <ArrowUpRight />
            </button>
          }
        >
          <div>
            <span className="eyebrow">{branch?.name ?? 'Örnek pano'}</span>
            <h2>{action?.name ?? example.name}</h2>
            <p>
              {action ? summary(action, example) : shortDate(example.start) + ' – ' + shortDate(example.end)}
            </p>
          </div>
          <div>
            <div className="line">
              <span>
                {action
                  ? completions(action, example) + ' / ' + target(action, example) + ' tekrar'
                  : 'Genel ilerleme'}
              </span>
              <strong>{precise(ratio)}</strong>
            </div>
            <Progress ratio={ratio} />
          </div>
          <p className="explain">
            Şablonu seçtiğinde hedefleri ve eylemleri kendine göre düzenleyebilirsin. Örnek ilerleme kayıtları
            panona aktarılmaz.
          </p>
        </Drawer>
      )}
    </>
  )
}
