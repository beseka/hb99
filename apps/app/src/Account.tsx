import { Brand } from '@mandala/ui'
import { origin, setupPath, type accountPaths } from '@mandala/config'
import { useState, type FormEvent } from 'react'
import {
  ArrowLeft,
  ArrowRight,
  Check,
  ChevronRight,
  Eye,
  EyeOff,
  Mail,
  Monitor,
  KeyRound,
  Trash2,
  LogOut,
} from 'lucide-react'
import { Drawer } from './ui'

const webUrl = origin(import.meta.env.VITE_WEB_URL, import.meta.env.PROD, 'web')
export const accountPages = {
  '/giris': ['Tekrar hoş geldin', 'Hedeflerine kaldığın yerden devam et.', 'Giriş yap', '/'],
  '/kayit': [
    'Hesabını oluştur',
    'İlk hedefini belirle ve ücretsiz panonu kur.',
    'Ücretsiz kayıt ol',
    '/eposta-dogrula',
  ],
  '/eposta-dogrula': [
    'E-postanı doğrula',
    'Hesabını açmak için e-postana gelen 6 haneli kodu gir.',
    'Doğrula',
    '/hesap-hazir',
  ],
  '/hesap-hazir': [
    'Başlamaya hazırsın',
    'İlk hedefini seç. Panonu kurarken adım adım yanında olacağız.',
    'Panomu kur',
    setupPath,
  ],
  '/sifremi-unuttum': [
    'Şifreni mi unuttun?',
    'Hesabına bağlı e-posta adresini gir. Şifreni yenilemen için sana bir bağlantı gönderelim.',
    'Sıfırlama bağlantısı gönder',
    '/sifre-baglantisi',
  ],
  '/sifre-baglantisi': [
    'E-postanı kontrol et',
    'Bu adrese bağlı bir hesap varsa şifre yenileme bağlantısı gelen kutunda görünecek. Spam klasörünü de kontrol edebilirsin.',
    'Yeni şifre ekranını gör',
    '/sifre-sifirla',
  ],
  '/sifre-sifirla': [
    'Yeni şifreni belirle',
    'Daha önce kullanmadığın, en az 8 karakterli bir şifre seç.',
    'Şifreyi yenile',
    '/sifre-yenilendi',
  ],
  '/sifre-yenilendi': [
    'Şifren yenilendi',
    'Yeni şifrenle giriş yaparak kaldığın yerden devam edebilirsin.',
    'Giriş yap',
    '/giris',
  ],
  '/baglanti-suresi-doldu': [
    'Bağlantının süresi doldu',
    'Şifreni yenilemek için yeni bir bağlantı iste.',
    'Yeni bağlantı iste',
    '/sifremi-unuttum',
  ],
} as const satisfies Record<(typeof accountPaths)[number], readonly [string, string, string, string]>

