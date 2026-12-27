# CS 1.6 `de_dust2` Deathmatch & CS2 Aim Trainer

Kurulum veya build gerektirmeyen, tamamen tarayıcı içinde **Three.js** ve **Web Audio API** ile çalışan iki FPS web oyunu:

1. **CS 1.6 — `de_dust2` Deathmatch** ([`cs1.6-dust2-dm/index.html`](./cs1.6-dust2-dm/index.html))
2. **CS2 — 3D Aim Trainer & Aim Fight** ([`cs2-aim-trainer/index.html`](./cs2-aim-trainer/index.html))

Ana seçim ekranı kök dizindeki [`index.html`](./index.html) dosyasındadır ve **GitHub Pages** ile doğrudan yayınlanmaya hazırdır.

---

## Özellikler

### CS 1.6 — `de_dust2` Deathmatch
- **Harita Mimarisi:** GoldSrc `de_dust2` düzeni, yükseltilmiş Bombsite A, eğimli A Ramp & Catwalk, kemerli kapılar/pencereler, `L33T KR3W / Goose` yazısı ve küresel çöl dağları skybox'ı.
- **3 Görsel Mod:** `Yüksek Kalite (CS 1.6 Gölgeli)`, `Klasik Dokulu Dust 2` ve `FPS Boost (Texturesız Dust 2)`.
- **3D GLB Silah Modeli:** `assest/Meshy_AI_Cyberpunk_AK47_Rifle_20261219_image-to-3d-texture.glb` (`AK-47 Neon Rider (3D)`) modeli hem GitHub Pages (`https://`) hem yerel (`file://`) modlarında sorunsuz yüklenir.
- **Çözünürlük ve Nişangah:** `1080×1080 (Stretched / Siyah Barlı)`, `4:3 1440×1080`, `1280×960` ve `Native`; Statik/Dinamik nişangah ve renk seçici.
- **Deathmatch Oynanışı:** FFA ve Takım DM (`CT vs T`), duvar arkası vuruşları engelleyen çift ışınlı AABB görüş hattı, `B` ile Buy Menu, `V` ile Wallhack ESP, `TAB` skor tablosu, radar, mermi kovanı/izi ve 1.5 sn spawn koruması.

### CS2 — 3D Aim Trainer & Aim Fight
- Gridshot, Tracking, Micro-Adjust, Wide Swing, Tile Frenzy, Bot Rush ve botlarla düello yapılan Aim Fight modları.
- CS2 hassasiyet (`sensitivity`), FOV, kapsamlı nişangah editörü ve `localStorage` skor kaydı.

---

## Kontroller (CS 1.6 DM)

| Tuş | İşlev |
|---|---|
| `W A S D` | Hareket |
| `Shift` | Sessiz Yürüme |
| `Ctrl` / `C` | Eğilme |
| `Space` | Zıplama |
| `1 / 2 / 3 / Q` | Birincil / Tabanca / Bıçak / Son Silah |
| `R` | Şarjör Değiştir |
| `B` | Silah Menüsü (Buy Menu) |
| `V` | Wallhack / ESP Aç-Kapat |
| `TAB` | Skor Tablosu |
| `F` | Silah İnceleme |
| `Sol / Sağ Tık` | Ateş / Dürbün (AWP, Scout) |

---

## GitHub Pages ile Yayınlama

Bu depo `.github/workflows/deploy-pages.yml` iş akışını içerir:

1. GitHub üzerinde yeni bir repo oluşturun (örneğin `cs-browser-fps`).
2. Yerel depoyu bağlayıp gönderin:
   ```bash
   git remote add origin https://github.com/KULLANICI_ADIN/REPO_ADIN.git
   git push -u origin main
   ```
3. GitHub repo ayarlarında **Settings → Pages → Source** bölümünden **GitHub Actions** seçeneğini seçin.
4. İş akışı tamamlandığında siteniz `https://KULLANICI_ADIN.github.io/REPO_ADIN/` adresinden yayına alınacaktır.

---

## Dizin Yapısı

```text
.
├── .github/
│   └── workflows/
│       └── deploy-pages.yml
├── assest/
│   ├── Meshy_AI_Cyberpunk_AK47_Rifle_20261219_image-to-3d-texture.glb
│   ├── cyberpunk-ak47-glb.js
│   └── ... (referans görseller)
├── cs1.6-dust2-dm/
│   └── index.html
├── cs2-aim-trainer/
│   └── index.html
├── .gitignore
├── .nojekyll
├── index.html
├── LICENSE
└── README.md
```

## Lisans

[MIT License](./LICENSE)
"# cs-1.6-deathmatch" 
"# cs-1.6-deathmatch-" 
"# pcpartpicker" 
