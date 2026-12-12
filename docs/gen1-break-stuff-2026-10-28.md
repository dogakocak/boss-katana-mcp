# Break Stuff esintili ton — 2026-10-28

Oturum: 2026-10-28T18:41:02.702000+03:00 (Europe/Istanbul, UTC+03:00).

Kullanıcı komutu: `break stuff efektlerini yap`. Fiziksel MASTER düşük ve BOSS Tone Studio kapalı olarak bu oturumda yeniden teyit edildi. Önceki fiziksel KATANA-50 Gen 1 model teyidi korunur. Roland MIDI kimliği eşleşti; bu kimlik tek başına kesin alt modeli veya firmware sürümünü kanıtlamaz.

Bu değerler elle seçilen, deneysel Limp Bizkit / Break Stuff esintili bir başlangıç tonudur; doğrulanmış sanatçı preset’i veya kayıtla birebir eşleşme değildir. Değerler ham DSP değerleridir. MCP sunucusunda Break Stuff adlı hazır preset bulunmaz; mevcut `katana_gen1_set` ve `katana_gen1_read` araçları sırayla kullanıldı.

## Sonuç

**PASS — bağlantı, gözlenen kimlik, parametre uygulama ve son değerlerin kesin geri okuması.** Dinleme teyidi: **BEKLENİYOR**. Objektif ses ölçümü: **YAPILMADI**.

| Parametre | Önce | Sonra |
| --- | ---: | ---: |
| TemporaryAmpType | 1 | 23 |
| BoosterOn | 0 | 0 |
| ModOn | 0 | 0 |
| FxOn | 0 | 0 |
| DelayOn | 0 | 0 |
| ReverbOn | 0 | 0 |
| TemporaryGain | 54 | 72 |
| TemporaryBass | 54 | 62 |
| TemporaryMiddle | 58 | 32 |
| TemporaryTreble | 46 | 60 |
| TemporaryPresence | 45 | 38 |
| NoiseSuppressorOn | 1 | 1 |
| NoiseSuppressorThreshold | 55 | 50 |
| TemporaryLevel | 28 | 5 |

Brown / varsayılan ham amp kodu 23. Booster, Mod, FX, Delay ve Reverb kapalı. Ana TemporaryLevel düzenleme öncesinde 28→0 yapıldı, sonunda yalnızca 5’e getirildi. Kaynak aralıkları ve tam mesaj/değer allowlist guard uygulandı. Başlangıç değerleri ve tamamlanan adımlar kaydedildi. İşlem sıralıdır, atomik değildir.

## Kontroller ve kanıtlar

- Build: PASS (`npm run build`, Node v24.14.1).
- Donanımsız plan aralık doğrulaması ve runner/guard syntax kontrolleri: PASS.
- Gerçek cihaz: yalnız kullanıcının istediği tek komut oturumu; ek otomatik donanım testi yapılmadı.
- Audit: 1 kimlik sorgusu, 72 RQ1, 9 DT1, 73 RX; blocked TX 0.
- Bağımsız offline audit replay: PASS; checksum, tam adres/değer listesi, LEVEL=0 altında yazma sırası, son okumalar, sayaçlar ve audit hash doğrulandı.
- Disconnect temiz; kilit veya cleanup hatası yok.
- Otomatik retry, rollback, kalıcı patch save veya firmware işlemi yok.
- Ürün kaynak kodu değişmedi. Unit ve tam Gen 3 regression paketleri bu manuel komut için yeniden çalıştırılmadı.
- Push, PR veya merge yapılmadı.

- [Tam plan](evidence/gen1-break-stuff-20261028-154052/plan.json)
- [MCP çağrıları ve kaynak/build hash kayıtları](evidence/gen1-break-stuff-20261028-154052/result/mcp-report.json)
- [Ham MIDI audit](evidence/gen1-break-stuff-20261028-154052/result/midi-audit.jsonl)
- [Offline doğrulama sonucu](evidence/gen1-break-stuff-20261028-154052/result/offline-verification.json)
- [Oturum runner](evidence/gen1-break-stuff-20261028-154052/runner.mjs) ve [tam mesaj guard](evidence/gen1-break-stuff-20261028-154052/guard.mjs)

Audit SHA-256: `ba224b14fc5c9e92cb027de0e4c57758216a73adf81fb0b9935164fe74e5e754`.
