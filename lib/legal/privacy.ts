import { OWNER, contact, type LegalText } from "./types";

export const PRIVACY: LegalText = {
  tr: {
    title: "Gizlilik ve KVKK aydınlatma metni",
    intro: "MIMO hangi verileri toplar, neden toplar, kime gönderir, ne kadar saklar ve sen ne isteyebilirsin. Bu metin 6698 sayılı Kişisel Verilerin Korunması Kanunu’nun (KVKK) 10. maddesindeki bilgilendirmedir; onayını istemez.",
    sections: [
      {
        id: "kim",
        t: "1. Veri sorumlusu",
        b: [
          `MIMO’yu ${OWNER.name} geliştirir ve işletir. Kişisel verilerin için veri sorumlusu odur.`,
          `Ulaşmak için: ${contact.tr}.`,
        ],
      },
      {
        id: "ozet",
        t: "2. Kısaca",
        b: [
          [
            "Hesap açmadan çalışabilirsin. O zaman kelime ilerlemen yalnızca kendi cihazında durur.",
            "MIMO kendi reklamını göstermez, reklam ya da analiz amaçlı izleme aracı kullanmaz, verilerini satmaz.",
            "Adın, profil resmin ve sohbette yazdıkların diğer üyelere görünür. E-posta adresin diğer üyelere görünmez.",
            "Hesabını ve verilerini [Hesap](/account) sayfasından kendin silebilirsin.",
          ],
        ],
      },
      {
        id: "veriler",
        t: "3. Hangi verileri işliyoruz?",
        b: [
          [
            "**Hesap:** Giriş yaptığın hizmetin (Google ya da ArjenHub) verdiği e-posta adresi, ad, profil resmi adresi ve hesap numarası; hesabın açılış ve son giriş zamanı.",
            "**Oturum ve güvenlik:** Oturum anahtarı, IP adresi ve tarayıcı bilgisi. Bunları giriş ve barındırma altyapısı kaydeder.",
            "**Öğrenme:** Eklediğin paketler, cevapların, doğru ve yanlışların, cevap süren, tekrar tarihlerin, kaydettiğin kelimeler, günlük hedefin, saat dilimin ve ayarların.",
            "**Topluluk:** Mesajların, konuların, emoji tepkilerin, anket oyların, düzeltmelerin, sessize aldığın kanallar, engellediğin kişiler, rollerin ve bildirimlerin.",
            "**Özel mesajlar:** Konuştuğun kişi, mesajlar ve zamanları.",
            "**Birlikte izleme:** Önerdiğin videolar ve oyların. Özel odalarda ayrıca odanın adı, kimlerin davet edildiği ve katıldığı, eklenen videolar ve oda mesajları. Ayrıntısı [ayrı sayfada](/watch-privacy).",
            "**Çevrimiçi durumu:** Site açıkken adın ve resmin üye listesinde görünür. Hesapsız ziyaretçiler rastgele bir misafir adıyla görünür. Bu canlı liste kaydedilmez.",
            "**Canlı oyun:** Takma adın, cevapların, puanın ve aynı cihazı tanımaya yarayan rastgele bir cihaz numarası.",
            "**Geri bildirim ve destek:** Yazdığın mesaj, geldiğin sayfa ve girişliysen e-posta adresin. Kutuyu işaretlersen ekran boyutu, tarayıcı, dil ve MIMO sürümü de gider.",
            "**Şikâyet ve yönetim:** Şikâyet edilen mesajın bir kopyası, şikâyet eden ve edilen kişi, verilen uyarı, susturma ve yasaklar.",
            "**Hata kayıtları:** Bir sayfa bozulursa hata metni, sayfa adresi ve tarayıcı bilgisi. Bu kayda adın ve IP adresin yazılmaz.",
          ],
          "MIMO sağlık, din, siyasi görüş gibi özel nitelikli veriler istemez. Bunları sohbette ya da formlarda paylaşma.",
        ],
      },
      {
        id: "neden",
        t: "4. Neden ve hangi hukuki sebeple?",
        b: [
          "Verileri site üzerinden, otomatik yollarla topluyoruz. Dayandığımız sebepler KVKK’nın 5. maddesindedir:",
          [
            "**Sözleşmenin kurulması ve yürütülmesi (5/2-c):** Hesabını açmak, ilerlemeni cihazların arasında eşitlemek, sohbeti, oyunları ve destek hizmetini çalıştırmak.",
            "**Meşru menfaat (5/2-f):** Siteyi güvenli tutmak, kötüye kullanımı ve istenmeyen mesajları önlemek, hataları bulmak, kuralları uygulamak, metin değişikliklerini sana e-postayla bildirmek ve bildirdiğimizi kaydetmek.",
            "**Hukuki yükümlülük (5/2-ç):** Yetkili makamların hukuka uygun isteklerini ve içerik kaldırma bildirimlerini yerine getirmek.",
            "**Bir hakkın kurulması, kullanılması veya korunması (5/2-e):** Bir uyuşmazlıkta kendimizi ya da üyelerimizi savunmak.",
          ],
          "Bir işlem için açık rızan gerekirse bunu ayrıca ve ayrı bir metinle isteriz.",
        ],
      },
      {
        id: "kim-gorur",
        t: "5. Verilerini kim görür?",
        b: [
          [
            "**Herkes:** Duyurular. Hesapsız ziyaretçiler sohbet mesajlarını okuyamaz.",
            "**Giriş yapmış üyeler:** Adın, profil resmin, rollerin, çevrimiçi olup olmadığın ve okuma yetkileri olan kanallardaki mesajların. Yalnızca yetkililere açık kanallar da vardır.",
            "**Özel mesajlar:** Yalnızca iki taraf. Biri bir mesajı şikâyet ederse moderatörler o mesajın kopyasını görür.",
            "**Moderatörler:** Kanal mesajları ve şikâyetler.",
            "**Geliştirici:** Hesap listesi (e-posta dahil), geri bildirimler, destek talepleri ve hata kayıtları. Mesajlar uçtan uca şifreli değildir. Geliştirici veritabanına teknik olarak erişebilir; bunu yalnızca hata, güvenlik, şikâyet ya da yasal istek gerektirdiğinde yapar.",
          ],
          "Şifre, adres, telefon numarası, kart bilgisi gibi şeyleri özel mesajda bile yazma.",
        ],
      },
      {
        id: "alicilar",
        t: "6. Verileri kime aktarıyoruz?",
        b: [
          "Verilerini satmayız. MIMO’nun çalışması için şu hizmetleri kullanırız:",
          [
            "**Supabase:** Veritabanı, giriş ve canlı mesajlar. Veritabanımız Almanya’daki (Frankfurt) sunuculardadır.",
            "**Vercel:** Siteyi yayınlar. Sayfayı açan her cihazın IP adresi ve tarayıcı bilgisi ona ulaşır.",
            "**Google:** Google ile girişte kimliğini doğrular. Kelime sesleri için sunucumuz Google’a yalnızca kelimeyi ya da cümleyi gönderir, seni tanıtan bir bilgi göndermez.",
            "**Google Gemini ve Free Dictionary API:** Sözlük içeriği hazırlanırken yalnızca kelime ve metin gider. Mesajların ve hesabın gitmez.",
            "**Resend:** Bu metinler değişeceğinde sana e-posta yollar. Bunun için e-posta adresini alır.",
            "**ArjenHub:** Yalnızca giriş penceresini açtığında yüklenir; onunla girersen adını ve e-postanı doğrular.",
            "**YouTube (Google):** Yalnızca “Watch together” düğmesine bastığında. Ayrıntısı [birlikte izleme sayfasında](/watch-privacy).",
            "**CC0 Radio (cc0.tymh.app):** Lofi odasını açarsan müzik oradan gelir ve IP adresin ona ulaşır.",
            "**Profil resimleri:** Resimler giriş hizmetinin sunucusundan (örneğin Google) yüklenir. O hizmet, resmi gören cihazın IP adresini görebilir.",
            "**Konuşma denemesi:** “Söyle” özelliğinde sesi tarayıcın yazıya çevirir. Bazı tarayıcılar bunun için sesi kendi şirketine gönderir. MIMO sesi almaz ve kaydetmez.",
            "**Yetkili makamlar:** Yalnızca hukuken zorunlu olduğumuzda ve istenen kadar.",
          ],
        ],
      },
      {
        id: "yurt-disi",
        t: "7. Yurt dışına aktarım",
        b: [
          "Yukarıdaki hizmetlerin sunucuları ya da şirketleri Türkiye dışındadır. Bu yüzden MIMO’yu kullandığında verilerin yurt dışında işlenir. Yurt dışına aktarımı KVKK’nın 9. maddesi düzenler.",
          "Verilerinin yurt dışında tutulmasını istemiyorsan hesap açmadan çalışabilir ya da hesabını silebilirsin. Siteyi açmak bile barındırma hizmetine IP adresini iletir.",
        ],
      },
      {
        id: "sure",
        t: "8. Ne kadar saklıyoruz?",
        b: [
          [
            "**Hesap ve öğrenme verileri:** Hesabını silene kadar.",
            "**#general kanalı:** Mesajlar yaklaşık 24 saat sonra kendiliğinden silinir. Hakkında açık şikâyet olan mesaj, şikâyet kapanana kadar kalır.",
            "**Özel izleme odaları:** Oda yöneticisi odadan çıkınca ya da yaklaşık 3 dakika ortada olmayınca oda; adı, üyeleri, videoları ve mesajlarıyla birlikte silinir. Yalnızca şikâyet edilen mesajın bir kopyası kalır.",
            "**Diğer kanallar, özel mesajlar ve destek talepleri:** Sen, bir moderatör ya da hesabın silinene kadar.",
            "**Canlı oyunlar:** Sekiz saatten eski oyunlar, yeni bir oyun açıldığında cevapları ve takma adlarıyla silinir.",
            "**Hata kayıtları, şikâyetler ve yönetim kayıtları:** Hatayı çözmek, güvenliği sağlamak ya da bir uyuşmazlıkta savunma yapmak için gerekli olduğu sürece.",
            "**Cihazındaki veriler:** Sen tarayıcı verilerini silene kadar.",
          ],
          "Silinen veriler, altyapı hizmetlerinin yedeklerinde ve kayıtlarında onların belirlediği süre boyunca kalabilir.",
        ],
      },
      {
        id: "silme",
        t: "9. Hesabını silince ne olur?",
        b: [
          "[Hesap](/account) sayfasından hesabını silersen hesabın, öğrenme verilerin, mesajların, özel konuşmaların (karşı tarafta da), oyların, video önerilerin, destek taleplerin ve geri bildirimlerin silinir. Bu geri alınamaz.",
          "Şunlar kalabilir: şikâyet edilmiş mesajların kopyası ve o andaki adın, moderatör işlemlerinin kaydı, yasaklanmış e-posta adresleri, sözlük hataları için yaptığın bildirimler ve başka üyelerin mesajında geçen adın. Bunları güvenlik ve hakların korunması için tutarız. Kendi cihazındaki kopya da sen silene kadar durur.",
        ],
      },
      {
        id: "cerez",
        t: "10. Çerezler ve cihazında saklananlar",
        b: [
          "MIMO reklam ya da analiz çerezi kullanmaz. Bu yüzden çerez izni penceresi göstermiyoruz.",
          [
            "**Oturum çerezi:** Girişini açık tutar. Zorunludur; çıkış yapınca silinir.",
            "**Cihaz veritabanı:** Kelimelerin ve cevapların. Hesapsız çalışabilmen için gereklidir.",
            "**Yerel ayarlar:** Ses, düzey, son aramalar, gördüğün turlar, misafir adı, oyun için rastgele cihaz numarası gibi küçük kayıtlar.",
            "**Sekme kayıtları:** Yazdığın taslak mesaj ve açık oyun. Sekmeyi kapatınca silinir.",
          ],
          "“Watch together” düğmesine basarsan YouTube kendi çerezlerini kullanabilir. Giriş sırasında Google ya da ArjenHub kendi çerezlerini kullanır.",
        ],
      },
      {
        id: "haklar",
        t: "11. Hakların",
        b: [
          "KVKK’nın 11. maddesine göre şunları isteyebilirsin:",
          [
            "Verilerinin işlenip işlenmediğini öğrenmek ve işlenmişse bilgi almak.",
            "Neden işlendiğini ve buna uygun kullanılıp kullanılmadığını öğrenmek.",
            "Yurt içinde ya da dışında kime aktarıldığını bilmek.",
            "Eksik ya da yanlış verinin düzeltilmesini istemek.",
            "Şartları varsa silinmesini ya da yok edilmesini istemek; düzeltme ve silmenin aktarılan kişilere bildirilmesini istemek.",
            "Yalnızca otomatik sistemlerle yapılan bir değerlendirmenin aleyhine sonucuna itiraz etmek.",
            "Kanuna aykırı işleme yüzünden zarara uğrarsan zararının giderilmesini istemek.",
          ],
          `**Nasıl başvurursun?** ${contact.tr}. Hesabının sahibi olduğunu anlayabilmemiz için giriş yapmışken yaz. Giriş yapamıyorsan cevap alacağın bir adres bırak. İsteğini en geç 30 gün içinde ücretsiz cevaplarız.`,
          "Cevabı yeterli bulmazsan cevabı öğrendiğin tarihten itibaren 30 gün, her hâlde başvurudan itibaren 60 gün içinde [Kişisel Verileri Koruma Kurulu’na](https://www.kvkk.gov.tr) şikâyet edebilirsin.",
          "Avrupa Birliği’nde yaşıyorsan GDPR’daki erişim, düzeltme, silme, kısıtlama, taşıma ve itiraz haklarını da aynı yolla kullanabilir, ülkendeki veri koruma kurumuna başvurabilirsin.",
        ],
      },
      {
        id: "cocuk",
        t: "12. Çocuklar",
        b: [
          "Hesap açmak ve topluluğa katılmak için en az 15 yaşında olmalısın. 15–18 yaş arasındaysan bunu ailenin bilgisiyle yap. 15 yaşından küçük birinin hesabı olduğunu öğrenirsek hesabı kapatır ve verilerini sileriz. Anne, baba ya da vasiler yukarıdaki yolla bize yazabilir.",
        ],
      },
      {
        id: "guvenlik",
        t: "13. Güvenlik",
        b: [
          "Bağlantılar şifrelidir (HTTPS). MIMO şifreni görmez ve saklamaz; girişi Google ya da ArjenHub yapar. Veritabanında her üye yalnızca yetkili olduğu satırları okuyabilir. Yine de hiçbir sistem tümüyle güvenli değildir. Verilerini etkileyen bir ihlal olursa kanunun gerektirdiği bildirimleri yaparız.",
        ],
      },
      {
        id: "degisiklik",
        t: "14. Değişiklikler",
        b: ["Bu metin değişecekse yürürlüğe girmesinden **en az 30 gün önce** hesabındaki adrese e-posta yollarız ve yeni metni bu sayfada gösteririz. O güne kadar şimdiki metin geçerlidir. Anlamı değiştirmeyen yazım düzeltmeleri ile kanunun ya da yetkili bir makamın daha kısa sürede zorunlu kıldığı değişiklikler bunun dışındadır; onları da en kısa sürede bildiririz. Türkçe ve İngilizce metin arasında fark olursa Türkçe metin geçerlidir."],
      },
    ],
  },
  en: {
    title: "Privacy notice",
    intro: "What data MIMO collects, why, who gets it, how long we keep it and what you can ask for. This is information for you, as Turkish data protection law (KVKK, article 10) requires. It doesn’t ask for your consent.",
    sections: [
      { id: "kim", t: "1. Who is responsible", b: [`${OWNER.name} makes and runs MIMO and is the data controller.`, `To reach us, use ${contact.en}.`] },
      {
        id: "ozet",
        t: "2. In short",
        b: [
          [
            "You can study without an account. Your word progress then stays on your own device.",
            "MIMO shows no ads of its own, uses no advertising or analytics trackers and doesn’t sell your data.",
            "Other members can see your name, your picture and what you write in the chat. They can’t see your email.",
            "You can delete your account and data yourself on the [Account](/account) page.",
          ],
        ],
      },
      {
        id: "veriler",
        t: "3. What data we use",
        b: [
          [
            "**Account:** the email, name, picture address and account number your sign-in service (Google or ArjenHub) gives us, and when the account was made and last used.",
            "**Sign-in and safety:** your session key, IP address and browser details. Our sign-in and hosting services record these.",
            "**Learning:** your packs, answers, right and wrong results, answer times, review dates, saved words, daily goal, time zone and settings.",
            "**Community:** your messages, threads, reactions, poll votes, corrections, muted channels, blocked people, roles and notifications.",
            "**Direct messages:** who you talk with, the messages and their times.",
            "**Watch together:** the videos you suggest and your votes. In private rooms also the name of the room, who is invited and who joined, the videos added and the messages. See the [separate page](/watch-privacy).",
            "**Online status:** while the site is open, your name and picture show in the member list. Visitors without an account show with a random guest name. This live list isn’t saved.",
            "**Live game:** your nickname, answers, points and a random device number that recognises the same device.",
            "**Feedback and support:** your message, the page you came from and, if you are signed in, your email. If you tick the box: screen size, browser, language and MIMO version.",
            "**Reports and moderation:** a copy of the reported message, who reported and who was reported, and any mutes or bans.",
            "**Error logs:** if a page breaks, the error text, the page address and browser details. Your name and IP address aren’t written there.",
          ],
          "MIMO doesn’t ask for sensitive data such as health, religion or political views. Please don’t share it in the chat or in forms.",
        ],
      },
      {
        id: "neden",
        t: "4. Why, and on what legal ground",
        b: [
          "We collect data through the site, by automatic means. Our grounds are in article 5 of the KVKK:",
          [
            "**Contract (5/2-c):** to open your account, sync your progress, and run the chat, games and support.",
            "**Legitimate interest (5/2-f):** to keep MIMO safe, stop abuse and spam, find errors, apply the rules, tell you by email when these texts change and keep a record of that.",
            "**Legal duty (5/2-ç):** to answer lawful requests from authorities and content removal notices.",
            "**Legal claims (5/2-e):** to defend ourselves or our members in a dispute.",
          ],
          "If something needs your explicit consent, we ask for it separately, in its own text.",
        ],
      },
      {
        id: "kim-gorur",
        t: "5. Who can see your data",
        b: [
          [
            "**Everyone:** announcements. Visitors without an account can’t read chat messages.",
            "**Signed-in members:** your name, picture, roles, whether you are online, and your messages in the channels they may read. Some channels are only for certain roles.",
            "**Direct messages:** only the two people. If one of them reports a message, moderators see a copy of it.",
            "**Moderators:** channel messages and reports.",
            "**The developer:** the account list (with emails), feedback, support tickets and error logs. Messages aren’t end-to-end encrypted. The developer can technically reach the database, and does so only for errors, safety, reports or legal requests.",
          ],
          "Don’t write passwords, addresses, phone numbers or card details, even in a direct message.",
        ],
      },
      {
        id: "alicilar",
        t: "6. Who we share data with",
        b: [
          "We don’t sell your data. MIMO needs these services to work:",
          [
            "**Supabase:** database, sign-in and live messages. Our database is on servers in Germany (Frankfurt).",
            "**Vercel:** hosts the site. It gets the IP address and browser details of every device that opens a page.",
            "**Google:** checks who you are when you sign in with Google. For word sounds, our server sends Google only the word or sentence and nothing about you.",
            "**Google Gemini and Free Dictionary API:** get only words and texts while dictionary content is prepared. They don’t get your messages or account.",
            "**Resend:** sends you an email when these texts are going to change. It gets your email address for this.",
            "**ArjenHub:** loads only when you open the sign-in window. If you use it, it confirms your name and email.",
            "**YouTube (Google):** only after you press “Watch together”. See [the watch page](/watch-privacy).",
            "**CC0 Radio (cc0.tymh.app):** if you open the lofi room, the music comes from there and it gets your IP address.",
            "**Profile pictures:** these load from the sign-in service’s servers (for example Google), which can see the IP address of the device that shows them.",
            "**Saying words out loud:** your browser turns your voice into text. Some browsers send the sound to their own company for this. MIMO doesn’t get or save the sound.",
            "**Authorities:** only when the law makes us, and only what is asked for.",
          ],
        ],
      },
      {
        id: "yurt-disi",
        t: "7. Data outside Türkiye",
        b: [
          "The servers or companies behind these services are outside Türkiye, so your data is processed abroad when you use MIMO. Article 9 of the KVKK covers such transfers.",
          "If you don’t want your data kept abroad, you can study without an account or delete yours. Just opening the site still gives your IP address to the hosting service.",
        ],
      },
      {
        id: "sure",
        t: "8. How long we keep it",
        b: [
          [
            "**Account and learning data:** until you delete your account.",
            "**#general:** messages are deleted automatically after about 24 hours. A message with an open report stays until the report is closed.",
            "**Private watch rooms:** when the room admin leaves, or is away for about 3 minutes, the room is deleted with its name, members, videos and messages. Only a copy of a reported message stays.",
            "**Other channels, direct messages and support tickets:** until you or a moderator delete them, or your account is deleted.",
            "**Live games:** games older than eight hours are deleted, with their answers and nicknames, when a new game is opened.",
            "**Error logs, reports and moderation records:** as long as we need them to fix errors, keep MIMO safe or defend a claim.",
            "**Data on your device:** until you clear your browser data.",
          ],
          "Deleted data can stay in the backups and logs of our service providers for as long as they set.",
        ],
      },
      {
        id: "silme",
        t: "9. When you delete your account",
        b: [
          "When you delete your account on the [Account](/account) page, your account, learning data, messages, direct conversations (for the other person too), votes, video suggestions, support tickets and feedback are deleted. This can’t be undone.",
          "These can stay: copies of reported messages with your name at that time, records of moderator actions, banned email addresses, your reports about dictionary mistakes, and your name inside other members’ messages. We keep them for safety and to protect rights. The copy on your own device also stays until you clear it.",
        ],
      },
      {
        id: "cerez",
        t: "10. Cookies and data on your device",
        b: [
          "MIMO uses no advertising or analytics cookies, so we show no cookie banner.",
          [
            "**Session cookie:** keeps you signed in. It is necessary and goes away when you sign out.",
            "**Device database:** your words and answers. It lets you study without an account.",
            "**Local settings:** small things such as sound, level, recent searches, tours you have seen, your guest name and a random device number for games.",
            "**Tab data:** your unsent draft and open game. It goes away when you close the tab.",
          ],
          "If you press “Watch together”, YouTube can use its own cookies. Google or ArjenHub use their own cookies while you sign in.",
        ],
      },
      {
        id: "haklar",
        t: "11. Your rights",
        b: [
          "Under article 11 of the KVKK you can ask us:",
          [
            "whether we use your data, and for information about it;",
            "why we use it and whether we use it only for that;",
            "who gets it, in Türkiye or abroad;",
            "to correct missing or wrong data;",
            "to delete or destroy it when the conditions are met, and to tell the people who received it;",
            "to look again at a result against you that was made only by automatic systems;",
            "to repair the damage if unlawful use of your data harmed you.",
          ],
          `**How to ask:** use ${contact.en}. Write while you are signed in, so we know the account is yours. If you can’t sign in, leave an address for our answer. We answer free of charge within 30 days.`,
          "If our answer isn’t enough, you can complain to the [Turkish Personal Data Protection Board](https://www.kvkk.gov.tr) within 30 days of our answer and at most 60 days after your request.",
          "If you live in the European Union, you can use your GDPR rights (access, correction, deletion, restriction, portability and objection) in the same way, and you can complain to your country’s data protection authority.",
        ],
      },
      {
        id: "cocuk",
        t: "12. Children",
        b: ["You must be at least 15 to open an account and join the community. If you are between 15 and 18, do it with your family’s knowledge. If we learn that someone under 15 has an account, we close it and delete the data. Parents and guardians can write to us in the way above."],
      },
      {
        id: "guvenlik",
        t: "13. Safety of your data",
        b: ["Connections are encrypted (HTTPS). MIMO never sees or keeps your password: Google or ArjenHub handles the sign-in. In the database, each member can read only the rows they may see. No system is completely safe, though. If a breach affects your data, we give the notices the law requires."],
      },
      {
        id: "degisiklik",
        t: "14. Changes",
        b: ["If this text is going to change, we email the address in your account **at least 30 days before** and show the new text on this page. Until that day, the text of today counts. This doesn’t cover small spelling fixes, or changes that the law or an authority makes us do sooner; we tell you about those as soon as we can. If the Turkish and English texts differ, the Turkish text counts."],
      },
    ],
  },
};
