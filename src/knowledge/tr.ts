import type { Article } from './types'

const articles: Article[] = [
  {
    id: 'what-is-a-csv-file',
    title: 'CSV dosyası nedir?',
    summary: 'BlackBook’un içe ve dışa aktarmak için kullandığı, tablo biçimindeki düz metin dosyası.',
    group: 'Temel bilgiler',
    body: `CSV, "comma-separated values", yani "virgülle ayrılmış değerler" anlamına gelir. Bir tabloyu saklamanın neredeyse en basit yoludur: her satırın tablodaki bir satır olduğu ve sütunların virgüllerle ayrıldığı düz bir metin dosyası.

Küçücük bir adres defteri, CSV dosyası olarak bir metin düzenleyicide şöyle görünür:

- Name,Email,Phone
- Sam Okonkwo,sam@example.com,07700 900123
- Priya Shah,priya@example.com,

İlk satır sütun adlarını içerir. Sonraki her satır bir kişidir. İki virgül arasında hiçbir şey yoksa o hücre boştur. Bir değerin içinde kendi virgülü varsa, yeni bir sütunun başlangıcı sanılmasın diye çift tırnak içine alınır.

## Neden kullanışlıdır

- **Neredeyse her şey okuyabilir.** Excel, Numbers, Google Sheets ve LibreOffice CSV dosyalarını tablo olarak açar; çoğu adres defteri de CSV dışa aktarabilir.
- **İnsanlar okuyabilir.** Gizli bir biçimlendirme yoktur; dosyayı açıp içinde tam olarak ne olduğunu görebilirsiniz.
- **Sizi bağlamaz.** Bir CSV dışa aktarımı sizindir; BlackBook ile ya da BlackBook olmadan saklayabilir, taşıyabilir veya başka yerde açabilirsiniz.

## Neler yapamaz

Bir CSV dosyası yalnızca metin içerir. Resim, parola veya şifreleme yoktur; bu nedenle dosyayı ele geçiren herkes içindeki her adı, numarayı ve notu okuyabilir. Dışa aktarılan dosyaları güvendiğiniz bir yerde saklayın ve artık ihtiyacınız olmayan kopyaları silin.

## Tarihler ve tablolar

Tablo programları bazen açtıkları içeriğin biçimini değiştirir ve bir doğum gününü ya da uzun bir telefon numarasını başka bir şeye dönüştürür. Bir dışa aktarımı yeniden içe aktarmadan önce tablo programında düzenlerseniz, kaydetmeden önce bu sütunları kontrol edin.`,
  },
  {
    id: 'where-your-book-lives',
    title: 'Rehberiniz nerede saklanır',
    summary: 'Bu cihazda, hesap gerekmeden; bunun sizin için anlamı.',
    group: 'Temel bilgiler',
    body: `BlackBook adres defterinizi kullandığınız cihazda saklar. Bir tarayıcıda, o tarayıcının bu site için ayırdığı depolama alanında durur; telefon uygulamasında ise uygulamanın kendi depolama alanında durur. Oturum açmadığınız sürece defterinizdeki kişilerle ilgili hiçbir şey hiçbir yere gönderilmez; oturum açmak çevrimiçi yedeklemeyi açar.

BlackBook’u kullanmak için hesaba ihtiyacınız yoktur. Oturum açmadan her şey çalışır.

## Pratikte bunun anlamı

- **Her cihazın kendi rehberi vardır.** Dizüstü bilgisayarda eklediğiniz kişiler telefonunuzda kendiliğinden görünmez. Onları birleştiren çevrimiçi yedeklemedir. Onları diğer cihaza bir yedek dosyasıyla taşırsınız.
- **Tarayıcıyı temizlemek rehberi silebilir.** Bu sitenin verilerini veya geçmişini silmek, gizli pencere kullanmak ya da uygulamayı kaldırmak orada saklanan rehberi siler.
- **Cihazınızın kendi kişileri ayrıdır.** BlackBook, telefonunuzdaki yerleşik adres defterine bir şey eklemez, onu değiştirmez ve onunla eşitlenmez.

## Bir kopya tutmak

Cihazınızdaki rehber tek kopya olabileceği için bir kopya daha tutmakta fayda vardır:

1. Universal ID ile oturum açın. Şifreli çevrimiçi yedekleme ardından kendiliğinden başlar.
2. Zaman zaman bir yedek dosyası kaydedin (telefon uygulamasında "Ayarla", ardından "Yedek ve dışa aktarma"; web sitesinde "Eylemler", ardından "Gelişmiş", ardından "Yedek ve dışa aktarma") ve güvenli bir yerde saklayın. Dosya, yapılacaklarınız dahil her şeyi içerir ve parolalı olabilir.
3. Ya da her tablo programının ve adres defterinin okuyabildiği, ancak yapılacaklarınızı dışarıda bırakan bir CSV dosyası dışa aktarın.

## Bu uygulamayı ayarla

Uygulamanın bu cihazdaki görünümü ve davranışıyla ilgili seçimler, örneğin hangi sekmelerin gösterileceği, bu cihazda kalır. Bir yedek dosyası bunları da taşır, ancak onları yalnızca "Her şeyi değiştir" geri getirir.`,
  },
  {
    id: 'importing-and-exporting',
    title: 'Kişileri içeri almak ve dışarı çıkarmak',
    summary: 'Kişiler, notlar, yapılacaklar ve yedekler için tek bir İçe aktar, bir de CSV dışa aktarma.',
    group: 'Nasıl çalışır',
    body: `## İçeri tek kapı, dışarı tek kapı

BlackBook’a giren her şey **İçe aktar** üzerinden gelir: telefon uygulamasında "Ayarla", ardından "İçe aktar"; web sitesinde "Eylemler", ardından "Gelişmiş", ardından "İçe aktar". Burada beş seçenek vardır:

- **Kişiler**: bir CSV veya vCard dosyasından ve telefon uygulamasında telefonunuzun kendi kişilerinden.
- **OneNote’tan kişiler**: her sayfa için bir kişi. "Notlarınızı OneNote’tan getirin" makalesine bakın.
- **Notlar**: Word dosyalarından, web sayfalarından (.html, .htm, .mht), düz metinden veya Markdown’dan. "Notlarınızı OneNote’tan getirin" makalesine bakın.
- **Yapılacaklar**: bir metin, Markdown, tablo veya takvim dosyasındaki listeden (aşağıya bakın).
- **BlackBook yedeğini geri yükle**: kaydettiğiniz bir yedek dosyasını açar ("Yedek dosyanız" makalesine bakın).

Dışarı çıkan her şey **Yedek ve dışa aktarma** bölümündedir: telefon uygulamasında "Ayarla", ardından "Yedek ve dışa aktarma"; web sitesinde "Eylemler", ardından "Gelişmiş", ardından "Yedek ve dışa aktarma". Burada bir yedek dosyası kaydedersiniz.

## Dışa aktarma

Kişileri başka bir programa götürmek için onları listenin kendisinden dışa aktarın. E-posta listeleri açıkken (Bu uygulamayı ayarla) **CSV dışa aktar** ve **vCard dışa aktar** listenin üstünde durur ve ekrandaki kişileri kaydeder. Kişi seçtiğinizde, yalnızca seçtikleriniz için **vCard** da sunulur.

- **CSV** dosyası her tablo programında açılır. Ad, e-posta, etiketler, notlar, doğum günü, telefon, şirket, adres ve bir kişinin doğum gününün ya da kartının gizlenip gizlenmediği için sütunları vardır.
- **vCard** dosyası (.vcf), telefonların ve e-posta programlarının kişi almak için kullandığı biçimdir.

İkisinde de yapılacaklarınız yer almaz: eksiksiz bir kopya için bunun yerine bir yedek dosyası kaydedin (bkz. "Yedek dosyanız").

Doğum günü sıralamasında **Takvime ekle**, her doğum gününün her yıl yinelendiği bir takvim dosyası (.ics) kaydeder.

## CSV veya vCard dosyası içe aktarma

"İçe aktar", ardından "Kişiler" seçeneğini seçin. BlackBook’tan veya başka bir adres defterinden dışa aktarılmış bir CSV veya vCard (.vcf) dosyasını içe aktarabilirsiniz. Dosyadaki kişileri rehberinize **eklemeyi** ya da rehberinizi onlarla **değiştirmeyi** siz seçersiniz.

BlackBook, Google Contacts ve Outlook’un kullandığı sütun adlarını tanır. Örneğin:

- "Categories", "Groups" veya "Labels" sütunu etiket olarak okunur.
- "Mobile", "Telephone" veya Google’ın numaralı telefon sütunları telefon numarası olarak okunur.
- "Organisation" ve Google’ın kuruluş sütunu şirket olarak okunur.

Ne adı ne de e-posta adresi olan satırlar atlanır.

## Dosyadaki doğum günleri

Doğum günleri 1990-06-04, 4 June 1990, June 4 veya --06-04 (yılı olmayan bir doğum günü) biçiminde kabul edilir. 04/06/1990 şeklinde yazılmış bir tarih bilerek reddedilir: Birleşik Krallık’ta bu 4 Haziran, ABD’de ise 6 Nisan’dır ve tahmin etmek kullanıcıların yarısı için yanlış olurdu.

## Telefon kişilerinizden

Telefon uygulamasında, yeni bir kartı doldurmak için telefon kişilerinizden birini seçebilir ya da "İçe aktar", ardından "Kişiler" ile telefonunuzun tüm adres defterini tek seferde içe aktarabilirsiniz. Toplu içe aktarma, rehberinizde zaten olan kişileri atlar; bu yüzden daha sonra güvenle yeniden çalıştırabilirsiniz. Android’deki Chrome’da tarayıcının kişi seçicisi aynı işlemi bir ad, bir e-posta ve bir numara için sunar.

BlackBook telefon kişilerinizi yalnızca siz istediğinizde okur ve onlara hiçbir zaman bir şey yazmaz. Telefonunuzdaki kişi kartında bulunan not kopyalanmaz.

## Yapılacakları içe aktarma

Başka bir yerde tuttuğunuz bir listeyi getirmek için "İçe aktar", ardından "Yapılacaklar" seçeneğini seçin. Birden çok dosyayı aynı anda seçebilirsiniz; her dosya cihazınızda okunur, hiçbir şey yüklenmez.

- **Metin ve Markdown (.txt, .md).** Her satır bir yapılacak iş olur. Madde işaretleri ve numaralar kaldırılır, işaretli bir kutu ([x]) tamamlanmış olarak gelir ve bir işin altındaki girintili satırlar onun ayrıntıları olur. Markdown başlıkları iş değil bölüm adlarıdır, bu yüzden alınmaz.
- **Tablolar (.csv, .tsv).** Sütunlar adlarına göre okunur: iş için Title, Task veya Content; ayrıntıları için Notes veya Description; tarihi için Due veya Deadline; tamamlanıp tamamlanmadığı için Done, Completed veya Status. Todoist’in dışa aktarımı olduğu gibi çalışır; bölümleri alınmaz.
- **Takvim dosyaları (.ics).** Dosyadaki görevler; ayrıntıları, son tarihleri ve tamamlanıp tamamlanmadıklarıyla birlikte.

2026-10-25 veya 25 October 2026 gibi yazılmış son tarihler okunur. 04/06/2026 gibi yazılmış bir tarih, doğum günlerinde olduğu gibi bilerek dışarıda bırakılır: iş yine de gelir, yalnızca tarihsiz olarak.

Bir şey eklenmeden önce nelerin bulunduğunu görürsünüz ve herhangi birini kaydırarak çıkarabilirsiniz. İçe aktarma, gelenleri görebilmeniz için "Yapılacaklar" sekmesini açar.`,
  },
  {
    id: 'tags-lists-and-hiding',
    title: 'Etiketler, e-posta listeleri ve gizlenen kişiler',
    summary: 'Kimseyi silmeden rehberinizi düzenlemenin yolları.',
    group: 'Nasıl çalışır',
    body: `## Etiketler

Etiketler Aile, İş veya Kitap kulübü gibi size ait adlardır. Yeni bir rehber hiç etiketle başlamaz, çünkü insanları nasıl sınıflandıracağınıza siz karar verirsiniz. İstediğiniz kadar etiket oluşturabilir, her birine bir renk verebilir ve bir kişiyi uygun olduğu kadar etikete koyabilirsiniz. Filtre, seçtiğiniz etiketlerden herhangi birine sahip olan herkesi gösterir.

## E-posta listeleri

**Bu uygulamayı ayarla** bölümündeki Sekme sırası'nda göz simgesiyle Toplu e-posta sekmesini gösterirseniz, birlikte e-posta gönderdiğiniz kişilerden gruplar oluşturabilirsiniz. Liste bir tür etikettir. Bir listeyi kopyaladığınızda Gmail, Outlook veya Apple Mail’in Kime alanına yapıştırmaya hazır bir ad ve adres satırı elde edersiniz. E-posta adresi olmayan kişiler dışarıda kalır, iki kez geçen bir adres yalnızca bir kez eklenir.

## Birini listeden gizlemek

Birini ana listeden çıkarmak için telefonda kartını sağa kaydırın veya kartın köşesindeki yuvarlak düğmeyi kullanın. Kişi göz atarken gizlenir, aramada asla gizlenmez: adını yazdığınızda soluk olarak, onu geri getirecek aynı düğmeyle birlikte görünür. Listenin altındaki bir çekmece gizlenen herkesi gösterir.

## Bir doğum günü hatırlatmasını gizlemek

Doğum günleri görünümü, doğum günü kayıtlı herkesi en yakından başlayarak gösterir. Tarihi silmeden bir kişiyi bu görünümden gizleyebilirsiniz. Birini ana listeden gizlemek ile doğum gününü gizlemek birbirinden bağımsız seçimlerdir.

## Silmek

Silme her zaman önce onay ister ve kimin silineceğini adıyla belirtir. Telefonda bir kartı sola kaydırmak yalnızca Sil düğmesini ortaya çıkarır; kaydırma tek başına hiçbir şeyi silmez. Birden fazla kişiyi seçip birlikte silebilir, etiketleyebilir veya gizleyebilirsiniz.`,
  },
  {
    id: 'the-pin-lock',
    title: 'PIN kilidi ne yapar, ne yapmaz',
    summary: 'Uygulama için 4 haneli bir kilit; rehberin şifrelenmesi değil.',
    group: 'Gizlilik ve güvenlik',
    body: `BlackBook’un o cihazda her başlatıldığında sormasını sağlamak için 4 haneli bir PIN belirleyebilirsiniz: kapatıldıktan veya sayfa yeniden yüklendikten sonra. Başka bir uygulamadan ona geri dönmek PIN’i yeniden sormaz. Amacı, telefonunuzu veya dizüstü bilgisayarınızı eline alan birini uzak tutmaktır.

## Neyi korur

- Bu cihazda uygulamayı PIN olmadan kimsenin açmasına izin vermez.
- Art arda beş yanlış denemeden sonra tuş takımı yeniden denemeden önce sizi bekletir ve bekleme süresi her seferinde iki katına çıkar.
- PIN’inizin kendisi asla saklanmaz. BlackBook yalnızca onun karıştırılmış bir parmak izini tutar; bu iz bilerek yavaş doğrulanır ve bu da tahmin etmeyi pahalı hâle getirir.
- Kilit yalnızca bu cihaza aittir ve asla internete yüklenmez.

## Neyi yapmaz

PIN verileri değil, uygulamayı kilitler. Rehberiniz cihazın depolama alanında eskisi gibi durur; bu nedenle cihazınızın kendi ekran kilidinin ve parolasının yerini tutmaz. Dört hane yalnızca 10.000 olasılık sunar; bu, güvenli bir şifreleme anahtarı için çok azdır.

## PIN’inizi unutursanız

Kimse size PIN’inizi söyleyemez veya kilidi sizin yerinize kaldıramaz. Unutulan bir PIN’i aşmanın tek yolu kilit ekranındaki "Forgotten your PIN?" düğmesidir; bu düğme **bu cihazdaki rehberi siler** ve kilitsiz olarak baştan başlar. Bunu sunmayı güvenli kılan da budur: bir yabancı uygulamayı boşaltabilir ama asla okuyamaz.

Şifreli çevrimiçi yedeklemeyi kullanıyorsanız, unutulan bir PIN yalnızca küçük bir zahmettir: yeniden oturum açın (bir parola ifadesi eklediyseniz onu da girin) ve rehberiniz geri gelir. Bir yedek dosyanız varsa, unutulan bir PIN yalnızca küçük bir zahmettir: sıfırlamadan sonra "İçe aktar", ardından "BlackBook yedeğini geri yükle" seçeneğini seçin, dosyayı belirleyin ve rehberiniz geri gelir. Yedek yoksa geri yüklenecek bir şey de yoktur; bu nedenle PIN belirlemeden önce bir yedek kaydedin.`,
  },
  {
    id: 'encrypted-online-backup',
    title: 'Şifreli çevrimiçi yedekleme',
    summary: 'Rehberinizin cihazdan çıkmadan önce nasıl şifrelendiği, anahtarı kimin tuttuğu ve bir parola ifadesinin neler kattığı.',
    group: 'Gizlilik ve güvenlik',
    body: `Çevrimiçi yedekleme isteğe bağlıdır ve bir Universal ID gerektirir. Oturum açmak onu açar (telefon uygulamasında oturumu "Ayarla", ardından "Hesap" bölümünden açın); o andan itibaren BlackBook, rehberinizin bir kopyasını UNI·SIM sunucularında tutar. Böylece rehber bir cihazın kaybolmasından etkilenmez ve oturum açtığınız her cihazda açılır. Yedeklemenin ayarları "Çevrimiçi yedek" bölümündedir: telefon uygulamasında "Ayarla", ardından "Hesap", ardından "Çevrimiçi yedek"; web sitesinde "Eylemler", ardından "Gelişmiş", ardından "Çevrimiçi yedek".

## Çıkmadan önce şifrelenir

Rehberiniz, herhangi bir şey gönderilmeden önce cihazınızda, yaygın olarak kullanılan bir standart olan **256 bit anahtarlı AES-GCM** ile şifrelenir. Çevrimiçi kopyayı kimin okuyabileceği, bu anahtarın nerede tutulduğuna bağlıdır ve bunu siz seçersiniz.

## Parola ifadesi olmadan (varsayılan)

Anahtar rastgele bir anahtardır ve UNI·SIM sunucularında hesabınızla birlikte tutulur. Yeni bir cihazın rehberinizi yalnızca oturum açarak açabilmesini sağlayan budur. Onu yalnızca kendi hesabınız alabilir, ancak eşitleme yapan çoğu uygulamada olduğu gibi UNI·SIM çevrimiçi kopyayı teknik olarak **okuyabilir**.

## Parola ifadesiyle

Yedeklemeyi açarken "Bir parolayla koru" kutusunu işaretleyin ya da daha sonra "Çevrimiçi yedek" bölümünde "Parola ekle" seçeneğini seçin. Bundan sonra çevrimiçi kopyayı UNI·SIM dahil sizden başka kimse okuyamaz.

- Anahtar, parola ifadenizden PBKDF2 ve SHA-256 ile 600.000 turda türetilir; bu da onu tahmin etmeye yönelik her denemeyi yavaş ve maliyetli kılar. Anahtar sunucudan kaldırılır.
- Parola ifadeniz cihazınızdan hiç çıkmaz. Universal ID parolanız **değildir** ve o parolayı değiştirmek onu etkilemez.
- Diğer cihazlarınızın her biri onu bir kez sorar.

Bu önemlidir, çünkü rehberinizdeki kişiler hiçbir şeye kaydolmamıştır. Onların adları, adresleri ve onlar hakkındaki özel notlarınız, kendi verileriniz kadar özeni hak eder.

## Parola ifadesiyle kurtarma yoktur

UNI·SIM bu durumda anahtarınızın hiçbir kopyasını tutmaz ve parola ifadenizi sıfırlamanın bir yolu yoktur. Unutursanız çevrimiçi kopyayı kimse açamaz. Cihazınızdaki rehber etkilenmez; çevrimiçi kopyanın ana kopya değil, bir yedek olmasının nedeni budur.

## Cihazı hatırlatmak

Parola ifadesi kullanıyorsanız, onu her seferinde girmemek için bir cihazdan anahtarı hatırlamasını isteyebilirsiniz. Anahtar, uygulamanın kullanabileceği ama dışarı çıkaramayacağı bir biçimde saklanır. Oturumu kapatmak veya "Bu cihazı unut" seçeneği anahtarı kaldırır.

## Değiştirmek veya silmek

Parola ifadesini değiştirmek ya da "Parolayı kaldır" seçeneği, onu hatırlayan bir cihazda bile mevcut ifadeyi gerektirir ve yedeği tek adımda yeniden şifreler. Kaldırdığınızda hesabınızla birlikte yeniden rastgele bir anahtar tutulur ve cihazlarınız çevrimiçi kopyayı yalnızca yeniden oturum açarak açar. "Kapat ve çevrimiçi kopyayı sil" çevrimiçi kopyayı tamamen siler, cihazınızdaki rehberi olduğu gibi bırakır ve o cihazda yeniden oturum açmanın yedeklemeyi tekrar açmamasını sağlar. Universal ID’nizi silmek çevrimiçi kopyayı da siler.

Yedeğin yaklaşık 2 MB şifreli veri sınırı vardır; bu, binlerce kişiye karşılık gelir. Bir rehber bu sınıra ulaştığında neden genellikle çok uzun notlardır.`,
  },
  {
    id: 'backup-file',
    title: 'Yedek dosyanız',
    summary: 'Rehberinizdeki her şeyi içeren tek bir dosya, isteğe bağlı bir parola ve dosyayı yeniden nasıl açacağınız.',
    group: 'Gizlilik ve güvenlik',
    body: `Yedek dosyası, rehberinizin tek bir dosyadaki eksiksiz kopyasıdır. Kaydetmek için "Yedek ve dışa aktarma" bölümünü açın (telefon uygulamasında "Ayarla", ardından "Yedek ve dışa aktarma"; web sitesinde "Eylemler", ardından "Gelişmiş", ardından "Yedek ve dışa aktarma") ve "Yedek kaydet" seçeneğini seçin. Telefonda paylaşım menüsü açılır; dosyayı Dosyalar’da, bir bulut sürücüde ya da kendinize gönderdiğiniz bir e-postada saklayabilirsiniz. Tarayıcıda ise dosya indirilir.

## İçinde neler var

- Her alanıyla birlikte her kişi: ad, e-posta, telefon, şirket, adres, doğum günü, notlar, etiketler, sabitlenenler ve gizlenenler.
- Etiketleriniz ve e-posta listeleriniz.
- Yapılacaklar listeniz.
- "Bu uygulamayı ayarla" bölümündeki seçimleriniz ve listenin açıldığı görünüm.

PIN’iniz dosyada yer almaz. PIN cihaza aittir.

## Parolayla korumak

Rehberiniz, hiçbir şeye kaydolmamış başka insanlarla ilgilidir; bu yüzden dosyayı bir parolayla kilitleyebilirsiniz. Yeni bir yedek parola ister. Yalnızca parolasız bir dosya istiyorsanız "Şifresiz" seçeneğini seçin.

- Dosya, yaygın olarak kullanılan bir standart olan **256 bit anahtarlı AES-GCM** ile şifrelenir.
- Anahtar, parolanızdan PBKDF2, SHA-256 ve 600.000 turla türetilir; bu da her tahmin denemesini yavaş ve maliyetli kılar.
- Parola hiçbir zaman saklanmaz veya bir yere gönderilmez. UNI·SIM dahil hiç kimse dosyayı parola olmadan açamaz ve parolayı sıfırlamanın bir yolu yoktur.

Parola olmadan dosya, bir CSV dışa aktarımı gibi düz metindir: onu ele geçiren herkes okuyabilir.

## Bir yedeği açmak

"İçe aktar", ardından "BlackBook yedeğini geri yükle" seçeneğini seçin (telefon uygulamasında "Ayarla", ardından "İçe aktar"; web sitesinde "Eylemler", ardından "Gelişmiş", ardından "İçe aktar"). "Yedek aç" seçeneğini seçip dosyayı belirleyin ya da tarayıcıda dosyayı pencereye bırakın. Dosyanın parolası varsa parola sorulur. Ardından şunlardan birini seçin:

- **Mevcutlara ekle.** Bu cihazda zaten olan her şey kalır. Dosyadaki kişiler ve yapılacaklar eklenir; bir öğe ikisinde de varsa en son düzenlenen kopya tutulur. Burada aynı adla ve aynı e-posta ya da telefon numarasıyla zaten bulunan biri iki kez eklenmez; aynı adlı etiketler tek etikete dönüşür.
- **Her şeyi değiştir.** Siz onayladıktan sonra bu cihazdaki rehberin yerini dosyadaki rehber alır.

BlackBook bir dosyayı kullanmadan önce içindeki her alanı kontrol eder; bu sayede bozuk veya düzenlenmiş bir dosya uygulamayı bozamaz.`,
  },
  {
    id: 'using-two-devices',
    title: 'BlackBook’u birden fazla cihazda kullanmak',
    summary: 'Oturum açarken birleştirme, otomatik kaydetme ve iki cihaz anlaşamadığında ne olduğu.',
    group: 'Gizlilik ve güvenlik',
    body: `Çevrimiçi yedekleme açıkken aynı rehberi telefonunuzda, tabletinizde ve bilgisayarınızda açabilirsiniz. Her cihaz kendi kopyasını tutar, çevrimiçi yedek ise hepsini güncel tutar.

## Yeni bir cihazda oturum açmak

1. Universal ID ile oturum açın (telefon uygulamasında "Ayarla", ardından "Hesap" bölümünden).
2. Yedeği bir parola ifadesiyle koruduysanız onu girin. Parola ifadesi yoksa oturum açmak yeterlidir.
3. Bu cihazda, örneğin oturum açmadan önce eklediğiniz, kendi kişileri veya yapılacakları varsa BlackBook bunları çevrimiçi kopyayla birleştirir ve hemen kaydeder. Seçmeniz gereken bir şey yoktur.

Birleştirirken çevrimiçi kopya temel alınır ve bu cihazın kişileri ona eklenir. Zaten orada olan biri, aynı kart olarak ya da aynı ad ve aynı e-posta veya telefon numarasıyla tanınır ve iki kez eklenmez. Aynı adlı etiketler tek etikete dönüşür. Birleştirme yalnızca ekler; bu yüzden başka bir cihazda sildiğiniz biri, onu hâlâ tutan bir cihazdan geri gelebilir. Bunun yerine çevrimiçi kopyayı olduğu gibi almak için "Çevrimiçi yedek" bölümünü açın (telefon uygulamasında "Ayarla", ardından "Hesap", ardından "Çevrimiçi yedek"; web sitesinde "Eylemler", ardından "Gelişmiş", ardından "Çevrimiçi yedek") ve "Çevrimiçi kopyayı getir" seçeneğini seçin.

## Kaydetme

Yedekleme açıkken her değişiklik, yapıldıktan birkaç saniye sonra şifrelenip çevrimiçi kaydedilir. Başlığın yanındaki eşitleme göstergesi bir kaydın yolda olduğunu gösterir. BlackBook’u başka bir cihazda açtığınızda daha yeni kopyayı indirir.

## İki cihaz anlaşamadığında

Çevrimiçi kopya bütün bir rehber olarak kaydedilir. İki cihaz da son kayıttan bu yana rehberi değiştirdiyse, BlackBook sessizce birini seçmez. Durur ve hangisini tutmak istediğinizi sorar: daha yeni çevrimiçi kopyayı mı, yoksa bu cihazdaki sürümü mü. Seçmediğiniz sürümün yerine diğeri yazılır; emin değilseniz önce bir CSV dosyası dışa aktarın.

## Parola ifadesini değiştirdikten sonra

Bir cihazda parola ifadesi eklediğinizde veya onu değiştirdiğinizde diğer cihazlarınız kaydetmeyi bırakır ve ifadeyi bir kez ister. Onlarda hiçbir şey kaybolmaz ve kilitlerini açtığınızda kişilerini yeniden birleştirmeyi önerirler. Hâlâ eski anahtarı tutan bir cihaz bu değişikliğin üzerine yazamaz. Parola ifadesini kaldırdığınızda diğer cihazlarınız çevrimiçi kopyayı kendiliğinden yeniden açar.

## Rehberinizi hesap olmadan taşımak

1. Rehberinizin bulunduğu cihazda "Yedek ve dışa aktarma" bölümünden bir yedek dosyası kaydedin. Dosya e-postadan veya bir bulut sürücüden geçecekse parola koymak iyi bir fikirdir.
2. Dosyayı diğer cihaza aktarın; örneğin AirDrop, bir bulut sürücü veya e-postayla.
3. Diğer cihazda BlackBook’u açın, "İçe aktar", ardından "BlackBook yedeğini geri yükle" seçeneğini seçin ve dosyayı belirleyin.

Diğer cihaz yeniyse "Her şeyi değiştir" seçeneğini seçin. Cihazda zaten kendi kişileri varsa "Mevcutlara ekle" seçeneğini seçin; iki rehber birleştirilir.`,
  },
  {
    id: 'notes-from-onenote',
    title: "Notlarınızı OneNote’tan getirin",
    summary: "OneNote’tan sayfaları dışa aktarın, sonra not olarak ya da sayfa başına bir kişi olarak içe aktarın.",
    group: "Nasıl çalışır",
    body: `BlackBook bir OneNote not defterini kendisi açamaz, ancak OneNote’un dışa aktardığı dosyaları okur. Her şey cihazınızda okunur; hiçbir şey yüklenmez.

## Windows için OneNote

1. Getirmek istediğiniz sayfayı veya bölümü açın.
2. **Dosya** ▸ **Dışarı Aktar**’ı seçin.
3. **Geçerli Olanı Dışarı Aktar** altında **Sayfa** veya **Bölüm**’ü seçin.
4. **Biçim Seçin** altında **Word Belgesi** (.docx)’i ya da Word sunulmuyorsa **Tek Dosya Web Sayfası** (.mht)’yı seçin.
5. **Dışarı Aktar**’ı seçin ve dosyayı kaydedin.

Not defterinin tamamı Word’e aktarılamaz: bölüm bölüm aktarın.

## Mac’te veya web’de OneNote

Microsoft’a göre Mac için OneNote ve web için OneNote henüz sayfa dışa aktaramıyor. Not defterini Windows için OneNote’ta açın (web’de: **Düzenleme** ▸ **Masaüstü Uygulamasında Aç**) ya da sayfaları tek tek kopyalayın: sayfadaki her şeyi seçin, kopyalayın, bir metin veya Word belgesine yapıştırıp kaydedin.

## BlackBook’a içe aktarma

**İçe aktar** ▸ **Notlar** seçeneğini seçin: telefon uygulamasında "İçe aktar" **Ayarla** bölümünde, web sitesinde **Eylemler** ▸ **Gelişmiş** altındadır. Birden çok dosyayı aynı anda seçebilirsiniz: Word (.docx), web sayfaları (.html, .htm, .mht), düz metin (.txt) ve Markdown (.md).

- Birden çok OneNote sayfası içeren bir Word dosyası, her sayfa başlığında bölünerek sayfa başına bir nota dönüşür.
- Her notun başlığı sayfa başlığıdır; yoksa ilk başlık, o da yoksa dosyanın adı.
- Metin düz metin olarak gelir: paragraflar ve listeler korunur; biçimlendirme, resimler, çizimler ve ekler korunmaz.
- OneNote sayfanın tarihini başlığın altına yazdıysa, bu notun tarihi olur.

Bir şey eklenmeden önce nelerin bulunduğunu görürsünüz ve herhangi birini kaydırarak çıkarabilirsiniz. İçe aktarma "Notlar" sekmesini açar.

## Kişi başına bir sayfa

Her kişi için bir sayfa tutuyorsanız, örneğin bir Kişiler bölümünde, bunun yerine **İçe aktar** ▸ **OneNote’tan kişiler** seçeneğini seçin. Her sayfa Kişiler’de bir kişi olur:

- Sayfa başlığı kişinin adı olur, sayfanın metni de notlarına girer.
- OneNote’un başlığın altındaki tarihi, kişinin eklendiği gün olur.
- Defterinizde bu adla zaten olan biri sahip olduklarını korur ve sayfa notlarının altına eklenir. Aynı sayfayı yeniden içe aktarmak hiçbir şey eklemez.

Bir şey eklenmeden önce her sayfayı görürsünüz ve bir kişiyle ilgili olmayanları kaydırarak çıkarabilirsiniz. Ayrıca kişileri nasıl etiketleyeceğinizi seçersiniz:

- **Bölüme göre**: bir bölümün dosyasındaki herkes bölümün adıyla etiketlenir; yani People - James bölümünü dışa aktarırsanız hepsi "People - James" etiketini alır. Bunun için dosyanın OneNote'un verdiği adı koruması gerekir.
- **Herkes için tek etiket**: yeni ya da zaten sahip olduğunuz bir etiket yazın.
- **Etiket yok**.`,
  },
]

export default articles
