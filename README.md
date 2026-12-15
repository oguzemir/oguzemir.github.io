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
| [v5](https://oguzemir.github.io/v5/) | Özgün zaman çizelgesi tasarımı, `9558dda` |

Ana sayfa CV için `cv/Oguz_EMIR_Resume.pdf` dosyasını kullanır. Eski bağlantıların çalışması için `assets/Oguz_EMIR_Resume.pdf` dosyası da korunur. CV değiştiğinde bu iki dosyayı birlikte güncelleyin.

## Kontroller

- Açılış sayacı ilk ziyarette 0000’dan 0030’a ilerler. Aynı sekmedeki sonraki yüklemelerde ve azaltılmış hareket tercihinde açılış atlanır.
- Girişteki mekanik kol imleci takip eder. Duraklatıp sürükleyerek veya ok tuşlarıyla poz verebilirsiniz. Escape başlangıç pozuna döner.
- Free Products bölümündeki Maya ve Blender filtreleri on karta uygulanır. İlk iki kart “Coming soon” etiketiyle [@oguzemirart](https://www.instagram.com/oguzemirart/) hesabını açar. Diğer sekiz kart Gumroad’a gider.
- Experience bölümünde tarih çizelgesindeki bir satıra tıklayarak görev ayrıntılarını açabilirsiniz.
- Playground bölümünde Graph Editor, Pose Match, Fix the Rig ve Key the Beat bulunur.
- Alt zaman çizelgesi 720 karedir. Boşluk oynatır ve duraklatır. Virgül ve nokta tuşları bölümler arasında gezinir.

## Dosyalar

- `index.html` sayfa metinlerini, ürün kartlarını, iş geçmişini ve iletişim bağlantılarını içerir.
- `css/style.css` ve `js/main.js` eski tasarımı, açılışı ve zaman çizelgesini yönetir.
- `armature.js` mekanik kolu çizer. `arcade.js` ve `arcade.css` oyunlar ile eğri editörünü çalıştırır.
- `img/` portfolyo görsellerini, `assets/` ürün kapaklarını ve yerel yazı tiplerini içerir. Yazı tipi lisansları `assets/fonts/` altındadır.
