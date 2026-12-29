# Mandala

İki bağımsız frontend aynı pnpm çalışma alanında bulunur. Tanıtım sitesi Astro ile statik HTML üretir. Örnek pano, ürün tanıtımı ve tema seçici React bileşenleridir. Hesap ekranları ve kişisel pano ayrı bir React ve Vite uygulamasıdır. Backend yoktur.

## Yerel geliştirme

Node.js 24 ve pnpm 11.25.0 ile proje kökünden çalıştırın.

```sh
pnpm install --frozen-lockfile
pnpm dev
```

| Proje | Yerel adres | Varsayılan üretim adresi | Tek başına çalıştırma |
| --- | --- | --- | --- |
| `apps/web` | [Tanıtım](http://127.0.0.1:4321/) | `https://mandala.com` | `pnpm dev:web` |
| `apps/app` | [Uygulama](http://127.0.0.1:5174/) | `https://app.mandala.com` | `pnpm dev:app` |

- `packages/ui` ortak logo bileşenini, görselleri, yazı tiplerini ve temel stilleri içerir.
- `packages/content` pano şablonlarıyla tema listesini içerir.
- `packages/config` sayfa yollarını ve alan adı varsayılanlarını tanımlar.

## Derleme ve yayınlama

Aynı repodan iki ayrı statik site kurulur. İkisi de çalışma alanı kökünden `pnpm install --frozen-lockfile` ile kurulur. Bu sayede ortak paketler kullanılabilir.

| Site | Kök dizinden komut | Yayın dizini | Diğer siteye bağlantı |
| --- | --- | --- | --- |
| Tanıtım | `pnpm build:web` | `apps/web/dist` | `PUBLIC_APP_URL=https://app.mandala.com` |
| Uygulama | `pnpm build:app` | `apps/app/dist` | `VITE_WEB_URL=https://mandala.com` |

`pnpm build` iki projeyi birden doğrular ve derler. Standart komutlar için pnpm yeterlidir. Turborepo çalıştırılabilen ortamlarda `pnpm build:turbo` önbellekli derleme seçeneğidir.

Geliştirme sırasında yerel adresler, üretim derlemesinde tablodaki alan adları kullanılır. Adresleri değiştirmek için ilgili projenin `.env.example` dosyasından `.env.local` oluşturun veya yayın ortamında değişkeni tanımlayın. Adresler protokol içermeli ve alt yol içermemelidir. Değişiklikten sonra yeniden derleyin. Bu değerler tarayıcıya gider, gizli bilgi koymayın.

`pnpm preview` son derlemeleri yerelde sunar. Önce geliştirme sunucularını durdurun. Siteler arası geçişleri de yerelde tutmak için derlemeden önce her iki projenin örnek yerel adreslerini kullanın. Üretim adreslerini dışarıya istek atmadan sınamak için `pnpm test:dist` kullanın.

Tanıtım sitesinde statik dosya sunumu yeterlidir. Uygulamada dosya olarak bulunmayan yollar `/index.html` dosyasına 200 durumuyla dönmelidir. Bunun için `apps/app/public/_redirects` ve `apps/app/vercel.json` bulunur. Vercel'de uygulama proje kökü olarak `apps/app` seçilirse derleme komutu `pnpm build`, çıktı dizini `dist` olur. Alan adlarının ve DNS'in bağlanması yayın ortamına aittir.

## Sayfalar ve hesap önizlemesi

| Sayfa | Uygulama adresindeki yol |
| --- | --- |
| Giriş, kayıt ve doğrulama | `/giris`, `/kayit`, `/eposta-dogrula`, `/hesap-hazir` |
| Şifre yenileme | `/sifremi-unuttum`, `/sifre-baglantisi`, `/sifre-sifirla`, `/sifre-yenilendi`, `/baglanti-suresi-doldu` |
| Kişisel uygulama | `/`, `/pano`, `/bugun`, `/analizler`, `/kurulum` |

Tanıtım sitesindeki eski `/app`, `/app/pano` gibi adresler ve hesap bağlantıları uygulama alan adına yönlendirilir. Uygulama da eski `/app` önekini tanır. Yerelde eski panoyu görmek için önceden kullandığınız ana makine adını ve 5174 portunu koruyun. Alan adı değişirse tarayıcı kayıtları otomatik taşınmaz.

Hesap sayfaları yalnızca arayüz önizlemesidir. Boş form ile sonraki adımı görebilirsin. Formlar kimlik bilgilerini kaydetmez veya sunucuya göndermez. Gerçek şifre kullanma. Doğrulama, oturum açma ve kapatma, hesap değişiklikleri, silme ve hatırlatmalar için sunucu entegrasyonu yoktur. Çıkış düğmesi yalnızca giriş sayfasına döner. Uygulama yolları herkese açık kalır.

Tanıtım sayfasındaki örnekte yalnızca alt hedef seçip ilgili eylemleri görebilirsin. Bu seçim kaydedilmez. Görsellerin kaynağı `tests/marketing.mjs` ile yerel örnek verilerden alınan ekran görüntüleridir.

## İlk kullanım

- Ana sayfada bir örnek pano bulunur. **Panonu kur** ile sıfırdan veya bir şablonla başla. Ana hedefi ve süreyi belirle. En az bir alt hedef ve bir eylem gir. Son kontrolde onay verene dek mevcut pano değişmez.
- Ücretsiz sürümün tek pano sınırı bu tarayıcıdaki uygulama verisine uygulanır. Hesap veya sunucu tarafında kota denetimi yoktur. Ana sayfadaki üç noktadan veya profil ayarlarındaki **Pano yönetimi** bölümünden mevcut panoyu JSON olarak indirebilir, yeniden kurabilir veya silebilirsin.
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

Dönem sonunda Genel bakış ekranında sonuç, uzatma ve arşiv seçenekleri görünür. Kişisel panolar yenisi kurulunca arşive alınır. Arşivden JSON indirilebilir. Tek aktif pano sınırı korunur.

Yalnızca eylemler işaretlenebilir. Ana hedef ve alt hedefler ilerleme özetidir. Her eylemin oranı, plana uyan kayıtların hedef gün sayısına bölünmesiyle bulunur ve %100 ile sınırlanır. Plan dışına çıkan eski kayıtlar geçmişte kalır. Adı olan eylemler alt hedefi, adı veya eylemi olan alt hedefler ana hedefi eşit ağırlıkla etkiler.

## Yerel veriler

Veriler geçerli tarayıcıdaki `localStorage` içinde `mandala-v3` anahtarında tutulur. İlk açılışta v2 veya v1 verisinden geçiş yapılır. Eski kayıtlar değiştirilmez. Önceki panonun başlangıcı eski tarihlerden alınır, bitişi geçiş gününden bir yıl sonrası olacak şekilde ayarlanır. Ana hedef üzerinden değiştirilebilir. Önceki tarihli tek seferlik eylemler artık esnektir. Tekrar aralıkları değiştiği için yüzdeler yeniden hesaplanır. Önceki sürümdeki ilk kişisel pano, yoksa ilk örnek pano etkinleştirilir. Eski `mandala-v1` kaydı korunur ve **Pano yönetimi** ekranından ayrıca indirilebilir. JSON indirme dışa aktarma içindir. Otomatik içe aktarma, sunucu ve cihazlar arası eşitleme yoktur. Tarayıcı verilerini silmek kayıtları kaldırır. Farklı portlar ve alan adları farklı kayıtlar kullanır.

## Doğrulama

- `pnpm test` planlama, ilerleme ve kayıt testlerini çalıştırır.
- `pnpm test:browser` iki geliştirme sunucusu ve Chrome ile masaüstü, mobil, hesap akışları ve eski adresleri sınar. Adresleri `MANDALA_URL` ve `MANDALA_WEB_URL` ile değiştirebilirsiniz.
- `pnpm test:dist` derlenmiş iki siteyi geçici Chrome oturumunda yerel dosyalardan açar. Özel alan adları kullanıyorsanız derlemedeki `PUBLIC_APP_URL` ve `VITE_WEB_URL` değerlerini bu komutun ortamında da tanımlayın.
- `node tests/look.mjs` ve `node tests/marketing.mjs` yerel uygulamanın ekran görüntülerini `test-results/` altında oluşturur.
