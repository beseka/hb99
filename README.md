
# Mandala Up

[Mandala Up yayın ve alan adı rehberi](docs/mandala-up-yayin.md)

İki bağımsız frontend aynı pnpm çalışma alanında bulunur. Tanıtım sitesi Astro ile statik HTML üretir. Örnek pano, ürün tanıtımı ve tema seçici React bileşenleridir. Hesap ekranları ve kişisel pano ayrı bir React ve Vite uygulamasıdır. Hesap ve eşitleme özellikleri için isteğe bağlı Supabase desteği vardır.

## Yerel geliştirme

Node.js 24 ve pnpm 11.25.0 ile proje kökünden çalıştırın.

```sh
pnpm install --frozen-lockfile
pnpm dev
```

| Proje | Yerel adres | Varsayılan üretim adresi | Tek başına çalıştırma |
| --- | --- | --- | --- |
| `apps/web` | [Tanıtım](http://127.0.0.1:4321/) | `https://mandalaup.com` | `pnpm dev:web` |
| `apps/app` | [Uygulama](http://127.0.0.1:5174/) | `https://app.mandalaup.com` | `pnpm dev:app` |

- `packages/ui` ortak logo bileşenini, görselleri, yazı tiplerini ve temel stilleri içerir.
- `packages/content` pano şablonlarıyla tema listesini içerir.
- `packages/config` sayfa yollarını ve alan adı varsayılanlarını tanımlar.

## Derleme ve yayınlama

Aynı repodan iki ayrı statik site kurulur. İkisi de çalışma alanı kökünden `pnpm install --frozen-lockfile` ile kurulur. Bu sayede ortak paketler kullanılabilir.

| Site | Kök dizinden komut | Yayın dizini | Diğer siteye bağlantı |
| --- | --- | --- | --- |
| Tanıtım | `pnpm build:web` | `apps/web/dist` | `PUBLIC_APP_URL=https://app.mandalaup.com` |
| Uygulama | `pnpm build:app` | `apps/app/dist` | `VITE_WEB_URL=https://mandalaup.com` |

`pnpm build` iki projeyi birden doğrular ve derler. Standart komutlar için pnpm yeterlidir. Turborepo çalıştırılabilen ortamlarda `pnpm build:turbo` önbellekli derleme seçeneğidir.

Geliştirme sırasında yerel adresler, üretim derlemesinde tablodaki alan adları kullanılır. Adresleri değiştirmek için ilgili projenin `.env.example` dosyasından `.env.local` oluşturun veya yayın ortamında değişkeni tanımlayın. Adresler protokol içermeli ve alt yol içermemelidir. Değişiklikten sonra yeniden derleyin. Bu değerler tarayıcıya gider, gizli bilgi koymayın.

`pnpm preview` son derlemeleri yerelde sunar. Önce geliştirme sunucularını durdurun. Yerel bağlantılarla çalışmak için pnpm dev kullanın. Yayın derlemesi örnek geliştirme adreslerini üretim alan adlarına çevirir. Uygulama için VITE_SUPABASE_URL (HTTPS) ve VITE_SUPABASE_ANON_KEY (publishable veya anon) zorunludur. Tanıtım sitesinde PUBLIC_OPERATOR_NAME ve PUBLIC_SUPPORT_EMAIL değerlerini yayın öncesinde tanımlayın. Üretim adreslerini dışarıya istek atmadan sınamak için `pnpm test:dist` kullanın.

Tanıtım sitesinde statik dosya sunumu yeterlidir. Uygulamada dosya olarak bulunmayan yollar `/index.html` dosyasına 200 durumuyla dönmelidir. Bunun için `apps/app/public/_redirects` ve `apps/app/vercel.json` bulunur. Vercel'de uygulama proje kökü olarak `apps/app` seçilirse derleme komutu `pnpm build`, çıktı dizini `dist` olur. Alan adlarının ve DNS'in bağlanması yayın ortamına aittir.

## Sayfalar ve hesap önizlemesi

| Sayfa | Uygulama adresindeki yol |
| --- | --- |
| Giriş, kayıt ve doğrulama | `/giris`, `/kayit`, `/eposta-dogrula`, `/hesap-hazir` |
| Şifre yenileme | `/sifremi-unuttum`, `/sifre-baglantisi`, `/sifre-sifirla`, `/sifre-yenilendi`, `/baglanti-suresi-doldu` |
| Kişisel uygulama | `/`, `/pano`, `/bugun`, `/analizler`, `/kurulum` |
| Yönetim paneli | `/admin` · [Kurulum, erişim ve ölçüm tanımları](docs/yonetim.md) |

Tanıtım sitesindeki eski `/app`, `/app/pano` gibi adresler ve hesap bağlantıları uygulama alan adına yönlendirilir. Uygulama da eski `/app` önekini tanır. Yerelde eski panoyu görmek için önceden kullandığınız ana makine adını ve 5174 portunu koruyun. Alan adı değişirse tarayıcı kayıtları otomatik taşınmaz.

Supabase değişkenleri boşsa uygulama yerel verilerle açılır. Hesap formları önizleme olarak çalışır. Bu modda gerçek şifre kullanmayın.

## Supabase kurulumu

1. Yerel kurulumda `supabase/.env.example` örneğindeki Google OAuth değişkenlerini tanımlayın veya yerel Google sağlayıcısını devre dışı bırakın. Supabase CLI ile `supabase start` çalıştırın. Mevcut bir projede eksik geçişleri sırayla uygulayın. `20261230000200` ve `20261230000300` ayrı işlemlerde uygulanmalıdır. `20261230000400` uygulama tablolarına gerekli izinleri verir. Kullanıcıya özel satır erişimini RLS politikaları belirler.
2. `apps/app/.env.local` içinde `VITE_SUPABASE_URL` ve `VITE_SUPABASE_ANON_KEY` değerlerini ayarlayın. İstemciye yalnızca herkese açık anahtar verin. Supabase Data API ayarlarında `api` şemasını ve Auth ayarlarında uygulamanın yönlendirme adreslerini tanımlayın. Yerel değerler `supabase/config.toml` içinde bulunur.
3. E-posta şablonları `supabase/templates` altında, hesap silme ve hatırlatma işlevleri `supabase/functions` altındadır. Uzak ortam için ayrıca yapılandırılıp dağıtılmaları gerekir. Yerel veritabanı testlerini `supabase test db` ile çalıştırabilirsiniz.

Oturum açıldığında pano ve arşivler hesaptan yüklenir. IndexedDB önbelleği ve bekleyen değişiklikler kullanıcıya özeldir. Yeni bir pano oluşturmak için bağlantı gerekir. Mevcut pano üzerinde çevrimdışı yapılan değişiklikler bağlantı geri geldiğinde gönderilir. Hesapta pano yoksa daha önce tarayıcıda kaydedilen kişisel panoyu aktarma seçeneği sunulur.

Tanıtım sayfasındaki örnekte yalnızca alt hedef seçip ilgili eylemleri görebilirsin. Bu seçim kaydedilmez. Görsellerin kaynağı `tests/marketing.mjs` ile yerel örnek verilerden alınan ekran görüntüleridir.

## İlk kullanım

- Supabase bağlıyken henüz panon yoksa **Pano oluştur ve başla** ile kurulumu aç. İstersen önce **Örneği incele** ile Kişisel Gelişim panosuna göz at. **Şablonu kullan** ile hedefleri ve eylemleri kendi planına uyarlayabilirsin. Örneğin ilerleme kayıtları aktarılmaz.
- Ana hedefini, süreni, en az bir alt hedefini ve eylemini belirle. Misafir olarak ilerlersen son adımda kayıt olabilir veya giriş yapabilirsin. Mevcut hesabında pano varsa korunur. Supabase devre dışıyken yerel önizleme örnek panoyla başlar.
- Ücretsiz hesapta tek aktif pano sınırı veritabanında uygulanır. Ana sayfadaki üç noktadan veya profil ayarlarındaki **Pano yönetimi** bölümünden mevcut panoyu yeniden kurabilir veya silebilirsin.
- **Panom** sekmesinde bir kareye dokunarak ilgili 3 × 3 bloğa odaklan. Sağ panelden adları, notları ve eylem planlarını düzenle. **Esc** paneli kapatır. İkinci basışta tam panoya dönersin.
- Üst menüdeki tema düğmesinden Mürekkep, Gece, Lavanta, Orman, Sakura veya Monokrom görünümünü seçebilirsin. Profil ayarları ayrıca fotoğraf, isim, haftanın ilk günü ve hareket tercihlerini içerir. **Ctrl + K** veya **⌘ + K** pano içinde arama yapar.

## Eylem planları

Dönemi ana hedefte seçin. Başlangıç varsayılan olarak bugündür. 3 ay, 6 ay, 1 yıl, 2 yıl veya özel tarih seçilebilir. İki uç da dahildir. Kurulumda tanımlanan eylemler tüm dönemi, sonra eklenenler en erken eklendikleri günü esas alır. Günde en fazla bir kayıt tutulur.

| Plan | İşleyiş |
| --- | --- |
| Her gün | Dönemdeki tüm günler |
| Haftanın belirli günleri | Döneme denk gelen seçili günler |
| Haftalık tekrar | Haftada 1–7 farklı gün, ilk ve son hafta mevcut gün sayısıyla sınırlı. Haftanın başlangıcı profil ayarına bağlıdır. |
| Toplam tekrar | Dönem içinde farklı günlerde sabit sayıda tekrar |
| Tek seferlik | Dönemde bir defa, kullanıcı gününü kendisi belirler |

Süre değişince toplam tekrar ve tek seferlik hedefler sabit kalır. Günlük ve haftalık hedefler yeniden hesaplanır. Geçen süre tamamlanmış günlerin oranıdır. Tempo karşılaştırması günlük planda dünü, haftalık tekrarda kapanmış haftaları, sabit sayıda tekrarda eşit dağılımı temel alır. Tek seferlik işlerin ara tarihi yoktur.

Dönem sonunda Genel bakış ekranında sonuç, uzatma ve arşiv seçenekleri görünür. Kişisel panolar yenisi kurulunca arşive alınır. Arşivdeki panolar Pano yönetiminden incelenebilir. Tek aktif pano sınırı korunur.

Yalnızca eylemler işaretlenebilir. Ana hedef ve alt hedefler ilerleme özetidir. Her eylemin oranı, plana uyan kayıtların hedef gün sayısına bölünmesiyle bulunur ve %100 ile sınırlanır. Plan dışına çıkan eski kayıtlar geçmişte kalır. Adı olan eylemler alt hedefi, adı veya eylemi olan alt hedefler ana hedefi eşit ağırlıkla etkiler.

## Yerel veriler

Supabase devre dışıyken veriler geçerli tarayıcıdaki `localStorage` içinde `mandala-v3` anahtarında tutulur. İlk açılışta v2 veya v1 verisinden geçiş yapılır. Eski kayıtlar değiştirilmez. Önceki panonun başlangıcı eski tarihlerden alınır, bitişi geçiş gününden bir yıl sonrası olacak şekilde ayarlanır. Ana hedef üzerinden değiştirilebilir. Önceki tarihli tek seferlik eylemler artık esnektir. Tekrar aralıkları değiştiği için yüzdeler yeniden hesaplanır. Önceki sürümdeki ilk kişisel pano, yoksa ilk örnek pano etkinleştirilir. Eski `mandala-v1` kaydı korunur. Tarayıcı verilerini silmek kayıtları kaldırır. Farklı portlar ve alan adları farklı kayıtlar kullanır.

## Doğrulama

- `pnpm test` planlama, ilerleme ve kayıt testlerini çalıştırır.
- `pnpm test:analytics` iki ayrı alan adında izin, ziyaret eşleştirme ve izni geri alma akışlarını Chrome ile sınar.
- `pnpm test:onboarding` ayrı bir Vite sunucusunda misafir kurulumu, kayıt, Google dönüşü ve panonun korunmasını denetler. Chrome ve yerel Supabase yanıtları kullanır. Gerçek hesap oluşturmaz.
- `pnpm test:browser` tanıtım sunucusu açıkken geçici bir yerel Vite sunucusu ve Chrome ile masaüstü, mobil, hesap akışları ve eski adresleri sınar. Adresleri `MANDALA_URL` ve `MANDALA_WEB_URL` ile değiştirebilirsiniz.
- `pnpm test:dist` derlenmiş iki siteyi geçici Chrome oturumunda yerel dosyalardan açar. Özel alan adları kullanıyorsanız derlemedeki `PUBLIC_APP_URL` ve `VITE_WEB_URL` değerlerini bu komutun ortamında da tanımlayın.
- `node tests/look.mjs` ve `node tests/marketing.mjs` yerel uygulamanın ekran görüntülerini `test-results/` altında oluşturur.
- `pnpm test:offline` üretim derlemesinden sonra çevrimdışı açılış ve taslak kurtarma akışını Chrome ile sınar.

## Cihaz tercihleri

Kurulum taslakları, görünüm ayarları ve günlük notlar kullanılan tarayıcıda saklanır. E-posta hatırlatmalarının sunucu kurulumu ayrıdır. Çevrimdışı başlangıç için üretim sürümünün ilk açılışında bağlantı gerekir.

Tanıtım sitesinde `PUBLIC_WEB_URL` paylaşım ve site haritası adresini, `PUBLIC_SUPPORT_EMAIL` isteğe bağlı destek bağlantısını, `PUBLIC_OPERATOR_NAME` site işletmecisinin görüntülenen adını belirler.
