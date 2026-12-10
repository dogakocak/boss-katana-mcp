# Dirty Rotten Bizkit — doğrudan MIDI, geçici ton — 2026-10-29

Oturum: 2026-10-29T22:40:51.945000+03:00 (Europe/Istanbul, UTC+03:00).

Kullanıcı [Songsterr bağlantısını](https://www.songsterr.com/a/wsa/limp-bizkit-dirty-rotten-bizkit-tab-s520691) göndererek aynı yöntemle uygulanmasını istedi. Sayfa Distortion Guitar / Wes Borland olarak etiketli; kesin amfi/efekt değerlerini vermez. Bu değerler elle seçilen deneysel yaklaşımdır; sanatçı preset’i veya kayıt eşleşmesi iddiası yoktur.

Aynı aktif oturumdaki düşük fiziksel MASTER ve kapalı Tone Studio teyitleriyle yalnız istenen geçici ton gerçek MCP stdio / doğrudan USB MIDI üzerinden bir kez uygulandı. UI kullanılmadı; preset kütüphanesine ekleme veya CH hafızasına yazma onayı verilmediği için bunlar yapılmadı.

## Sonuç

**PASS — port keşfi, gözlenen Roland kimliği, geçici yazma ve bütün hedeflerin kesin geri okuması.** Dinleme teyidi bekleniyor. Ses ölçümü, kesin alt model/firmware ve güç döngüsü kalıcılığı doğrulanmadı.

| Parametre | Önce | Sonra |
| --- | ---: | ---: |
| TemporaryAmpType | 23 | 23 |
| BoosterOn | 0 | 0 |
| ModOn | 0 | 0 |
| FxOn | 0 | 0 |
| DelayOn | 0 | 0 |
| ReverbOn | 0 | 0 |
| TemporaryGain | 80 | 85 |
| TemporaryBass | 60 | 58 |
| TemporaryMiddle | 50 | 48 |
| TemporaryTreble | 55 | 60 |
| TemporaryPresence | 35 | 40 |
| NoiseSuppressorOn | 1 | 1 |
| NoiseSuppressorThreshold | 50 | 55 |
| TemporaryLevel | 5 | 5 |

LEVEL5→0→5; düzenleme sırasında LEVEL0 tutuldu. Tüm hedefler kaynak sınırlarıyla doğrulandı ve native exact-frame guard kullanıldı. Başlangıç değerleri ve adımlar saklandı; işlem sıralı, atomik değildir.

## Kanıtlar

- Kaynak/build hash değerleri önceki başarılı Gold Cobra oturumuyla eşleşti; ürün kodu değişmedi, build/test paketleri yeniden çalıştırılmadı.
- Runner/guard syntax ve donanımsız hedef sınır kontrolü: PASS.
- Audit: 1 inquiry, 72 RQ1, 8 DT1, 73 RX; blocked TX 0.
- Bağımsız offline audit replay: PASS (checksum, adres/değer listesi, LEVEL0 altında yazma sırası, ilk/son okumalar, sayaçlar ve oturum hash değerleri).
- Disconnect temiz; kilit veya cleanup hatası yok.
- UI, preset kütüphanesi kaydı, CH/patch save, firmware, otomatik retry/rollback ve ek donanım testi yok.
- Kaydetme kullanıcı onayını bekliyor. Commit/push/PR/merge yok.

- [MCP raporu](evidence/gen1-dirty-rotten-bizkit-20261029-194046/result/mcp-report.json)
- [MIDI audit](evidence/gen1-dirty-rotten-bizkit-20261029-194046/result/midi-audit.jsonl)
- [Offline doğrulama](evidence/gen1-dirty-rotten-bizkit-20261029-194046/result/offline-verification.json)
- [Plan](evidence/gen1-dirty-rotten-bizkit-20261029-194046/plan.json) ve [runner](evidence/gen1-dirty-rotten-bizkit-20261029-194046/runner.mjs)

Audit SHA-256: `b85ca1f4ea4a7d60815ccdfcdef1d278ab66588bb4ecd4093b356ce5f0b7465b`.
