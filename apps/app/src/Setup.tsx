import { Mini } from './ui'
import { Confirmation } from './Confirmation'
import { useState, useRef, useEffect } from 'react'
import { ArrowRight, ArrowLeft, Check, Plus, X, Trash2 } from 'lucide-react'
import {
  blank,
  cells,
  slots,
  label,
  validPlan,
  validPeriod,
  shortDate,
  tasks,
  emptyAction,
  type Board,
  type Action,
} from './model'
import { templates, fromTemplate } from './templates'
import { Plan, Select, summary, GoalPeriod } from './Plan'

// Keep the original step numbers so existing drafts can resume.
const steps = ['', 'Şablon', 'Ana hedef', 'Alt hedefler', 'Eylem planı', 'Son kontrol']
const intro = [
  [],
  ['Nasıl başlamak istersin?', 'Boş bir pano seç veya hazır bir şablonu kendi hedeflerine göre düzenle.'],
  ['Neyi başarmak istiyorsun?', 'Ölçülebilir bir hedef yaz ve ona ne kadar zaman ayıracağını belirle.'],
  [
    'Hedefini parçalara ayır',
    'Ana hedefine ulaşmanı sağlayacak en fazla 8 alt hedef yaz. Bir tanesiyle başlaman yeterli.',
  ],
  [
    'İlk adımını planla',
    'Bir alt hedef seç. Eylem eklemek veya düzenlemek için çevresindeki karelere dokun.',
  ],
  [
    'Panon hazır',
    'Yalnızca eylemleri işaretleyeceksin. Alt hedeflerin ve ana hedefin bu kayıtlara göre ilerleyecek.',
  ],
]
export function discardDraft(key: string) {
  try {
    localStorage.removeItem(key)
  } catch {
    /* Storage unavailable */
  }
}
type Saved = {
  draft: Board
  step: number
  template: number
  b: number
  a: number
  reached?: number
  variants?: Record<number, Board>
}
export function isDraft(value: unknown): value is Board {
  const board = value as Board | null
  return (
    !!board &&
    typeof board.name === 'string' &&
    typeof board.id === 'string' &&
    typeof board.start === 'string' &&
    typeof board.end === 'string' &&
    Array.isArray(board.branches) &&
    board.branches.length === 8 &&
    board.branches.every(
      (branch) =>
        typeof branch?.name === 'string' &&
        Array.isArray(branch.actions) &&
        branch.actions.length === 8 &&
        branch.actions.every(
          (action) =>
            typeof action?.name === 'string' && Array.isArray(action.logs) && Array.isArray(action.weekdays),
        ),
    )
  )
}

export function readDraft(key: string): Saved | null {
  try {
    const data = JSON.parse(localStorage.getItem(key) || 'null') as Saved | null
    if (
      data &&
      isDraft(data.draft) &&
      Number.isInteger(data.step) &&
      Number.isInteger(data.template) &&
      data.template >= -1 &&
      data.template < templates.length &&
      slots.includes(data.b) &&
      slots.includes(data.a) &&
      (data.step === 0 || steps[data.step])
    )
      return { ...data, step: Math.max(1, data.step) }
  } catch {
    /* A damaged draft must not block setup */
  }
  return null
}

