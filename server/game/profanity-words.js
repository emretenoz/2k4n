// Yaygın Türkçe küfür kökleri (ham hâli). profanity.js bunları normalize + ASCII'ye katlayarak kullanır.
// Bir kelime bu köklerden biriyle BAŞLIYORSA eşleşir (Türkçe ekleri yakalamak için).
// Katlama ı->i, ş->s yaptığı için "sıkık/sıkım/sıkış" ile çakışan kökler bilerek listede yok.
export const PROFANITY_ROOTS = [
  'siktir',
  'sikeyim',
  'siker',
  'orospu',
  'oruspu',
  'orspu',
  'orosbu',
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

// Katlamadan (noktalı i ile) eşleşen kökler: normalizeForFilter çıktısında kelime bununla başlarsa.
// Noktalı "sik..." asla noktasız "sık..." (sıkış, sıkıcı) ile çakışmaz. ASCII yazanların
// "sikisti" (sıkıştı) yazması reddedilir; bu kitle için kabul edildi.
export const DOTTED_ROOTS = ['sikik', 'sikim', 'sikiş', 'sikis', 'sikt', 'sikiy']

// Sadece TAM kelime olarak eşleşenler (katlamadan): kısa olduklarından önek eşleşmesi çok yanlış pozitif verir.
// "öç" katlanmadığı için "oç" ile karışmaz; "sık" noktasız olduğu için "sik" ile karışmaz.
export const WHOLE_WORDS = ['sik', 'oç', 'oc', 'aq', 'amq']

// Köklerle başlayan ama masum olan normal kelimeler.
export const ALLOW = [
  'götür',
  'gotik',
  'gotür',
  'piçak',
  'picnic',
  'pusta',
]
