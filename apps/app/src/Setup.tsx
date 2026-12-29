import { useState, useRef } from 'react'
import { ArrowRight, ArrowLeft, Check, Plus, X, Download } from 'lucide-react'
import { blank, cells, slots, label, validPlan, tasks, emptyAction, type Board, type Action } from './model'
import { templates, fromTemplate } from './templates'
import { Plan, Select, summary } from './Plan'

export function download(value: string) {
  const link = document.createElement('a')
  link.href = URL.createObjectURL(new Blob([value], { type: 'application/json' }))
  link.download = 'mandala-yedek.json'
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 2000)
}
const steps = ['Ana hedef', 'Alt hedefler', 'Eylem planı', 'Son kontrol']
const intro = [
  [
    'Neyi başarmak istiyorsun?',
    'Panonun merkezine ölçülebilir bir hedef yaz. İstersen hazır bir şablondan başlayabilirsin.',
  ],
  [
    'Hedefini parçalara ayır',
    'Ana hedefine ulaşmanı sağlayacak en fazla 8 alan yaz. Bir tanesiyle başlaman yeterli.',
  ],
  [
    'İlk adımını planla',
    'Bir alt hedef seç ve ölçülebilir bir eylem yaz. Her alt hedefe 8 eylem bağlayabilirsin.',
  ],
  [
    'Panon hazır',
    'Yalnızca eylemleri işaretleyeceksin. Alt hedeflerin ve ana hedefin bu kayıtlara göre ilerleyecek.',
  ],
]
export default function Setup({
  current,
  today,
  monday,
  close,
  create,
}: {
  current: Board | null
  today: string
  monday: boolean
  close: () => void
  create: (board: Board) => void
}) {
  const [step, move] = useState(0)
  const [template, choose] = useState(-1)
  const [draft, set] = useState(() => blank('', today))
  const [b, branch] = useState(0)
  const [a, slot] = useState(0)
  const [confirmed, consent] = useState(false)
  const refs = useRef<(HTMLInputElement | null)[]>([])
  const named = slots.filter((i) => label(draft.branches[i]))
  const all = tasks([draft])
  const group = draft.branches[b]
  const action = group.actions[a]
  const invalid =
    step === 0
      ? !label(draft)
      : step === 1
        ? !named.length
        : step === 2
          ? !all.some((t) => named.includes(t.b)) ||
            all.some((t) => named.includes(t.b) && !validPlan(t.action))
          : !!current && !confirmed
  function jump(n: number) {
    if (n === 2 && !named.includes(b)) {
      branch(named[0])
      slot(0)
    }
    move(n)
    window.scrollTo(0, 0)
  }
  function pick(i: number) {
    if (template === i) return
    choose(i)
    set(i < 0 ? blank('', today) : fromTemplate(i, today))
    branch(0)
    slot(0)
  }
  function update(item: Action) {
    group.actions[a] = item
    set({ ...draft })
  }
  function next() {
    if (invalid) return
    if (step < 3) {
      jump(step + 1)
      return
    }
    const board = structuredClone(draft)
    board.name = label(board)
    board.branches.forEach((s, i) => {
      if (!label(s)) {
        board.branches[i] = blank('', today).branches[i]
        return
      }
      s.name = label(s)
      s.actions = s.actions.map((t) => (label(t) ? { ...t, name: label(t) } : emptyAction(today)))
    })
    create(board)
  }
  const visible = all.filter((t) => named.includes(t.b))
  const empty = group.actions.findIndex((x) => !label(x))
  return (
    <section className="setup">
      <div className="line">
        <span className="eyebrow">Pano kurulumu · {step + 1} / 4</span>
        <button className="icon" onClick={close} aria-label="Kurulumu kapat">
          <X />
        </button>
      </div>
      <div className="steps">
        {steps.map((s, i) => (
          <button
            aria-current={step === i ? 'step' : undefined}
            disabled={i >= step}
            key={s}
            onClick={() => jump(i)}
          >
            {i < step && <Check />}
            {s}
          </button>
        ))}
      </div>
      <div className="panel wizard">
        <div className="example">
          <div className="preview-grid">
            {cells.map((i) => {
              const center = i < 0
              const text =
                step === 2
                  ? center
                    ? group.name
                    : group.actions[i].name
                  : center
                    ? draft.name
                    : draft.branches[i].name
              return (
                <div
                  className={center ? 'center' : step === 2 && i === a ? 'current' : ''}
                  data-filled={!!text}
                  key={i}
                >
                  {text || (center ? 'Ana hedef' : step === 2 ? '' : step === 1 ? i + 1 : '')}
                </div>
              )
            })}
          </div>
          <p>
            {
              [
                'Merkezde ana hedefin, çevresinde onu destekleyen sekiz alan bulunur.',
                'Her alt hedef, 9 × 9 panoda kendi bloğunun merkezine de yerleşir.',
                'Her kare bir eylem. Eylemler tamamlandıkça ortadaki alt hedef ilerler.',
                'Boş kareler ilerlemeni düşürmez. Panonu daha sonra da düzenleyebilirsin.',
              ][step]
            }
          </p>
        </div>
        <div className="step" key={step}>
          <h1>{intro[step][0]}</h1>
          <p>{intro[step][1]}</p>
          {step === 0 && (
            <>
              <div className="picks">
                {[-1, 0, 1, 2].map((i) => (
                  <button key={i} aria-pressed={template === i} onClick={() => pick(i)}>
                    {i < 0 ? 'Sıfırdan başla' : templates[i].name}
                    {template === i && <Check />}
                  </button>
                ))}
              </div>
              <label>
                Ana hedefin
                <input
                  autoFocus
                  placeholder="Örn. İlk yarı maratonumu koşmak"
                  maxLength={60}
                  value={draft.name}
                  onChange={(e) => set({ ...draft, name: e.target.value })}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') next()
                  }}
                />
              </label>
              {template >= 0 && (
                <p>Bu şablon 8 alt hedef ve 64 düzenlenebilir eylemle başlar. Örnek ilerleme aktarılmaz.</p>
              )}
            </>
          )}
          {step === 1 && (
            <>
              <div className="subinputs">
                {draft.branches.map((s, i) => (
                  <label key={i}>
                    {i + 1}
                    <input
                      autoFocus={i === 0}
                      ref={(el) => {
                        refs.current[i] = el
                      }}
                      maxLength={60}
                      aria-label={'Alt hedef ' + (i + 1)}
                      placeholder={
                        i < 3 ? ['Örn. Dayanıklılık', 'Örn. Beslenme', 'Örn. Uyku'][i] : 'Alt hedef'
                      }
                      value={s.name}
                      onChange={(e) => {
                        s.name = e.target.value
                        set({ ...draft })
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') refs.current[i + 1]?.focus()
                      }}
                    />
                  </label>
                ))}
              </div>
              <p>
                {named.length} / 8 alan dolu.{' '}
                {template < 0
                  ? 'Enter ile sonraki alana geçebilirsin.'
                  : 'Adını sildiğin alanlar eylemleriyle birlikte dışarıda kalır.'}
              </p>
            </>
          )}
          {step === 2 && (
            <>
              <Select
                title="Alt hedef"
                value={String(b)}
                change={(v) => {
                  branch(+v)
                  slot(0)
                }}
                options={named.map((i) => ({ id: String(i), title: draft.branches[i].name }))}
              />
              <div className="slot-line">
                {slots.map(
                  (i) =>
                    (label(group.actions[i]) || i === a) && (
                      <button
                        key={i}
                        aria-label={'Eylem ' + (i + 1)}
                        aria-pressed={a === i}
                        onClick={() => slot(i)}
                      >
                        {i + 1}
                      </button>
                    ),
                )}
                {empty !== -1 && label(action) && (
                  <button className="text" onClick={() => slot(empty)}>
                    <Plus /> Eylem ekle
                  </button>
                )}
              </div>
              <label>
                Eylem adı
                <input
                  maxLength={60}
                  placeholder="Örn. 20 dakika koş"
                  value={action.name}
                  onChange={(e) => update({ ...action, name: e.target.value })}
                />
              </label>
              <Plan key={b + '-' + a} action={action} today={today} monday={monday} change={update} />
              {visible.some((t) => !validPlan(t.action)) && (
                <p className="danger">
                  Süreyi ve tarihi kontrol et. Geçersiz eylem •{' '}
                  {visible.find((t) => !validPlan(t.action))?.action.name}
                </p>
              )}
            </>
          )}
          {step === 3 && (
            <>
              <div className="review">
                <h3>{draft.name}</h3>
                <p>
                  {named.length} alt hedef · {visible.length} eylem
                </p>
                {visible.slice(0, 3).map((t) => (
                  <div key={t.b + '-' + t.a}>
                    <b>{t.action.name}</b>
                    <p>{summary(t.action)}</p>
                  </div>
                ))}
                {visible.length > 3 && <p>ve {visible.length - 3} eylem daha</p>}
              </div>
              {current && (
                <div className="replacing">
                  <p>
                    Ücretsiz planda tek pano var. Devam edersen “{current.name}”{' '}
                    {current.sample ? 'örnek panosu' : 'panosu'} ve geçmişi değiştirilecek.
                  </p>
                  <button className="text" onClick={() => download(JSON.stringify(current))}>
                    <Download />
                    Mevcut panoyu indir
                  </button>
                  <label className="toggle">
                    <input type="checkbox" checked={confirmed} onChange={() => consent(!confirmed)} />
                    Mevcut panomun değiştirilmesini onaylıyorum.
                  </label>
                </div>
              )}
            </>
          )}
          <div className="line step-actions">
            <button className="text" onClick={() => (step ? jump(step - 1) : close())}>
              <ArrowLeft />
              {step ? 'Geri' : 'Vazgeç'}
            </button>
            <button className="primary" onClick={next} disabled={invalid}>
              {step === 3 ? 'Panoyu oluştur' : 'Devam et'}
              <ArrowRight />
            </button>
          </div>
        </div>
      </div>
    </section>
  )
}
