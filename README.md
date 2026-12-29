<<<<<<< HEAD
# BuildYou

BuildYou, büyük bir hedefi küçük hedeflere ve günlük alışkanlıklara ayıran bir hedef planlama uygulamasıdır. Şu anda yalnızca **frontend** vardır; hesap açma, sunucu ve veritabanı henüz eklenmedi.

## Hızlı başlangıç

Bilgisayarında Node.js 20.19+ veya 22.12+ ve npm kurulu olmalı. Terminali bu projenin kök klasöründe aç:

```bash
cd frontend
npm install
npm run dev
```

Vite'ın terminalde yazdığı yerel adresi tarayıcıda aç. Yayına hazır sürümü kontrol etmek için:

```bash
npm run build
npm run preview
```

`npm run build` önce TypeScript kontrolünü yapar, sonra üretim dosyalarını `frontend/dist/` içine yazar. `node_modules/` ve `dist/` oluşturulan klasörlerdir; kaynak kod değildir.

Kod yazdıktan sonra `npm run format` ile dosyaları düzenle. `npm run format:check` biçimi değiştirmeden kontrol eder.

## Uygulamada ne var?

1. **Genel bakış** (`/#/charts`): Chartları adları ve ilerlemeleriyle listeler. Bir chart seçildiğinde hedef planı açılır.
2. **Chart ekranı** (`/#/plan`): 81 karelik planı, analiz alanını ve hedef ayrıntılarını gösterir. Küçük hedefe basınca yalnızca o hedefin 3×3 karesi odaklanır. Alışkanlığa basınca tam plan açık kalır ve takvim paneli görünür.

Sağ panelde bir alışkanlığa ad ve kaç kez yapılacağına dair hedef verilir. Takvimden bir gün seçilip **Yapıldı** denildiğinde o alışkanlığın gerçekleşen tekrar sayısı artar. Aynı gün tekrar işaretlenirse kayıt kaldırılır.

## Klasör yapısı

```text
9x9/
├─ README.md                    Bu rehber
└─ frontend/                   React + Vite + TypeScript uygulaması
   ├─ index.html               Tarayıcı giriş noktası
   ├─ package.json             Komutlar ve bağımlılıklar
   └─ src/
      ├─ main.tsx              React'i başlatır, CSS sırasını belirler
      ├─ app/                  Sayfa seçimi, üst menü ve uygulama verisi
      ├─ pages/
      │  ├─ OverviewPage.tsx   Genel bakış ekranı
      │  └─ ChartPage.tsx      Chart ekranı ve kendi UI durumu
      ├─ domain/goal/          Hedef türleri, alanlar, hesaplar ve kayıt
      ├─ features/
      │  ├─ board/             81 karelik plan ve 3×3 odak
      │  ├─ charts/            Chart seçici ve yeni chart penceresi
      │  ├─ goals/             Hedef yan paneli ve takvim
      │  └─ progress/          Analiz ve ilerleme göstergeleri
      ├─ shared/               Birden çok özellikte kullanılan küçük parçalar
      ├─ styles/               Global stil katmanları
      └─ assets/               Arka plan görseli
```

`app/App.tsx` chart verisini ve ekran geçişini yönetir. `ChartPage.tsx` yalnızca chart ekranına ait seçim, odak, panel ve takvim durumunu yönetir. İlerleme hesabı UI bileşenlerine yazılmaz; `domain/goal/progress.ts` içindeki saf fonksiyonlardan alınır. Tarayıcıya kayıt `domain/goal/storage.ts` içindedir.

## İlerleme hesabı

Görselde sekiz küçük hedefin her birinin çevresinde sekiz alışkanlık vardır: toplam **64 alışkanlık**. Dış blokların ortasındaki küçük hedefler ile ana hedefin çevresindeki sekiz kare aynı hedeflerin iki görünümüdür; ayrı kayıt oluşturmazlar.

```text
Alışkanlık = min(yapılan gün sayısı / hedef tekrar, 1)
Küçük hedef = çevresindeki 8 alışkanlığın ortalaması
Ana hedef = 8 küçük hedefin ortalaması
```

Örnek: Hedefi 20 tekrar olan bir alışkanlık bir gün yapıldığında kendisi **%5**, küçük hedefi **%0,625**, ana hedefi **%0,078125** ilerletir. Arayüz bu sayıları okunabilir biçimde yuvarlar; hesaplarda tam değer kullanılır.

## Nereden değişiklik yapmalı?

| İhtiyaç | Dosya veya klasör |
| --- | --- |
| Genel bakış metni ve chart listesi | `frontend/src/pages/OverviewPage.tsx` |
| Chart ekranındaki yerleşim ve etkileşim | `frontend/src/pages/ChartPage.tsx` |
| Karelerin içeriği ve tıklama davranışı | `frontend/src/features/board/components/` |
| Yan panel ve takvim | `frontend/src/features/goals/components/` |
| İlerleme matematiği | `frontend/src/domain/goal/progress.ts` |
| Sekiz alanın adı ve renkleri | `frontend/src/domain/goal/areas.ts` |
| Yerel kayıt ve eski veri aktarımı | `frontend/src/domain/goal/storage.ts` |
| Görünüm ve animasyonlar | `frontend/src/styles/` |

