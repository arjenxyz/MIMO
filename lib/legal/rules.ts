import { contact, type LegalText } from "./types";

export const RULES: LegalText = {
  tr: {
    title: "Topluluk kuralları",
    intro: "Sohbet, özel mesajlar, canlı oyunlar ve birlikte izleme odası için geçerlidir. Amaç basit: herkes rahatça İngilizce öğrensin.",
    sections: [
      {
        id: "saygi",
        t: "1. Saygılı ol",
        b: [["Hakaret, tehdit, zorbalık ve taciz yok.", "Irk, dil, din, cinsiyet, cinsel yönelim, engellilik ya da köken yüzünden kimseyi aşağılama.", "Kimsenin İngilizcesiyle dalga geçme. Düzeltirken nazik ol."]],
      },
      {
        id: "guvende",
        t: "2. Kendini ve başkalarını koru",
        b: [
          [
            "Telefon, adres, okul numarası, şifre ya da kart bilgisi paylaşma; başkasınınkini de paylaşma.",
            "Birinin fotoğrafını, mesajını ya da özel konuşmasını izni olmadan yayma.",
            "Tanımadığın birinden para isteme, gönderme.",
            "Kendine zarar vermeyi özendiren şeyler yazma. Biri tehlikedeyse Türkiye’de 112’yi ara ve bize bildir.",
          ],
        ],
      },
      {
        id: "icerik",
        t: "3. Paylaşılamayacak içerik",
        b: [
          [
            "Cinsel içerik. Çocukların cinsel istismarına ilişkin her içerik hemen silinir, hesap yasaklanır ve yetkililere bildirilir.",
            "Şiddeti, terörü, uyuşturucuyu ya da yasa dışı bahsi özendiren içerik.",
            "Hakkına sahip olmadığın kitap, film, dosya ya da bunlara giden korsan bağlantılar.",
            "Dolandırıcılık, zararlı yazılım, istenmeyen mesaj ve izinsiz reklam.",
            "Sınav soruları ya da kopya.",
          ],
        ],
      },
      {
        id: "video",
        t: "4. Birlikte izleme",
        b: [["Herkesin izleyebileceği, İngilizce öğrenmeye uygun videolar öner.", "Korsan yükleme, yaş sınırlı ya da rahatsız edici video önerme.", "Videoyu bir moderatör onaylar; onay, videonun içeriğine katıldığımız anlamına gelmez.", "Özel odalarda videoyu odadakiler seçer, moderatör önceden bakmaz. Bu kurallar orada da geçerlidir; sorun görürsen mesajı şikâyet et ve odadan çık."]],
      },
      {
        id: "duzen",
        t: "5. Düzeni koru",
        b: [["Konuya uygun kanalı kullan.", "Aynı mesajı tekrar tekrar yazma, insanları boş yere etiketleme.", "Moderatör ya da MIMO çalışanı gibi davranma.", "Susturma ya da yasaktan kaçmak için başka hesap açma."]],
      },
      {
        id: "bildir",
        t: "6. Bir sorun görürsen",
        b: [
          "Mesajın menüsünden “Report” seç. Kişiyi engelleyebilirsin; o zaman sana özel mesaj yazamaz. Tartışmaya girme, işi moderatörlere bırak.",
          `Acil ya da hukuki bir konu için: ${contact.tr}.`,
        ],
      },
      {
        id: "sonuc",
        t: "7. Kurallar çiğnenirse",
        b: ["Moderatörler mesajı silebilir, kişiyi bir süre susturabilir; geliştirici hesabı yasaklayabilir. Ne kadar ağır olduğuna ve tekrarlanıp tekrarlanmadığına bakarız. Karara itiraz etmek için yukarıdaki yolu kullan. Bu kurallar [kullanım şartlarının](/terms) parçasıdır."],
      },
    ],
  },
  en: {
    title: "Community rules",
    intro: "For the chat, direct messages, live games and the watch room. The idea is simple: everyone can learn English in peace.",
    sections: [
      { id: "saygi", t: "1. Be kind", b: [["No insults, threats, bullying or harassment.", "Don’t put anyone down for their race, language, religion, gender, sexual orientation, disability or origin.", "Don’t laugh at anyone’s English. Be gentle when you correct."]] },
      {
        id: "guvende",
        t: "2. Protect yourself and others",
        b: [
          [
            "Don’t share phone numbers, addresses, student numbers, passwords or card details, yours or anyone else’s.",
            "Don’t spread someone’s photo, message or private chat without permission.",
            "Don’t ask strangers for money or send them any.",
            "Don’t write things that push people to hurt themselves. If someone is in danger, call 112 in Türkiye and tell us.",
          ],
        ],
      },
      {
        id: "icerik",
        t: "3. What you can’t share",
        b: [
          [
            "Sexual content. Anything about the sexual abuse of children is deleted at once, the account is banned and the authorities are told.",
            "Content that promotes violence, terrorism, drugs or illegal betting.",
            "Books, films or files you have no right to share, or pirate links to them.",
            "Scams, harmful software, spam and advertising without permission.",
            "Exam questions or help with cheating.",
          ],
        ],
      },
      { id: "video", t: "4. Watch together", b: [["Suggest videos that everyone can watch and that help with English.", "No pirate uploads, age-limited or upsetting videos.", "A moderator approves each video. That doesn’t mean we agree with what it says.", "In private rooms the people in the room choose the videos and no moderator looks first. These rules count there too; if something is wrong, report the message and leave."]] },
      { id: "duzen", t: "5. Keep it tidy", b: [["Use the right channel.", "Don’t send the same message again and again or mention people for no reason.", "Don’t act as if you were a moderator or part of MIMO.", "Don’t open another account to get around a mute or a ban."]] },
      { id: "bildir", t: "6. If you see a problem", b: ["Choose “Report” in the message’s menu. You can block the person, and then they can’t send you direct messages. Don’t argue: leave it to the moderators.", `For something urgent or legal, use ${contact.en}.`] },
      { id: "sonuc", t: "7. If someone breaks the rules", b: ["Moderators can delete a message or mute someone for a while, and the developer can ban an account. We look at how serious it is and whether it happened before. To object, use the way above. These rules are part of the [terms of use](/terms)."] },
    ],
  },
};
