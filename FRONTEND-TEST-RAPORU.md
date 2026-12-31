# Mandala · Frontend test raporu

**Yayın öncesinde ilk üç iş** uzun notların kesilmesini engellemek, düzenlemeleri tarayıcının Geri düğmesine karşı korumak ve e-posta değişiminde yanlış başarı mesajını kaldırmak. İlk ve üçüncü sorunu gerçek yerel Supabase hesabında, ikinciyi hem Chrome hem Edge'de doğruladım.

## Kapsam ve sayılar

| Test grubu | Sonuç |
| --- | --- |
| Chrome 159.0.8154.113 | 102 kontrolde 90 geçti, 12 beklenen sonucu vermedi |
| Edge 159.0.4402.78 | Aynı 102 kontrolde aynı 90 başarı ve 12 sapma |
| Chrome ve geçici Supabase hesabı | 13 ek kontrolde 9 geçti, 4 başarısız |
| Ekran yerleşimleri | Tarayıcı başına 24 sayfa veya durum × 6 ölçü. Toplam 288 görünümde sayfa düzeyinde yatay taşma veya boş içerik yok |
| Erişilebilirlik | Her tarayıcıda 11 temel görünüm ve 6 temalı kurulum ekranı, axe-core 4.10.3 |
| Derleme ve mevcut kontroller | Astro kontrolü, 18 statik sayfanın üretimi, Vite, TypeScript, 10 model testi ve eski frontend dizinindeki 10 Vitest testi geçti |

İki tarayıcıdaki tekrarı bir kez sayınca **115 kontrolden 99'u geçti ve 16'sı beklenen sonucu vermedi**. Bu 16 sonuç içinde aynı sorunu farklı adımlarda ölçen kontroller ile site haritası ve JavaScript kapalıyken gösterilecek içerik gibi ürün tercihleri de var. Erişilebilirlik taraması, yerleşim ölçümleri ve önceki test paketleri bu sayıya dahil değil. [Kontrol bazında sonuçlar](docs/frontend-qa/results.json)

Ölçüler 320×568, 390×844, 768×1024, 844×390, 1366×768 ve 1920×1080 piksel. Dar ekranda doğrudan açılışı, açık ekranı yeniden boyutlandırmayı ve dokunma olaylarını ayrıca denedim. Her iki tarayıcı da Chromium tabanlı.

## 1. Veri kaybı ve hesap işlemleri

### F01 · Yüksek · Not kaydedilmiş görünüyor, sonu siliniyor

**Tekrar.** Kişisel panoda ana hedefi aç, Notlar alanına 2.010 karakter gir ve kaydet. Aynı paneli yeniden açınca 2.010 karakter görünüyor. Sayfayı yenileyip sunucudan yükleyince 2.000 karakter kalıyor. Kaydetme isteği başarıyla dönüyor.

