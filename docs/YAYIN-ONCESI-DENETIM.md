# Mandala yayın öncesi denetimi

**İlk denetim kaydı.** Aşağıdaki bulgular düzeltmelerden önceki sürüme aittir. Arşivlerin 30 gün sonra silinmesi ürün sahibi tarafından doğrulanan saklama kuralıdır. Bu kural korunacak. Üretim ayarları, CI ve eşitleme için yapılan yerel düzeltmeler yayın ortamında tekrar sınanmalı.

İncelenen sürüm `main` üzerindeki `6ae71c6` ve yerel değişiklikler. Denetim öncesinde 16 takip edilen dosyada değişiklik ve 5 yeni dosya vardı. Sonuçlar bu çalışma dizinine ait. Özellikle Archives, PublicHeader ve ortak Select dosyalarını içeren temiz bir kopyada testleri tekrarla.

## Test sonuçları

| Kontrol | Sonuç | Kapsam |
| --- | --- | --- |
| `pnpm test` | 10/10 geçti | Dolu panoda 1/8 ve 1/64 ağırlık, dönem ve haftalık kota sınırları, geçmiş kayıtlar |
| `pnpm build` | Geçti | React uygulaması ve 18 statik sayfa |
| `pnpm test:browser` | Geçti | Demo pano akışları, mobil ekran boyutları, landing ve altı tema |
| `pnpm test:onboarding` | Geçti | Misafir, kayıt, Google yönlendirmesi, mevcut pano, 8/8 geçişi, okuma hatası ve tekrar deneme. Supabase yanıtları taklit edildi |
| `pnpm test:offline` | Geçti | Çevrimdışı yenileme ve taslak kurtarma |
| `pnpm test:dist` | İlk derlemede kaldı, adresler düzeltilince geçti | Statik çıktılar ve yönlendirmeler yerel ortamda sınandı |
| Bağlı Supabase | Salt okunur kontroller geçti | 14/14 migration geçmişi eşleşiyor. 9 public tablosunda RLS ve politika var. İki Edge Function ve iki zamanlanmış iş etkin |
| `pnpm audit --prod` | 2 yüksek, 7 orta, 0 kritik | Astro → SVGO → css-select zincirinde domutils ve css-what. Uyarı sayısı uygulamada doğrulanmış açık sayısı değildir |
| Veritabanı ve Edge Function entegrasyonu | Çalıştırılamadı | Docker, psql ve Deno bulunamadı. 25 kontrol planlayan pgTAP dosyası çalışmadı. Canlıya test verisi yazılmadı |

## P0 · Yayın öncesi düzelt

### 1. Arşiv ile çöp kutusu aynı temizleme koşuluna giriyor

`supabase/migrations/20261230000300_goal_periods.sql` satır 296–300 ve 535–536 hem pano değişiminde hem arşivlemede arşiv bayrağıyla birlikte silinme zamanını yazıyor. `20261230000500_reminder_cron.sql` satır 44–53 her gün 03.00 UTC'de 30 günü geçmiş tüm silinme tarihlerini kalıcı silme için seçiyor. Bağlı veritabanında fonksiyon tanımı da bu koşulu içeriyor. Kontrol sırasında silinme tarihi taşıyan arşiv sayısı sıfırdı. Geçmişte veri kaybı yaşandığına dair kanıt yok.

Hem pano değişimi hem elle arşivleme için 31 günlük arşiv temizlenmeli, 29 günlük arşiv ve aktif pano korunmalı. Testi izole veritabanında yap.

### 2. Yanlış yapılandırılmış sürüm başarıyla derlenebiliyor

`tests/dist.mjs` satır 47'de hesap ekranındaki logo yerel adrese döndü. Derlenen JS içinde 127.0.0.1:4321 bulundu. Süreç içinde `VITE_WEB_URL=https://mandala.com`, `PUBLIC_WEB_URL=https://mandala.com` ve `PUBLIC_APP_URL=https://app.mandala.com` ile tekrar derlendiğinde test geçti. Bunlar testin beklediği adresler. Canlı alan adı ve DNS doğrulanmadı. Yerel env dosyasına dokunulmadı.

