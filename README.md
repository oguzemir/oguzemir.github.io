# Oguz Emir · Teknik sanatçı portfolyosu

[oguzemir.github.io](https://oguzemir.github.io/) adresindeki site bu deponun `main` dalının kökünden yayımlanır. Yeni içerikleri kök dizindeki dosyalarda düzenleyin.

`index.html` dosyasını doğrudan açabilirsiniz. Bu klasör kendi başına çalışır. Harici ürün ve profil bağlantıları dışında ağ bağlantısı gerekmez. Yazı tipleri ve görseller yereldir.

## Önceki sürümler

Her klasör kendi kaynaklarını içerir. Eski sürümler ana sayfadan bağımsız açılır.

| Sürüm | Kaynak |
| --- | --- |
| [v1](https://oguzemir.github.io/v1/) | 2025 portfolyosunun son sürümü, `9ee7e95` |
| [v2](https://oguzemir.github.io/v2/) | Düğüm tabanlı portfolyo |
| [v3](https://oguzemir.github.io/v3/) | Masaüstü arayüzü |
| [v4](https://oguzemir.github.io/v4/) | Depodaki mevcut v4 arşivi |
| [v5](https://oguzemir.github.io/v5/) | Yeni tasarımdan hemen önce yayında olan sürüm, `9558dda` |

Ana sayfa CV için `assets/Oguz_EMIR_Resume.pdf` dosyasını kullanır. Eski bağlantıların çalışması için `cv/Oguz_EMIR_Resume.pdf` dosyası da korunur. CV değiştiğinde bu iki dosyayı birlikte güncelleyin.

## Kontroller

- Girişteki mekanik tentacle imleci takip eder. İmleci 2,6 saniye sabit tutarsanız kol kendi hareketine döner. Dokunarak veya çizim alanına odaklanıp ok tuşlarıyla da poz verebilirsiniz. Shift tuşuyla adımı büyütebilirsiniz.
- Duraklatma düğmesi hareketi dondurur. Bu durumda sürüklediğinizde kol bıraktığınız yerde kalır. Escape veya sıfırlama düğmesi başlangıç pozunu ve katmanları geri getirir. Hareket azaltma tercihi etkinse sayfa duraklatılmış açılır.
- Skin metal segmentleri, Joints eklemleri, Wire tel kafesi gösterir. Onion skin önceki dört pozun izini çizer. Başlangıçta kapalıdır.
- Zaman çizelgesini sürükleyebilir, elmaslarla bölümler arasında gezebilir veya sayfayı 0,5×, 1× ve 2× hızda oynatabilirsiniz. Sayfa odaktayken boşluk tuşu oynatır veya duraklatır. Virgül ile önceki, nokta ile sonraki bölüme gidersiniz.
- Atölyede eğri editörü ve üç animasyon oyunu bulunur.

## İçerik ve dosyalar

- `index.html` sayfa metinlerini, gezinmeyi, yakında çıkacak iki ürünü ve iletişimi içerir. Türkçe metinler için `data-tr`, erişilebilir etiketler için `data-label` kullanılır.
- `portfolio.js` projeleri ve iş deneyimini tutar. Metin çiftlerinde önce İngilizce, sonra Türkçe gelir.
- `gumroad.js` yayımlanmış sekiz ürünün adını, yazılımını, kapak yolunu ve bağlantısını saklar. Bu ürünler iki önizlemenin hemen ardından aynı listede gösterilir. Maya ve Blender filtreleri tüm listeye uygulanır. Liste otomatik güncellenmez.
- `main.js` gezinmeyi, dil seçimini, proje pencerelerini ve filtreleri yönetir. `style.css` sayfa renklerini ve yerleşimini tanımlar.
- `armature.js` tek bir mekanik kolun 14 parçasını ve rig çizgilerini aynı Canvas üzerinde oluşturur. `timeline.js` ve `timeline.css` zaman çizelgesini, `arcade.js` ve `arcade.css` atölyeyi çalıştırır.
- `assets/` altında görseller, CV, ikonlar, Anton ve DM Sans yazı tipleri ile lisansları yer alır.

“Spider-Man & Peter Parker & Venom in one Rig | Maya” ve “Gwen & She-Venom in one Rig | Maya” ürünleri “Coming soon” etiketiyle gösterilir. İki kart da [@oguzemirart](https://www.instagram.com/oguzemirart/) Instagram profilini açar. Maya sahneleri, FBX dosyaları, fragmanlar ve yayımlanmamış ürünlerin indirme bağlantıları pakete dahil değildir.