Yeni bir özellik eklerken önce ilgili `features/` klasörüne koy. Birden fazla özellik gerçekten kullanacaksa `shared/` altına taşı. Yeni bir ekran gerekiyorsa `pages/` altında oluştur ve geçişini `app/routes.ts` ile `app/App.tsx` içinde tanımla. Hesaplama ve veri kurallarını bileşenlere dağıtma; `domain/` içinde tut. Değişiklikten sonra `npm run format`, `npm run build` çalıştır ve ilgili akışı tarayıcıda dene.

## Veri ve şu anki sınırlar

Chartlar tarayıcının `localStorage` alanında `buildyou-plan-v1` anahtarıyla saklanır. Önceki sürümün verisi açılışta okunur. Veriler aynı tarayıcı ve aynı yerel adresle sınırlıdır; port değiştirmek ayrı bir depolama alanı açar. Henüz kullanıcı hesabı, cihazlar arası eşitleme veya yedekleme yoktur. İleride backend eklendiğinde kayıt katmanı `domain/goal/storage.ts` çevresinden değiştirilebilir; sayfaların ilerleme hesabını yeniden yazmak gerekmez.
=======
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

- Ana sayfada bir örnek pano bulunur. **Panonu kur** ile sıfırdan veya bir şablonla başla. Bir ana hedef, en az bir alt hedef ve ilk eylemi gir. Son kontrolde onay verene dek mevcut pano değişmez.
- Ücretsiz sürümün tek pano sınırı bu tarayıcıdaki uygulama verisine uygulanır. Hesap veya sunucu tarafında kota denetimi yoktur. Ana sayfadaki üç noktadan veya profil ayarlarındaki **Pano yönetimi** bölümünden mevcut panoyu JSON olarak indirebilir, yeniden kurabilir veya silebilirsin.
- **Panom** sekmesinde bir kareye dokunarak ilgili 3 × 3 bloğa odaklan. Sağ panelden adları, notları ve eylem planlarını düzenle. **Esc** paneli kapatır. İkinci basışta tam panoya dönersin.
- Üst menüdeki tema düğmesinden Mürekkep, Gece, Lavanta, Orman, Sakura veya Monokrom görünümünü seçebilirsin. Profil ayarları ayrıca fotoğraf, isim, haftanın ilk günü ve hareket tercihlerini içerir. **Ctrl + K** veya **⌘ + K** pano içinde arama yapar.

## Eylem planları

| Plan | İşleyiş |
| --- | --- |
| Tek sefer | Seçilen tarihte yalnızca bir kez işaretlenebilir. |
| Haftalık program | İlk günden itibaren belirlenen hafta sayısı boyunca seçilen günler sayılır. Örneğin 4 hafta × 3 gün, 12 tekrar eder. Kaçırılan günler süreyi uzatmaz. |
| Toplam tekrar | Süre sınırı olmadan farklı günlerde birer kez yapılır. Bugün sayfasındaki esnek eylemlerden veya eylem takviminden işaretlenir. |
| Hedefe kadar tekrar | Yalnızca eski sürümdeki haftalık planlarda görünür. Eski hedef sayısına ulaşılana kadar sürer. |

Yalnızca eylemler işaretlenebilir. Ana hedef ve alt hedefler ilerleme özetidir. Her eylemin oranı, plana uyan kayıtların hedef gün sayısına bölünmesiyle bulunur ve %100 ile sınırlanır. Plan dışına çıkan eski kayıtlar geçmişte kalır. Adı olan eylemler alt hedefi, adı veya eylemi olan alt hedefler ana hedefi eşit ağırlıkla etkiler.

## Yerel veriler

Veriler geçerli tarayıcıdaki `localStorage` içinde `mandala-v2` anahtarında tutulur. Önceki sürümdeki ilk kişisel pano, yoksa ilk örnek pano etkinleştirilir. Eski `mandala-v1` kaydı korunur ve **Pano yönetimi** ekranından ayrıca indirilebilir. JSON indirme dışa aktarma içindir. Otomatik içe aktarma, sunucu ve cihazlar arası eşitleme yoktur. Tarayıcı verilerini silmek kayıtları kaldırır. Farklı portlar ve alan adları farklı kayıtlar kullanır.

## Doğrulama

- `pnpm test` planlama, ilerleme ve kayıt testlerini çalıştırır.
- `pnpm test:browser` iki geliştirme sunucusu ve Chrome ile masaüstü, mobil, hesap akışları ve eski adresleri sınar. Adresleri `MANDALA_URL` ve `MANDALA_WEB_URL` ile değiştirebilirsiniz.
- `pnpm test:dist` derlenmiş iki siteyi geçici Chrome oturumunda yerel dosyalardan açar. Özel alan adları kullanıyorsanız derlemedeki `PUBLIC_APP_URL` ve `VITE_WEB_URL` değerlerini bu komutun ortamında da tanımlayın.
- `node tests/look.mjs` ve `node tests/marketing.mjs` yerel uygulamanın ekran görüntülerini `test-results/` altında oluşturur.
>>>>>>> 029dbd6de10004d02aefe1c671127f0493ebe429
