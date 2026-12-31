export type BlogSection = {
  id: string
  heading: string
  paragraphs: string[]
  bullets?: string[]
  callout?: { title: string; text: string }
  grid?: { center: string; items: readonly string[]; caption: string }
  table?: { headers: readonly string[]; rows: readonly (readonly string[])[] }
}

export type BlogPost = {
  slug: string
  title: string
  metaTitle: string
  description: string
  category: string
  publishedAt: string
  updatedAt: string
  readingMinutes: number
  keywords: readonly string[]
  cover: 'summit' | 'ink'
  lead: string
  sections: readonly BlogSection[]
  faq: readonly (readonly [string, string])[]
  related: readonly [string, string]
  cta: { title: string; text: string; button: string; href: string }
}

export const posts: readonly BlogPost[] = [
  {
    slug: 'mandala-chart-nedir-nasil-kullanilir',
    title: 'Mandala Chart Nedir? 64 Adımda Büyük Hedefleri Günlük Eyleme Bölme Rehberi',
    metaTitle: 'Mandala Chart Nedir? Nasıl Kullanılır? (64 Adım Rehberi)',
    description:
      'Mandala Chart (9×9 hedef tablosu) nedir, nasıl kurulur ve günlük alışkanlıklara nasıl dönüştürülür? Örneklerle adım adım Türkçe rehber.',
    category: 'Yöntem',
    publishedAt: '2026-12-31',
    updatedAt: '2026-12-31',
    readingMinutes: 6,
    keywords: [
      'mandala chart nedir',
      'mandala chart nasıl kullanılır',
      '9x9 hedef tablosu',
      '64 adımlı hedef planlama',
      'japon hedef belirleme metodu',
    ],
    cover: 'summit',
    lead: 'Büyük bir hedef koymak kolaydır; zor olan o hedefi bu akşam yapabileceğin somut bir adıma indirmektir. Japonya’da doğan Mandala Chart, tek bir ana hedefi 8 alt hedefe ve 64 günlük eyleme bölen sade ama son derece güçlü bir görsel planlama yöntemidir.',
    sections: [
      {
        id: 'mandala-chart-nedir',
        heading: 'Mandala Chart (9×9 Hedef Tablosu) tam olarak nedir?',
        paragraphs: [
          'Mandala Chart, 1970’lerin sonunda Japon düşünür ve iş geliştirme uzmanı Yasuo Matsumura tarafından fikir üretme ve hedef yapılandırma aracı olarak geliştirildi. Daha sonra eğitimci Takashi Harada’nın geliştirdiği Harada Metodu’nda “Open Window 64” (Açık Pencere 64) adıyla sporcuların, öğrencilerin ve yöneticilerin ana planlama tablosuna dönüştü.',
          'Tablonun yapısı şaşırtıcı derecede basittir: 3×3’lük dokuz bloktan oluşan toplam 81 kare vardır. Tam merkezde tek bir ana hedef yer alır. Bu ana hedefin çevresindeki 8 kare, o hedefe ulaşmak için gereken 8 temel alanı (alt hedefi) temsil eder. Ardından bu 8 alt hedefin her biri dışarıdaki kendi 3×3 bloğunun merkezine taşınır ve çevresine 8’er somut eylem yazılır.',
        ],
        grid: {
          center: 'Kişisel Gelişim',
          items: [
            'Okuma',
            'Farkındalık',
            'Yabancı dil',
            'Yaratıcılık',
            'Zaman yönetimi',
            'İletişim',
            'Öğrenme',
            'Öz disiplin',
          ],
          caption: 'Merkez blok örneği: 1 ana hedef ve onu taşıyan 8 alt hedef alanı.',
        },
      },
      {
        id: 'neden-klasik-listelerden-farkli',
        heading: 'Klasik yapılacaklar listelerinden neden daha etkili?',
        paragraphs: [
          'Uzun yapılacaklar listeleri genellikle dağınıktır: her madde eşit görünür, büyük resim kaybolur ve birkaç gün sonra liste göz korkutucu bir yığına dönüşür. Mandala Chart ise tek bakışta hem yönünü hem de dengeni gösterir.',
          'Örneğin sadece “İngilizce öğrenmek” yazmak yerine; dinleme, kelime, konuşma, okuma, yazma, rutin, kaynak ve ölçüm gibi 8 boyutu görünce hangi alanda eksik kaldığını hemen fark edersin. Bir kareyi doldurduğunda tüm sistemin nasıl ilerlediğini görmek motivasyonu soyut hislerden somut kanıta taşır.',
        ],
        bullets: [
          'Soyut hayali ölçülebilir ve tekrar edilebilir küçük davranışlara dönüştürür.',
          'Tek bir alana saplanıp diğer destekleyici alışkanlıkları ihmal etmeni engeller.',
          'Görsel yapısı sayesinde zihnindeki karmaşayı tek bir 9×9 haritada toplar.',
          'Her gün tüm 64 kareyle değil, yalnızca o günün planlı eylemleriyle ilgilenmeni sağlar.',
        ],
      },
      {
        id: 'adim-adim-kurulum',
        heading: 'Mandala Chart nasıl kullanılır? 4 pratik adım',
        paragraphs: [
          'İlk kez Mandala Chart kuranların yaptığı en büyük hata, ilk akşamdan 64 karenin tamamını doldurmaya çalışmaktır. Bu gereksiz bir baskı yaratır. İyi bir pano zamanla olgunlaşır.',
        ],
        bullets: [
          '1. Merkezdeki ana hedefi ve süresini netleştir: “Daha sağlıklı olmak” yerine “6 ayda ilk 10 km koşumu bitirmek” gibi ölçülebilir bir hedef yaz.',
          '2. Çevreleyen alt hedefleri belirle: İlk günde 8 alanın tamamını bulmak zorunda değilsin; 2-3 güçlü alt hedefle başlamak yeterlidir.',
          '3. Eylemleri davranış dilinde yaz: “Disiplinli ol” bir eylem değildir. “Haftada 3 gün 25 dakika koş” veya “Her akşam 10 sayfa kitap oku” gerçek bir eylemdir.',
          '4. Sıklığı gerçekçi kur ve günlük işaretle: Her eylem her gün yapılmak zorunda değildir. Bazı adımlar haftada 3 kez, bazıları belirli günlerde, bazıları ise dönem içinde tek seferlik olabilir.',
        ],
        callout: {
          title: 'Altın kural: 1 alt hedef + 1 eylemle başla',
          text: 'Mükemmel 64 kareyi beklerken haftalar kaybetme. Bugün tek bir alt hedef ve tek bir eylemle panonu aç; ilk haftanın ardından kalan kareler zaten kendiliğinden netleşir.',
        },
      },
      {
        id: 'sik-yapilan-hatalar',
        heading: 'En sık yapılan 3 hata ve çözümü',
        paragraphs: [
          'Mandala Chart bir kez çizilip duvara asılan bir poster olarak kalırsa etkisini kaybeder. Tabloyu canlı tutmak için şu üç tuzağa dikkat et:',
        ],
        bullets: [
          'Her eylemi “her gün” yapmak: 15 ayrı günlük görev yazmak ilk haftada tükenmişlik getirir. En fazla 3–5 günlük çekirdek eylem seç; gerisini haftalık veya esnek kota olarak planla.',
          'Çok geniş ifadeler kullanmak: “Kodlama çalış” yerine “45 dk proje üzerinde çalış” yazmak başlama direncini yarı yarıya düşürür.',
          'Bir günü kaçırınca panoyu bırakmak: Bir günün boş kalması önceki ilerlemeni silmez. Kaldığın yerden ertesi gün devam etmek sistemin kendisidir.',
        ],
      },
    ],
    faq: [
      [
        'Mandala Chart için 64 karenin hepsini doldurmak zorunlu mu?',
        'Hayır. Bir ana hedef, bir alt hedef ve bir eylemle başlayabilir, kalan kareleri ihtiyacın netleştikçe zamanla doldurabilirsin.',
      ],
      [
        'Mandala Chart ile Harada Metodu aynı şey mi?',
        'Mandala Chart, Harada Metodu’nun içinde kullanılan 9×9 görsel tablo aracıdır. Harada Metodu bu tabloyu günlük rutin takibi ve öz-değerlendirme ile birleştirir.',
      ],
      [
        'Aynı anda birden fazla Mandala panosu kullanmalı mıyım?',
        'Genellikle hayır. Tek bir ana odak panosu dikkatin dağılmasını önler; farklı yaşam alanlarını aynı panodaki 8 alt hedefe dağıtmak çok daha etkilidir.',
      ],
    ],
    related: ['shohei-ohtani-hedef-tablosu-ve-harada-metodu', 'ohtani-sans-sistemi-nedir'],
    cta: {
      title: 'Mandala Up ile panonu 2 dakikada kur',
      text: 'Kağıt-kalemle uğraşmadan 9×9 panonu oluştur, günlük ve haftalık eylemlerini tek ekrandan takip et.',
      button: 'Ücretsiz panonu oluştur',
      href: '/kurulum?basla=1',
    },
  },
  {
    slug: 'shohei-ohtani-hedef-tablosu-ve-harada-metodu',
    title: 'Shohei Ohtani’nin Lise Hedef Tablosu: 8 Takımdan 1. Tur Draft Planı Nasıl Çalıştı?',
    metaTitle: 'Shohei Ohtani Hedef Tablosu (Mandala Chart) ve Harada Metodu',
    description:
      'Shohei Ohtani lisedeyken Mandala Chart ve Harada Metodu ile nasıl çalıştı? 8 ana sütun, 64 günlük eylem ve dünya çapında başarı getiren sistemin analizi.',
    category: 'Vaka Analizi',
    publishedAt: '2026-12-31',
    updatedAt: '2026-12-31',
    readingMinutes: 7,
    keywords: [
      'shohei ohtani mandala chart',
      'shohei ohtani hedef tablosu',
      'harada metodu nedir',
      'shohei ohtani 64 adım',
      'ohtani hedef planı',
    ],
    cover: 'ink',
    lead: 'Modern beyzbol tarihinin en olağanüstü sporcularından Shohei Ohtani, henüz 17 yaşındayken lise defterine tek bir 9×9 tablo çizdi. Merkezine Japonya’daki 8 profesyonel kulüp tarafından 1. turdan seçilmeyi yazdı ve bunu 64 günlük alışkanlığa böldü.',
    sections: [
      {
        id: 'hanamaki-higashi-hikayesi',
        heading: '17 yaşındaki bir öğrencinin 9×9 tablosu neden dünyaca ünlü oldu?',
        paragraphs: [
          'Shohei Ohtani, Japonya’nın Iwate eyaletindeki Hanamaki Higashi Lisesi’nde koçu Hiroshi Sasaki’nin rehberliğinde Harada Metodu’nun meşhur 9×9 Mandala Chart (Open Window 64) şablonunu doldurdu. O günlerde hem 160 km/s hızında atış yapabilen hem de üst düzey vurucu olan iki yönlü bir oyuncu fikri neredeyse imkânsız görülüyordu.',
          'Ohtani’nin tablosunu özel kılan şey, sadece fiziksel antrenmanları yazması değil; tekniği, zihinsel dayanıklılığı, insan ilişkilerini ve hatta “şansı” bile aynı masaya koyup günlük davranışlara indirgemesiydi.',
        ],
      },
      {
        id: 'ohtaninin-8-sutunu',
        heading: 'Ohtani’nin merkez hedefi ve 8 alt hedef sütunu',
        paragraphs: [
          'Merkez kareye “8 kulüpten 1. tur draft” hedefini yazan Ohtani, çevresindeki 8 kareyi yalnızca beyzbol becerileriyle değil, bütünsel gelişim alanlarıyla doldurdu:',
        ],
        grid: {
          center: '8 Kulüpten 1. Tur Draft',
          items: [
            'Vücut Geliştirme',
            'Kontrol',
            'Keskinlik (Kire)',
            'Hız (160 km/s)',
            'Kırılma Topları',
            'Zihinsel Güç',
            'İnsanlık / Karakter',
            'Şans (Un)',
          ],
          caption: 'Shohei Ohtani’nin lisede hazırladığı ünlü 9×9 hedef tablosunun merkez 3×3 bloğu.',
        },
        callout: {
          title: 'Dikkat çeken denge: 5 teknik + 3 karakter sütunu',
          text: 'Ohtani’nin 8 alt hedefinin 5’i fiziksel ve teknik becerilerden (vücut, kontrol, keskinlik, hız, kırılma topları), 3’ü ise zihin, karakter ve şanstan oluşuyordu. Yüksek performansı sürdürülebilir kılan tam olarak bu dengeydi.',
        },
      },
      {
        id: 'soyuttan-somuta-donusum',
        heading: 'Alt hedefleri 64 eyleme nasıl indirdi?',
        paragraphs: [
          'Tablonun gücü dış bloklardaydı. Ohtani her bir sütunu her gün kontrol edilebilecek 8 somut maddeye ayırdı. Örneğin:',
        ],
        bullets: [
          'Vücut Geliştirme: Esneklik, dayanıklılık, omurga dengesi, takviye ve beslenme disiplini (sabah 3, akşam 7 kase pilav gibi net beslenme hedefleri).',
          'Zihinsel Güç: Dalgalanmayan net bir zihin, atmosferin etkisine kapılmama, net hedeflerle sahaya çıkma, başı dik durma, arkadaşlarını düşünen zihin.',
          'İnsanlık / Karakter: Duyarlılık, sevgi ve saygı, nezaket, güvenilirlik, planlılık, teşekkür etmeyi unutmama, başkalarından destek alabilecek bir duruş.',
          'Şans (Un): Çöp toplamak, odayı temiz tutmak, selamlaşmak, ekipmana özen göstermek, kitap okumak, olumlu tutum.',
        ],
      },
      {
        id: 'biz-nasil-uyarlariz',
        heading: 'Profesyonel sporcu olmadan bu sistemi kendi hayatına nasıl uyarlarsın?',
        paragraphs: [
          'Ohtani’nin tablosundan çıkarılacak en büyük ders beyzbol değil, mimaridir. İster yazılım kariyeri, ister yabancı dil, ister sınav hazırlığı ya da kendi işini kurmak olsun; aynı yapı birebir çalışır:',
        ],
        table: {
          headers: ['Ohtani’nin Yapısı', 'Günlük Hayata Uyarlama Örneği'],
          rows: [
            ['1 Ana Hedef', '12 ayda B2 İngilizce ve yurtdışı iş teklifi'],
            ['5 Teknik Sütun', 'Konuşma, Dinleme, Portfolyo, Mülakat Pratiği, Ağ Kurma'],
            ['3 Destekleyici Sütun', 'Enerji & Uyku, Zihinsel Odak, Günlük Rutin & Şans'],
            ['64 Küçük Adım', 'Her sütun altında 15–30 dakikalık net, ölçülebilir eylemler'],
          ],
        },
      },
    ],
    faq: [
      [
        'Shohei Ohtani bu tabloyu kaç yaşında yaptı?',
        'Ohtani ünlü 9×9 Mandala Chart tablosunu lise birinci sınıf döneminde (yaklaşık 16–17 yaşındayken) Hanamaki Higashi Lisesi’nde hazırladı.',
      ],
      [
        'Harada Metodu’nda tablo ne sıklıkla kontrol edilir?',
        'Harada Metodu, ana hedef tablosunu (Open Window 64) günlük rutin kontrol listesiyle birlikte kullanmayı önerir; yani her gün o günkü eylemler işaretlenir ve düzenli ilerleme değerlendirilir.',
      ],
    ],
    related: ['ohtani-sans-sistemi-nedir', 'mandala-chart-nedir-nasil-kullanilir'],
    cta: {
      title: 'Kendi 9×9 hedef tablonu oluştur',
      text: 'Ohtani’nin kullandığı 1 ana hedef → 8 alt hedef → 64 eylem yapısını Mandala Up’ta hemen dene.',
      button: 'Örnek panoyu incele',
      href: '/#ornek',
    },
  },
  {
    slug: 'ohtani-sans-sistemi-nedir',
    title: 'Şans Planlanabilir mi? Shohei Ohtani’nin “Şans (Un)” Sütunu ve 8 Günlük Davranış',
    metaTitle: 'Ohtani Şans Sistemi (Luck / Un) Nedir? 8 Günlük Alışkanlık',
    description:
      'Shohei Ohtani’nin hedef tablosundaki meşhur “Şans (Un)” bloğu nedir? Çöp toplamak, selamlaşmak ve ekipmana özen göstermek başarıyı nasıl etkiler?',
    category: 'Alışkanlıklar',
    publishedAt: '2026-12-31',
    updatedAt: '2026-12-31',
    readingMinutes: 5,
    keywords: [
      'ohtani şans sistemi',
      'shohei ohtani luck',
      'şans sütunu mandala chart',
      'başkalarının düşürdüğü şansı toplamak',
      'japon alışkanlık sistemi',
    ],
    cover: 'summit',
    lead: 'Çoğu insan şansı tamamen kontrol dışı bir piyango sanır. Oysa Shohei Ohtani lisedeki Mandala Chart tablosunda “Şans (Japonca: 運 / Un)” başlığını 8 ana sütundan biri yaptı ve onu her gün uygulanabilir 8 somut davranışa böldü.',
    sections: [
      {
        id: 'sans-neden-bir-sutun',
        heading: 'Neden bir hedef planında “Şans” sütunu yer alır?',
        paragraphs: [
          'Büyük hedefler tek başına kazanılmaz. Antrenörler, ekip arkadaşları, müşteriler, yöneticiler ve beklenmedik fırsatlar yolculuğun kritik parçalarıdır. Ohtani’nin lise koçu Hiroshi Sasaki öğrencilerine şunu öğretmişti: “İnsanların seni desteklemek istemesi tesadüf değildir; günlük davranışların şansını büyütür.”',
          'Yani Japon kültüründeki “Un (şans)” yaklaşımı batıl bir inanç değil, farkındalık ve karakter disiplinidir. Çevresine dikkat eden, işine ve insanlara saygı gösteren kişi hem hataları erken görür hem de kritik anlarda insanların güvenini ve desteğini kazanır.',
        ],
      },
      {
        id: 'sans-sutununun-8-eylemi',
        heading: 'Ohtani’nin “Şans” bloğundaki 8 somut eylem',
        paragraphs: [
          'Ohtani’nin tablosundaki “Şans” karesinin çevresindeki 8 eylem bugün hâlâ dünya genelinde en çok konuşulan alışkanlık listelerinden biridir:',
        ],
        grid: {
          center: 'Şans (Un)',
          items: [
            'Selamlaşmak',
            'Çöp toplamak',
            'Odayı temiz tutmak',
            'Ekipmana özen göstermek',
            'Hakemlere saygılı tutum',
            'Olumlu yaklaşım',
            'Desteklenen insan olmak',
            'Kitap okumak',
          ],
          caption: 'Ohtani’nin “Şans” alt hedefini oluşturan 8 günlük davranış.',
        },
      },
      {
        id: 'cop-toplamanin-anlami',
        heading: '“Başkalarının düşürdüğü şansı topluyorum”',
        paragraphs: [
          'Ohtani’nin bugün bile MLB maçlarında sahadaki küçük çöpleri eğilip cebine koyması sık sık kameralara yansır. Kendisine neden bunu yaptığı sorulduğunda verdiği yanıt meşhurdur: “Başkalarının yere düşürdüğü şansı topluyorum.”',
          'Bunun psikolojik karşılığı çok nettir: Yerdeki küçük bir çöpü fark edebilen göz, işindeki küçük detayları da fark eder. Kimse bakmazken doğru olanı yapan zihin, baskı altında da disiplinini korur. Üstelik bu davranış çevrendeki insanlarda derin bir saygı uyandırır.',
        ],
        callout: {
          title: 'Modern iş ve günlük hayat için 4 “Şans” alışkanlığı',
          text: 'Çalışma masanı her akşam 2 dakikada toparlamak, çalışma arkadaşlarına içten selam vermek, kullandığın araçları/notları düzenli tutmak ve haftada 1 kişiye karşılıksız fayda sağlamak — hepsi kendi fırsat yüzeyini genişletir.',
        },
      },
      {
        id: 'panona-ekle',
        heading: 'Kendi Mandala panonda bir “Destek & Şans” bloğu aç',
        paragraphs: [
          'Hedef panoları sadece “daha çok çalış, daha çok üret” maddeleriyle dolduğunda mekanik ve yorucu hale gelir. Panondaki 8 alt hedeften birini karakter, çevre düzeni ve ilişkiler için ayırdığında tüm sistem insanileşir.',
          'Bu bloğa günde 1–2 dakikanı alan küçük eylemler koy: “Akşam masanı topla”, “Birine teşekkür mesajı at”, “Günde 10 sayfa kitap oku”. Bu küçük zaferler zor günlerde bile serini canlı tutar.',
        ],
      },
    ],
    faq: [
      [
        'Ohtani’nin şans sisteminde kitap okumak neden var?',
        'Kitap okumak bakış açısını genişletir, karar kalitesini artırır ve başkalarının yıllar içinde edindiği deneyimi kısa sürede görmeni sağlar; bu da doğru fırsatları tanıma becerisini güçlendirir.',
      ],
      [
        'Bu 8 maddenin tamamını her gün yapmak gerekir mi?',
        'Hayır. Kendi hayatına en çok uyan 2–3 tanesini günlük veya haftalık eylem olarak panona ekleyip istikrarlı uygulamak çok daha verimlidir.',
      ],
    ],
    related: ['shohei-ohtani-hedef-tablosu-ve-harada-metodu', 'japon-hedef-belirleme-metotlari-harada-kaizen-ikigai'],
    cta: {
      title: 'Kendi “Şans ve Rutin” bloğunu panona ekle',
      text: 'Büyük hedeflerinin yanına günlük küçük karakter alışkanlıklarını koy, ilerlemeni tek yerden takip et.',
      button: 'Panonu ücretsiz kur',
      href: '/kurulum?basla=1',
    },
  },
  {
    slug: 'japon-hedef-belirleme-metotlari-harada-kaizen-ikigai',
    title: 'Japon Hedef Belirleme Metotları: Harada Metodu, Kaizen ve Mandala Chart Farkı',
    metaTitle: 'Japon Hedef Belirleme Metotları: Harada, Kaizen, Ikigai ve Mandala',
    description:
      'Harada Metodu, Kaizen, Ikigai ve Mandala Chart arasındaki farklar nelerdir? Hangi Japon üretkenlik yöntemi hangi hedef için daha uygun?',
    category: 'Japon Metotları',
    publishedAt: '2026-12-31',
    updatedAt: '2026-12-31',
    readingMinutes: 6,
    keywords: [
      'japon hedef belirleme metodu',
      'harada metodu nedir',
      'kaizen nedir',
      'ikigai ve mandala chart farkı',
      'japon planlama teknikleri',
    ],
    cover: 'ink',
    lead: 'Kaizen, Ikigai, Harada Metodu ve Mandala Chart sık sık aynı cümlede anılır ama aslında her biri hedef yolculuğunun farklı bir sorusuna yanıt verir: Neden, neyi, nasıl ve her gün ne kadar?',
    sections: [
      {
        id: 'dort-metot-karsilastirma',
        heading: '4 Japon metodunun tek bakışta karşılaştırması',
        paragraphs: [
          'Bu yaklaşımları birbirine rakip görmek yerine aynı zincirin halkaları gibi düşünmek çok daha sağlıklıdır:',
        ],
        table: {
          headers: ['Metot', 'Yanıtladığı Soru', 'Temel Araç / Odak'],
          rows: [
            ['Ikigai', 'Neden bu yoldayım?', 'Tutku, yetenek, ihtiyaç ve değer kesişimi'],
            ['Mandala Chart', 'Hedefi hangi parçalara bölmeliyim?', '1 ana hedef → 8 alt hedef → 64 eylem (9×9 tablo)'],
            ['Harada Metodu', 'Öz-yönetimi nasıl sürdürülebilir kılarım?', 'Open Window 64 + günlük rutin kontrolü + öz-değerlendirme'],
            ['Kaizen', 'Her gün nasıl biraz daha iyi olurum?', 'Büyük sıçramalar yerine sürekli %1’lik küçük iyileştirme'],
          ],
        },
      },
      {
        id: 'harada-metodu-nedir',
        heading: 'Harada Metodu nedir ve nereden doğdu?',
        paragraphs: [
          'Takashi Harada, Osaka’da akademik ve sportif başarı açısından zor durumda olan bir ortaokulun atletizm takımını devraldığında disiplin baskısı yerine “öz-yönetim” (self-reliance) temelli bir sistem geliştirdi. Birkaç yıl içinde okul, Japonya genelinde 13 ulusal şampiyonluk kazandı.',
          'Harada Metodu’nun kalbinde şu fikir yatar: Başarı yalnızca yetenekli insanlara özgü değildir; sıradan bir kişi net bir hedef koyar, onu 64 somut davranışa böler ve her gün kendini dürüstçe takip ederse olağanüstü sonuçlara ulaşabilir.',
        ],
      },
      {
        id: 'kaizen-ve-mandala-birlikteligi',
        heading: 'Kaizen felsefesi Mandala Chart ile nasıl birleşir?',
        paragraphs: [
          'Kaizen (“daha iyiye değişim”) mükemmeliyetçiliğin panzehiridir. Bir günde 3 saat çalışıp 10 gün bırakmak yerine, her gün 20 dakika çalışıp sistemi küçük ayarlarla iyileştirmeyi savunur.',
          'Mandala Chart sana haritayı verir; Kaizen ise o haritada her gün küçük bir adım atma sabrını kazandırır. İki yaklaşım birleştiğinde hem büyük vizyonunu kaybetmez hem de günlük ağırlık altında ezilmezsin.',
        ],
        bullets: [
          'Ikigai ile yönünü ve anlamını seç.',
          'Mandala Chart ile o yönü 8 alt hedef ve somut eylemlere dönüştür.',
          'Kaizen ile eylemleri küçük tut, haftalık analizlere bakıp gereksiz yükleri sadeleştir.',
        ],
      },
    ],
    faq: [
      [
        'Yeni başlayan biri önce hangi metotla başlamalı?',
        'Önce aklındaki tek bir somut hedefle Mandala Chart kurmak en hızlı yoldur. İlk haftadan sonra Kaizen yaklaşımıyla eylemlerinin sıklığını gerçek hayatına göre ince ayarlayabilirsin.',
      ],
      [
        'Harada Metodu sadece sporcular için mi?',
        'Hayır. Günümüzde Japonya’da yüzlerce şirket, öğrenci ve bireysel kullanıcı tarafından kariyer, sınav, sağlık ve proje yönetimi için kullanılıyor.',
      ],
    ],
    related: ['mandala-chart-nedir-nasil-kullanilir', 'hedef-takibinde-neden-yarida-birakiriz-ve-nasil-asabiliriz'],
    cta: {
      title: 'Harada ve Kaizen mantığını dijital panona taşı',
      text: 'Mandala Up ile 9×9 panonu oluştur, günlük ve haftalık tempoyu görerek her hafta küçük iyileştirmeler yap.',
      button: 'Ücretsiz başla',
      href: '/kurulum?basla=1',
    },
  },
  {
    slug: 'hedef-takibinde-neden-yarida-birakiriz-ve-nasil-asabiliriz',
    title: 'Hedef Takibinde Neden İlk 3 Haftada Yarıda Bırakırız? Sürdürülebilir Sistem Kurmanın 6 Kuralı',
    metaTitle: 'Hedef Takibinde Neden Yarıda Bırakırız? Sürdürülebilir 6 Kural',
    description:
      'Yeni hedefler neden birkaç haftada bırakılır? Motivasyon yerine günlük, haftalık ve esnek kota sistemiyle sürdürülebilir alışkanlık takibi kurmanın 6 yolu.',
    category: 'Verimlilik',
    publishedAt: '2026-12-31',
    updatedAt: '2026-12-31',
    readingMinutes: 5,
    keywords: [
      'hedef takibi nasıl yapılır',
      'alışkanlık takibi',
      'hedefleri neden yarıda bırakırız',
      'sürdürülebilir planlama',
      'günlük rutin oluşturma',
    ],
    cover: 'summit',
    lead: 'Yıl başında ya da pazartesi sabahı kurulan planların çoğu motivasyon eksikliğinden değil, tasarım hatasından çöker. İlk aksaklıkta kırılan katı listeler yerine gerçek hayata dayanan esnek bir takip sistemi kurmak gerekir.',
    sections: [
      {
        id: 'motivasyon-tuzagi',
        heading: 'Sorun irade değil, “ya hep ya hiç” planlaması',
        paragraphs: [
          'Yeni bir hedefe başlarken enerji en yüksek seviyededir. Bu yüzden kendimize en yoğun günlerimizde bile sürdüremeyeceğimiz bir program yazarız: her gün 1 saat spor, her gün 50 sayfa kitap, her gün 2 saat ders. İlk yoğun iş gününde zincir kopar ve “zaten bozuldu” hissiyle tüm plan terk edilir.',
          'Sürdürülebilir hedef takibi, en iyi gününe göre değil en yorgun gününe göre tasarlanır.',
        ],
      },
      {
        id: 'surdurulebilir-6-kural',
        heading: 'Sürdürülebilir bir hedef sisteminin 6 kuralı',
        paragraphs: [
          'Aylar boyunca yaşayan planların ortak noktası karmaşık olmaları değil, sürtünmeyi azaltmalarıdır:',
        ],
        bullets: [
          '1. Eylemleri türüne göre ayır: Her görev “her gün” değildir. Bazı adımları haftada 3 kez, bazılarını belirli günlerde, bazılarını ise toplam tekrar ya da tek seferlik olarak planla.',
          '2. Başlama eşiğini küçült: “1 saat koş” yerine “15 dk yürüyüş veya koşu” yazmak, zihnin erteleme refleksini devre dışı bırakır.',
          '3. Tek bir ana hedef dönemi seç: Ucu açık hedefler ertelenir. 3 ay, 6 ay veya 1 yıl gibi net bir bitiş tarihi tempo kazandırır.',
          '4. Geçen süre ile ilerlemeyi birlikte izle: Sadece yüzde görmek yetmez; dönemin yüzde kaçındasın ve hedefin neresindesin bilmek gerçekçi rota düzeltmesi sağlar.',
          '5. Kaçırılan günü felaket yapma: Bir gün boş kaldıysa ertesi gün suçluluk duymadan sıradaki adıma dön; geçmiş kayıtların zaten yerinde durur.',
          '6. Haftada bir 5 dakikalık gözden geçirme yap: Hangi alt hedef geri kaldı, hangisi fazla kolaylaştı? Küçük bir revizyon planı canlı tutar.',
        ],
      },
      {
        id: 'gorunur-ilerleme',
        heading: 'İlerlemeyi görünür kılmak neden her şeyi değiştirir?',
        paragraphs: [
          'Beyin, ödülü aylarca sonra gelecek büyük hedefler için bugün zorlanmak istemez. Oysa her akşam tek bir eylemi işaretlediğinde alt hedefin ve ana hedefin yüzdesinin yükseldiğini görmek, uzak hedefi bugünün küçük tatminine bağlar.',
        ],
        callout: {
          title: 'Küçük bir test yap',
          text: 'Bugün listendeki en büyük hedefi al ve onun için 10 dakikadan kısa sürecek tek bir somut adım yaz. Planın büyüklüğü değil, o adımı bu akşam işaretlemen fark yaratır.',
        },
      },
    ],
    faq: [
      [
        'Günde kaç eylem planlamak idealdir?',
        'Günlük sabit eylemler için 3 ila 5 madde idealdir. Kalan hedefleri haftalık kota (ör. haftada 3 gün) veya esnek eylem olarak planlamak yoğun günlerde nefes alanı bırakır.',
      ],
      [
        'Hedef sürem bittiğinde ne yapmalıyım?',
        'Sonuçlarına bakıp istersen süreyi uzatabilir, istersen mevcut panonu arşivleyip öğrendiklerinle yeni bir dönem başlatabilirsin.',
      ],
    ],
    related: ['mandala-chart-nedir-nasil-kullanilir', 'japon-hedef-belirleme-metotlari-harada-kaizen-ikigai'],
    cta: {
      title: 'Katı listeler yerine esnek bir sistem kur',
      text: 'Mandala Up’ta günlük, haftalık ve esnek eylemlerini tek panoda planla; geçen süre ile ilerlemeni yan yana izle.',
      button: 'Ücretsiz başla',
      href: '/kurulum?basla=1',
    },
  },
]

export function getPost(slug: string) {
  return posts.find((post) => post.slug === slug)
}

export function formatTurkishDate(iso: string) {
  return new Date(iso + 'T12:00:00Z').toLocaleDateString('tr-TR', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  })
}
