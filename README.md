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
