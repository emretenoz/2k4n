# 2k4n

**Kim, kiminle, nerede, ne zaman, nasıl, ne yapıyor?** — klasik kağıt oyununun online hali.

Oynamak için: **https://etenoz.com/2k4n/**

Oda sahibi 8 haneli bir kodla lobi açar, arkadaşları kodla katılma isteği gönderir ve oda sahibi onaylar. Her turda altı soru oyunculara dağıtılır, herkes kendi sorusuna 1–5 kelimelik bir cevap yazar. Süre bitince cevaplar tek tek ortaya çıkar ve komik bir cümleye dönüşür.

## Gizlilik

- Hesap, e-posta veya veritabanı yok. Her şey sunucunun hafızasında durur.
- Lobi kapanınca (oda sahibi kapatınca, ayrılınca, lobi boşalınca ya da 30 dakika hareketsiz kalınca) o lobiye ait her şey silinir ve kod bir daha kullanılmaz.
- Loglara takma ad, cevap, lobi kodu veya IP yazılmaz.
- Raporlar sadece oda sahibine gider. Oda sahibi oyuncuyu atabilir veya lobiden engelleyebilir.

## Yerelde çalıştırma

Node.js 24 gerekir.

```powershell
npm install
npm run build
npm start
```

Ardından `http://localhost:4300/2k4n/` adresini aç. Arayüz üzerinde çalışırken sunucuyu `npm run dev:server`, arayüzü `npm run dev:client` ile ayrı ayrı başlatabilirsin.

## Testler

```powershell
npm test
```

```powershell
npx playwright install chromium
```

```powershell
npm run test:e2e
```

## Yapı

- `server/` — Express + Socket.IO sunucusu. Oyun mantığı ağdan bağımsız olarak `server/game/` içinde.
- `client/` — React + Vite arayüzü. Tüm çizimler özgün SVG.
- `tests/` — birim, entegrasyon ve Playwright uçtan uca testleri.
- `deploy/` — Docker Compose, Traefik ve yayın script'leri.
- `docs/superpowers/` — tasarım dokümanı ve uygulama planı.

## Lisans

Tüm hakları saklıdır. © 2026 Emre Tenöz
