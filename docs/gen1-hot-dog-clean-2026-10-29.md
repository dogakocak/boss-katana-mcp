# Hot Dog — Electric Guitar (clean), delayli yaklaşım — 2026-10-29

Kaynak: https://www.songsterr.com/a/wsa/limp-bizkit-hot-dog-tab-s12005
Tarayıcıda kıta bölümündeki Electric Guitar (clean) işareti görüldü. Tab kesin efekt
ayarlarını vermez. Tab transkripsiyonu kopyalanmadı, ses kaydı analizi yapılmadı.
Bu elle seçilmiş deneysel bir yaklaşım; sanatçının birebir preset’i değildir.
Kıtalardaki envelope-filter/Q-Tron tepkisi bu sürümde yeniden oluşturulmadı.

Tone Studio LIBRARIAN → Hot Dog Clean altında HOT DOG CLEAN yerel preset’i eklendi.
Önceki Hot Dog distortion kaydı ve diğer liveset’ler korundu. Import Completed
bildirimi ve yeni ad görsel olarak doğrulandı.

| Alan | Hedef ham değer |
| --- | ---: |
| Etkin amp / Clean | 8 |
| Gain | 25 |
| Bass / Middle / Treble / Presence | 48 / 55 / 60 / 35 |
| Temporary LEVEL | 5 |
| Delay ON / DIGITAL type | 1 / 0 |
| Delay time / feedback / level | 590 / 35 / 45 |
| Reverb ON / level | 1 / 10 |
| NS ON / threshold | 1 / 25 |
| Booster / Mod / FX / Delay2 | 0 / 0 / 0 / 0 |

590 ms başlangıç seçimi şarkıyla ölçülmüş bir delay/tempo eşleşmesi değildir.
Bu dosya önceki yerel TSL iskeletini kullanır; tabloda olmayan alanlar miras alınır.
Reverb algoritması iskeletten korunur. Yerel dosyada süre ve feedback ayarları
vardır; MCP'nin salt okunur süre/feedback desteği bu işlem için genişletilmedi.

- TSL statik kontrolü: PASS (hedefler, iki bayt zaman456 değil590, LEVEL5 ve hash).
- Tone Studio yerel import/görsel ad doğrulaması: PASS.
- Editör parametre okuması / geçici gerçek cihaz uygulaması: NOT RUN.
- Güncel fiziksel MASTER teyidi bekleniyor; son teyit önceki gündü.
- Donanım WRITE, Apply Liveset, CH/preset save veya firmware işlemi yapılmadı.
- Ham MIDI capture / yeni donanım testi / ses ölçümü / dinleme teyidi yapılmadı.
- Ürün kaynak kodu değiştirilmedi; build/test tekrarı gerekmedi.
- Commit/push/PR/merge yapılmadı.

Yerel dosya: musicplayer/data/Hot Dog Clean.tsl
Manifest: mcp/katana-evidence/hot-dog-clean-20261029.json
Ekran kanıtı: mcp/katana-evidence/tone-studio-hot-dog-clean-20261029.png
