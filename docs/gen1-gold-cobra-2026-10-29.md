# Gold Cobra — doğrudan MIDI, geçici ton — 2026-10-29

Oturum: 2026-10-29T22:36:24.478000+03:00 (Europe/Istanbul, UTC+03:00).

Kullanıcı [Gold Cobra bağlantısını](https://www.songsterr.com/a/wsa/limp-bizkit-gold-cobra-tab-s83581) gönderdi. Sayfa Distortion Guitar / Wes Borland / Rhythm Guitar olarak etiketli; kesin efekt değerlerini vermez. Buradaki sayısal değerler elle seçilmiş deneysel bir yaklaşımdır. Sanatçı/kayıt eşleşmesi iddiası yoktur.

Kullanıcı daha sonra “arayüzden yapma. eskisi gibi normal yap ben onaylıyınca kaydet” dedi. O noktadan sonra UI işlemleri durduruldu. Mevcut düşük fiziksel MASTER teyidi kullanıldı; kullanıcı Tone Studio’yu kapattığını ayrıca bildirdi. Yalnız istenen geçici ton gerçek MCP stdio sunucusu ve doğrudan USB MIDI üzerinden bir kez uygulandı. Tone Studio için daha önce hazırlanan Gold Cobra dosya taslağı import edilmedi; yeni uygulama preset kaydı yapılmadı.

## Sonuç

**PASS — port keşfi, gözlenen Roland kimliği, geçici parametre yazma ve tüm hedeflerin kesin geri okuması.** Dinleme teyidi: **BEKLENİYOR**. Ses ölçümü, kesin model/firmware tespiti ve güç döngüsü kalıcılığı doğrulanmadı.

| Parametre | Önce | Sonra |
| --- | ---: | ---: |
| TemporaryAmpType | 23 | 23 |
| BoosterOn | 1 | 0 |
| ModOn | 0 | 0 |
| FxOn | 0 | 0 |
| DelayOn | 1 | 0 |
| ReverbOn | 0 | 0 |
| TemporaryGain | 72 | 80 |
| TemporaryBass | 62 | 60 |
| TemporaryMiddle | 32 | 50 |
| TemporaryTreble | 60 | 55 |
| TemporaryPresence | 38 | 35 |
| NoiseSuppressorOn | 1 | 1 |
| NoiseSuppressorThreshold | 50 | 50 |
| TemporaryLevel | 5 | 5 |

LEVEL5→0→5; yazma sırasında LEVEL0 tutuldu. Kaynakla doğrulanmış ham adres/değer sınırları ve native exact-frame guard kullanıldı. Başlangıç değerleri ve tamamlanan adımlar saklandı. İşlem sıralıdır, atomik değildir.

## Kontroller ve kanıtlar

- `npm run build`: PASS. Yeni unit/Gen3/donanım test paketi çalıştırılmadı.
- Runner/guard syntax ve donanımsız plan aralık doğrulaması: PASS.
- Audit: 1 inquiry, 72 RQ1, 9 DT1, 73 RX; blocked TX 0.
- Bağımsız offline audit replay: PASS; checksum, tam adres/değerler, LEVEL0 altında yazma sırası, başlangıç/son okumalar, sayaçlar ve oturum hash değerleri kontrol edildi.
- Disconnect temiz; kilit veya cleanup hatası yok.
- Tone Studio arayüzü kullanılmadı; yeni Tone Studio/ToneForge/MCP isimli preset kaydı yapılmadı. Kaydetme kullanıcı onayını bekliyor.
- CH save, patch save, firmware, otomatik retry ve rollback yok. Push/PR/merge yok.
- Önceki HOT DOG CLEAN yerel kaydı korunur; agent bu arada Hot Dog Clean’i gerçek cihaza uygulamadı. Son istek nedeniyle geçici aktif hedef Gold Cobra oldu.

- [MCP raporu](evidence/gen1-gold-cobra-20261029-193617/result/mcp-report.json)
- [Ham MIDI audit](evidence/gen1-gold-cobra-20261029-193617/result/midi-audit.jsonl)
- [Offline replay](evidence/gen1-gold-cobra-20261029-193617/result/offline-verification.json)
- [Plan](evidence/gen1-gold-cobra-20261029-193617/plan.json) ve [runner](evidence/gen1-gold-cobra-20261029-193617/runner.mjs)

Audit SHA-256: `c5ff1f895346a98f6b3b8234d930b97345e56a143a950e2c669cec838c3bf13e`.
