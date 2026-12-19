# ampwright: amfi olmadan doğrulama (GPT Astra 6.3 ve Claude Fable 5.2)

Tarih: 2026-12-19. Soru (Doğa): amfi olmadan, yazılımla (örn. Blackstar Insider) başarılı geliştirme oranı nasıl artar, MCP (Model Context Protocol) amfisiz ne kadar doğrulanır, accuracy ne olur?

Yöntem: iki model aynı prompt'la, birbirinin cevabını görmeden (kör tur), sonra karşı cevabı görerek (çapraz tur) çalıştı. İkisi de repoyu salt okunur inceledi (Astra `sandbox: read-only`, Fable `--permission-mode plan` ve yalnızca Read/Grep/Glob). Toplam 2 tur; üçüncü tura gerek kalmadı. Ham çıktılar scratchpad'de: `C:\Users\Doga\AppData\Local\Temp\claude\s\533191749922\scratchpad\` (`astra-r1.md`, `fable-r1.md`, `astra-r2.md`, `fable-r2.md`, `prompt1.txt`).

Önemli kaynak farkı: Astra web'de arama yaptı (Blackstar kılavuzları, Fractal/Kemper belgeleri, topluluk projeleri); Fable web'e erişmedi, protokol bilgilerini hafızadan verdi. Bu rapordaki web iddiaları Astra'dan gelir ve moderatör tarafından ayrıca doğrulanmadı.

## 1. Kısa sonuç

- Amfisiz yapılabilen iş büyük: parametre tablosu, codec, preset formatı, sahte cihazla MCP araçları, güvenlik kapıları, skill değerlendirmesi, gerçek trafik kaydından replay.
- Amfisiz kapatılamayan: firmware farkı, Windows sürücüsü ve zamanlama, panel değeri ile etkin değer farkı, kalıcı kayıt davranışı, sesin gerçekten doğru olması.
- Tüm accuracy sayıları öznel tahmin. Repoda ölçülmüş tek veri kaynağı tek bir KATANA-50 Gen 1 cihazı. İki model de bu yüzden önce KATANA'larda kendi yöntemini kör ölçmeyi öneriyor.
- Contributor'dan kod yazması istenmemeli; hazır doğrulama aracını çalıştırıp kanıt paketini göndermesi yeterli olmalı.

## 2. İki modelin ortak noktaları

1. Başarı tek sayıya indirgenmemeli: parametre/byte doğruluğu, anlam/ölçek, MCP davranışı, cihazda ilk denemede bağlanma, ilk yazma + geri okuma, kalıcı kayıt ve ton kabulü ayrı ölçülmeli.
2. Adapter ile sahte cihaz aynı parametre tablosundan üretilirse hata görünmez; en az bir bağımsız kaynak şart (vendor editörünün kendi tablosu/kodu veya gerçek trafik).
3. Gen 3'te (`src/page-agent.ts`, `write()`): `Parameter.setValue` sonrası editör belleğinden geri okunuyor. Başarılı `set`/`get` amfinin değeri kabul ettiğini kanıtlamıyor. Canlı test (`test/e2e.test.ts`) de bu ayrımı yakalamıyor. İki model de repodan doğruladı.
4. Her sonuca doğrulama kaynağı etiketi (`simulated`, `file_verified`, `editor_verified`, `device_readback_verified`, `audio_verified`) eklenmeli; böylece agent "amfiyi değiştirdim" diye yanlış beyan etmez.
5. Kanıt seviyesi parametre/yetenek başına tutulmalı, amp başına tek seviye yetmez.
6. Contributor'ın son adımı: kapılı doğrulama script'ini çalıştırmak, salt okuma, fiziksel düğme değişikliği ve sınırlı geçici yazma + geri okuma, kanıt paketini göndermek (Gen 1'deki `scripts\Apply-Gen1Metal.mjs` kalıbı).
7. `AmpAdapter` sözleşmesi ince kalmalı; ortak altyapı (model profili, protokol ailesi codec'i, transport, güvenlik) adapter'ların isteğe bağlı kullandığı katmanlar olmalı.
8. Mevcut ses analizi (`src/audio-analysis`) amfi çıkışını ölçmüyor (Songsterr sentez kaynağı); amfi doğrulaması sayılmaz.
9. CI (Continuous Integration) en güçlü amfisiz katmanı (BOSS TONE STUDIO gerektiren testler) çalıştırmıyor; yeşil CI editör entegrasyonunu doğrulamıyor.
10. İlk adım olarak mevcut Gen 1 kayıtlarının otomatik replay testine çevrilmesi ve KATANA'da kör kalibrasyon deneyi.
11. Vendor binary/firmware repoya girmez, koruma aşılmaz, yalnızca türetilmiş olgular ve kaynak hash'i. (Hukuki görüş değildir.)

## 3. Ayrıştıkları noktalar ve hakemlik

| Konu | Fable | Astra | Hakem kararı |
| --- | --- | --- | --- |
| Dosya tabanlı ürün yolu (amfiyi kontrol etmeyen, preset üreten adapter) | İlk turda yoktu; çapraz turda kabul etti | Baştan öneriyor ("preset üretimi bağımsız bir ürün") | Astra haklı; ayrı bir kol (L3a) olarak alındı. Fable'ın itirazı da geçerli: Gen 3'te `src/tsl-file.ts` yalnızca dosya zarfını doğruluyor, içerik vendor kodundan geliyor; yeni amp için format çalışması sıfırdan gerekir. |
| Efor yüzdesi ("işin %75–95'i amfisiz") | Ölçülemez bulur | İlk turda verdi, çapraz turda geri çekti | Geri çekildi; rapora alınmadı. Yerine yetenek başına seviye kullanılıyor. |
| Gen 1 kayıt sayısı | 9 yazma / 70 okuma (`gen1-metal-2026-10-23`) | Tüm `midi-audit.jsonl` dosyalarında 165 geçici yazma, 24 dosya, 17 adres, 165/165 geri okuma eşleşmesi | **Not:** 165 sayısını yalnızca Astra hesapladı; Fable doğrulamadı, moderatör de yeniden hesaplamadı. Tek cihazdan gelen tekrarlı gözlem, 165 bağımsız cihaz değil. Yön doğru: repoda sanılandan çok kayıt var. |
| Kalıcı kayıt | Gen 1 yalnızca geçici yazıyor demişti | Repoda kalıcı kayıt oturumları var (`docs\gen1-save-ch1/ch2-2026-11-07.md`) | Astra haklı, Fable çapraz turda kendisi doğruladı: kontrol modu sorgusu zaman aşımı, kayıt sonrası bildirimler okumayı kesti, kayıtlı amp tipi 23 iken canlı 8 okundu. Kalıcı kayıt ayrı yetenek ve ayrı satır. |
| Ortak isim sözlüğü | Roland codec'ini ortak yere taşı | Ortak sözlük (`amp.gain`) | Fable'ın repodan itirazı: `docs\gen1-architecture.md` Gen 1 ile Gen 3'ü ortak modele zorlamanın uydurma aralık üreteceğini yazıyor. Karar: ortak sözlük değil, ortak şema + model başına ham aralık/anlam; önce 15 parametrelik deneyle sınanır. |
| Roland codec taşınabilirliği | "Yalnızca model kimliği sabit" | Üretici kimliği 0x41, cihaz kimliği 0, 4 byte adres/model, 7-bit/128 tabanlı birleştirme de sabit | Astra haklı. Çerçeveleme ve checksum paylaşılır; adresleme, model kimliği, kodlama, kimlik yanıtı model profilinde kalır. |
| Gen 3 kalibrasyonu | "Gen 3 için doğrudan MIDI adapter'ını amfisiz L3'e getir" | Sıfırdan MIDI adapter'ı şart koşma; sınırlı deney yap | Fable'ın ifadesi hatalı: Gen 3 doğrudan MIDI değil, BOSS TONE STUDIO üzerinden (CDP) çalışıyor, direkt MIDI adapter'ı yalnızca Gen 1'de var. Astra'nın kapsamı doğru: seçili 20 parametrede editör tablosundan tahmin, sonra amfiden bağımsız geri okuma. |
| Brick riski | "Test değil politika azaltır" | Politika + bağımsız negatif byte testleri birlikte | Astra haklı: adres hesap hatası yüzünden kalıcı belleğe mesaj çıkabilir; geçici→kalıcı adres değişimi, yanlış model kimliği, tavan aşımı için otomatik negatif testler gerekir. |
| Replay'in gücü | Replay bağımsız doğrulama değildir (kayıtlar adapter'ın kendi mesajları); regresyonu korur, adres tablosunu doğrulamaz | Replay ilk yatırım | İkisi de doğru: replay regresyon güvencesi, bağımsız doğrulama değil. L4'te kanıt türü belirtilecek. |
| Ton kabul oranı | %30–60 (veri yok) | %60–85 (genel karakterler), kanıt türüne göre değişir | İkisi de ölçülmemiş. Repodaki tek veri: efekt açık ama seviye 0, 25 duyulmadı, 50'ye çıkarıldı (`docs\gen1-write-support.md`). Aralık geniş ve düşük güvenli verildi; 20 istemlik kör dinleme testi çözer. |
| Line 6 önceliği | En sona | Amfisiz preset/ses hattında üst sırada (Helix Native) | Ayrı iki hat olarak alındı: canlı kontrol sırası ile amfisiz preset/ses sırası farklı. Line 6 iddiası web'den (Astra), doğrulanmadı. |
| Contributor süresi | Belirtmedi; 3–5 ton dinleme istedi | 8–12 dk (10–20 dk, ölçülmemiş), dinleme isteğe bağlı | Astra'nın daraltması alındı: ilk oturum bağlantı + temel kontrol; dinleme ikinci, isteğe bağlı. Süre ölçülmemiş. |
| Blackstar | Hafızadan; cihazsız editör davranışı bilinmiyor | Insider'ın amfi bağlanmadan kurulup kontrollerin kullanılabildiğini söyleyen resmi sayfa/kılavuz bulundu; Architect için "doğrulanmadı" | Astra'nın kaynakları umut verici ama ikisi de cihazsız model seçimi, parametre okunabilirliği ve preset biçimini doğrulamadı. Dört soruluk L0 kontrol listesi aşağıda. |

## 4. Amfisiz doğrulama katmanları: ne yakalar, ne yakalamaz

| Katman | Yakalar | Yakalamaz |
| --- | --- | --- |
| Vendor tablosu / editör kodu referans alma (Gen 3 `test\bts-sandbox.ts` örneği) | Yanlış adres, uzunluk, aralık, etiket | Firmware farkı, panel değeri ile etkin DSP (Digital Signal Processing) değeri ayrımı, ses |
| Codec birim testi (bilinen byte vektörleri, checksum) | Yanlış byte, çerçeve, checksum | Yanlış adres, anlam hatası |
| Sahte cihaz (sahte `MidiBackend` / virtual MIDI) | Araç akışı, güvenlik kapıları, sıralama, timeout, hata sonrası kilit, kesinti | Gerçek zamanlama, sürücü, cihazın reddettiği değerler; adapter ile aynı tablodan üretilirse tablo hatası |
| Vendor editörünü sahte cihaza bağlayıp ürettiği byte'ları karşılaştırma | Bağımsız ikinci kaynakla byte/ölçek hatası | Editör cihazsız açılmıyorsa hiçbir şey; yalnızca MIDI'de kolay (Astra: Linux USB Raw Gadget gibi yollar var, Windows'ta pratik değil, doğrulanmadı) |
| Vendor UI otomasyonu (CDP, UI Automation) | Editörün kendi doğrulaması, etiket/kontrol hataları | Editörün arka planda gönderdiği gerçek mesaj, cihaz durumu |
| Preset dosyası round-trip | Veri kaybı, yanlış alan, ölçek | Canlı protokol, dosyada olmayan parametreler; mevcut `.tsl` testi yalnızca liveset/cihaz/patch adlarını karşılaştırıyor (Fable doğruladı) |
| Gerçek trafik kaydı ve replay | Yanlış mesaj sırası, beklenmeyen yanıt, bazı zamanlama hataları, regresyon | Kayıtta olmayan yollar, başka firmware; kayıtlar adapter'ın kendi mesajları ise adres tablosunu doğrulamaz |
| Topluluk preset/protokol arşivi | Format çeşitliliği, değer dağılımı, çapraz kontrol | Doğruluk garantisi yok; "en fazla görülen 80" gerçek maksimum değil. Önerilen: arşivin %30'u geliştirmeye hiç gösterilmeden bağımsız test için ayrılsın |
| Ses analizi (`src/audio-analysis`) | Seviye, spektral eğilim, clipping (ses üretilirse) | Bugünkü haliyle amfi çıkışı hiç ölçülmüyor; preset dosyası tek başına ses üretmez |
| Vendor yazılım ses motoru (örn. Helix Native) | Sinyal zinciri ve ton tarifi | Fiziksel amfinin birebir sesi |
| LLM (Large Language Model) / skill değerlendirmesi (`skill\katana-tone\evals`) | Yanlış tool, gereksiz değişiklik, aralık dışı değer, güvenlik kuralı | Byte doğruluğu, ses. Aynı modelin hem üretip hem puanlaması güvenilmez |
| Firmware/editör tersine mühendisliği | Tablo başka yoldan yoksa tek kaynak | Pahalı, sürüm bağımlı, lisans riski |

Hiçbir amfisiz katmanın kapatamadığı riskler: firmware sürüm farkı, sürücü ve zamanlama, ses seviyesi kaynaklı risk, cihazı bozma (brick) riski, sesin gerçekten doğru olması.

## 5. Olgunluk merdiveni (yetenek başına)

İki modelin sentezi. Seviye amp başına değil yetenek başına verilir (aynı adapter'da preset düzenleme L3, canlı okuma L5, kalıcı kayıt L1 olabilir).

| Seviye | İçerik | Kim |
| --- | --- | --- |
| L0 | Envanter: model, nesil, editör, bağlantı türü (MIDI mı HID mi özel USB mi), preset biçimi, kaynaklar, lisans notu | Doğa |
| L1 | Parametre tablosu; her satırda kanıt kaynağı (vendor tablosu, topluluk, kayıt, donanım) | Doğa |
| L2 | Codec veya preset formatı, bilinen byte vektörleri, negatif testler, sahte cihazla MCP araçları, güvenlik kapıları, skill kuru çalıştırma | Doğa |
| L3a | Dosya yolu: üretilen preset editörde açılıyor, değerler eşleşiyor | Doğa |
| L3b | Editörün kendi tablosu/koduyla bağımsız eşleşme | Doğa |
| L4 | Gerçek trafik kaydıyla replay (kanıt türü yazılır) | Doğa; kayıt için cihaz sahibi, kod yazmaz |
| L5 | Fiziksel salt okuma: kimlik, değerler, fiziksel düğme değişikliğinin okunması | Cihaz sahibi (contributor) |
| L6 | Fiziksel sınırlı geçici yazma + amfiden bağımsız geri okuma + yan etki kontrolü | Cihaz sahibi |
| L7 | Birden fazla cihaz, firmware, işletim sistemi; kalıcı kayıt ve dinleme | Topluluk |

Merdivenden bağımsız izlenenler: preset içeriğini kayıpsız düzenleme, kalıcı cihaz belleğine güvenli kayıt, akustik ton doğrulaması.

Doğa'nın tek başına hedefi: her amfide L3, yeterli bağımsız kaynak varsa L4. Gerisi cihaz sahibinde.

Contributor'a kalan son adım (kod yok): (1) hazır `verify-device` aracını çalıştırır, salt okuma taraması; (2) bir fiziksel düğmeyi değiştirir, araç yeni değeri okur; (3) açık izinle düşük riskli bir parametrede küçük geçici yazma + bağımsız geri okuma; (4) kişisel yolları ve seri numaralarını ayıklayan kanıt paketini görüp PR (Pull Request) ile gönderir. Belirsiz durumda otomatik tekrar/geri yükleme yok. Kalıcı kayıt, firmware, fabrika ayarı ilk doğrulamanın dışında. Hedef süre 8–12 dakika (ölçülmemiş, sorunsuz bağlantı varsayımıyla; sürücü sorunu çıkarsa ek oturum gerekir).

## 6. Accuracy tablosu

Hepsi **öznel mühendislik tahmini**; ampwright için ölçülmüş çok-amp verisi yok, tek veri noktası tek bir KATANA-50 Gen 1. İki modelin sayıları ortalanmadı; kanıt türüne göre yeniden kuruldu (Astra'nın tablosu temel alındı, Fable'ın kalıcı kayıt ve ilk-yazma düzeltmeleri eklendi). Varsayımlar: tek model nesli, belirli editör/firmware, ilk aşamada 15–30 temel parametre, belgelenmiş veya gözlemlenmiş bir haberleşme yöntemi.

| Ölçü | L1 | L2 | L3 | L4 | L5 | L6 |
| --- | --- | --- | --- | --- | --- | --- |
| Parametre adresi ve byte doğruluğu (bağımsız referansla) | %55–80 | %75–92 | %80–95 | %93–99 | %95–100 | %98–100 |
| Anlam, ölçek, etiket doğruluğu | %50–80 | %65–85 | %75–92 | %85–97 | %90–99 | %95–100 |
| MCP sözleşmesi ve araç davranışı (test vakası oranı) | n/a | n/a | %95–99 | %95–100 | %95–100 | %95–100 |
| Yeni cihazda ilk bağlantı ve okuma | n/a | %20–50 | %35–70 | %65–90 | %85–98 | %85–98 |
| Yeni cihazda ilk geçici yazma + geri okuma | n/a | %10–35 | %25–55 | %50–85 | %60–90 | %80–97 |
| İlk denemede kalıcı kayıt | tahmin yok | tahmin yok | %10–40 | %20–50 | n/a | n/a |
| Dosya yolu: preset editörde doğru açılma (L3a sonrası) | n/a | n/a | %95–99 | n/a | n/a | n/a |

Notlar:
- L4 satırları canlı protokole ait bağımsız kanıt (kayıt) varsa geçerli; yalnızca preset dosyası doğrulandıysa kullanılmaz.
- L5/L6 satırları daha önce test edilen cihazın dışında, aynı model grubundaki yeni cihaz içindir.
- Ton kabulü (ayrı, düşük güvenli): kataloğa dayalı genel gitar bilgisiyle %25–55; vendor presetleri + iyi skill ile %40–70; vendor ses motorunda denenmiş tarifle %55–85; fiziksel amfide dinlenip düzenlenmiş tarifle %65–90. Modeller arasında fark büyük (Fable %30–60, Astra %60–85 verdi); ikisi de ölçmedi.
- Güvenlik için yüzdesel tolerans yok: bilinen yasaklı işlemlerin engellenmesi test edilen kapsamda %100 olmalı; bir tehlikeli istek geçerse o sürüm yayımlanmaz.
- Belirsizlik kaynakları: tek cihazlık veri; anlam hataları yalnızca donanımda çıktı (panel kodu ile etkin değer farkı, efekt açıkken seviye 0, 25 değerinin duyulmaması); kalıcı kayıt sorunları; MIDI olmayan protokollerde (HID, özel USB) aralıkların alt ucu geçerli; KATANA erişilebilir editör koduyla ortalamadan elverişli bir örnek.

## 7. Ölçeklenme

Canlı cihaz kontrolü ve amfisiz preset/ses geliştirme iki ayrı hat olarak sıralanır.

| Öncelik | Canlı cihaz kontrolü | Amfisiz preset ve ton |
| --- | --- | --- |
| 1 | BOSS / Roland (mevcut codec, sandbox, cihaz) | BOSS KATANA |
| 2 | Protokolü yayımlanmış Fractal, Kemper (web: Astra; kapsamları doğrulanmadı) | Line 6 Helix Native (web: Astra; doğrulanmadı) |
| 3 | Blackstar ID:Core (proje hedefi, issue #14; USB özel protokol, Outsider GPL) | Blackstar Insider / Architect |
| 4 | Yamaha THR-II, Fender Mustang (topluluk projeleri var, uyumluluk doğrulanmadı) | Düzenlenebilir preset arşivi olan modeller |
| 5 | Positive Grid Spark, kapalı protokoller | Vendor ses motoru olanlar |

Ortak çekirdek (iki model hemfikir): ince `AmpAdapter`; veri güdümlü model profili (anahtar, vendor adı, adres, uzunluk, kodlama, ham aralık, etiketler, yazma politikası, kalıcılık, ön koşul, güvenlik tavanı, kanıt seviyesi, kaynak hash'i, geçerli firmware); protokol ailesi codec'i (Roland SysEx çerçeveleme/checksum paylaşılır, adres/model kimliği/kodlama profilde kalır); transport arayüzü (genelleştirilmiş `MidiBackend`); ortak güvenlik (varsayılan yazma kapalı, izinli adres listesi, model uyuşmazlığında dur, geçici/kalıcı ayrımı, yazma öncesi okuma, sonra geri okuma, belirsizde otomatik tekrar yok, agent'a ham SysEx/USB aracı verilmez). Bağımsız referans mesajları ve vendor doğrulamaları aynı şemadan üretilmemeli. MCP yalnızca mevcut ve izinli yeteneklerin araçlarını kaydeder.

Not: Outsider (jonathanunderwood/outsider) GPL lisanslı; MIT proje için kod taşımak yerine bağımsız protokol dokümantasyonu yaklaşımı. Astra Türkiye'de 5846 sayılı kanunun 38. maddesine işaret etti; hukuki görüş değildir, karar Doğa'nın.

## 8. Önerilen ilk adımlar

1. **Geriye dönük ölçüm ve replay.** `docs\evidence\` altındaki Gen 1 oturumlarını işlem türüne göre say (okuma, geçici yazma, kalıcı kayıt; ilk denemede geçen/geçmeyen), sonra aynı kayıtları `test\fixtures\` (veya `test\replay\`) altında replay testine çevir: bozuk checksum, eksik yanıt, kendiliğinden gelen bildirim, beklenmeyen yazma varyasyonları. Yeni donanım gerekmez. Astra'nın bulduğu 165/165 değeri bu sayımla doğrulanmalı.
   **Yapıldı (2026-12-19, Claude + Astra):** Claude sayımı bağımsız bir script'le tekrarladı, Astra'nın değerleri tuttu: 36 dosya, 165 geçici yazma (24 dosya, 17 adres), geri okuma 165/165, `prepare-tone` geri okuma 24/24, 4.816 Roland çerçevesinde checksum hatası 0, 2.463 RQ1/DT1 çerçevesinde encoder uyuşmazlığı 0. Astra `test\gen1-replay.test.ts` + `test\gen1-replay.ts` yazdı (12 test): tüm kayıtların çerçeve/checksum/encoder/decoder kontrolü, üç `applyTone` oturumunun (78–80 TX) ve CH1 kayıt oturumunun (172 TX, kayıttaki hata dahil) sahte `MidiBackend` ile birebir replay'i, dört negatif vaka. Bulgular: (a) kayıtlarda geçen 115 adresin 77'si `src\gen1\parameters.ts`'te yok (çoğu kayıt akışının patch adresleri `10 01`/`10 02`/`60 00`); (b) adapter, okuma sırasında amfiden gelen bilinen bir bildirimi (kayıtlarda 14 kez) hata sayıp kilitleniyor; bu filtreleme yalnızca kayıt script'inde var. Test mevcut davranışı sabitliyor, değiştirmiyor. Kanıt türü: regresyon güvencesi; bağımsız adres doğrulaması değil.
2. **Gen 3 kör kalibrasyon deneyi.** Daha önce doğrulanmamış 20 parametre (5 sayısal, 3 aç/kapa, 4 seçenek, 3 çok byte'lı, 3 offset/özel ölçek, 2 bağımlı); amfisiz geliştirme sırasında beklenen adres/byte/görüntülenen değer/geri okuma yazılır, sonra fiziksel cihazla güvenli değerlerde karşılaştırılır. Hataları adres, ölçek, etiket, protokol, zamanlama diye sınıflandır; "hangi katman yakaladı" ayrımını raporla. Aynı işte `katana_set` çıktısına `editor_verified` / `device_readback_verified` etiketi ekle.
3. **Blackstar L0 ve dosya yolu.** Insider ve Architect'i temiz profilde kur; dört soru: cihazsız açılıyor mu ve model seçilebiliyor mu, kurulum klasöründe okunabilir tablo var mı, preset dosyası metin mi ikili mi (tek parametre değiştirip karşılaştır, kapat-aç round-trip), cihaz MIDI mı HID/özel USB mi. Sonucu issue #14'e yaz, `docs\blackstar\` altına koy; adapter kararı sonra.
4. **Ortak profil + doğrulama şeması (küçük başla).** Önce Gen 1 ve Gen 3'ün en sık 15 parametresini ortak şemaya eşleyip ölçek dönüşümü gerektirenlerin sayısına bak; ancak ondan sonra çekirdeği taşı. Adapter başına sözleşme testi ve otomatik negatif güvenlik testleri (geçici→kalıcı adres, yanlış model kimliği, tavan aşımı, yetkisiz komut, eksik yanıt).
5. **Contributor doğrulama aracı ve CI ayrımı.** `scripts\verify-device\` (salt okuma, açık izinle geçici yazma, isteğe bağlı dinleme; kanıt paketi kişisel yolları ayıklar). CI üç gruba: tamamen offline (her PR), vendor yazılımı gerektiren (türetilmiş olgu dosyası + kaynak hash'i fixture veya özel runner; Roland'dan türetilmiş olguların repoya girmesi Doğa'nın kararı), fiziksel cihaz (kullanıcı başlatır). Raporlarda geçen/başarısız/atlanan sayıları ayrı göster (yeni rapor: 274 geçti, 79 atlandı; bu sayı Astra'dan, moderatör çalıştırmadı).

## 9. Hâlâ açık sorular

- Ton kabul oranı: KATANA'da 20 istemlik, puanlayanın ayarları görmediği dinleme testi.
- Insider/Architect'in cihazsız davranışı: yukarıdaki L0 deneyi.
- Ortak isim sözlüğünün değeri: 15 parametrelik eşleme deneyi.
- Contributor süresi: projeyi tanımayan ilk beş cihaz sahibinin ölçülen süreleri.
- Diğer BOSS editörlerinin Gen 3 gibi okunabilir tablo taşıması: hafızadan, doğrulanmadı.

## 10. Kaynak durumu ve sınırlar

- Repodan doğrulananlar (iki model veya birinin okuması): `src\page-agent.ts:92-99` set→mirror→get akışı, `test\e2e.test.ts:18-31`, `test\library-agent.test.ts:83-93`, `docs\evidence\gen1-metal-2026-10-23\` (1 kimlik, 70 okuma, 9 yazma, PASS), `docs\gen1-save-ch1/ch2-2026-11-07.md`, `docs\gen1-architecture.md` ortak model kararı, CI'nın BOSS TONE STUDIO'suz çalışması.
- Yalnızca Astra'dan: 165 yazma/24 dosya/17 adres istatistiği, 274/79 test sayısı, tüm web bağlantıları ve topluluk proje listesi. Moderatör bunları bağımsız çalıştırmadı.
- Hafızadan (Fable): Blackstar/Fender HID, Fractal ve Kemper MIDI belgeleri, diğer BOSS editörleri; Astra web'den kısmen doğruladı.
- Bu araştırmada kod değişikliği, commit, branch ve worktree yoktur; tek yeni dosya bu rapordur.
