export const themes = [
  { id: 'ink', name: 'Mürekkep' },
  { id: 'night', name: 'Gece' },
  { id: 'fuji', name: 'Lavanta' },
  { id: 'forest', name: 'Orman' },
  { id: 'sakura', name: 'Sakura' },
  { id: 'mono', name: 'Monokrom' },
] as const
export type Appearance = (typeof themes)[number]['id']

export const templates = [
  {
    name: 'Kişisel Gelişim',
    description: 'Okuma, odaklanma ve yeni beceriler için düzenli bir rutin kur.',
    rows: [
      'Okuma|20 sayfa kitap oku|Kitap seç|Not al|Özet yaz|Sesli kitap dinle|Bir şiir oku|Alıntı kaydet|Arkadaşınla tartış',
      'Farkındalık|10 dk meditasyon yap|Duygularını yaz|Sessizce otur|Nefesine odaklan|Doğada yürü|Şükür listesi yaz|Ekran molası ver|Gününü değerlendir',
      'Yabancı dil|10 yeni kelime öğren|Podcast dinle|Bir sayfa çevir|Sesli oku|Film izle|Konuşma pratiği yap|Test çöz|Kelime tekrarla',
      'Yaratıcılık|Eskiz yap|Fotoğraf çek|Fikirleri listele|Hikâye yaz|Sergiye git|Kolaj hazırla|Müzik yap|Atölyeye katıl',
      'Zaman yönetimi|Haftanı planla|Öncelik seç|Takvimi düzenle|Erken başla|Süre tut|Molaları belirle|Bildirimleri kapat|Masayı topla',
      'İletişim|Sunum yap|Geri bildirim al|Soru sor|Diksiyon çalış|Birini ara|Teşekkür et|Dikkatle dinle|Geri bildirim ver',
      'Öğrenme|Ders izle|Makale oku|Kurs seç|Kavram haritası çiz|Araştırma yap|Deney yap|Birine öğret|Tekrar yap',
      'Öz disiplin|Günlük tut|Erken kalk|Hedef yaz|Zor işi bitir|Rutin belirle|İlerlemeyi kaydet|Yarını planla|Başarıyı kutla',
    ],
  },
  {
    name: 'Sağlıklı Yaşam',
    description: 'Günlük hareket, dinlenme ve beslenme alışkanlıklarını takip et.',
    rows: [
      'Hareket|30 dk yürüyüş yap|Merdiven kullan|Bisiklete bin|Dans et|Parkta koş|Yüzmeye git|Adımlarını say|Yürüyüş rotası seç',
      'Beslenme|Su içmeyi takip et|Menü hazırla|Alışveriş yap|Meyve ye|Yeni tarif dene|Sebze pişir|Evde kahvaltı yap|Öğün hazırla',
      'Uyku|Uyku saatine uy|Odayı havalandır|Işıkları kıs|Telefonu bırak|Perdeyi kapat|Alarmı kur|Uyku notu al|Kitap oku',
      'Esneklik|Sabah esne|Yoga yap|Duruşunu kontrol et|Kısa mola ver|Omuzlarını gevşet|Sırtını esnet|Ellerini rahatlat|Boynunu gevşet',
      'Dinlenme|Mola planla|Müzik dinle|Kendine vakit ayır|Kısa yürüyüş yap|Hobine vakit ayır|Balkonda otur|Çay demle|Gün batımını izle',
      'Sosyal hayat|Dostunu ara|Piknik yap|Gruba katıl|Gezi planla|Komşuya uğra|Aileyle buluş|Maç yap|Birini davet et',
      'Düzen|Masanı topla|Mutfağı düzenle|Su şişeni doldur|Spor çantanı hazırla|Çiçekleri sula|Eşyaları ayır|Takvimini aç|Odayı temizle',
      'Spor|Antrenman planla|Isınma yap|Temponu ölç|Koşu yap|Hareket öğren|Kayıt tut|Soğuma yap|Planını gözden geçir',
    ],
  },
  {
    name: 'Kariyer Planı',
    description: 'Mesleki becerilerini geliştir, bağlantılar kur ve portföyünü hazırla.',
    rows: [
      'Uzmanlık|30 dk kursa çalış|Bir makale oku|Örnek incele|Demo hazırla|Mentor bul|Teknik not yaz|Deneme yap|Sınava gir',
      'Portföy|Portföyünü güncelle|Proje seç|Örnek topla|Süreç yaz|Görsel hazırla|Siteyi test et|Yayına al|Yorum iste',
      'Bağlantılar|Bir kişiye ulaş|Etkinlik seç|Soru hazırla|Buluşma ayarla|Topluluğa katıl|Birine yardım et|Deneyim paylaş|Tanışma yazısı yaz',
      'Özgeçmiş|Fotoğraf seç|Özet yaz|Proje ekle|Deneyim sırala|Referans ekle|Tarihleri doğrula|Yazımı denetle|PDF hazırla',
      'Mülakat|Soruları listele|Kamera hazırla|Prova yap|Kendini kaydet|Örnek anlat|Yanıt hazırla|Not tut|Teşekkür yaz',
      'Araştırma|Şirketleri listele|İlan incele|Rol seç|Bülten oku|Uzmanları takip et|Koşulları kıyasla|Rapor indir|Trendleri izle',
      'Planlama|Hedef belirle|Bütçe ayır|Süre belirle|Takvim oluştur|Adımları sırala|Gelişimi izle|İşleri böl|Planı güncelle',
      'Liderlik|Toplantı yönet|Hedef paylaş|Sunum hazırla|Yetki devret|Birini destekle|Görüş al|Başarıyı paylaş|Sonuçları yaz',
    ],
  },
]
