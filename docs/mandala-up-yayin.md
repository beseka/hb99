# Mandala Up yayın rehberi

Tanıtım sitesi **mandalaup.com**, uygulama **app.mandalaup.com**, yönetim paneli **app.mandalaup.com/admin** adresinde çalışacak. Bu rehber mevcut Supabase projesini kullanır. Marka değişikliği için veritabanını sıfırlamayın, eski migration dosyalarını tekrar çalıştırmayın.

## 1. Önce eski ortamı koruyun

- Eski bir yayın varsa kullanıcıların açık panolarını eşitlemesini sağlayın. Başka bir alan adına geçince tarayıcıdaki oturum, çevrimdışı sıra, misafir taslağı ve çerezler kendiliğinden taşınmaz. Eski adreste bekleyen verileri kurtarmadan zorunlu yönlendirme açmayın. Gerekirse eski PWA'yı kaldırmadan önce eşitlemeyi doğrulayın.
- İki Vercel projesinin mevcut ayarlarını, Supabase dönüş adreslerini ve gönderici ayarlarını kaydedin. Canlı projeye bağlı otomatik dağıtım varsa aşağıdaki ayarları üretim dalını güncellemeden hazırlayın.

## 2. Vercel ve DNS

1. [Vercel](https://vercel.com/dashboard) içinde aynı depoya bağlı iki proje kullanın. Mevcut projeler varsa onları düzenleyin. Node.js 24 seçin. Proje köklerini aşağıdaki gibi ayarlarsanız her projenin kendi vercel.json dosyası geçerli olur. Her iki projede de kök dışındaki ortak çalışma alanı dosyalarını derlemeye dahil edin.

| Proje | Root Directory | Build Command | Output Directory | Alan adı |
| --- | --- | --- | --- | --- |
| Tanıtım | apps/web | corepack pnpm run build | dist | mandalaup.com |
| Uygulama | apps/app | corepack pnpm run build | dist | app.mandalaup.com |

Her iki projenin vercel.json dosyasında kurulum komutu `corepack pnpm install --frozen-lockfile` olarak tanımlı. Panelde eski `npm install` komutunu kaldırın. Git deposunun kökündeki package.json, pnpm-lock.yaml, pnpm-workspace.yaml ve packages dizini iki projenin de erişimine açık olmalı. Yalnızca bir uygulama klasörünü yüklemek yeterli olmaz. [Vercel paket yöneticileri](https://vercel.com/docs/package-managers)

2. Her projenin **Settings → Domains** bölümüne ilgili alan adını ekleyin. Tanıtıma ayrıca www.mandalaup.com ekleyip ana adrese kalıcı yönlendirin.
3. Alan adının DNS sağlayıcısında Vercel'in her alan adı için gösterdiği kayıt türü, ad ve hedefi aynen kullanın. Çakışan eski web kayıtlarını kontrol edin. E-posta MX ve TXT kayıtlarını koruyun. İki projenin de HTTPS sertifikası ve alan adı doğrulaması tamamlanmalı. [Vercel alan adı rehberi](https://vercel.com/docs/domains/set-up-custom-domain)

## 3. Vercel ortam değişkenleri

**Settings → Environment Variables → Production** altında her satırı ayrı girin. Köşeli yer tutucuları gerçek değerlerle değiştirin. İki proje aynı Supabase projesine bağlanmalı. [Supabase](https://supabase.com/dashboard) içindeki Connect veya API Keys ekranından proje URL'sini ve tarayıcıya açık publishable ya da anon anahtarını alın. Bu alanlara service_role, secret, SMTP şifresi veya Resend anahtarı girmeyin.

**Tanıtım projesi**

```dotenv
PUBLIC_WEB_URL=https://mandalaup.com
PUBLIC_APP_URL=https://app.mandalaup.com
PUBLIC_ANALYTICS_DOMAIN=mandalaup.com
PUBLIC_SUPABASE_URL=https://<proje-ref>.supabase.co
PUBLIC_SUPABASE_ANON_KEY=<publishable-veya-anon>
PUBLIC_OPERATOR_NAME=<hizmeti-sunan-kisi-veya-sirket>
PUBLIC_SUPPORT_EMAIL=destek@mandalaup.com
```

Destek adresi için e-posta sağlayıcınızda çalışan bir posta kutusu veya yönlendirme oluşturun. Henüz yoksa ulaşılabilen bir adres kullanın.

**Uygulama projesi**

```dotenv
VITE_WEB_URL=https://mandalaup.com
VITE_SUPABASE_URL=https://<proje-ref>.supabase.co
VITE_SUPABASE_ANON_KEY=<ayni-publishable-veya-anon>
VITE_ANALYTICS=true
VITE_ANALYTICS_DOMAIN=mandalaup.com
```

Analitik alanlarına protokol veya yol eklemeyin. Tanıtım sitesindeki iki Supabase değişkeni eksikse ziyaret izni bileşeni yüklenmez. Uygulamada VITE_ANALYTICS açık olmalı. Bu veriler mevcut Supabase trafik paneline gider. GA4 kurulumu gerekmez.

## 4. Supabase ve Google girişi

1. Supabase **Authentication → URL Configuration** altında Site URL değerini `https://app.mandalaup.com` yapın. Redirect URLs listesine aşağıdaki üç tam adresi ekleyin. [Supabase yönlendirme rehberi](https://supabase.com/docs/guides/auth/redirect-urls)

```text
https://app.mandalaup.com/
https://app.mandalaup.com/admin
https://app.mandalaup.com/sifre-sifirla
```

2. **Authentication → Providers → Google** ekranında sağlayıcının etkinliğini ve gösterilen callback adresini kontrol edin. [Google Cloud](https://console.cloud.google.com/) içinde mevcut OAuth istemcisini açın. **Authorized redirect URIs** alanında Supabase'in gösterdiği callback kalmalı. Genellikle `https://<proje-ref>.supabase.co/auth/v1/callback` biçimindedir. JavaScript origins kullanıyorsanız uygulama adresini ekleyin. [Google ile giriş rehberi](https://supabase.com/docs/guides/auth/social-login/auth-google)
3. Google Auth Platform → Branding içinde adı **Mandala Up**, yetkili alan adını `mandalaup.com`, ana sayfayı `https://mandalaup.com/`, gizlilik bağlantısını `https://mandalaup.com/gizlilik/`, sözleşme bağlantısını `https://mandalaup.com/kullanim/` yapın. Destek e-postasını kontrol edin. Google doğrulama isterse tamamlayın.
4. Geçişten sonra artık kullanılmayan dönüş adreslerini kaldırın. Sahip olmadığınız eski alan adlarını izin listesinde bırakmayın.

## 5. Hesap e-postaları

1. Gönderim sağlayıcınızda mandalaup.com alan adını doğrulayın. Sağlayıcının verdiği SPF, DKIM ve gerekiyorsa MX kayıtlarını belirtilen DNS adlarına girin. Aynı ad için ikinci SPF kaydı açmayın. DMARC ayarını mevcut posta hizmetinizle birlikte kontrol edin. [Resend alan adı rehberi](https://resend.com/docs/dashboard/domains/introduction)
2. Supabase Auth için [özel SMTP](https://supabase.com/docs/guides/auth/auth-smtp) ayarlarını açın. Sağlayıcınızın sunucu, port, kullanıcı ve şifresini girin. Gönderici adını **Mandala Up**, adresini doğrulanmış bir adrese, örneğin `noreply@mandalaup.com` yapın.
3. **Authentication → Email Templates** ekranında konu ve HTML gövdesini aşağıdaki dosyalardan güncelleyin. Yerel config.toml değişikliği tek başına canlı şablonları güncellemez. Şablon değişkenlerini koruyun. [Supabase e-posta şablonları](https://supabase.com/docs/guides/auth/auth-email-templates)

| Şablon | Konu | HTML |
| --- | --- | --- |
| Confirm signup | Mandala Up doğrulama kodun | [confirmation.html](../supabase/templates/confirmation.html) |
| Reset password | Mandala Up şifre yenileme bağlantısı | [recovery.html](../supabase/templates/recovery.html) |
| Change email address | Mandala Up e-posta değişikliği doğrulama kodu | [email_change.html](../supabase/templates/email_change.html) |
| Magic Link (kullanılıyorsa) | Mandala Up giriş bağlantın | [magic_link.html](../supabase/templates/magic_link.html) |
| Reauthentication | Mandala Up güvenlik doğrulama kodun | [reauthentication.html](../supabase/templates/reauthentication.html) |

## 6. Hatırlatma e-postaları

Hesap e-postalarının SMTP ayarları ile zamanlanmış hatırlatmaların gönderici ayarları ayrıdır.

1. Supabase **Edge Functions → Secrets** kısmında `APP_URL=https://app.mandalaup.com` girin. Gönderici etkinse fonksiyon yalnızca bu hedefe bağlantı gönderir. [Fonksiyon sırları](https://supabase.com/docs/guides/functions/secrets)
2. Resend için `RESEND_API_KEY` ve `RESEND_FROM_EMAIL` tanımlayın. Gönderici değeri `Mandala Up <hatirlatma@mandalaup.com>` olabilir. Alternatif olarak SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS ve SMTP_FROM girin. RESEND_API_KEY varsa Resend önceliklidir.
3. Edge Functions içinde `CRON_SECRET` ve Vault içinde `cron_secret` aynı güçlü gizli değeri taşımalı. Çalışan bir kurulumda ikisini gereksiz yere değiştirmeyin. Vault'taki `project_url` Supabase proje URL'sidir. Vault ve fonksiyon sırlarını kod deposuna veya tarayıcı değişkenlerine koymayın.
4. Proje kökünde Supabase CLI ile mevcut projenin referansını kullanarak sadece bu fonksiyonu yayınlayın.

```sh
supabase login
supabase functions deploy send-reminders --project-ref <proje-ref>
```

5. Bu fonksiyonun zamanlayıcısı özel bir Bearer değeri taşır. Yalnızca send-reminders için geçit JWT kontrolü kapalıdır. Fonksiyon isteği kendi içinde doğrular. Diğer fonksiyonların ayarını değiştirmeyin. [Fonksiyon yapılandırması](https://supabase.com/docs/guides/functions/function-configuration)
6. Cron'da mevcut `mandala-send-reminders` görevinin tek kopya olduğunu ve sonraki 15 dakikalık çalışmada Edge Function kayıtlarında 200 döndüğünü doğrulayın. Görev yoksa önce mevcut migration durumunu kontrol edin. 401 durumunda iki cron sırrını, invalid_app_url için APP_URL değerini kontrol edin. Gerçek kullanıcıların tamamına gönderim yapabilecek fonksiyonu elle denemek yerine yalnızca test hesabında hatırlatma açıp zamanını bekleyin.

## 7. Yayın ve doğrulama

1. Değişiklikleri normal Git yayın akışınıza alın. İki Vercel projesinde de doğru sürümün Production dağıtımını yapın. Ortam değişkenlerini değiştirdiyseniz yeniden derleyin.
2. Gizli pencerede tanıtım sitesine girin. Analiz izni verip uygulamaya geçin. Yeni test hesabı açıp doğrulayın. Yönetim panelindeki trafik ve dönüşümü yenileyin. Eski hesapla giriş yeni kayıt sayılmaz. Reddet seçeneğiyle ikinci bir pencerede ölçüm yapılmadığını kontrol edin.
3. Normal giriş, Google girişi, şifre sıfırlama, e-posta değişikliği, mevcut panonun açılması ve yönetici girişini deneyin. Şifre sıfırlamayı önce isteği başlattığınız tarayıcıda deneyin. Telefon veya başka tarayıcı testini ayrıca yapın. E-posta bağlantılarını ve gönderici adını kontrol edin.
4. [Paylaşım görselini](https://mandalaup.com/og.jpg), [robots.txt](https://mandalaup.com/robots.txt) ve [site haritasını](https://mandalaup.com/sitemap.xml) açın. [Google Search Console](https://search.google.com/search-console) içinde alan adı mülkü ekleyip DNS TXT kaydıyla doğrulayın. Site haritalarında `https://mandalaup.com/sitemap.xml` gönderin. [Google site haritası rehberi](https://developers.google.com/search/docs/crawling-indexing/sitemaps/build-sitemap)
5. Kontrolünüzde eski bir alan adı varsa eşitleme tamamlandıktan sonra eski herkese açık sayfaları karşılık gelen yeni yollara kalıcı yönlendirin. Kişisel uygulama sayfalarının noindex olması kasıtlıdır.
