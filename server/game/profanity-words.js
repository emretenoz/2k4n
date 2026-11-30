// Yaygın Türkçe küfür kökleri (ham hâli). profanity.js bunları normalize ederek kullanır.
// Bir kelime bu köklerden biriyle BAŞLIYORSA eşleşir (Türkçe ekleri yakalamak için).
export const PROFANITY_ROOTS = [
  'siktir',
  'sikik',
  'sikiş',
  'sikeyim',
  'sikim',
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

// Köklerle başlayan ama masum olan normal kelimeler (ham hâli, normalize edilerek kullanılır).
export const ALLOW = [
  'götür',
  'piçak',
]