type Route = keyof typeof accountPages
export function Password({ label = 'Şifre' }: { label?: string }) {
  const [visible, set] = useState(false)
  return (
    <div className="pass">
      <label>
        {label}
        <input autoComplete="off" type={visible ? 'text' : 'password'} placeholder="••••••••" />
      </label>
      <button
        type="button"
        aria-label={visible ? 'Şifreyi gizle' : 'Şifreyi göster'}
        className="icon"
        onClick={() => set(!visible)}
      >
        {visible ? <EyeOff /> : <Eye />}
      </button>
    </div>
  )
}
function Email({ label = 'E-posta adresi' }: { label?: string }) {
  return (
    <label>
      {label}
      <input type="email" placeholder="ad@ornek.com" autoComplete="off" />
    </label>
  )
}
export function Account({ route }: { route: Route }) {
  const [title, copy, cta, next] = accountPages[route]
  const login = route === '/giris',
    signup = route === '/kayit',
    verify = route === '/eposta-dogrula',
    waiting = route === '/sifre-baglantisi'
  const [again, sent] = useState(false)
  const done = route === '/hesap-hazir' || route === '/sifre-yenilendi'
  document.title = title + ' · Mandala'
  // Visual prototype only. Inputs have no form names and never leave this page.
  function submit(e: FormEvent) {
    e.preventDefault()
    location.assign(next)
  }
  return (
    <main className="app account-page">
      <div className="account-left">
        <Brand href={webUrl} />
        <div className="auth-content">
          {(waiting || verify || done) && <span className="mail-glyph">{done ? <Check /> : <Mail />}</span>}
          <h1>
            {title}
            {!title.endsWith('?') && <span>.</span>}
          </h1>
          <p>{copy}</p>
          <form onSubmit={submit} autoComplete="off" noValidate>
            {signup && (
              <label>
                Ad ve soyad
                <input placeholder="Adın ve soyadın" autoComplete="off" />
              </label>
            )}
            {(login || signup || route === '/sifremi-unuttum') && <Email />}
            {(login || signup) && <Password />}
            {signup && <small className="pass-tip">En az 8 karakter kullan.</small>}
            {login && (
              <div className="line login-options">
                <label className="toggle">
                  <input type="checkbox" />
                  Beni hatırla
                </label>
                <a href="/sifremi-unuttum">Şifremi unuttum</a>
              </div>
            )}
            {verify && (
              <label>
                Doğrulama kodu
                <input
                  className="verify-code"
                  maxLength={6}
                  inputMode="numeric"
                  autoComplete="off"
                  placeholder="000000"
                />
              </label>
            )}
            {route === '/sifre-sifirla' && (
              <>
                <Password label="Yeni şifre" />
                <Password label="Yeni şifreyi tekrarla" />
              </>
            )}
            <button className="public-cta" type="submit">
              {cta}
              <ArrowRight />
            </button>
          </form>
          {login && (
            <p className="alternative">
              Hesabın yok mu? <a href="/kayit">Ücretsiz kayıt ol</a>
            </p>
          )}
          {signup && (
            <p className="alternative">
              Zaten hesabın var mı? <a href="/giris">Giriş yap</a>
            </p>
          )}
          {(verify || waiting) && (
            <div className="resend">
              <button onClick={() => sent(true)}>Tekrar gönder</button>
              <a href={verify ? '/kayit' : '/sifremi-unuttum'}>E-posta adresini değiştir</a>
              {again && <small role="status">Önizleme modunda e-posta gönderilmez.</small>}
            </div>
          )}
          {!login && !signup && !done && (
            <a className="back-link" href="/giris">
              <ArrowLeft />
              Girişe dön
            </a>
          )}
          <small className="prototype">Önizleme · Hesap işlemleri etkin değil. Gerçek şifreni girme.</small>
        </div>
        <div className="auth-links">
          <a href={webUrl}>
            <ArrowLeft />
            Ana sayfa
          </a>
          <a href="/">
            Uygulamayı incele <ArrowRight />
          </a>
        </div>
      </div>
      <div className="auth-art" aria-hidden="true" />
    </main>
  )
}

