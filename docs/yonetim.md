# Mandala Up yönetim paneli

Panel uygulama alan adında `/admin` yolundadır. Yerel geliştirme adresi [127.0.0.1:5174/admin](http://127.0.0.1:5174/admin). Supabase kapalıysa panel veri göstermez. Varsayılan yönetici hesabı yoktur.

## Yayına hazırlık

1. Veritabanı geçişlerini sırayla uygulayın. Önceki yönetici girişi kuruluysa [20261231000400_admin_standard_signin.sql](../supabase/migrations/20261231000400_admin_standard_signin.sql) paneldeki ek kod şartını kaldırır. Bu işlem tüm mevcut yöneticileri kapsar. Veritabanı testlerini boş yerel projede `supabase test db` ile çalıştırın.
2. OAuth kullanıyorsanız uygulamanın tam `/admin` dönüş adresini izin listesine ekleyin. Data API tarafında `public` ve `api` açık, `private` ve `auth` kapalı kalmalı.
3. Uygulamada mevcut `VITE_SUPABASE_URL` ve `VITE_SUPABASE_ANON_KEY` ayarlarını kullanın. Ziyaret ölçümü için aşağıdaki ayarları da ekleyip her iki siteyi yeniden derleyin. Tarayıcıya yalnızca yayınlanabilir veya anon anahtar verin. Servis anahtarı ve veritabanı parolası kullanmayın.
4. Üretimde HTTPS kullanın. Vercel için `apps/app/vercel.json`, uyumlu statik sunucular için `apps/app/public/_headers` başlıklarını kontrol edin. Diğer sunucularda eşdeğer başlıkları uygulayın. Yanıt başlıklarını ve veri önbelleğe alma davranışını yayından sonra doğrulayın.

| Tanıtım sitesi | Uygulama | Örnek değer |
| --- | --- | --- |
| `PUBLIC_SUPABASE_URL` | `VITE_SUPABASE_URL` | Aynı Supabase proje adresi |
| `PUBLIC_SUPABASE_ANON_KEY` | `VITE_SUPABASE_ANON_KEY` | Aynı herkese açık anahtar |
| `PUBLIC_ANALYTICS_DOMAIN` | `VITE_ANALYTICS_DOMAIN` | `mandalaup.com` |
| — | `VITE_ANALYTICS` | `true` |

Paylaşılan çerez için yalnızca sizin yönettiğiniz güvenilir ortak üst alanı kullanın. Yerelde iki sitede de 127.0.0.1 kullanıp alan değişkenlerini boş bırakın. Farklı ana alanlar arasındaki ziyaretler eşleştirilemez. Tanıtım anahtarları eksikse tanıtım takibi, uygulama bayrağı kapalıysa uygulama takibi ve kayıt eşleştirmesi çalışmaz. Hesap ve ürün istatistikleri bunlardan bağımsızdır.

## Trafik kontrolü

Varsayılan `mandalaup.com`, `www.mandalaup.com` ve `app.mandalaup.com` adreslerinde ortak alan otomatik seçilir. Farklı bir alan adında iki projede de yukarıdaki alan ayarlarını yapın. Yerel `.env.local` dosyaları Git'e girmez. Yayın ortamında gerekli değişkenleri iki derleme projesine de ekleyin.

1. [Tanıtım sayfasını](http://127.0.0.1:4321/) açıp **Analiz tercihi → İzin ver** seçin. Aynı tarayıcıda site bağlantısıyla uygulamaya geçin.
2. [Yönetim panelinde](http://127.0.0.1:5174/admin) **Trafik** bölümünü yenileyin. **Görüntüleme** altında tanıtım ve uygulama sayıları ayrıdır. **Tekil ziyaretçi** yalnızca tanıtım sayfasını gören tarayıcıları sayar.
3. **Sayfa performansı** altında uygulamanın ölçüm ayarını ve bu tarayıcının iznini kontrol edin. Yönetici girişi ve panelin kendisi sayılmaz. İzin verilmeden önceki ziyaretler sonradan eklenmez.

Yerelde canlı projeye bağlanırsanız izinli yerel ziyaretler de o projenin raporuna girer. `pnpm test:analytics` sahte bir API ile iki alan arasındaki izin aktarımını, yinelenen onayı, oturum sayfalarını ve izni geri çekmeyi sınar.

## İlk yönetici

Doğrulanmış bir hesaba ait kullanıcı UUID’sini Supabase Auth ekranından kontrol edin. Veritabanı yöneticisi olarak SQL Editor'da örnek değeri değiştirerek aşağıdaki sorguyu çalıştırın. Bu işlem doğrudan yönetici yetkisi verir.

```sql
insert into private.admins(user_id)
select id from auth.users
where id = 'KULLANICI_UUID'::uuid and email_confirmed_at is not null
on conflict do nothing returning user_id;
```

Şifre veya Google ile normal giriş yapın. **Profil ve ayarlar → Yönetim paneli** üzerinden veya doğrudan `/admin` adresinden erişebilirsiniz. Parola sıfırlama ve kayıt doğrulama oturumlarında önce çıkış yapıp yeniden giriş yapın. Panel, daha önce doğrulama uygulaması bağlanmış hesaplarda da ek kod istemez. Mevcut cihaz kayıtları ve diğer hesap işlemleri değişmez.

Panel her veri isteğinde oturumu ve yetkiyi sunucuda kontrol eder. Rapor okumaları için hesap UUID’si, rapor türü ve zaman kaydedilir. Kullanıcı araması sabit, parametreli SQL ile yapılır. Arama metni denetim tablosuna kaydedilmez.

**Giriş denemeleri.** Yerelde `auth.rate_limit.token_refresh = 30` kullanılır. Canlı projede **Authentication → Rate Limits** ayarlarını ayrıca kontrol edin. Supabase'in [giriş sınırları](https://supabase.com/docs/guides/auth/rate-limits) tablosuna göre `/auth/v1/token` başarısız girişleri, OAuth ve oturum yenilemeyi aynı IP kotasında sayar. Yerel ayarla eşleştirmek için bu kotayı 5 dakikada 30 olarak ayarlayın. Ortak IP kullanan ekiplerde kotayı gerçek trafiğe göre izleyin. Bu sınır farklı IP’lerden yapılan tüm denemeleri durdurmaz. Yönetici hesabında uzun ve benzersiz bir parola kullanın.

Erişimi kaldırmak için aşağıdaki sorguyu çalıştırın. Yeni istekler reddedilir. Açık panel ayrıca her dakika yetkiyi kontrol eder.

```sql
delete from private.admins where user_id = 'KULLANICI_UUID'::uuid;
```

## Raporların kapsamı

- **Hesaplar** silinmemiş tüm hesapları içerir. Doğrulanmamış hesaplar işaretlenir. Son giriş Auth kaydıdır. Son sayfa görüntüleme zamanından farklı olabilir.
- **Aktif kullanım** sunucuya ulaşan pano, alt hedef, eylem veya eylem kaydı değişikliğidir. Çevrimdışı işlemler eşitlendikleri gün sayılır. Aynı gün farklı işlemler yapan kullanıcı bir kez aktiftir. Yeniden işaretlenen bir eylem yeni tamamlama sayılabilir.
- **Elde tutma ve kayıp** İstanbul saatinde bugün dahil son 7, 30 veya 90 günü önceki eşit dönemle karşılaştırır. Payda, önceki dönemin aktif kullanıcılarıdır. Dönenler elde tutma, dönmeyenler kayıp oranını verir. Silinen hesapların ürün geçmişi de silinir. Ölçümün başladığı kısmi gün karşılaştırmayı etkiliyorsa veya payda sıfırsa oran gösterilmez.
- **Ziyaretler** izin veren tekil tarayıcılardır. Anasayfa, kayıt, giriş, kurulum ve pano sayfaları ölçülür. Adres parametreleri, kişisel pano içeriği ve IP adresi ölçüm tablolarına yazılmaz. Yönetim, parola sıfırlama ve kod doğrulama ekranları ölçüm dışıdır.
- **Dönüşüm** seçili dönemdeki tanıtım ziyaretinden sonra 7 gün içinde açılan ve açılışından sonraki 7 gün içinde aynı tarayıcıda doğrulanmış oturumla uygulamada görülen hesaptır. Bir tarayıcı ve bir hesap en fazla bir kez eşleşir. Eşleşmeyenler mevcut kullanıcıları, cihaz değiştirenleri ve henüz doğrulamayanları da içerebilir.
- **Saklama** günlük temizlikle ziyaretler, dönüşümler ve rapor okuma kayıtları için 90 gün, ürün etkinliği için 180 gündür. Çerez 90 gün geçerlidir. Ölçüm tercihi tanıtım sayfası altından veya uygulamada Görünüm bölümünden değiştirilebilir.
- **Sınırlar** herkese açık olay alıcısı tarayıcı başına dakikada 60, toplamda dakikada 3.000 istekle sınırlıdır. İstemci olayları botlardan ve engelleyicilerden etkilenebilir. Üretimde trafik sınırlarını ve veritabanı yükünü izleyin. Sunucu veya ağ katmanındaki kötüye kullanım korumasını ayrıca yapılandırın.

Supabase başvuruları için [oturumlar](https://supabase.com/docs/guides/auth/sessions) ve [veritabanı işlevleri](https://supabase.com/docs/guides/database/functions) belgelerine bakın.
