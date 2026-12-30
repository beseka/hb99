import { useState, useRef, useEffect } from 'react'
import { ArrowRight, ArrowLeft, Check, Plus, X, Download } from 'lucide-react'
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
import { templates, fromTemplate, starters, starterBoard } from './templates'
import { Plan, Select, summary, GoalPeriod } from './Plan'

export function download(value: string) {
  const link = document.createElement('a')
  link.href = URL.createObjectURL(new Blob([value], { type: 'application/json' }))
  link.download = 'mandala-yedek.json'
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 2000)
}
const steps = ['Yöntem', 'Şablon', 'Ana hedef', 'Alt hedefler', 'Eylem planı', 'Son kontrol']
const intro = [
  ['Mandala nasıl çalışır?', 'Büyük bir hedefi her gün uygulayabileceğin küçük adımlara böl.'],
  ['Nasıl başlamak istersin?', 'Boş bir pano seç veya hazır bir şablonu kendi hedeflerine göre düzenle.'],
  ['Neyi başarmak istiyorsun?', 'Ölçülebilir bir hedef yaz ve ona ne kadar zaman ayıracağını belirle.'],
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
export function discardDraft(key: string) {
  try {
    localStorage.removeItem(key)
  } catch {
    /* Storage unavailable */
  }
}
type Saved = { draft: Board; step: number; template: number; b: number; a: number }
function readDraft(key: string): Saved | null {
  try {
    const data = JSON.parse(localStorage.getItem(key) || 'null') as Saved | null
    if (
      data &&
      data.draft.branches.length === 8 &&
      data.draft.branches.every((s) => s.actions.length === 8) &&
      slots.includes(data.b) &&
      slots.includes(data.a) &&
      steps[data.step]
    )
      return data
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
  close: () => void
  create: (board: Board) => void
}) {
  const [saved, offer] = useState(() => {
    const saved = readDraft(draftKey)
    if (initialDraft && saved?.draft.id !== initialDraft.id) return null
    return saved
  })
  const [dirty, mark] = useState(!!initialDraft)
  const [storageFailure, warn] = useState(false)
  const [step, move] = useState(initialDraft ? 5 : initialTemplate >= 0 ? 2 : 0)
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
  const [confirmed, consent] = useState(false)
  useEffect(() => {
    if (!dirty || saved) return
    try {
      localStorage.setItem(draftKey, JSON.stringify({ draft, step, template, b, a }))
      warn(false)
    } catch {
      warn(true)
    }
  }, [dirty, saved, draftKey, draft, step, template, b, a])
  const refs = useRef<(HTMLInputElement | null)[]>([])
  const named = slots.filter((i) => label(draft.branches[i]))
  const all = tasks([draft])
  const group = draft.branches[b]
  const action = group.actions[a]
  const visible = all.filter((t) => named.includes(t.b))
  const badPlan = visible.find((t) => !validPlan(t.action, draft))
  const invalid =
    (step === 2 && (!label(draft) || !validPeriod(draft))) ||
    (step === 3 && !named.length) ||
    (step === 4 && (!visible.length || !!badPlan)) ||
    (step === 5 && (!label(draft) || !validPeriod(draft) || !!badPlan || (!!current && !confirmed)))
  function previewName(i: number) {
    if (step === 0 || (step === 1 && template < 0))
      return i < 0 ? templates[0].name : templates[0].rows[i].split('|')[0]
    if (step === 4) return i < 0 ? group.name : group.actions[i].name
    return i < 0 ? draft.name : draft.branches[i].name
  }
  function jump(n: number) {
    if (n === 4 && !named.includes(b)) {
      branch(named[0])
      slot(0)
    }
    consent(false)
    move(n)
    window.scrollTo(0, 0)
  }
  function pick(i: number) {
    if (template === i && !(i === -1 && dirty)) return
    if (
      dirty &&
      !window.confirm('Şablonu değiştirmek yazdığın hedef ve eylemleri sıfırlar. Devam edilsin mi?')
    )
      return
    mark(true)
    choose(i)
    const fresh = i < 0 ? blank('', today, monday) : fromTemplate(i, today, monday)
    set({ ...fresh, start: draft.start, end: draft.end })
    branch(0)
    slot(0)
  }
  function update(item: Action) {
    mark(true)
    group.actions[a] = item
    set({ ...draft })
  }
  function next() {
    if (invalid) return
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
  const empty = group.actions.findIndex((x) => !label(x))
  if (saved)
    return (
      <section className="panel review">
        <h1>Yarım kalan planın</h1>
        <p>
          {saved.draft.name || 'Yeni pano'} · {steps[saved.step]}
        </p>
        <button
          className="primary"
          onClick={() => {
            set(saved.draft)
            move(saved.step)
            choose(saved.template)
            branch(saved.b)
            slot(saved.a)
            offer(null)
            mark(true)
          }}
        >
          Kaldığım yerden devam et
        </button>
        <button className="secondary" onClick={() => download(JSON.stringify(saved.draft))}>
          Taslağı indir
        </button>
        <button
          className="text danger"
          onClick={() => {
            if (window.confirm('Kayıtlı taslak silinsin mi?')) {
              discardDraft(draftKey)
              offer(null)
            }
          }}
        >
          Taslağı sil ve baştan başla
        </button>
        <button className="text" onClick={close}>
          Geri
        </button>
      </section>
    )
  return (
    <section className="setup" onChangeCapture={() => mark(true)}>
      {storageFailure ? (
        <p role="alert">
          Taslak kaydedilemedi. Sayfayı kapatmadan önce planını indir.{' '}
          <button className="text" onClick={() => download(JSON.stringify(draft))}>
            İndir
          </button>
        </p>
      ) : dirty ? (
        <small>Taslağın bu tarayıcıya kaydedildi.</small>
      ) : null}
      {guest && step < 5 && (
        <p>Ücretsiz dene. Panonu hesabına kaydetmek için son adımda giriş yapman gerekecek.</p>
      )}
      <div className="line">
        <span className="eyebrow">
          Pano kurulumu · {step + 1} / {steps.length}
        </span>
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
              const text = previewName(i)
              return (
                <div
                  className={center ? 'center' : step === 4 && i === a ? 'current' : ''}
                  data-filled={!!text}
                  key={i}
                >
                  {text || (center ? 'Ana hedef' : step === 4 ? '' : step === 3 ? i + 1 : '')}
                </div>
              )
            })}
          </div>
          <p>
            {
              [
                'Örneğin kişisel gelişim hedefi için önce okuma alanını seç, ardından 20 sayfa okumayı planla.',
                'Tüm alanları ve eylemleri dilediğin gibi değiştirebilirsin.',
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
          {step === 0 && (
            <button className="text" onClick={() => jump(2)}>
              Doğrudan hedefimi yaz →
            </button>
          )}
          {step === 0 && (
            <div className="method">
              <div>
                <b>01</b>
                <div>
                  <h3>Bir hedef, bir süre</h3>
                  <p>Örneğin bir yıl içinde 24 kitap bitirmek.</p>
                </div>
              </div>
              <div>
                <b>02</b>
                <div>
                  <h3>En fazla 8 alt hedef</h3>
                  <p>Okuma, araştırma ve not alma gibi alanları seç.</p>
                </div>
              </div>
              <div>
                <b>03</b>
                <div>
                  <h3>Her alana en fazla 8 eylem</h3>
                  <p>
                    Yalnızca yaptığın eylemleri işaretle. Alt hedefler ve ana hedef kendiliğinden ilerler.
                  </p>
                </div>
              </div>
            </div>
          )}
          {step === 1 && (
            <>
              <details className="starters">
                <summary>Hafif başlangıç · 3 eylem</summary>
                <p>Bir günlük, bir haftalık ve bir tek seferlik adımla başla.</p>
                <div className="starter-choices">
                  {starters.map(([name], i) => (
                    <button
                      key={name}
                      onClick={() => {
                        if (dirty && !window.confirm('Yazdığın planı bu şablonla değiştirmek istiyor musun?'))
                          return
                        set(starterBoard(i, today, monday))
                        choose(-1)
                        branch(0)
                        slot(0)
                        mark(true)
                        jump(2)
                      }}
                    >
                      {name}
                    </button>
                  ))}
                </div>
              </details>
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
                {named.length} / 8 alan dolu.{' '}
                {template < 0
                  ? 'Enter ile sonraki alana geçebilirsin.'
                  : 'Adını sildiğin alanlar eylemleriyle birlikte dışarıda kalır.'}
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
                options={named.map((i) => ({ id: String(i), title: draft.branches[i].name }))}
              />
              <details>
                <summary>Bu alandaki eylemleri topluca düzenle</summary>
                <div className="flex wrap">
                  {(['daily', 'once', 'weekly'] as const).map((mode) => (
                    <button
                      key={mode}
                      className="secondary"
                      onClick={() => {
                        if (!window.confirm('Bu alt hedefteki dolu eylemlerin sıklığı değişsin mi?')) return
                        group.actions = group.actions.map((x) =>
                          label(x) ? { ...x, mode, repeats: 1, weekdays: [] } : x,
                        )
                        mark(true)
                        set({ ...draft })
                      }}
                    >
                      {mode === 'daily' ? 'Her gün' : mode === 'once' ? 'Tek sefer' : 'Haftada bir'}
                    </button>
                  ))}
                  <button
                    className="text danger"
                    onClick={() => {
                      if (window.confirm('Bu alandaki tüm eylemler ve kayıtları taslaktan silinsin mi?')) {
                        group.actions = slots.map(() => emptyAction())
                        slot(0)
                        mark(true)
                        set({ ...draft })
                      }
                    }}
                  >
                    Alanı temizle
                  </button>
                </div>
              </details>
              <small>Planlamak istediğin eylemin numarasını seç.</small>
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
                      : 'panosu geçmişiyle birlikte arşivlenecek.'}
                  </p>
                  <button className="text" onClick={() => download(JSON.stringify(current))}>
                    <Download />
                    Mevcut panoyu indir
                  </button>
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
          <div className="line step-actions">
            <button className="text" onClick={() => (step ? jump(step - 1) : close())}>
              <ArrowLeft />
              {step ? 'Geri' : 'Vazgeç'}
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
