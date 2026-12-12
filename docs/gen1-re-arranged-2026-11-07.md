# Limp Bizkit — Re-Arranged clean yaklaşımı — 2026-11-07

Oturum bitişi: 2026-11-07T15:30:00.229000+03:00 (Europe/Istanbul, UTC+03:00).

Kullanıcı [Songsterr s22121](https://www.songsterr.com/a/wsa/limp-bizkit-re-arranged-tab-s22121) için “bunu yap” istedi. Sayfa Wes Borland / Electric Guitar (clean) olarak etiketlidir; kesin amfi/efekt ayarları vermez. Clean+delay+hafif reverb değerleri elle seçilmiş deneysel yaklaşımdır; sanatçı preset'i, orijinal kayıt/tempo eşleşmesi veya ses analizi iddiası yoktur.

Aynı aktif oturumdaki MASTER düşük/Tone Studio kapalı teyidiyle gerçek MCP stdio / doğrudan USB MIDI kullanıldı. UI kullanılmadı. Preset/library/CH save yapılmadı; kullanıcı onayı bekleniyor.

## Sonuç

**PASS — keşif, gözlenen Roland kimliği, geçici yazma ve tüm hedeflerin kesin geri okuması.** Dinleme teyidi bekleniyor. Kimlik kesin alt model/firmware kanıtı değildir; fiziksel KATANA-50 Gen 1 bilgisi kullanıcı teyidine dayanır.

| Parametre | Önce | Sonra |
| --- | ---: | ---: |
| TemporaryAmpType | 23 | 8 |
| BoosterOn | 0 | 0 |
| ModOn | 0 | 0 |
| FxOn | 0 | 0 |
| TemporaryGain | 65 | 28 |
| TemporaryBass | 48 | 48 |
| TemporaryMiddle | 62 | 55 |
| TemporaryTreble | 65 | 58 |
| TemporaryPresence | 50 | 32 |
| NoiseSuppressorOn | 1 | 1 |
| NoiseSuppressorThreshold | 50 | 25 |
| DelayLevel | 0 | 35 |
| ReverbLevel | 18 | 15 |
| DelayOn | 0 | 1 |
| ReverbOn | 0 | 1 |
| DelayTime | 542 | 542 |
| DelayFeedback | 35 | 35 |
| TemporaryLevel | 5 | 5 |

LEVEL 5→0→5; çıkış seviyesi yükseltilmedi. DelayTime raw 542 ve DelayFeedback raw 35 yalnız okundu, değiştirilmedi ve son okumada korundu. Bu oturuma özgü ön koşul: mevcut time100..1500, feedback≤60; protokol aralığı veya şarkı temposu iddiası değildir. Delay/reverb algoritmaları tanımlanmadı veya değiştirilmedi. Booster/Mod/FX OFF; NS ON25.

## Kanıt ve kapsam

- Ürün kaynak/build hash değerleri başarılı Holy Wars oturumuyla eşleşti; ürün kodu değişmedi.
- Runner/guard syntax ve donanımsız hedef/read-only kontrolü: PASS.
- Gerçek MCP kimlik/geçici yazma/geri okuma: PASS.
- Audit: 1 inquiry, 86 RQ1, 12 DT1, 87 RX; blocked TX 0.
- Bağımsız Python offline replay: PASS. Checksum/adres/değer listesi, LEVEL0 yazma sırası, ilk/son okumalar, delay read-only değişmezliği, sayaçlar ve session hash değerleri doğrulandı; ek donanım I/O yok.
- Disconnect temiz; fault lock veya cleanup hatası yok. İşlem sıralı, atomik değildir.
- Build/unit/regression suite bu manuel ton komutunda yeniden çalıştırılmadı: SKIPPED.
- Dinleme, ses ölçümü, kesin sanatçı/tempo eşleşmesi: UNVERIFIED.
- Preset/library/CH save, firmware, retry/rollback, bağımsız donanım testi ve Git yayını: NOT PERFORMED.

- [Plan](evidence/gen1-re-arranged-20261107-122945/plan.json)
- [MCP raporu](evidence/gen1-re-arranged-20261107-122945/result/mcp-report.json)
- [Ham MIDI audit](evidence/gen1-re-arranged-20261107-122945/result/midi-audit.jsonl)
- [Offline doğrulama](evidence/gen1-re-arranged-20261107-122945/result/offline-verification.json)

Audit SHA-256: `d6a784a44ec3c7f6a040e98f4d21b81ba576b7d33d65f93cfe553ec403ad2048`.
