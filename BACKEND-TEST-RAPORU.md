# Mandala backend test raporu

**İlk öncelik arşivlerin korunması.** Mevcut günlük bakım fonksiyonu, 30 günden eski arşivleri silinen panolarla birlikte kalıcı olarak kaldırıyor. Yerel PostgreSQL üzerinde bir arşiv ve ona bağlı tamamlanma kaydı ile doğruladım. Canlı sistemde bu görevin kurulu olup olmadığını veya geçmiş veri kaybını incelemedim.

## Kapsam ve sonuç

Depodaki Supabase kodunu geçici bir Docker projesinde, boş veritabanından başlayarak sınadım. PostgreSQL 17, Supabase CLI 3.8.0, Node 22.14.0, Chrome, PostgREST, GoTrue, Storage, Edge Runtime ve Mailpit kullandım. 14 geçiş sırayla uygulandı. Uygulamanın uzak ayarlarını, kullanıcı hesabını ve mevcut yerel Mandala veritabanını kullanmadım. Uygulama ve veritabanı kodunu değiştirmedim.

| Kontrol grubu | Geçti | Başarısız | Ne ölçüldü |
| --- | ---: | ---: | --- |
| Mevcut pgTAP | 25 | 0 | İlk kayıt, plan, mevcut erişim kuralları, kota, gün ve eşitleme kuralları |
| Ek pgTAP | 12 | 2 | Metadata, Pro, ilerleme, zamanlanmış işler, arşiv ömrü, ilişkili kayıtların temizliği |
| Yerel API | 68 | 3 | Tablolar, altı RPC, beş eylem türü, avatar, Edge istekleri ve geçici hesabın silinmesi |
| Auth | 14 | 1 | Kayıt, kod, parola, PKCE, adres değişimi ve oturumlar |
| Tekrar kod gönderimi ve e-posta OTP | 2 | 0 | Bekleme süresinin ardından yeni kod ve mevcut hesapla giriş |
| Chrome ve gerçek yerel API | 14 | 1 | Kayıttan yeniden girişe, iki istemci, çevrimdışı kuyruk ve analiz |
| Hatırlatma işlevi, taklit bağımlılıklar | 3 | 3 | Zaman penceresi, çakışan işler ve hata yönetimi |
| **Toplam** | **138** | **10** | **148 kontrol** |

Sayılar tek test setine aittir. Tekrar çalıştırmalar toplamı artırmaz. İki SQL kontrolü aynı arşiv kaybını ölçüyor. Bir kontrol ise arşivin özgün hafta başlangıcını koruması gerektiği varsayımına dayanıyor. Bunları aşağıda ayrı değerlendirdim.

Ek olarak 10 model testi, TypeScript kontrolü, Vite üretim derlemesi ve sahte Supabase yanıtlarıyla mevcut onboarding testi geçti. Eski `apps/app/dist` ile çevrimdışı test, sayfanın Service Worker denetimine geçmesini beklerken zaman aşımına uğradı. Diskteki eski çıktıda `clients.claim()` yoktu. Güncel kaynaktan ayrı dizine aldığım derlemede çevrimdışı açılış ve taslak kurtarma geçti. Bu sonuçları 148 kontrole eklemedim. SQL lint yalnızca `create_board` içindeki iki döngü değişkeni için gölgeleme ve kullanılmayan değişken uyarıları verdi.

## Doğrulanan bulgular

### 1. Kritik · Arşiv ve ilerleme geçmişi kalıcı olarak siliniyor

