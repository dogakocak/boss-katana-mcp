# Kayıtlı Break Stuff presetinin uygulanması — 2026-11-07

Oturum bitişi: 2026-11-07T15:38:54.622000+03:00 (Europe/Istanbul, UTC+03:00).

Kullanıcı: “break stuff yap. kayıtlılardan yap”. Kayıtlı MCP katalog preset'i `break-stuff`, `katana_gen1_list_presets` ve gerçek `katana_gen1_apply_tone` aracıyla seçildi; elle farklı bir tarif oluşturulmadı. Önizleme donanımsız çalıştı ve katalog hedefleriyle eşleşti. Aynı oturumdaki düşük MASTER/Tone Studio kapalı teyidiyle yalnız geçici USB MIDI uygulaması yapıldı; UI yok.

## Sonuç

**PASS — gözlenen Roland kimliği, gerçek kayıtlı preset uygulaması ve hedef geri okumaları.** Preset elle seçilmiş deneysel yaklaşımdır; orijinal sanatçı tonu veya dinleme eşleşmesi doğrulanmadı. Kimlik yanıtı kesin alt model/firmware kanıtı değildir.

| Parametre | Önce | Sonra |
| --- | ---: | ---: |
| TemporaryLevel | 34 | 30 |
| TemporaryAmpType | 23 | 23 |
| BoosterOn | 0 | 0 |
| ModOn | 0 | 0 |
| FxOn | 0 | 0 |
| ReverbOn | 0 | 0 |
| TemporaryGain | 80 | 72 |
| TemporaryBass | 65 | 62 |
| TemporaryMiddle | 61 | 32 |
| TemporaryTreble | 71 | 60 |
| TemporaryPresence | 32 | 38 |
| NoiseSuppressorOn | 1 | 1 |
| NoiseSuppressorThreshold | 25 | 50 |
| DelayOn | 0 | 0 |

Yeni istenen yazma tavanı30 kullanıldı: LEVEL 34→0→30. Son seviye başlangıcı aşmadı. Başlangıçtaki Gain80/EQ65-61-71 ve LEVEL34 önceki gözlemden farklıydı; aradaki değişimin nedeni belirlenmedi. Güncel ön okumalar raporda saklandı.

- Build PASS; Gen1 suite142 PASS; tam suite202 PASS/49 SKIPPED (önceki limit değişikliğinin tamamlanmış sonucu; canlı e2e kapalı).
- Runner/guard syntax ve katalog önizlemesi: PASS.
- Gerçek MCP uygulaması: PASS; 1 inquiry, 70 RQ1, 8 DT1, 71 RX; blocked TX 0.
- Bağımsız Python offline replay: PASS; checksum/adres/değer listesi, LEVEL0 altında yazma, ilk/son okumalar, 30 tavanı, sayaçlar ve session hash değerleri doğrulandı. Ek donanım I/O yok.
- Temiz disconnect; fault lock veya cleanup hatası yok. İşlem sıralı, atomik değil.
- Preset/library/CH save, firmware, retry/rollback veya Git yayını: NOT PERFORMED. Kayıtlı yerel preset kullanıldı; cihaza kalıcı kayıt yapılmadı.

- [Plan](evidence/gen1-break-stuff-saved-20261107-123837/plan.json)
- [MCP raporu](evidence/gen1-break-stuff-saved-20261107-123837/result/mcp-report.json)
- [Ham audit](evidence/gen1-break-stuff-saved-20261107-123837/result/midi-audit.jsonl)
- [Offline doğrulama](evidence/gen1-break-stuff-saved-20261107-123837/result/offline-verification.json)

Audit SHA-256: `9352f0f65c0e2354519313cf2aa55d2fbb90cfbaeeb67f69a5bcb4b566535b75`.


## Yeniden uygulama — 2026-11-07T18:22:18.593000+03:00

Kullanıcı “break stuff yap” dedi. Gerçek MCP katalog `break-stuff` preset'i preview/list/apply_tone üzerinden yeniden uygulandı. Güncel başlangıç farklıydı (Lead24/Gain81/Bass76/Middle70/Treble38/LEVEL39); aradaki değişimin nedeni belirlenmedi. Kayıtlı hedefler Brown23/Gain72/Bass62/Middle32/Treble60/Presence38/NS ON50 ve diğer beş efekt OFF olarak geri okundu. LEVEL39→0→30; yeni tavan korundu. Aynı oturumdaki operatör teyidi kullanıldı.

Gerçek MCP uygulaması PASS; 1 inquiry, 70 RQ1, 7 DT1, 71 RX, blocked0; temiz disconnect, fault lock/cleanup hatası yok. Bağımsız offline replay PASS; ek donanım I/O yok. Ürün kaynak/build hash değerleri önceki başarılı kayıtlı preset oturumuyla eşleşti; build/unit suite yeniden çalıştırılmadı. Dinleme/sanatçı eşleşmesi UNVERIFIED. Preset/library/CH save, firmware, retry/rollback ve Git yayını yok.

- [MCP raporu](evidence/gen1-break-stuff-saved-20261107-152201/result/mcp-report.json)
- [MIDI audit](evidence/gen1-break-stuff-saved-20261107-152201/result/midi-audit.jsonl)
- [Offline doğrulama](evidence/gen1-break-stuff-saved-20261107-152201/result/offline-verification.json)

Audit SHA-256: `2009669d26ca9dc9810a71f96e6dc98484e05df9cf96effd3c128595bbf836b2`.
