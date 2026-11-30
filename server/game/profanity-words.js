// Yaygın Türkçe küfür kökleri (ham hâli). profanity.js bunları normalize + ASCII'ye katlayarak kullanır.
// Bir kelime bu köklerden biriyle BAŞLIYORSA eşleşir (Türkçe ekleri yakalamak için).
// Katlama ı->i, ş->s yaptığı için "sıkık/sıkım/sıkış" ile çakışan kökler bilerek listede yok.
export const PROFANITY_ROOTS = [
  'siktir',
  'sikeyim',
  'siker',
  'orospu',
  'oruspu',
  'yarrak',
  'amcık',
  'amına',
  'amk',
  'göt',
  'piç',
  'ibne',
  'puşt',
  'gavat',
  'kahpe',
  'pezevenk',
  'şerefsiz',
  'boktan',
]

// Köklerle başlayan ama masum olan normal kelimeler.
export const ALLOW = [
  'götür',
  'gotik',
  'gotür',
  'piçak',
  'picnic',
  'pusta',
]