**Neden ve çözüm.** [Notlar alanında](apps/app/src/BoardView.tsx#L577) sınır yok. [RPC](supabase/migrations/20261230000300_goal_periods.sql#L519) pano, alt hedef ve eylem notlarını 2.000 karakterde kesiyor. İki uç aynı sınırı kullanmalı. Sayaç, yapıştırma uyarısı ve kaydetmeden önce doğrulama eklenmeli. İçe aktarılan uzun notlara da uygulanmalı. 1.999, 2.000, 2.001 karakter ve emoji içeren notlar yenileme sonrası karşılaştırılmalı. Tarayıcıda doğrudan ana hedef notunu ölçtüm.

### F02 · Yüksek · Tarayıcıda Geri kaydedilmemiş düzenlemeyi atıyor

**Tekrar.** Genel bakıştan Panom'a git. Bir eylem aç, not yaz. Esc onay soruyor. Tarayıcının Geri düğmesi doğrudan Genel bakışa dönüyor. Paneldeki değişiklik kayboluyor. Alt kısımdaki Vazgeç de doğrudan kapanıyor. Vazgeç açık bir iptal komutu olduğu için bu ikinci davranışı tutarlılık kararı olarak değerlendiriyorum.

**Düzeltme.** [Geçmiş olayını](apps/app/src/App.tsx#L285) ve [panelden çıkışları](apps/app/src/BoardView.tsx#L404) aynı değişiklik kontrolünden geçirin. Önce düzenlemeyi koruyun. Kullanıcı çıkışı iptal ederse metin, takvim işaretleri ve odak yerinde kalmalı.

### F03 · Yüksek · E-posta değişmeden başarı bildiriliyor

**Tekrar.** Profil → Hesap ve güvenlik → E-posta adresi. Yeni adresin kodunu girince “E-posta adresin güncellendi.” mesajı geldi. Yenileme sonrası eski adres görünüyordu. Yerel Auth çift onay istiyor. Önceki [backend testinde](BACKEND-TEST-RAPORU.md) eski adrese gelen ikinci kodun değişimi tamamladığını doğruladım.

**Düzeltme.** [Hesap panelinde](apps/app/src/Account.tsx#L605) iki adresin onay durumunu gösterin. Başarıdan önce hesabı yeniden okuyup hedef adresi kontrol edin. Kullanıcı kapatıp dönerse işlemi sürdürebilmeli.

### F04 · Yüksek · Bozuk yerel veri boş ekrana veya eski kaydın üzerine yazılmasına yol açıyor

Yalnızca yerel önizleme modundaki geçici tarayıcı profilinde iki durum denedim. `mandala-v3` değeri `{}` olduğunda `profile.appearance` okunamadı ve sayfa boş kaldı. Yarım kalmış JSON için uygulama örnek panoyla açıldı, bozuk ham kayıt aynı anahtara yazılan örnek veriyle değiştirildi. Bu davranışın bulut hesabındaki veriyi sildiğine dair bulgu yok.

[Okuma](apps/app/src/App.tsx#L103) sonrasında veri yapısını doğrulayın. Kurtarılamayan kaydı ayrı anahtarda koruyun, [otomatik yazmayı](apps/app/src/App.tsx#L452) durdurun. Ham veriyi indir, yedekten yükle ve sıfırla seçenekleri sunun.

### F05 · Yüksek · Boş JSON yedeği mevcut panonun yerini alabiliyor

Geçerli biçimde 8 alt hedef ve 64 eylem yuvasına sahip, ancak tüm adları boş bir yedek hazırladım. Normal kurulum en az bir alt hedef ve eylem istiyor. Geri yükleme “0 alt hedef · 0 eylem” ile onaydan sonra boş panoyu oluşturdu. Önceki pano arşivlendi. Bu işlem kullanıcı onayı gerektiriyor.

[JSON doğrulaması](apps/app/src/Backup.tsx#L16) ile [son kontrol](apps/app/src/Setup.tsx#L143) ortak bir kural kullanmalı. Boş pano desteği tercih edilirse bu durum son adımda açıkça belirtilmeli. [Ekran görüntüsü](docs/frontend-qa/empty-backup.png)

## 2. Etkileşim ve tasarım tutarlılığı

| No | Öncelik | Tekrar ve gözlem | Önerilen değişiklik |
| --- | --- | --- | --- |
| F06 | Yüksek | Eylemde notu değiştir, çöp kutusuna, ardından paneldeki × düğmesine bas. “Kaydetmeden çık” ve “Eylemi sil” aynı anda görünüyor. Ekranda üç Vazgeç düğmesi var. [Görüntü](docs/frontend-qa/decisions.png) | [İki bağımsız onay](apps/app/src/BoardView.tsx#L446) yerine tek karar durumu tutun. Yalnızca etkin onayın düğmeleri erişilebilir olsun. |
| F07 | Orta | 844×390 yatay ekranda otomatik görünümle pano açılıp 390×844 dikeye dönünce 81 hücre kalıyor. 380 piksel alana 766 piksel içerik geliyor. Aynı adreste yenileme 9 hücre gösteriyor. [Dönüş sonrası](docs/frontend-qa/portrait-after-rotation.png) · [Yenileme sonrası](docs/frontend-qa/portrait-fresh.png) | [Görünüm tercihi](apps/app/src/BoardView.tsx#L73) yalnızca ilk açılışta ölçülüyor. Otomatik modda ekran değişimini izleyin. Elle seçilen 9×9'u koruyun. |
| F08 | Orta | Profil → Hatırlatmalar'da saati temizleyip kaydet. Sunucu reddediyor, panel bağlantıyı kontrol etmeyi öneriyor. Aynı ekran görüntüsünde önceki avatar işleminden kalan başarı bildirimi de görünüyor. [Görüntü](docs/frontend-qa/reminder-empty.png) | [Saat alanını](apps/app/src/Account.tsx#L622) gönderimden önce doğrulayın. Aktif günlük hatırlatmada boş saat kabul edilmemeli. Önceki işlemin bildirimini panel değişiminde temizleyin. |
| F09 | Orta | E-posta doğrulama veya şifre bağlantısı sayfasını yeni sekmede doğrudan aç. Metin aşağıya adres girmeyi istiyor. Adres alanı yok. Adres değiştirme bağlantısı başka sayfaya götürüyor. [Doğrulama](docs/frontend-qa/otp-empty.png) · [Kurtarma](docs/frontend-qa/recovery-empty.png) | [Metni](apps/app/src/Account.tsx#L326) gerçek işlemi anlatacak şekilde değiştirin. Adres yokken kod yerine “E-posta adresini gir” bağlantısını öne çıkarın. |
| F10 | Orta | 9×9 panoda klavyeyle alt hedefe gelip Enter ile yakınlaş. Odak `BODY` üzerine düşüyor. Sağ okla 72 yatay hücre geçişi ise doğru çalıştı. | [Izgara yenilendiğinde](apps/app/src/BoardView.tsx#L202) odağı yeni bloğun merkezine, geri dönüşte önceki hücreye taşıyın. |
| F11 | Orta | Hesap ve güvenlik → Şifreyi değiştir. “Mevcut şifre” alanı tarayıcıya `new-password` olarak bildiriliyor. Otomatik doldurmanın yanlış davranma olasılığı var. | [Password bileşenine](apps/app/src/Account.tsx#L104) açık bir alan türü verin. Mevcut şifre için `current-password` kullanın. Şifre yöneticisiyle ayrıca doğrulayın. |
| F12 | Orta | Panom ve örnek panoda sayfa düzeyinde H1 bulunmuyor. Görsel başlık H2. | [Pano başlığını](apps/app/src/BoardView.tsx#L126) H1 yapıp mevcut görünümünü koruyun. |
| F13 | Düşük | JavaScript kapalıyken tanıtım başlığı ve bağlantılar görünüyor. Uygulama giriş sayfası tamamen boş. | [Uygulama kabuğuna](apps/app/index.html) kısa bir `noscript` açıklaması ve tanıtıma dönüş bağlantısı ekleyin. |
| F14 | Düşük | [Site haritası](apps/web/src/pages/sitemap.xml.ts) yalnızca ana sayfayı içeriyor. Gizlilik ve kullanım sayfaları menüden ulaşılabilir durumda. | Arama sonuçlarında yer almaları isteniyorsa bu iki sayfayı ekleyin. Bu bir kapsam tercihi. |

### F15 · Orta · Altı temada da kurulum önizlemesi zor okunuyor

axe-core, ilk kurulum adımında sekiz karenin içindeki 11 piksellik “8 eylem” metnini her temada düşük kontrast olarak işaretledi. Test aracının bu metin için kullandığı eşik 4,5:1. Değerler ekranın tamamına ait değil, ilgili önizleme metnine ait.

| Mürekkep | Gece | Orman | Lavanta | Sakura | Monokrom |
| ---: | ---: | ---: | ---: | ---: | ---: |
| 2,82:1 | 2,97:1 | 2,96:1 | 3,15:1 | 2,81:1 | 2,68:1 |

[Kurulum önizlemesinde](apps/app/src/Setup.tsx#L366) her tema için zeminle yeterli fark oluşturan ikincil metin rengi kullanın. 320 ve 390 pikselde tekrar ölçün. [Mürekkep](docs/frontend-qa/app-kurulum-390.png) · [Gece](docs/frontend-qa/setup-night.png) · [Monokrom](docs/frontend-qa/setup-mono.png)

### F16 · Düşük · Tanıtım sayfasındaki tema bağlantısı sınırın altında

Temalar bölümündeki küçük üst başlık ve “Bu temayla başla” bağlantısında 4,43:1 ölçüldü. [Kırmızı metin ve krem zemin](apps/web/src/landing.css#L279) birleşimini bu bölümde biraz koyulaştırın. [Mobil örnek](docs/frontend-qa/themes-mobile.png)

## 3. Görsel inceleme ve ürün önerileri

Aşağıdakiler gözle inceleme ve ürün değerlendirmesidir. Bunlara ek başarısız test sayısı vermedim.

1. **Analizlerin zaman aralığını görünür kılın.** Son 7 gün seçiliyken “Güncel seri” 20 gün, “En uzun seri” 7 gün gösteriyor. Kart ve rapor farklı dönemleri ölçüyor. “Bugüne kadarki seri” ve “Seçilen dönemin en uzun serisi” etiketleri karışıklığı azaltır. [Masaüstü](docs/frontend-qa/app-analizler-1366.png) · [Mobil](docs/frontend-qa/app-analizler-320.png)
2. **Dar ekranda uzun metinler.** Büyük yazı ve sıkı satır aralığı açıkken 42 karakterlik kesintisiz ad selamlamayı çok satıra yayıyor. 60 karakterlik benzer hedef adları hücrelerde ayırt edilemiyor. Selamlamayı sınırlandırın. Hücreye dokunulduğunda tam adı erişilebilir tutun. [Genel bakış](docs/frontend-qa/long-home.png) · [Pano](docs/frontend-qa/long-pano.png)
3. **Kayıt ekranında yer kullanımı.** 320×568 ekranda üst görsel, başlık ve Google seçeneği birlikte formun ana düğmesini ilk görünümün altına itiyor. Kısa ekranlarda görsel yüksekliğini ve başlık boşluğunu azaltın. Kaydırarak işlem yapılabiliyor. [Kayıt](docs/frontend-qa/guest-kayit-320.png)
4. **Arşiv sözü ile gerçek saklama süresi.** [Kullanım sayfası](docs/frontend-qa/terms.png) ve [arşiv onayı](apps/app/src/App.tsx#L930) panoyu sonra incelemeyi vadediyor. Önceki backend testinde 30 günden eski arşivlerin de temizlendiği görüldü. Saklama davranışını düzeltip kullanıcıya aynı bilgiyi her iki yerde verin.
5. **CI.** [İş akışı](.github/workflows/ci.yml) eski `frontend` klasörünü test ediyor. Etkin iki uygulama için üretim derlemesi, ana gezinme, mobil görünüm ve erişilebilirlik testlerini ekleyin.

## 4. Çalışan işlevler ve sınır durumları

- **Tanıtım sitesi.** Beş bölüm bağlantısı, mobil menü, dört SSS, üç örnek, sekiz alt hedef, işaretleme ve geri alma, şablon aktarımı, altı tema bağlantısı, tema klavyesi ve üç tanıtım adımı çalıştı. Dört içerik görünümüne ana sayfa, gizlilik, kullanım ve 404 dahildi. 14 eski bağlantı sorgu ve sayfa içi konumu korudu. İki eski bölüm adresi de doğru bilgi sayfasına gitti.
- **Hesaplar.** Dokuz hesap yolu görüntülendi. Eksik ad, geçersiz e-posta, kısa ve uyuşmayan parolalar, kodda harfler, oturumsuz kurtarma, başarısız girişten sonra yeniden deneme ve hesap silme onayı sınandı. Geçici hesapla kayıt, kod ve pano oluşturma geçti. Hasarlı ve 2 MiB üstü görseller reddedildi. Kırpılan avatar yenilemeden sonra göründü ve kaldırılabildi.
- **Kurulum.** Beş adım, şablon değiştirme, taslak sürdürme ve silme, geçersiz örnek numarası, boşluklardan oluşan ad, ters tarihler, tek günlük 29 Şubat dönemi, haftalık 0, −1, 1,5, 7 ve 8 değerleri, tek güne iki tekrar ve misafirden kayda geçiş denendi.
- **Kişisel pano.** 3×3, 9×9, odaklanma, arama, Türkçe büyük İ, boş sonuç, takvim, işaret kaldırma, geri al, genişletme, PNG indirme, arşiv, silme onayı, dönem uzatma ve eski yerel veri dönüşümü çalıştı. Yazdırma stilinde üst menü gizleniyor. Gerçek yazıcı çıktısı kontrol edilmedi.
- **Bugün ve Analizler.** Gelecek gün kilidi, haftalık ve esnek eylemler, güne özel notun yenileme sonrası korunması, alt hedef filtresi, 7, 30, 365 günlük görünüm, 366 gün kabulü, 367 gün ve ters aralık reddi sınandı. CSV'deki yedi günlük toplam ekrandaki 18 kayıtla eşleşti.
- **Yedek ve cihaz.** 5.000.001 baytlık dosya ve takvimde olmayan 30 Şubat reddedildi. Geçerli yedek önizlemesi, mevcut pano onayı, büyük yazı, sıkı satırlar, tema kalıcılığı ve sistemin koyu temaya geçişi denendi. Önceki gerçek yerel hesap testinde çevrimdışı işaret geri alma ve bağlantı gelince eşitleme de geçti.

## 5. Yeniden çalıştırma ve sınırlar

Kök dizinde Node.js 24, kurulu çalışma alanı bağımlılıkları, PowerShell 7, Chrome ve Edge kullanıldı. İlk iki komut grubu statik dosyaları yerel test klasörüne üretir. Gerçek alan adı biçimindeki tarayıcı isteklerini Playwright yerel dosyalardan karşılar. Misafir testlerinde Auth hata yanıtı taklit edilir.

```powershell
Push-Location apps/web
node node_modules/astro/bin/astro.mjs build --outDir ../../test-results/frontend-qa/web
Pop-Location
npm install --prefix test-results/frontend-qa --ignore-scripts --no-audit --no-fund axe-core@4.10.3
$env:QA_BROWSER='chrome'
node tests/frontend-audit.mjs --build all
$env:QA_BROWSER='msedge'
node tests/frontend-audit.mjs all
```

Gerçek yerel hesap testleri Docker ve Supabase CLI 3 ile `./tests/backend-run.ps1 -FrontendOnly` komutundan çalışır. CLI PATH üzerinde değilse `-Cli` ile konum verilebilir. Test çalıştırıcısı kendi geçici projesini oluşturup kapatır. Başarısız beklentiler düzeltilene kadar testler sıfırdan farklı çıkış kodu verir. Axe sonuçları JSON içinde ayrı kaydedilir.

[Test kodu](tests/frontend-audit.mjs) · [Yerel hesap senaryoları](tests/frontend-account.mjs) · [Çalıştırıcı](tests/backend-run.ps1) · [Ölçüm çıktısı](docs/frontend-qa/results.json) · [Ekran görüntüleri](docs/frontend-qa)

Canlı alan adına veya kişisel hesaba giriş yapmadım. Safari, Firefox, fiziksel iOS ve Android cihazlar, gerçek Google sağlayıcısı, ekran okuyucuyla kullanım, dış e-posta teslimi ve üretim ağ performansı doğrulanmadı. Mobil sonuçlar tarayıcı emülasyonuna dayanıyor. Google dönüşü mevcut onboarding testinde taklit edildi. Bu rapor depodaki etkin `apps/web` ve `apps/app` sürümlerini kapsıyor. Eski `frontend` projesinin yalnızca birim testlerini çalıştırdım.
