import { useState, useRef } from 'react'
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
import { templates, fromTemplate } from './templates'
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
export default function Setup({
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
    (step === 5 && !!current && !confirmed)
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
    if (template === i) return
    choose(i)
    const fresh = i < 0 ? blank('', today, monday) : fromTemplate(i, today, monday)
    set({ ...fresh, start: draft.start, end: draft.end })
    branch(0)
    slot(0)
  }
  function update(item: Action) {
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
  return (
    <section className="setup">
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
              <GoalPeriod period={draft} change={(dates) => set({ ...draft, ...dates })} />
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
                    <b>{t.action.name}</b>
                    <p>{summary(t.action, draft)}</p>
                  </div>
                ))}
                {visible.length > 3 && <p>ve {visible.length - 3} eylem daha</p>}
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