export default function Setup({
  draftKey,
  current,
  guest,
  saving,
  initialDraft,
  initialTemplate,
  today,
  monday,
  onDiscardDraft,
  close,
  create,
}: {
  draftKey: string
  current: Board | null
  guest: boolean
  saving: boolean
  initialDraft: Board | null
  initialTemplate: number
  today: string
  monday: boolean
  onDiscardDraft?: () => void
  close: () => void
  create: (board: Board) => void
}) {
  const [saved, offer] = useState(() => {
    if (initialDraft) return null
    return readDraft(draftKey)
  })
  const [discarding, setDiscarding] = useState(false)
  const [dirty, mark] = useState(!!initialDraft)
  const [storageFailure, warn] = useState(false)
  const [step, move] = useState(initialDraft ? 5 : initialTemplate >= 0 ? 2 : 1)
  const [reached, reach] = useState(step)
  const [template, choose] = useState(initialTemplate)
  const [draft, set] = useState(() =>
    initialDraft
      ? structuredClone(initialDraft)
      : initialTemplate >= 0
        ? fromTemplate(initialTemplate, today, monday)
        : blank('', today, monday),
  )
  const [b, branch] = useState(0)
  const [a, slot] = useState(0)
  const variants = useRef<Record<number, Board>>({})
  const actionInput = useRef<HTMLInputElement>(null)
  const [confirmed, consent] = useState(false)
  useEffect(() => {
    if (!dirty || saved) return
    try {
      localStorage.setItem(
        draftKey,
        JSON.stringify({ draft, step, reached, template, b, a, variants: variants.current }),
      )
      warn(false)
    } catch {
      warn(true)
    }
  }, [dirty, saved, draftKey, draft, step, reached, template, b, a])
  const refs = useRef<(HTMLInputElement | null)[]>([])
  const named = slots.filter((i) => label(draft.branches[i]))
  const all = tasks([draft])
  const group = draft.branches[b] ?? draft.branches[0]
  const action = group.actions[a] ?? group.actions[0]
  const visible = all.filter((t) => named.includes(t.b))
  const badPlan = visible.find((t) => !validPlan(t.action, draft))
  const goalReady = !!label(draft) && validPeriod(draft)
  const planReady = goalReady && named.length > 0 && visible.length > 0 && !badPlan
  const reason =
    step === 2 && !label(draft)
      ? 'Devam etmek için ana hedefini yaz.'
      : step === 2 && !validPeriod(draft)
        ? 'Hedef tarihlerini kontrol et.'
        : step === 3 && !named.length
          ? 'En az bir alt hedef yaz.'
          : step === 4 && !visible.length
            ? 'Başlamak için bir eylem yaz.'
            : step === 4 && badPlan
              ? 'Geçersiz tekrar planını düzelt.'
              : step === 5 && !planReady && !initialDraft
                ? 'Hedefini ve eylem planını kontrol et.'
                : step === 5 && (!goalReady || badPlan)
                  ? 'Tarihleri ve tekrar planını kontrol et.'
                  : step === 5 && current && !confirmed
                    ? 'Devam etmek için yukarıdaki kutuyu işaretle.'
                    : ''
  const invalid = !!reason
  function canVisit(i: number) {
    if (i > reached || i === step) return false
    if (i === 5) return planReady
    if (i === 4) return goalReady && !!named.length
    return i < 3 || goalReady
  }
  function nextEmptyAction() {
    if (step !== 4 || !label(action) || !validPlan(action, draft)) return
    for (const offset of slots) {
      const index = (b + offset) % slots.length
      if (!named.includes(index)) continue
      const start = index === b ? a + 1 : 0
      for (const position of slots) {
        const target = (start + position) % slots.length
        if (!label(draft.branches[index].actions[target])) return { branch: index, slot: target }
      }
    }
  }
  const nextAction = nextEmptyAction()
  function addNext() {
    if (!nextAction) return
    branch(nextAction.branch)
    slot(nextAction.slot)
    actionInput.current?.focus()
  }
  function previewName(i: number) {
    if (step === 1 && template < 0) return i < 0 ? 'Ana hedef' : 'Alt hedef'
    if (step === 4) return i < 0 ? group.name : group.actions[i].name
    return i < 0 ? draft.name : draft.branches[i].name
  }
  function jump(n: number) {
    if (n === 4) {
      if (!named.length) return
      if (!named.includes(b)) {
        branch(named[0])
        slot(0)
      }
    }
    consent(false)
    reach((prev) => Math.max(prev, n))
    move(n)
    window.scrollTo(0, 0)
  }
  function pick(i: number) {
    if (template === i) return
    variants.current[template] = draft
    const next = isDraft(variants.current[i])
      ? variants.current[i]
      : i < 0
        ? blank('', today, monday)
        : fromTemplate(i, today, monday)
    delete variants.current[i]
    reach(1)
    choose(i)
    set(next)
    branch(0)
    slot(0)
  }
  function update(item: Action) {
    mark(true)
    group.actions[a] = item
    set({ ...draft })
  }
  function next() {
    if (invalid || saving) return
    if (template >= 0 && step >= 1) mark(true)
    if (step < 5) {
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
      s.actions = s.actions.map((t) => (label(t) ? { ...t, name: label(t) } : emptyAction()))
    })
    create(board)
  }
  if (saved) {
    const branches = saved.draft.branches.filter(label)
    const actions = branches.reduce((count, item) => count + item.actions.filter(label).length, 0)
    return (
      <section className="resume">
        <button className="text" onClick={close}>
          <ArrowLeft /> Geri
        </button>
        <div className="resume-card">
          <div className="resume-art">
            <h1>Yarım kalan planın</h1>
          </div>
          <div className="resume-content">
            <Mini board={saved.draft} />
            <div>
              <h2>{label(saved.draft) || 'Yeni pano'}</h2>
              <p>
                {branches.length} alt hedef · {actions} eylem
              </p>
              <div className="resume-stage">
                <strong>{steps[saved.step]}</strong>
                <span>
                  Adım {saved.step} / {steps.length - 1}
                </span>
              </div>
              <div className="resume-track" aria-hidden="true">
                {steps.slice(1).map((name, index) => (
                  <i key={name} className={index < saved.step ? 'filled' : ''} />
                ))}
              </div>
              <div className="resume-actions">
                <button
                  className="primary"
                  onClick={() => {
                    variants.current = { ...saved.variants }
                    set(saved.draft)
                    reach(saved.reached ?? saved.step)
                    move(saved.step)
                    choose(saved.template)
                    branch(saved.b)
                    slot(saved.a)
                    offer(null)
                    mark(true)
                  }}
                >
                  Kaldığım yerden devam et <ArrowRight />
                </button>
              </div>
            </div>
          </div>
          <div className="resume-options">
            {discarding ? (
              <Confirmation
                title="Taslak silinsin mi?"
                description="Bu taslakta yaptığın değişiklikler silinecek. Kuruluma baştan başlayacaksın."
                action="Taslağı sil"
                onCancel={() => setDiscarding(false)}
                onConfirm={() => {
                  discardDraft(draftKey)
                  variants.current = {}
                  set(
                    initialTemplate >= 0
                      ? fromTemplate(initialTemplate, today, monday)
                      : blank('', today, monday),
                  )
                  reach(initialTemplate >= 0 ? 2 : 1)
                  move(initialTemplate >= 0 ? 2 : 1)
                  choose(initialTemplate)
                  branch(0)
                  slot(0)
                  consent(false)
                  mark(false)
                  offer(null)
                  onDiscardDraft?.()
                }}
              />
            ) : (
              <button className="text danger" onClick={() => setDiscarding(true)}>
                <Trash2 /> Taslağı sil ve baştan başla
              </button>
            )}
          </div>
        </div>
      </section>
    )
  }
  return (
    <section className="setup" onChangeCapture={() => mark(true)}>
      {storageFailure ? (
        <p role="alert">Taslak kaydedilemedi. Bu sayfayı kapatırsan değişikliklerini kaybedebilirsin.</p>
      ) : dirty ? (
        <small>Taslağın bu tarayıcıya kaydedildi.</small>
      ) : null}
      {guest && step < 5 && (
        <p>Ücretsiz dene. Panonu hesabına kaydetmek için son adımda giriş yapman gerekecek.</p>
      )}
      <div className="line">
        <span className="eyebrow">
          Pano kurulumu · {step} / {steps.length - 1}
        </span>
        <button className="icon" onClick={close} aria-label="Kurulumu kapat">
          <X />
        </button>
      </div>
      <div className="steps">
        {steps.map(
          (s, i) =>
            i > 0 && (
              <button
                aria-current={step === i ? 'step' : undefined}
                disabled={!canVisit(i)}
                aria-label={s}
                data-index={i}
                key={s}
                onClick={() => jump(i)}
              >
                {i < step && <Check />}
                {s}
              </button>
            ),
        )}
      </div>
      <div className="panel wizard" data-step={step}>
        <div className="example">
          <div className="preview-grid" data-editing={step === 4}>
            {cells.map((i) => {
              const center = i < 0
              const text = previewName(i)
              if (step === 4 && !center)
                return (
                  <button
                    key={i}
                    aria-label={'Eylem ' + (i + 1) + (text ? ' · ' + text : '')}
                    title={text || 'Eylem ekle'}
                    aria-pressed={a === i}
                    className={a === i ? 'current' : ''}
                    onClick={() => {
                      slot(i)
                      actionInput.current?.focus()
                    }}
                  >
                    {text || <Plus aria-hidden="true" />}
                  </button>
                )
              return (
                <div className={center ? 'center' : ''} data-filled={!!text} key={i}>
                  {text || (center ? 'Ana hedef' : step === 3 ? i + 1 : 'Alt hedef')}
                  {step === 1 && template < 0 && !center && <small>8 eylem</small>}
                </div>
              )
            })}
          </div>
          <p>
            {
              [
                'Örneğin kişisel gelişim hedefi için önce okuma alanını seç, ardından 20 sayfa okumayı planla.',
                'Tüm alt hedefleri ve eylemleri dilediğin gibi değiştirebilirsin.',
                'Merkezde ana hedefin, çevresinde onu destekleyen sekiz alan bulunur.',
                'Her alt hedef, 9 × 9 panoda kendi bloğunun merkezine de yerleşir.',
                'Çevredeki her kare bir eylem. Eylemler tamamlandıkça ortadaki alt hedef ilerler.',
                'Boş kareler ilerlemeni düşürmez. Panonu daha sonra da düzenleyebilirsin.',
              ][step]
            }
          </p>
        </div>
        <div className="step" key={step}>
          <h1>{intro[step][0]}</h1>
          <p>{intro[step][1]}</p>
          {step === 1 && (
            <>
              <div className="picks">
                {[-1, 0, 1, 2].map((i) => (
                  <button key={i} aria-pressed={template === i} onClick={() => pick(i)}>
                    {i < 0 ? 'Sıfırdan başla' : templates[i].name}
                    {template === i && <Check />}
                  </button>
                ))}
              </div>
              <p>
                {template < 0
                  ? 'Bir alt hedef ve bir eylemle başlayabilirsin.'
                  : templates[template].description +
                    ' 8 alt hedef ve 64 eylemle başlarsın. Örnek ilerleme aktarılmaz.'}
              </p>
            </>
          )}
          {step === 2 && (
            <>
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
              <div className="goal-examples">
                <small>Örnek hedefler</small>
                {['12 kitap okumak', 'İngilizcede B2 seviyesine ulaşmak', 'İlk 10 km koşumu bitirmek'].map(
                  (name) => (
                    <button
                      key={name}
                      onClick={() => {
                        mark(true)
                        set({ ...draft, name })
                      }}
                    >
                      {name}
                    </button>
                  ),
                )}
              </div>
              <GoalPeriod
                period={draft}
                change={(dates) => {
                  mark(true)
                  set({ ...draft, ...dates })
                }}
              />
            </>
          )}
          {step === 3 && (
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
                {named.length} / 8 alt hedef dolu.{' '}
                {template < 0
                  ? 'Enter ile sonraki alana geçebilirsin.'
                  : 'Adını sildiğin alt hedefler eylemleriyle birlikte dışarıda kalır.'}
              </p>
            </>
          )}
          {step === 4 && (
            <>
              <Select
                title="Alt hedef"
                value={String(b)}
                change={(v) => {
                  branch(+v)
                  slot(0)
                }}
                options={named.map((i) => ({
                  id: String(i),
                  title:
                    draft.branches[i].name + ' · ' + draft.branches[i].actions.filter(label).length + '/8',
                }))}
              />
              <label>
                Eylem adı · {a + 1} / 8
                <input
                  aria-label="Eylem adı"
                  ref={actionInput}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.nativeEvent.isComposing) {
                      e.preventDefault()
                      addNext()
                    }
                  }}
                  maxLength={60}
                  placeholder="Örn. 20 dakika koş"
                  value={action.name}
                  onChange={(e) => update({ ...action, name: e.target.value })}
                />
              </label>
              {nextAction && (
                <button className="text next-slot" onClick={addNext}>
                  {nextAction.branch === b ? 'Sonraki boş kare' : 'Sonraki alt hedef'} <ArrowRight />
                </button>
              )}
              <Plan key={b + '-' + a} action={action} period={draft} change={update} />
              {badPlan && (
                <button
                  className="text danger"
                  onClick={() => {
                    branch(badPlan.b)
                    slot(badPlan.a)
                  }}
                >
                  Tekrar planını kontrol et · {badPlan.action.name}
                </button>
              )}
            </>
          )}
          {step === 5 && (
            <>
              <div className="review">
                <h3>{draft.name}</h3>
                <p>
                  {shortDate(draft.start)} – {shortDate(draft.end)}
                  <br />
                  {named.length} alt hedef · {visible.length} eylem
                </p>
                {visible.slice(0, 3).map((t) => (
                  <div key={t.b + '-' + t.a}>
                    <button
                      className="text"
                      onClick={() => {
                        branch(t.b)
                        slot(t.a)
                        jump(4)
                      }}
                    >
                      {t.branch.name} · {t.action.name}
                    </button>
                    <p>{summary(t.action, draft)}</p>
                  </div>
                ))}
                {visible.length > 3 && (
                  <details>
                    <summary>Kalan {visible.length - 3} eylemi göster</summary>
                    {visible.slice(3).map((t) => (
                      <div key={t.b + '-' + t.a}>
                        <button
                          className="text"
                          onClick={() => {
                            branch(t.b)
                            slot(t.a)
                            jump(4)
                          }}
                        >
                          {t.branch.name} · {t.action.name}
                        </button>
                        <p>{summary(t.action, draft)}</p>
                      </div>
                    ))}
                  </details>
                )}
              </div>
              {guest && <p>Panonu kaydetmek için ücretsiz hesap açabilir veya giriş yapabilirsin.</p>}
              {current && (
                <div className="replacing">
                  <p>
                    Ücretsiz planda tek pano var. Devam edersen “{current.name}”{' '}
                    {current.sample
                      ? 'örnek panosu değiştirilecek.'
                      : 'panosu kayıtlarıyla birlikte arşive taşınacak; istediğin zaman Pano yönetiminden geri yükleyebilir veya silebilirsin.'}
                  </p>
                  <label className="toggle">
                    <input type="checkbox" checked={confirmed} onChange={() => consent(!confirmed)} />
                    {current.sample
                      ? 'Mevcut panomun değiştirilmesini onaylıyorum.'
                      : 'Panomu arşivleyip yeni hedefime başlamak istiyorum.'}
                  </label>
                </div>
              )}
            </>
          )}
          {reason && (
            <p className="step-reason" aria-live="polite">
              {reason}
            </p>
          )}
          <div className="line step-actions">
            <button className="text" onClick={() => (step > 1 ? jump(step - 1) : close())}>
              <ArrowLeft />
              {step > 1 ? 'Geri' : 'Vazgeç'}
            </button>
            <button className="primary" onClick={next} disabled={invalid || saving}>
              {saving
                ? 'Kaydediliyor…'
                : step === 5
                  ? guest
                    ? 'Kaydet ve devam et'
                    : 'Panoyu oluştur'
                  : 'Devam et'}
              <ArrowRight />
            </button>
          </div>
        </div>
      </div>
    </section>
  )
}
