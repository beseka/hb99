import { templates } from '@mandala/content'
import { blank, shift, type Data, periodEnd } from './model'

export { templates }
export const starters = [
  [
    'Sınav hazırlığı',
    'Konu çalışması',
    'Bir konu tekrarla',
    'Deneme',
    '10 soru çöz',
    'Yanlış analizi',
    'Bir yanlışı incele',
  ],
  ['İngilizce', 'Kelime', '5 kelime öğren', 'Dinleme', '10 dakika dinle', 'Yazma', 'Kısa bir paragraf yaz'],
  ['Kitap okuma', 'Okuma', '10 sayfa oku', 'Notlar', 'Bir cümle seç', 'Değerlendirme', 'Bir bölüm özetle'],
  ['Yazılım', 'Öğrenme', 'Bir örnek incele', 'Uygulama', 'Bir fonksiyon yaz', 'Test', 'Bir test ekle'],
  [
    'Üniversite',
    'Ders',
    'Ders notlarını gözden geçir',
    'Proje',
    'Bir proje adımını tamamla',
    'Tekrar',
    'Bir konuyu anlat',
  ],
  [
    'İçerik üretimi',
    'Araştırma',
    'Bir fikir yaz',
    'Taslak',
    'Bir taslak hazırla',
    'Yayın',
    'Bir içerik paylaş',
  ],
  [
    'Girişimcilik',
    'Kullanıcılar',
    'Bir görüşme planla',
    'Ürün',
    'Bir iyileştirme yap',
    'Geri bildirim',
    'Bir görüşü değerlendir',
  ],
  [
    'Bütçe düzeni',
    'Takip',
    'Harcama kaydet',
    'Plan',
    'Haftalık bütçeyi gözden geçir',
    'Düzen',
    'Bir aboneliği incele',
  ],
  [
    'Spor',
    'Hareket',
    'Hareket günlüğünü doldur',
    'Hazırlık',
    'Spor çantanı hazırla',
    'Takip',
    'Haftayı değerlendir',
  ],
  [
    '30 günlük meydan okuma',
    'Alışkanlık',
    'Seçtiğin alışkanlığı uygula',
    'Notlar',
    'Bir gözlemini yaz',
    'Değerlendirme',
    'İlerlemeyi gözden geçir',
  ],
]
export function starterBoard(index: number, today: string, monday: boolean) {
  const [name, ...rows] = starters[index]
  const board = blank(name, today, monday)
  if (index === starters.length - 1) board.end = shift(today, 29)
  for (let i = 0; i < 3; i++) {
    const branch = board.branches[i]
    branch.name = rows[i * 2]
    branch.actions[0].name = rows[i * 2 + 1]
    branch.actions[0].mode = i === 0 ? 'daily' : i === 1 ? 'weekly' : 'once'
  }
  return board
}

export function fromTemplate(i: number, today: string, monday = true) {
  const t = templates[i]
  const board = blank(t.name, today, monday)
  board.icon = board.color = i
  t.rows.forEach((row, b) => {
    const [title, ...actions] = row.split('|')
    board.branches[b].name = title
    actions.forEach((name, a) => {
      const action = board.branches[b].actions[a]
      action.name = name
      action.mode = a === 0 && b < (i === 2 ? 2 : 3) ? 'daily' : 'once'
    })
  })
  return board
}

export function sampleBoard(today: string, index = 0) {
  const safeIndex = index >= 0 && index < templates.length ? index : 0
  const board = fromTemplate(safeIndex, today)
  board.sample = true
  board.start = shift(today, -60)
  board.end = periodEnd(board.start, 3)
  board.branches.forEach((branch, b) =>
    branch.actions.forEach((a, i) => {
      if (a.mode === 'daily') {
        a.logs = Array.from({ length: 18 }, (_, k) => shift(today, k - 18)).filter((_, k) =>
          k < 12 ? (k + b + safeIndex) % 4 !== 0 : b < [3, 5, 2, 4, 3, 5][k - 12],
        )
        if (b === 0 || b === 3) a.logs.push(today)
      } else {
        const r = (i * 47 + b * 37 + i * b * 7 + safeIndex * 19) % 101
        const n = r >= 50 ? 1 : 0
        a.logs = Array.from({ length: n }, (_, j) =>
          shift(today, -7 - ((b * 11 + i * 3 + j * 13 + safeIndex * 5) % 53)),
        ).sort()
      }
    }),
  )
  return board
}

export function seed(today: string): Data {
  return {
    profile: { name: 'Deniz Yılmaz', avatar: '/deniz.jpg', monday: true, motion: true, appearance: 'ink' },
    board: sampleBoard(today),
  }
}
