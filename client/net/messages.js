// Turkish copy for server ERROR_CODES (+ the client-only TIMEOUT).
const ERROR_TEXT = {
  NOT_FOUND: 'Bu kodla açık bir lobi yok.',
  FULL: 'Lobi dolu.',
  BANNED: 'Bu lobiye giremezsin.',
  NAME_TAKEN: 'Bu ad lobide alınmış.',
  BAD_NAME: 'Ad 2-16 harf olmalı.',
  BAD_ANSWER: 'Cevap 1-5 kelime olmalı, en fazla 40 harf.',
  PROFANITY: 'Bu kelimeyi kullanamazsın 🙂',
  RATE_LIMITED: 'Çok fazla deneme. Biraz bekle.',
  NOT_HOST: 'Bunu sadece oda sahibi yapabilir.',
  BAD_PHASE: 'Şu an bunu yapamazsın.',
  NOT_ASSIGNED: 'Bu soru sana verilmedi.',
  TOO_FEW_PLAYERS: 'Başlamak için en az 2 oyuncu lazım.',
  TOO_MANY_LOBBIES: 'Şu an çok yoğunuz, birazdan dene.',
  BAD_REQUEST: 'Bir şeyler ters gitti, tekrar dene.',
  TIMEOUT: 'Bağlantı sorunu, tekrar dene.',
}

export function errorText(code) {
  return ERROR_TEXT[code] ?? ERROR_TEXT.BAD_REQUEST
}

// Notice screen copy, keyed by notice.kind / notice.reason.
const CLOSED_TEXT = {
  host_closed: 'Oda sahibi lobiyi kapattı.',
  host_left: 'Oda sahibi ayrıldı, lobi kapandı.',
  empty: 'Lobi kapandı.',
  idle: 'Lobi kapandı.',
  shutdown: 'Oyun güncellendi, yeni lobi açabilirsin.',
}

export function noticeText(notice) {
  switch (notice?.kind) {
    case 'kicked':
      return 'Lobiden çıkarıldın.'
    case 'banned':
      return 'Bu lobiye tekrar giremezsin.'
    case 'rejected':
      return 'Oda sahibi isteğini kabul etmedi.'
    case 'lost':
      return 'Bağlantı koptu. Koda tekrar katılmayı dene.'
    case 'closed':
      return CLOSED_TEXT[notice.reason] ?? 'Lobi kapandı.'
    default:
      return 'Lobi kapandı.'
  }
}
