**Yusuf Emir İkikat tarafından yapıldı**

# CS 1.6 `de_dust2` Deathmatch & CS2 Aim Trainer

Kurulum veya build gerektirmeyen, tamamen tarayıcı içinde **Three.js** ve **Web Audio API** ile çalışan iki FPS web oyunu:

1. **CS 1.6 — `de_dust2` Deathmatch** ([`cs1.6-dust2-dm/index.html`](./cs1.6-dust2-dm/index.html))
2. **CS2 — 3D Aim Trainer & Aim Fight** ([`cs2-aim-trainer/index.html`](./cs2-aim-trainer/index.html))

Ana seçim ekranı kök dizindeki [`index.html`](./index.html) dosyasındadır ve **GitHub Pages** ile doğrudan yayınlanmaya hazırdır.

---

## Özellikler

### CS 1.6 — `de_dust2` Deathmatch
- **Modlar:** Bomba modu (8 raunt kazanan alır, 7. rauntdan sonra taraf değişimi, para, kurma ve imha), takım ölüm maçı, herkes tek. Rakipler bot; çevrim içi çok oyunculu yok.
- **Vuruş hissi:** Her silahın kendi geri tepme deseni, ilk mermi isabeti, koşma/zıplama cezası, bölgesel hasar, zırh, delme ve mesafe kaybı. Vuruş kutuları modelin iskeletinden okunur.
- **Senkron:** Simülasyon sabit 64 Hz; ekran ara karelerle yumuşatılır. Fizik ve atış hızı FPS'ten bağımsızdır.
- **Botlar:** Yol bulma, görüş ve ses algısı, insan benzeri nişan hatası, seri atış, bomba görevleri. Üç zorluk.
- **Ekipman:** El bombası, flaş, sis, yelek, imha kiti.
- **Harita stilleri:** Yüksek kalite, klasik, dokusuz ve 3B model.

### CS2 — 3D Aim Trainer & Aim Fight
- Gridshot, Tracking, Micro-Adjust, Wide Swing, Tile Frenzy, Bot Rush ve botlarla düello yapılan Aim Fight modları.
- CS2 hassasiyet (`sensitivity`), FOV, kapsamlı nişangah editörü ve `localStorage` skor kaydı.

---

## Kontroller (CS 1.6 DM)

| Tuş | İşlev |
|---|---|
| `W A S D` | Hareket |
| `Shift` | Sessiz yürüme |
| `Ctrl` / `C` | Eğilme (havadayken kasaya çıkmak için) |
| `Space` | Zıplama |
| `1`-`5`, `Q`, tekerlek | Birincil, tabanca, bıçak, el bombası, C4 / son silah |
| `Sol / Sağ tık` | Ateş / dürbün, ağır bıçak darbesi, kısa atış |
| `R` | Şarjör değiştir |
| `B` | Satın al |
| `G` / `E` | Silahı at / yerdekiyle değiştir, bombayı imha et |
| `F` / `TAB` | Silahı incele / skor tablosu |
| `V` | Duvar arkası görüş (antrenman) |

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
cs1.6-dust2-dm/index.html   arayüz
cs1.6-dust2-dm/js/game.js   oyun
cs1.6-dust2-dm/js/world.js  çarpışma
cs1.6-dust2-dm/js/nav.js    bot yol bulma
cs1.6-dust2-dm/js/audio.js  sentezlenmiş sesler
assest/opt/                 küçültülmüş modeller (oyun bunları yükler; .glb.js dosyaları yerel açılış yedeği)
cs2-aim-trainer/index.html  aim trainer (assest/ altındaki eski modelleri kullanır)
```

## Model kaynakları

- `assest/opt/w_*.glb`, `hands*.glb`, `bomb.glb`, `ammo_crate.glb`: bu proje için üretildi, CC0.
- 3B harita: [De_Dust 2 with real light](https://sketchfab.com/3d-models/de-dust-2-with-real-light-4ce74cd95c584ce9b12b5ed9dc418db5), Neo_minigan, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Dokular sıkıştırıldı.
- SAS karakteri CS2 oyun dosyalarından çıkarılmış görünüyor; MIT lisansı bu modeli kapsamaz.

## Lisans

[MIT License](./LICENSE)
