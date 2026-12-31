# Mandala backend ve eşzamanlı kullanım testi

**31 Aralık 2026 · Docker, yerel Supabase ve bağlı canlı Supabase projesi**

**En önemli bulgu** günlük bakımın arşivlenmiş panolarla birlikte ilerlemeyi de silmesi. Yerel testte hem elle arşivlenen hem yeni pano kurulunca arşive giden pano 31 günlük olarak işaretlendi. Bakımdan sonra ikisi de kayboldu. Canlı projedeki temizlik işlevi de arşivleri ayırmıyor. Kontrol anında arşivlenmiş pano sayısı sıfırdı. Geçmişte canlı verinin silindiğine ilişkin kanıt yok.

İkinci öncelik iki cihazın birbirinin kayıtlarını değiştirmesi ve aynı son tamamlama hakkını iki kez kullanabilmesi. Bu sorunlar farklı kullanıcılar arasında görülmedi. Aynı hesaptaki iki oturumla tekrarlandı.

Bu çalışma test ve raporlama ile sınırlı. Uygulama, veritabanı şeması, canlı ayarlar ve zamanlanmış görevler değiştirilmedi. Her iki geçici Docker projesi test sonunda kaldırıldı.

## Sonuçlar

| Yerel test grubu | Kontrol | Geçti | Başarısız |
|---|---:|---:|---:|
| PostgreSQL ve pgTAP · kullanıcı ayrımı, iş kuralları, bakım, yönetim | 75 | 73 | 2 |
| Supabase API, veritabanı işlevleri, Storage, Edge Functions | 71 | 68 | 3 |
| Auth · oturum, şifre, kurtarma, adres değişikliği | 15 | 14 | 1 |
| Chrome · kayıt, pano, iki cihaz, çevrimdışı eşitleme | 15 | 14 | 1 |
| Kodu tekrar gönderme ve e-posta koduyla giriş | 2 | 2 | 0 |
| Hatırlatma işlevi · yapay saat ve e-posta sağlayıcısı | 6 | 3 | 3 |
| Chrome · hesap ayarları ve sunucu yanıtları | 13 | 9 | 4 |
| İki oturum, iki hesap, eşzamanlı istekler ve bakım | 42 | 29 | 13 |
| **Toplam** | **239** | **212** | **27** |

27 başarısız kontrol aşağıda 19 madde halinde gruplandı. Aynı davranışın farklı katmanlardaki tekrarları ve ürün kararına bağlı beklentiler bu sayıya dahil. Son grubu iki ayrı kurulumda çalıştırdım. İkisinde de aynı 13 kontrol başarısız oldu. Toplamda yalnız bir koşu sayıldı. Canlı kontroller, 10 başarılı model testi, ilk kurulum simülasyonu ve trafik izni testi bu tablonun dışında.

## Canlı Supabase kontrolü

- Verilen hesapla bir kez normal parola girişi yaptım. E-posta doğrulanmıştı. Profil, plan, hatırlatma tercihleri, oturum kullanıcısı, aktif pano yanıtı, arşiv listesi, eşitleme ve yönetici erişimi için sekiz paralel okuma başarılıydı. Yönetim erişimi `ok` döndü. Yalnızca testte açtığım oturumu kapattım. Giriş, olağan oturum ve son giriş kayıtlarını etkileyebilir.
- İstanbul saatiyle yaklaşık 11.59'da yapılan toplu kontrolde 30 gün eşiğini geçmiş pano veya aynı anda birden fazla aktif panosu olan hesap görünmedi. Canlıda temizlik işlemini elle tetiklemedim.
- Son 24 saatte pano temizliği bir, hatırlatma görevi 96 kez çalışmıştı. Zamanlayıcıda hata görünmedi. Altı teslimat kaydı vardı. Bu kayıtlar mesajların alıcı kutusuna ulaştığını kanıtlamaz. Analitik temizliği etkindi ve bu aralıkta çalışma kaydı yoktu. Tek başına arıza sayılmadı.
- `send-reminders` ve `delete-account` işlevleri etkin, ikisi de sürüm 4. Canlıda hesap silme veya e-posta gönderimi tetiklemedim.
- Kontrol anında 1 tanıtım ve 14 uygulama sayfa görüntülemesi, 0 kayıt eşleşmesi vardı. Bunlar tekil kişi sayısı değildir. Mevcut hesapla giriş yeni kayıt dönüşümü oluşturmaz. [Ölçüm tanımları](docs/yonetim.md)