`apps/app/src/lib/supabase.ts` satır 3–7 ve `Account.tsx` satır 202 eksik Supabase ayarlarında demo akışına izin veriyor. Yayın derlemesinde gerekli adresleri ve istemci anahtarını zorunlu tut. Demo yalnızca açıkça seçildiğinde çalışsın. Eksik değişkenle yayın derlemesinin durmasını, doğru değişkenlerle iki site arasında gidiş dönüşü test et. [Vite ortam değişkenleri](https://vite.dev/guide/env-and-mode)

### 3. Otomatik kontroller yayınlanan projeyi kapsamıyor

`.github/workflows/ci.yml` satır 13–23 eski frontend klasöründe npm çalıştırıyor. Depo kökünde sabit pnpm sürümüyle kilitli kurulum yap. İki uygulamayı derle ve yukarıdaki testleri temiz bir çalışma dizininde çalıştır. Tarayıcı testleri için gerekli Chrome ve yerel sunucuları hazırla. Ayrı işte sıfırdan migration ve pgTAP testlerini çalıştır. Bunlar geçmeden yayını başlatma. [Supabase veritabanı testleri](https://supabase.com/docs/guides/database/testing)

## P1 · Kullanıcı verisi ve deneyimi

| Bulgu | Beklenen davranış ve test |
| --- | --- |
| `apps/app/src/data/sync.ts` satır 176–192 eski kalan değişikliği (stale) kuyruktan çıkarıyor. Hızlı gönderim yolu sunucudaki son değeri okumuyor. | İki cihaz aynı eylemi değiştirince çakışmada ilgili veriyi yenile. Kullanıcıya hangi kaydın korunduğunu göster. Sayfa yenilenmeden iki cihaz tutarlı olmalı. |
| `apps/app/src/App.tsx` satır 927–934 arşivleme yanıtını beklemeden başarı bildiriyor. | Çevrimdışıyken bekleyen kaydı, sunucu onayında başarıyı göster. Reddedilen işlemi geri al veya yeniden denetle. Ağ kesintisi ve tekrar denemede pano kaybolmamalı. |
| `Account.tsx` satır 806 her dakikayı seçtiriyor. `supabase/functions/send-reminders/index.ts` satır 153–156 aynı gün içinde 15 dakikalık pencere arıyor. | 15 dakikalık iş 23.45 sonrası seçimleri gece yarısında kaçırabilir. Önceki günü kapsayan zaman aralığıyla 23.46, 23.59, 00.00 ve gecikmiş çalışmayı test et. |
| Hatırlatıcılar tek sorguyla ve sırayla işleniyor. Gönderimden sonra teslim kaydı yazılırken dönen hata kontrol edilmiyor. | Sayfalama ve tekrar gönderim koruması ekle. Eşzamanlı iki çalışmada tek e-posta çıkmalı. Sağlayıcı ve kayıt hataları izlenmeli. Zamanlanmış işin başarılı dönmesi teslimatı kanıtlamıyor. |
| Üretim bağımlılıklarında yüksek öncelikli uyarılar var. | Uyumlu güncellemeleri ayrı değişiklikte uygula. Kilit dosyasını, denetimi ve statik çıktıları tekrar kontrol et. Çözülemeyen uyarılar için derleme ve çalışma zamanı etkisini ayrı değerlendir. |

## Güvenlik ve son prova

- RLS açık olması tek başına veri ayrımını doğrulamaz. Anonim rolün api şemasını kullanma izni yok, beş fonksiyonda çalıştırma izni görünüyor. Gereksiz izinleri daralt. Buradan anonim veri erişimi sonucu çıkarılamaz. İzole iki hesapla pano, arşiv, günlük kayıt ve avatar politikalarının beklenen erişim kurallarını doğrula.
- Gerçek Google girişi, e-posta doğrulama, parola yenileme, oturum süresi dolması, çıkış sonrası yerel verilerin ayrımı ve hesap silme için ayrı test projesi kullan. Canlı hesap silme veya gerçek e-posta gönderimi yapılmadı.
- Yayın adreslerindeki yönlendirme izinleri, HTTPS ve güvenlik başlıkları, yönetici MFA, e-posta limitleri ve yedekten geri yükleme henüz doğrulanmadı. Gizli anahtarları istemciye veya loglara yazma. [Supabase üretim kontrol listesi](https://supabase.com/docs/guides/deployment/going-into-prod)
- Mobil genişlikte otomatik kontroller geçti. Gerçek iOS Safari ve Android Chrome'da klavye açılınca kayıt düğmesi, 9×9 pano dokunma hedefleri, yan panel odağı ve geri hareketini kontrol et. Masaüstünde yalnızca klavye ve %200 yakınlaştırmayla kurulumu bitir.
- Önce test ortamında geri yükleme ve önceki uygulama sürümüne dönüş provası yap. Ardından sınırlı kullanıcı grubunda giriş, ilk pano kaydı, bekleyen eşitlemeler ve e-posta teslim hatalarını kişisel içerik kaydetmeden izle.