- [Pano işlemleri](supabase/migrations/20261230000300_goal_periods.sql#L293) hem değiştirme hem de [arşivleme](supabase/migrations/20261230000300_goal_periods.sql#L532) sırasında `deleted_at` dolduruyor. [Günlük temizlik](supabase/migrations/20261230000500_reminder_cron.sql#L44) yalnızca bu tarihe bakıyor.
- Bir arşivi ve gerçek bir silmeyi 31 gün, diğer silmeyi 29 gün öncesine taşıdım. Bakım öncesi arşiv sayısı 1, sonrası 0 oldu. Tamamlanma kaydı da 1'den 0'a indi. 29 günlük silme korundu. Test işlemi geri alındı.
- **Öneri** Yeni bir migration ile temizlik koşuluna `archived = false` ekleyin. Uzun vadede `archived_at` ve `deleted_at` ayrı tutulsun. Dağıtılmış ortamlarda önce görevin durumunu, silinmeyi bekleyen arşivleri ve yedekleri kontrol edin. Düzeltme daha önce temizlenmiş verileri geri getirmez.
- **Kabul ölçütü** 31 günlük arşiv, alt hedefler, eylemler ve geçmiş korunmalı. Yalnızca 30 günü aşan gerçek silmeler temizlenmeli.

### 2. Yüksek · E-posta değişiminde yanlış başarı mesajı

[Auth ayarı](supabase/config.toml#L50) çift onay istiyor. [Hesap ekranı](apps/app/src/Account.tsx#L605) yalnızca yeni adrese gelen kodu alıyor. Yeni kodun doğrulanması hatasız döndü, fakat `auth.getUser()` hâlâ eski adresi gösterdi. Eski adrese gelen ikinci kodu doğruladığımda yeni adres etkinleşti. [Şablon](supabase/templates/email_change.html) iki alıcıya da yeni adres ifadesini gösteriyor.

İki onayı ayrı adımlarda gösterin. Gerçek adresi yeniden okuyup hedef adresi doğruladıktan sonra başarı gösterin. Eski ve yeni adrese gönderilen metinleri ayırın. Her iki onay sırasını, yarım kalan değişikliği ve yeniden gönderimi test edin.

### 3. Yüksek · İkinci cihazdaki ayar sessizce geri alınıyor

Açık Chrome oturumunda profil düzenleyicisini açtım. Aynı hesapla ayrı SDK oturumunda animasyonları kapattım. Chrome'da yalnızca adı değiştirdim. Yeni isim kaydedildi, fakat sunucudaki `motion` değeri yeniden `true` oldu.

[İstemci](apps/app/src/data/sync.ts#L420) her profil değişiminde bütün alanları gönderiyor. [Sunucu](supabase/migrations/20261230000300_goal_periods.sql#L488) zaman damgasını satır düzeyinde karşılaştırıyor. Değişen alanları gönderin. Aynı alanın eşzamanlı düzenlenmesinde sürüm denetimi ve yeniden okuma ekleyin. Benzer tam satır güncellemelerini pano ve hatırlatmalarda da kontrol edin.

### 4. Yüksek · Bir bozuk zaman damgası bütün eşitlemeyi durduruyor

Geçerli bir alt hedef değişikliğinin ardından tarihi çözümlenemeyen bir eylem gönderdiğimde `push_changes` tüm istek için SQLSTATE `22007` verdi. Geçersiz saat diliminde ise sadece hatalı öğenin reddedildiği kontrol geçti. [Tarih dönüşümü](supabase/migrations/20261230000300_goal_periods.sql#L485) öğeye ait hata yakalama bloğunun dışında. [Kuyruk](apps/app/src/data/sync.ts#L160) istek hatasında sonuçları işleyemiyor.

Tarih dönüşümünü öğe bloğuna taşıyın. Geçerli değişiklikleri kaydedin, hatalı öğeye `change_id` ve kararlı bir hata kodu döndürün. Kalıcı olarak reddedilen değişiklikleri kullanıcıya düzeltme veya geri alma seçeneğiyle gösterin.

### 5. Orta · Yeni pano için ulaşılamaz tekrar hedefi kabul ediliyor

İki günlük yeni bir dönemde üç ayrı gün isteyen `count` eylemini RPC kabul etti. [İstemci doğrulaması](apps/app/src/model.ts) aynı planı geçersiz sayıyor. [Veritabanı kısıtı](supabase/migrations/20261230000300_goal_periods.sql#L47) haftalık üst sınırı kontrol ediyor. Yeni pano oluşturulurken başlangıcı, eylemin eklenme gününü ve dönem sonunu birlikte değerlendirin. Sonradan dönem kısaltıldığında sabit hedefi koruyan mevcut davranış README ile uyumlu ve testten geçti. İki durumu ayrı ele alın.

### 6–8. Hatırlatma zamanlaması ve teslim kayıtları

Gerçek yerel `send-reminders` POST çağrısında sağlayıcı kapalıyken HTTP 200, `provider=none`, `skippedNoProvider=5` ve sıfır gönderim gördüm. Aşağıdaki üç hata gerçek işlev koduyla, saat, veritabanı yanıtı ve posta servisi taklit edilerek tekrarlandı. Dışarıya e-posta gönderilmedi.

| Öncelik | Gözlem | Öneri |
| --- | --- | --- |
| Orta | [23.55 ayarı](supabase/functions/send-reminders/index.ts#L154) için 23.45 erken, 00.00 yeni gün. Gönderim sayısı 0. 09.07 ayarı 09.15'te çalıştı. | Son başarılı çalışmadan bu yana vadesi gelen zamanı hesaplayın. Önceki yerel günü ve yaz saati geçişlerini hesaba katın. |
| Yüksek | [Eşzamanlı iki çağrı](supabase/functions/send-reminders/index.ts#L164) aynı kişi ve gün için iki kez gönderdi. Ardışık çağrılar tek gönderimde kaldı. | Göndermeden önce kullanıcı, tür ve yerel tarih için tekil bir işi atomik olarak ayırın. Bekleyen, gönderilen ve yeniden denenecek durumlarını tutun. Mümkünse sağlayıcıda aynı işlem anahtarını kullanın. |
| Yüksek | [Teslim kaydı](supabase/functions/send-reminders/index.ts#L183) yazma hatası döndürdüğünde gönderim başarılı sayıldı, hata listesi boş kaldı. | Okuma ve yazma dönüşlerindeki `error` alanlarını kontrol edin. Gönderilmiş fakat kaydedilememiş iletiyi ayrı izleyin. Haftalık akışa da uygulayın. |

### 9. Ürün kararı · Arşivin hafta başlangıcı değişiyor

Pazar başlangıcıyla arşivlediğim pano, profili pazartesiye alınca tekrar okunduğunda pazartesi döndü. [get_board](supabase/migrations/20261230000300_goal_periods.sql#L225) arşivler dahil güncel profili kullanıyor. Bu durum geçmiş haftalık hedeflerin hesaplanışını etkileyebilir. Test, hafta bilgisindeki değişimi ölçüyor. Sayısal ilerleme farkını ölçmedim. Arşiv dönem sonu görüntüsü olacaksa o günkü hafta tercihini saklayın. Güncel tercihin geçmişe de uygulanması isteniyorsa bu davranışı belgeleyip testi güncelleyin.

## API ve kullanıcı akışları

| Alan | Çalıştırılan senaryolar |
| --- | --- |
| `api.create_board` | İlk pano, 8 alt hedef ve 64 eylem, ücretsiz hesapta ikinci pano sınırı, Pro hesapta iki pano, değiştirme, hatalı dönemde işlemin geri alınması, tekrarlı geçmiş kaydı, aynı kimlikle tekrar oluşturma |
| `api.get_board` | Boş hesap, etkin pano, kimlikle okuma, sıralı iç yapı, alanların korunması, arşivlenen ve silinen panolar |
| `api.get_archives` | Boş liste, değiştirme sonrası arşiv, açık arşivleme, geçen süre ve profil değişikliği sonrası okuma |
| `api.set_log` | Günlük, seçili günler, haftalık, tek seferlik ve toplam tekrar. Dönem uçları, henüz eklenmemiş eylem, boş eylem, aynı günün tekrarı, geri alma ve eski değişiklik |
| `api.push_changes` | Profil, hatırlatma, pano, alt hedef, eylem, işaret, silme ve arşivleme. Geçerli ve geçersiz öğeler, zaman damgası, değişiklik sırası ve tarayıcı kuyruğu |
| `api.pull_changes` | Tam veri, değişiklik yokken artımlı okuma, işaretin geri alınması, silinen satır bilgisinin aktarılması |
| REST tabloları | `plans`, `user_plans`, `profiles`, `reminder_settings`, `reminder_deliveries`, `boards`, `branches`, `actions`, `action_logs` okundu. Uygulama yazma yolları RPC üzerinden denendi. |
| Auth | Kayıt ve yeniden gönderim, e-posta kodu, parolayla giriş, kullanıcı okuma, oturum yenileme, parola değiştirme, kurtarma bağlantısı ve PKCE kod değişimi, yeni parolayla giriş, çift e-posta onayı, yerel, diğer ve tüm oturumlardan çıkış istekleri |
| Avatar | PNG yükleme, üzerine yazma, süreli bağlantıyla indirme ve içerik karşılaştırması, tip ve boyut sınırı, kaldırma, yeniden yükleme |
| `delete-account` | OPTIONS, parola verilmediğinde 400, geçici parolalı hesabı avatarıyla silme ve kullanıcıyı tekrar okuyamama. İlk koşumun ardından test ortamında avatar dosyası sayısı 0 oldu. SQL tarafında profil, pano ve teslim kaydı temizliği ayrıca sınandı. |
| `send-reminders` | OPTIONS ve sağlayıcısız gerçek POST. Taklit bağımlılıklarla İstanbul saatinde pazar özeti, günlük bildirim, tekrar, iki eşzamanlı istek ve hata durumları |
| Chrome | Gerçek kayıt, kod doğrulaması, şablondan pano, işaretleme, sayfa yenileme, çevrimdışı geri alma, bağlantı gelince sunucuda doğrulama, profil ve hatırlatma ayarları, analiz sayacı, çıkış ve tekrar giriş |

**Yedek yükleme ayrımı.** Mevcut arşivin kimlikleriyle doğrudan oluşturma isteği `23505` döndürdü ve arşiv korundu. [JSON yükleme akışı](apps/app/src/Backup.tsx#L35) yeni pano oluşturup eski alt hedef ve eylem kimliklerini taşımıyor. Bu nedenle doğrudan RPC çakışmasını kullanıcı ekranında kanıtlanmış bir yedekleme hatası olarak saymadım. Dosya seçiciden başlayarak tam geri yükleme ayrıca sınanmalı.

## Kod incelemesinden çıkan ek işler

Bu maddeleri hata sayısına katmadım. Ölçek, kesinti ve gerçek sağlayıcı koşullarında ayrıca doğrulanmaları gerekiyor.

1. **CI kapsamı.** [İş akışı](.github/workflows/ci.yml) eski `frontend` dizininde npm çalıştırıyor. Etkin uygulama, ortak paketler ve Supabase için ayrı kontroller ekleyin. Temiz kurulumda migration, pgTAP, tip kontrolü ve gerçek API testleri çalışmalı.
2. **Hatırlatma kapasitesi.** [Yerel API sınırı](supabase/config.toml#L9) 1000 satır. [İşlev](supabase/functions/send-reminders/index.ts#L133) sayfalama yapmadan ayarları çekiyor ve her kullanıcıyı sırayla işliyor. 1001 etkin kayıtta tam kapsama, iş süresi ve son sayfa testi ekleyin. Ayrıca sağlayıcı yokken atlanan bildirim sayısını izleyin. Vault ayarları eksikse [cron çağrısı](supabase/migrations/20261230000500_reminder_cron.sql#L26) sessizce sona eriyor.
3. **Arşiv yükü.** [Arşiv RPC'si](supabase/migrations/20261230000300_goal_periods.sql#L239) tüm pano ayrıntılarını ve geçmişi birlikte oluşturuyor. [Tam eşitleme](apps/app/src/data/sync.ts#L194) her seferinde bu listeyi indiriyor. Arşivler korunduğunda veri büyüyecek. Sayfalı özet liste ve talep üzerine ayrıntı yükleme öneriyorum.
4. **Saat dilimi.** [İstemci](apps/app/src/App.tsx#L161) cihazın gününü kullanırken işaretleme işlevi profilin saat dilimini kullanıyor. Seyahatte ve gece yarısında kullanıcıya gösterilen günle sunucunun kabul ettiği gün karşılaştırılmalı.
5. **Geri bildirim ve kuyruk.** [Kuyruk işleyicisi](apps/app/src/data/sync.ts#L171) eski ve reddedilen değişiklikleri çıkarıyor. [Arayüz](apps/app/src/App.tsx#L479) sunucu onayından önce başarı gösterebiliyor. Bekleyen, uygulanan ve çakışan kayıtları ayırın. Sonuç uyuşmazlığında ilgili nesneyi tekrar okuyun. IndexedDB yazma hatalarını da [başarı gibi sonlandırmak](apps/app/src/data/idb.ts) yerine kullanıcıya iletin.
6. **Avatar yaşam döngüsü.** Profil ekranındaki kaldırma işlemi alanı boşaltıyor. [Eşitleme](apps/app/src/data/sync.ts#L215) metadata fotoğrafına geri dönebiliyor. [Hesap silme](supabase/functions/delete-account/index.ts#L79) dosya listeleme ve kaldırma hatalarını ayrı işlemiyor. Profil fotoğrafı kaldırma, format değiştirme ve yarıda kalan silmenin yeniden denenmesi için test ekleyin.
7. **Çoklu pano ve eşzamanlılık.** Pro plan iki panoya izin verdi. `p_replace_existing=true` aynı kullanıcının diğer tüm aktif panolarını arşivleyebiliyor. Ürün tek pano değiştirmeyi amaçlıyorsa açık bir hedef kimliği kullanın. Aynı haftanın son hakkını iki cihazın eşzamanlı işaretlediği durum ile artımlı okuma sırasında geç tamamlanan yazma işlemleri için ayrı veritabanı testleri ekleyin.

## Tekrar çalıştırma

PowerShell 7, Docker, Supabase CLI 3, yerel Chrome ve kurulu çalışma alanı bağımlılıkları gerekir. Proje kökünde çalıştırın.

```powershell
./tests/backend-run.ps1
```

CLI PATH üzerinde değilse `-Cli` ile çalıştırılabilir dosyanın yolunu verin. Çalıştırıcı her seferinde yeni bir test projesi üretir. 55320–55324 ve 5196 portlarını kullanır. Geçişleri, şablonları ve işlev kaynaklarını kopyalar. Uzak uygulama ayarlarını kopyalamaz. Yalnızca kendi ürettiği Docker projesini sonunda kapatıp geçici veri birimlerini kaldırır. Çalışma kopyası Git'in yok saydığı `test-results` altındadır.

Testler sorunları görünür bırakmak için başarısız çıkış kodu döndürür. Sorunlar giderilene kadar bu beklenir. Yeniden kod gönderme testi oran sınırı nedeniyle yaklaşık bir dakika bekler. İlk temiz kurulum denemesinde ilk iki Mailpit iletisinde altı haneli kod yerine bağlantı vardı. Sonraki iletilerde şablon doğru geldi. Çalıştırıcıya başlangıç beklemesi ve eksik kod için açık hata eklendi. Bu gözlem yerel ortama aittir.

- [Test çalıştırıcısı](tests/backend-run.ps1), [HTTP ve Chrome senaryoları](tests/backend-local.mjs), [SQL yaşam döngüsü](tests/backend-lifecycle.sql), [hatırlatma senaryoları](tests/backend-reminders.mjs)
- Mevcut model ve arayüz kontrolleri ayrıca `pnpm test`, `pnpm test:onboarding` ve güncel uygulama derlemesinden sonra `pnpm test:offline` ile çalışır.
- Sağlayıcısız gerçek hatırlatma POST denemesi, avatar kalıntı sayımı ve SQL lint ayrı yerel kontrollerdi. Tek komutlu gruba dahil değiller.

## Sınırlar

Bu sonuçlar depodaki sürüm ve izole yerel kurulum için geçerli. Canlı projenin migration durumu, Google ile gerçek oturum, sadece OAuth kimliği olan hesabın silinmesi, dış SMTP veya Resend teslimatı, gerçek Vault ve cron zinciri, yüksek yük ve uzun süreli cihaz senaryoları doğrulanmadı. Google dönüşü mevcut tarayıcı testinde taklit edildi. Hatırlatma ve temizlik için zamanın geçmesini beklemek yerine işlevler kontrollü girdilerle çalıştırıldı. Supabase'in uygulamada kullanılmayan yönetim, GraphQL ve Realtime servisleri kapsam dışında.