## Bulgular ve tekrar koşulları

Her başlıktaki sayı ilgili başarısız kontrol adedidir. Öncelikler gözlenen etkiye göre verilmiştir.

### Kritik

**1. Arşivdeki pano ve ilerleme siliniyor · 4 kontrol**

- Bir panoyu elle arşivle, ikinci panoyu yenisiyle değiştir. Yerel veritabanında arşiv zamanını 31 gün geriye al ve günlük temizlik işlevini çağır. Her iki arşiv de kayboldu. Ayrı SQL testinde arşiv sayısı ve bağlı eylem kaydı ayrı ayrı 1'den 0'a indi.
- Aktif pano ve 29 günlük silinmiş pano kaldı. 31 günlük gerçek silme kaydı beklendiği gibi temizlendi.
- Her iki arşiv akışı da `deleted_at` dolduruyor. Günlük silme koşulu yalnızca bu tarihe bakıyor. [Temizlik](supabase/migrations/20261230000500_reminder_cron.sql#L44) · [Pano değiştirme](supabase/migrations/20261230000300_goal_periods.sql#L293) · [Elle arşivleme](supabase/migrations/20261230000300_goal_periods.sql#L532) · [Yaşam döngüsü testi](tests/backend-lifecycle.sql)

### Yüksek öncelik

**2. Eşzamanlı tamamlamalar hedef sınırını aşıyor · 4 kontrol**

- Aynı hesapta iki oturum, aynı eylem için iki farklı gün ve kalan bir hak. Haftalık 1, tek seferlik ve toplam 1 hedeflerinde iki istek de `applied` döndü. Veritabanına iki ayrı gün yazıldı. Sırayla yapılan sonraki işaretleme reddedildi.
- İlk üç kontrolde yalnızca yerel test tablosunda yazma aşamasını kısa süre bekleterek çakışmayı tekrarlanabilir hale getirdim. Ek bekletme kullanmadan uygulamanın `push_changes` yolu üzerinden sekiz tek seferlik eylemle de denedim. İki temiz koşuda da **8/8 eylemde ikişer gün** kaydedildi. Bu oran tüm kullanıcılardaki görülme sıklığını göstermez.
- Aynı günün iki kez işaretlenmesinde tek kayıt kaldı. Sorun farklı günlerin ortak kotayı paylaşmasında. [Kota kontrolü](supabase/migrations/20261230000300_goal_periods.sql#L59) · [Kayıt yazımı](supabase/migrations/20261230000300_goal_periods.sql#L428)

**3. Profilde isim değişikliği başka cihazın ayarını geri alıyor · 1 kontrol**

Chrome testinde ikinci cihaz animasyonu kapattı. Birinci cihaz eski profilden yalnızca adı değiştirdi. Yeni ad kaydedildi, animasyon tekrar açıldı. [Profil gönderimi](apps/app/src/data/sync.ts#L420)

**4. Ana pano notu kayboluyor · 1 kontrol**

**5. Alt hedef notu kayboluyor · 1 kontrol**

**6. Eylem notu kayboluyor · 1 kontrol**

Bu üç kayıt türü için ayrı API denemelerinde iki oturum aynı ilk kaydı aldı. İlki not ekledi, ikincisi eski notla birlikte yeni başlığı gönderdi. Son okumada yeni başlık kaldı, not boşaldı. Farklı alt hedeflerdeki bağımsız düzenlemeler korundu. [İstemcinin birlikte gönderdiği alanlar](apps/app/src/data/sync.ts#L308) · [Sunucu yazımları](supabase/migrations/20261230000300_goal_periods.sql#L515)

**7. Hatırlatma saati değişince haftalık özet kapanabiliyor · 1 kontrol**

Bir cihaz haftalık özeti açtı. Diğer cihaz eski tercihlerle saati 11.30 yaptı. Son durumda saat doğru, haftalık özet kapalıydı. 3–7 arasındaki bulgular aynı kaydın farklı alanlarına yapılan değişikliklerin birleştirilmemesinden kaynaklanıyor. [Tercih gönderimi](apps/app/src/data/sync.ts#L480) · [Tercih kaydı](supabase/migrations/20261230000300_goal_periods.sql#L504)

**8. Tek bir hatalı zaman damgası geçerli değişiklikleri de geri alıyor · 2 kontrol**

Aynı pakette geçerli bir alt hedef düzenlemesi ve geçersiz bir `client_updated_at` gönderildi. `22007` döndü, geçerli değişiklik de kaydedilmedi. İstemci istek hatasında kuyruğu temizlemeden çıkıyor. Aynı bozuk kayıt sonraki gönderimleri de durdurabilir. Kontrol olarak 30 Şubat içeren eylemde yalnızca bozuk öğe reddedildi. [Dönüşüm](supabase/migrations/20261230000300_goal_periods.sql#L485) · [İstemci kuyruğu](apps/app/src/data/sync.ts#L159)

**9. E-posta değişmeden başarı mesajı gösteriliyor · 2 kontrol**

Yerel Auth yapılandırmasında eski ve yeni adresin onayı gerekiyor. Yeni adrese gelen kod kabul edilince uygulama güncellendi mesajı gösterdi. Auth sorgusu ve yeniden açılan hesap ekranı hâlâ eski adresi gösterdi. Eski adresin de kodu onaylanınca değişiklik tamamlandı. Canlı hesabın adresine dokunulmadı. Bu akış admin girişindeki iki adımlı doğrulamadan bağımsız. [Auth ayarı](supabase/config.toml#L56) · [Başarı bildirimi](apps/app/src/Account.tsx#L614)

### Orta öncelik ve ürün kararı gerektiren davranışlar

**10. Aynı zaman damgasındaki iki düzenleme de başarılı sayılıyor · 1 kontrol**

Aynı alt hedefe aynı milisaniyede farklı başlıklar yazıldı. İkisine de `applied` döndü. Bir koşuda ilk, diğerinde ikinci değer kaldı. Mevcut kural eşit zaman damgasını da kabul ediyor. Uygulama diğer oturuma çakışma bildirmiyor. [Karşılaştırma](supabase/migrations/20261230000300_goal_periods.sql#L555)

**11. Yalnızca son değişiklikleri çeken API geç tamamlanan yazımı kaçırıyor · 1 kontrol**

Bir yazım başladıktan sonra, işlem tamamlanmadan ikinci oturumdan `server_time` alındı. Yazım tamamlanınca bu zamandan sonraki değişiklikler istendi. Yeni alt hedef adı tam okumada vardı, `pull_changes` sonucunda yoktu. Ana uygulama tam pano okuması da kullanıyor. Bu testte veritabanında kayıt kaybı oluşmadı. [Artımlı okuma](supabase/migrations/20261229000900_api_functions.sql#L676) · [Uygulamanın tam okuması](apps/app/src/data/sync.ts#L192)

**12. Yeni hedefte iki güne üç farklı tamamlama kabul ediliyor · 1 kontrol**

API, 1–2 Ocak için toplam üç tekrarlı eylemi kabul etti. Günde en fazla bir kayıt yapılabildiğinden bu yeni hedef tamamlanamaz. Mevcut bir dönemi sonradan kısaltınca sabit sayının korunması ise belgelenmiş davranış ve ayrı testi geçti. [Plan arayüzü](apps/app/src/Plan.tsx#L212) · [Oluşturma](supabase/migrations/20261230000300_goal_periods.sql#L342) · [Plan kuralları](README.md#L74)

**13. Arşivin hafta başlangıcı güncel profille değişiyor · 1 kontrol**

Arşivi oku, profilin hafta başlangıcını değiştir ve aynı arşivi tekrar oku. Dönen `monday` değeri değişti. Bu durum geçmiş haftaların gruplandırmasını etkileyebilir. Hafta başlangıcının profile bağlı olması belgelenmiş. Arşivin eski ayarı dondurup dondurmaması ürün kararı. [Arşiv okuması](supabase/migrations/20261230000300_goal_periods.sql#L225)

**14. Gece yarısına yakın hatırlatma atlanıyor · 1 kontrol**

23.55 için kurulu günlük hatırlatmada 23.45 ve ertesi gün 00.00 çalışmaları toplam sıfır gönderim üretti. 09.07 tercihi 09.15'te bir kez gönderildi. [Zaman kontrolü](supabase/functions/send-reminders/index.ts#L146)

**15. İki hatırlatma işlemi aynı e-postayı iki kez gönderebiliyor · 1 kontrol**

Aynı kişi ve saat için iki eşzamanlı çağrıda sağlayıcıya iki gönderim yapıldı. Sırayla tekrarda tek gönderim kaldı. [Gönderim sırası](supabase/functions/send-reminders/index.ts#L163)

**16. Teslimat kaydı yazılamadığında hata görünmüyor · 1 kontrol**

Sağlayıcı gönderimi başarılı, teslimat kaydı ekleme işlemi başarısız olacak şekilde denendi. İşlev başarılı yanıt ve boş hata listesi verdi. Sonraki çalışmada önceki gönderim görünmeyebilir. Sağlayıcının doğrudan hata verdiği kontrol geçti. [Teslimat yazımı](supabase/functions/send-reminders/index.ts#L183)

14–16 için gerçek işlev kodu yapay saat, veritabanı yanıtları ve e-posta sağlayıcısıyla çalıştırıldı. Canlı alıcılara mesaj gönderilmedi. Yerel Docker'daki işlevin sağlayıcı olmadan cevap verdiği de doğrulandı. [Hatırlatma testleri](tests/backend-reminders.mjs)

### Hesap ekranı ve sunucu yanıtları

**17. Uzun not sessizce kesiliyor · 1 kontrol**

2.010 karakter girildi, kaydedilip sayfa yenilenince 2.000 karakter kaldı. Kullanıcıya kesilme görünür biçimde bildirilmedi. [Sunucudaki sınır](supabase/migrations/20261230000300_goal_periods.sql#L518)

**18. Boş hatırlatma saati için yönlendirici açıklama yok · 1 kontrol**

Saat temizlenip kaydedildiğinde sunucu `rejected` döndü. Ekranda sorunun saat alanından kaynaklandığını açıklayan uyarı bulunamadı. [Ayarları kaydetme](apps/app/src/Account.tsx#L629)

**19. Mevcut şifre alanı yeni şifre olarak işaretlenmiş · 1 kontrol**

Hesap ayarlarında mevcut şifrenin otomatik doldurma değeri `new-password` çıktı. Şifre yöneticileri yanlış öneri sunabilir. Bu yalnızca arayüz bulgusu. [Şifre alanı](apps/app/src/Account.tsx#L105)

## Başarılı kontrollerden öne çıkanlar

- **Kullanıcı ve yönetim** — Yerel kullanıcı ayrımı, normal yönetici girişi, yönetici olmayan kullanıcıya rapor verilmemesi, yetki kaldırıldığında iki açık oturumun da erişiminin kesilmesi, arama, sayfalama ve rapor okuma kaydı geçti.
- **Analitik** — Yapay veride önceki dönemin iki aktif hesabından biri geri döndü. 7 günlük karşılaştırma için yeterli geçmiş ve 30 günlük eksik geçmiş ayrıldı. Paralel yedi görüntülemede iki tekil tanıtım ziyaretçisi ve bir dönüşüm ölçüldü. 7, 30 ve 90 günlük raporlar beklenen uzunluktaydı.
- **Ölçüm yorumu** — Yedekten üç eski işaretleme getirildiğinde bugünün tamamlamaları üç arttı. Sayaç kayıtların sunucuya ulaştığı günü kullanıyor. Geçmişteki eylem tarihiyle aynı olmak zorunda değil. Bu nedenle bu gözlem başarısız sayılmadı.
- **Bakım** — Analitik temizliği test işleminde çalıştırıldı ve geri alındı. Ziyaret, kayıt eşleşmesi ve rapor okuma için 89/91 gün, ürün etkinliği için 179/181 gün, dakika sayaçları için 23/25 saat ayrımı geçti.
- **Pano ve eşitleme** — Ücretsiz planda iki eşzamanlı oluşturma veya değiştirme sonrası tek aktif pano kaldı. İki kez arşivleme tek arşiv üretti. Arşive geç gelen işaretleme reddedildi. Çevrimdışı geri alma bağlantı gelince sunucuya işlendi.
- **Hesap ve dosya** — Yerel kayıt, kod tekrarı, oturum yenileme, şifre değişimi ve kurtarma, diğer cihazlardan çıkış, avatar yükleme ve silme, eşzamanlı avatar yazımı, hatalı dosya reddi ve yapay hesabın avatarıyla silinmesi geçti.
- **Ek tarayıcı kontrolleri** — İzole derlemelerde analiz izni, ret, izin geri çekme, iki alan arasında ortak tarayıcı kimliği ve yönetim sayfalarının kapsam dışında olması geçti. Bu tarayıcı testinde ağ yanıtları simüle edildi. Veritabanındaki olay sayımı ayrıca gerçek yerel API ile sınandı.

## Tekrar çalıştırma ve sınırlar

[Temel testler](tests/backend-run.ps1) · [API, Auth ve tarayıcı](tests/backend-local.mjs) · [Hesap ekranı](tests/frontend-account.mjs) · [Yönetim SQL testleri](supabase/tests/database/003_admin.test.sql) · [Eşzamanlılık senaryoları](tests/backend-concurrent.mjs) · [Geçici proje komutu](tests/run-concurrency.ps1)

PowerShell 7, Docker, Supabase CLI 3, Node.js, Chrome ve proje bağımlılıklarıyla proje kökünden çalıştırılır. Komutlar aynı yerel portları kullandığı için ayrı ayrı çalıştırılmalı. Testlerin kendi içindeki istekler paralel gönderilir. Başarısız kontroller varsa ilgili komut hata koduyla biter.

```powershell
./tests/backend-run.ps1
./tests/backend-run.ps1 -FrontendOnly
./tests/run-concurrency.ps1
node tests/analytics.mjs
```

CLI sistem yolunda yoksa PowerShell komutlarına `-Cli` ile çalıştırılabilir dosyanın yolu verilebilir. Bu çalışmada Supabase CLI 3.8.0 ve 18 migration kullanıldı. Hesap ekranı testi çıktı klasörünü ayırmak için geçici kopyadan çalıştırıldı.

Canlı ortamda eşzamanlı yazma, veri silme, yüksek yük, gerçek Google OAuth veya dış e-posta teslimatı denenmedi. Bu çalışma belirli işlevsel senaryoları kapsar. Tüm uç durumların eksiksiz tarandığına ya da sistemin güvenlik açıklarından arınmış olduğuna dair garanti vermez.