type Section = 'security' | 'reminders' | 'logout'
const headings = {
  security: 'Hesap ve güvenlik',
  reminders: 'Hatırlatmalar',
  logout: 'Çıkış yap',
  password: 'Şifreyi değiştir',
  email: 'E-postayı değiştir',
  remove: 'Hesabı sil',
  sessions: 'Açık oturumlar',
}
export function AccountPanel({
  section,
  close,
  back,
}: {
  section: Section
  close: () => void
  back: () => void
}) {
  const [page, set] = useState<keyof typeof headings>(section)
  const [notice, show] = useState(false)
  const [code, requestCode] = useState(false)
  const [confirm, allow] = useState(false)
  function change(n: keyof typeof headings) {
    set(n)
    show(false)
    allow(false)
    requestCode(false)
  }
  const security = page === 'security'
  const logout = page === 'logout'
  const danger = page === 'remove'
  return (
    <Drawer
      title={headings[page]}
      close={close}
      footer={
        <>
          <button className="secondary" onClick={() => (page === section ? back() : change(section))}>
            <ArrowLeft />
            Geri
          </button>
          {!security && (
            <button
              className={'primary' + (danger ? ' remove' : '')}
              disabled={danger && !confirm}
              onClick={() =>
                logout
                  ? location.assign('/giris')
                  : page === 'email' && !code
                    ? requestCode(true)
                    : show(true)
              }
            >
              {logout
                ? 'Çıkış yap'
                : danger
                  ? 'Hesabı sil'
                  : page === 'sessions'
                    ? 'Diğer oturumları kapat'
                    : page === 'email'
                      ? code
                        ? 'Adresi doğrula'
                        : 'Doğrulama kodu gönder'
                      : 'Değişiklikleri kaydet'}
            </button>
          )}
        </>
      }
    >
      <div className="explain" role="status">
        {notice
          ? 'Önizleme tamamlandı. Hesabında herhangi bir değişiklik yapılmadı.'
          : 'Arayüz önizlemesi. Hesap işlemleri henüz etkin değil. Gerçek şifre kullanma.'}
      </div>
      {security && (
        <div className="menu account-menu">
          <button onClick={() => change('email')}>
            <Mail />
            <span>
              E-posta adresi<small>deniz@ornek.com</small>
            </span>
            <ChevronRight />
          </button>
          <button onClick={() => change('password')}>
            <KeyRound />
            Şifreyi değiştir
            <ChevronRight />
          </button>
          <button onClick={() => change('sessions')}>
            <Monitor />
            Açık oturumlar
            <ChevronRight />
          </button>
          <button className="danger" onClick={() => change('remove')}>
            <Trash2 />
            Hesabı sil
            <ChevronRight />
          </button>
        </div>
      )}
      {page === 'password' && (
        <>
          <Password label="Mevcut şifre" />
          <Password label="Yeni şifre" />
          <Password label="Yeni şifreyi tekrarla" />
          <a className="text" href="/sifremi-unuttum">
            Şifremi unuttum
          </a>
        </>
      )}
      {page === 'email' && (
        <>
          <p>Yeni adresini doğruladıktan sonra bu adresle giriş yapabilirsin.</p>
          <Email label="Yeni e-posta adresi" />
          <Password label="Mevcut şifre" />
          {code && (
            <label>
              Doğrulama kodu
              <input inputMode="numeric" maxLength={6} placeholder="000000" />
            </label>
          )}
        </>
      )}
      {page === 'sessions' && (
        <>
          <h3>
            <Monitor />
            Bu cihaz
          </h3>
          <p>Şu anda açık olan oturumun, diğer cihazlardan çıkış yaptığında açık kalır.</p>
        </>
      )}
      {page === 'reminders' && (
        <>
          <h3>Günlük plan</h3>
          <label className="toggle">
            <input type="checkbox" defaultChecked />
            Günün eylemlerini e-postayla hatırlat
          </label>
          <label>
            Hatırlatma saati
            <input type="time" defaultValue="09:00" />
          </label>
          <h3>Haftalık özet</h3>
          <label className="toggle">
            <input type="checkbox" />
            Pazar akşamı ilerleme raporu gönder
          </label>
        </>
      )}
      {logout && (
        <>
          <h3>
            <LogOut />
            Çıkış yapmak istiyor musun?
          </h3>
          <p>Giriş ekranına döneceksin. Bu tarayıcıdaki pano kayıtların korunacak.</p>
        </>
      )}
      {danger && (
        <>
          <p>Hesabın, panon ve tüm ilerleme geçmişin kalıcı olarak silinecek. Bu işlem geri alınamaz.</p>
          <Password label="Mevcut şifre" />
          <label className="toggle">
            <input type="checkbox" checked={confirm} onChange={() => allow(!confirm)} />
            Hesabımı silmek istediğimi onaylıyorum.
          </label>
        </>
      )}
    </Drawer>
  )
}
