# Mandala geliştirme raporu

Değişiklikler yerel çalışma alanında. Canlı veritabanı, zamanlanmış işler ve yayın ortamı değiştirilmedi.

## Öncelik sırasına göre sonuçlar

| Alan | Uygulanan değişiklik | Sınır veya kalan iş |
| --- | --- | --- |
| Mobil pano | Dar ekranda 3×3, isteğe bağlı kaydırılabilir 9×9 ve liste, yön tuşları | Gerçek cihazda yakınlaştırma ve ekran okuyucu denemeleri |
| Günlük görevler | Uzun listeler kapalı, alt hedeflere göre gruplu. Öncelik, güne ekleme, atlama ve erteleme | Güne özel seçimler bu tarayıcıda. Erteleme hedefin tekrar hesabını değiştirmiyor |
| Taslaklar | Tarayıcıda otomatik kayıt, devam etme, indirme, silme ve şablon değişiminde uyarı | Cihazlar arasında taslak paylaşımı yok |
| Giriş ve kayıt | Başlangıç bağlantıları kuruluma gidiyor. Misafir planı kayıt sonrasında taşınıyor. Mevcut pano için seçim sunuluyor | Canlı Google, doğrulama ve parola e-postaları denenmedi |
| Veri ve güven | Veri saklama açıklaması, kullanım bilgisi ve yardım bağlantıları | Resmî politika ve sözleşmeler, işletmeci ve destek adresi eksik. İletişim bağlantısı yalnızca adres tanımlanınca görünür |
| Kurulum | Doğrudan ana hedefe geçiş, 10 hafif şablon, toplu sıklık değişimi, son kontrolde tüm eylemlere erişim | Altı aşamalı ayrıntılı yol korunuyor |
| Genel bakış | Mobilde üstte kısa karşılama ve günlük görevler, hızlı ekleme, sabit alt menü | Serbest kart sıralaması yok |
| Pano işlemleri | Filtreler, toplu seçim, taşıma, çoğaltma, temizleme, sürükleyerek yer değiştirme, PNG ve tarayıcıdan yazdırma | Geri alma ve yineleme tek adımlı. Geçmiş sürümler yok |
| Arşiv | JSON yükleme, doğrulama ve önizleme. Arşivi kopya olarak geri yükleme | Tek aktif pano korunuyor. Birden çok eşzamanlı aktif pano ve arşivden kalıcı silme yok |
| Analizler | Boş durum, karşılaştırma, ortalama, en iyi gün, seri, özel dönem, yıllık aktivite haritası, CSV ve yazdırma | Ağırlıklı puanlama, bağımsız eylem son tarihleri, ölçü birimleri ve bitiş tahmini yok |
| Profil | Fotoğraf kırpma, yazı boyutu, sıkı görünüm, açılış ekranı, sistem teması, eşitleme bilgileri | Cihaz ayarları yerel. Tam hesap dışa aktarımı yok |
| Hatırlatmalar | Göreve saat verme, yerel bildirim testi, takvim dosyası, saat dilimi bilgisi | Bildirim için sayfa açık kalmalı. Sessiz saatler, geçmiş ve arka plan bildirimleri eksik |
| Tanıtım | Mobil menü, etkileşimli üç örnek, seçilen temayla başlama, görsel büyütme, SSS, 404 ve paylaşım etiketleri | Ayrıntılı içerik arşivi ve ayrı mobil tanıtım görselleri yok |
| Performans | Altı temanın her biri için 260, 840 ve 1920 piksel WebP sürümleri, manifest, çevrimdışı uygulama dosyaları | İlk açılışta internet gerekli. Canlı performans ve tarayıcılar arası ölçüm yapılmadı |
| Gelecek özellikler | Kişisel hedefler yeni bir dış servise gönderilmiyor | Yapay zekâ, ortak panolar, topluluk, rozetler, widget ve İngilizce arayüz eklenmedi |

## Denetim kapsamı

- Model testleri planlama ve ilerleme hesaplarını kapsıyor.
- Chrome testleri masaüstü ve mobil genişliklerde çalışıyor. Supabase ve Google ilk kurulum yanıtları deneme verileriyle sağlanıyor. Bildirimler test nesnesiyle kontrol ediliyor.
- Yedek testleri geçersiz dosyayı reddetme, geçerli dosyayı son kontrole taşıma ve onay öncesinde aktif panonun korunmasını kapsıyor. Canlı sunucuda arşiv değiştirilmedi.
- Üretim adresleri Chrome içinde yerel derleme dosyalarına yönlendiriliyor. Çevrimdışı test ilk bağlantı sonrasında interneti kapatıp taslağı geri açıyor.
- JSON pano yedeği günlük cihaz notlarını, özel sıralamayı ve bildirim saatlerini içermiyor. Tarayıcı verilerini temizlemek bu bilgileri kaldırır.

Test komutları ve ortam değişkenleri [README](README.md) içinde.
