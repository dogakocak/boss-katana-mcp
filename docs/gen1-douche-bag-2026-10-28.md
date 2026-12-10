# Douche Bag esintili ton — 2026-10-28

Oturum: 2026-10-28T18:49:28.337000+03:00 (Europe/Istanbul, UTC+03:00).

Kullanıcı komutu: `limpbizkit douche bag istiyorum`. Aynı sohbet oturumunda, hemen önceki Break Stuff isteği için verilen yazma talebi ve düşük fiziksel MASTER / kapalı Tone Studio teyidiyle devam edildi. Yeni otomatik donanım testi başlatılmadı.

Deneysel, elle seçilen bir ritim tonu yaklaşımıdır; doğrulanmış sanatçı preset’i veya ses kaydıyla eşleşme iddiası yoktur. MCP sunucusunda Douche Bag adlı hazır preset bulunmaz; mevcut Gen 1 set/read araçları kullanıldı. Değerler ham DSP değerleridir.

## Sonuç

**PASS — port keşfi, gözlenen Roland kimliği, parametre yazma ve son değerlerin kesin geri okuması.** Dinleme teyidi: **BEKLENİYOR**; objektif ses ölçümü: **YAPILMADI**. MIDI kimliği kesin alt modeli veya firmware sürümünü tek başına kanıtlamaz.

| Parametre | Önce | Sonra |
| --- | ---: | ---: |
| TemporaryAmpType | 23 | 23 |
| BoosterOn | 0 | 0 |
| ModOn | 0 | 0 |
| FxOn | 0 | 0 |
| DelayOn | 0 | 0 |
| ReverbOn | 0 | 0 |
| TemporaryGain | 44 | 78 |
| TemporaryBass | 62 | 60 |
| TemporaryMiddle | 32 | 45 |
| TemporaryTreble | 60 | 58 |
| TemporaryPresence | 38 | 35 |
| NoiseSuppressorOn | 1 | 1 |
| NoiseSuppressorThreshold | 50 | 55 |
| TemporaryLevel | 8 | 5 |

Brown kodu 23 korundu; Booster/Mod/FX/Delay/Reverb kapalı. LEVEL 8→0→5 yapıldı. Başlangıç Gain44 / LEVEL8, önceki Break Stuff oturumunun son Gain72 / LEVEL5 değerlerinden farklıydı; güncel değerler okundu ve koruma hesabı bunlardan yapıldı. Farkın nedeni araştırılmadı veya varsayılmadı.

## Kanıtlar ve kontroller

- Kaynak ve build dosyalarının SHA-256 değerleri önceki başarılı oturumla eşleşti. Ürün kaynak kodu değiştirilmedi; build yeniden çalıştırılmadı.
- Plan sınır doğrulaması ve runner/guard syntax kontrolleri: PASS.
- 1 inquiry, 72 RQ1, 8 DT1, 73 RX; blocked TX0.
- Bağımsız offline audit replay: PASS; checksum, mesaj adresleri, hedef değerler, LEVEL=0 altında yazma sırası, başlangıç ve son okumalar, sayaçlar ve dosya hash değerleri kontrol edildi.
- Bağlantı temiz kapandı; hata/kilit/cleanup hatası yok.
- Patch save, firmware, otomatik retry ve rollback yok.
- Unit / Gen 3 / başka cihaz testleri çalıştırılmadı. Push, PR veya merge yapılmadı.

- [Tam plan](evidence/gen1-douche-bag-20261028-154922/plan.json)
- [MCP raporu](evidence/gen1-douche-bag-20261028-154922/result/mcp-report.json)
- [Ham MIDI audit](evidence/gen1-douche-bag-20261028-154922/result/midi-audit.jsonl)
- [Offline doğrulama sonucu](evidence/gen1-douche-bag-20261028-154922/result/offline-verification.json)
- [Tekrar çalıştırılabilir offline doğrulayıcı](evidence/gen1-douche-bag-20261028-154922/verify-evidence.py)
- [Manuel oturum runner](evidence/gen1-douche-bag-20261028-154922/runner.mjs) ve [tam mesaj guard](evidence/gen1-douche-bag-20261028-154922/guard.mjs)

Audit SHA-256: `a6a7b2867a422835b87b7dcb29587303a7a87069969280d2d09ddd0278feb9e0`.

## Ton seçiminin sınırı

Borland, Gold Cobra dönemi [birinci el röportajında](https://www.musicradar.com/news/guitars/interview-wes-borland-on-rejoining-limp-bizkit-and-new-album-gold-cobra-484071) albüm için Orange Thunderverb 200 ve Orange 4x12 kullandığını belirtiyor. Bu, Douche Bag için kesin ayarları vermez. Buradaki Brown seçimi ve sayısal EQ/gain değerleri bizim Katana yaklaşımımızdır; kaynakta bu değerler bulunduğu veya Brown’ın Orange modeli olduğu iddia edilmez.
