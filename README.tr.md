# Caption Workbench — Altyazı stüdyosu

Videolarınızı çevrimdışı altyazılandırın. Eğitim, içerik üretimi ve erişilebilir medya için açık kaynaklı altyazı düzenleyici.

[![Çalışan stüdyonun animasyonlu kaydı](docs/studio-demo.gif)](docs/studio-demo.mp4)

[MP4 gösterim](docs/studio-demo.mp4) · [Tam çözünürlük](docs/workbench.png)

Kayıt gerçek tarayıcı görüntülerinden oluşturuldu; sessiz ve hızlandırılmış bir gösterimdir.

## Kullanım

1. Kaynak ZIP dosyasını sürüm sayfasından indirip çıkartın. index.html dosyasını güncel bir tarayıcıda açın.
2. Choose video ile kendi videonuzu veya examples/studio-sample.webm örneğini seçin.
3. Import subtitles ile UTF-8 SRT/VTT dosyanızı açın. Open example düğmesi örnek altyazıları yükler.
4. Altyazının başlangıç, bitiş ve metin alanlarını düzenleyin. Apply changes (Ctrl/⌘ + Enter) ile kaydedin veya Discard draft ile vazgeçin. Uygulanmamış taslak filtreleme sırasında korunur.
5. Zaman çizelgesini 1×–8× yakınlaştırın, kaydırın ve Center cue ile seçili altyazıyı ortalayın. Video üzerinde zamanlamayı kontrol edin.
6. Oynatma hızını ayarlayın, seçili altyazıyı döngüye alın veya birer saniye ileri/geri gidin.
7. Export SRT veya VTT ile altyazıyı dışa aktarın.

Türkçe karakterler desteklenir. Arayüz henüz İngilizcedir. Medya ve altyazılar cihazınızdan gönderilmez. Değişiklikler dışa aktarılana kadar bellektedir. Tarayıcıya bağlı medya biçimi desteği değişebilir.

## Videoya altyazı ekleme

Python 3.10+ ve FFmpeg (ffprobe, libass, libx264) ile SRT dosyasını MP4'e ekleyebilirsiniz.

~~~sh
python publish_video.py "video.mp4" "altyazi.srt" "sonuc.mp4" --language tur
python publish_video.py "video.mp4" "altyazi.srt" "gorunur-altyazi.mp4" --mode burned
~~~

İlk komut uygun H.264/AAC akışlarını yeniden kodlamadan seçilebilir altyazı ekler. İkinci komut metni video görüntüsüne işler. Mevcut çıktı dosyasının üzerine yazılmaz. Metin biçimlendirmesi, çakışan altyazılar ve medya süresini aşan zamanlar video dışa aktarımında reddedilir. Otomatik konuşma tanıma veya çeviri yoktur. Teknik sınırlar için [İngilizce belgeye](README.md) bakın.

MIT lisansı.
