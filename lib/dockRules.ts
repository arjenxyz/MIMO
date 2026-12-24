import type { Lang } from "./legal/types";

/**
 * JUSTO's rules, which everybody accepts before The Dock opens. They explain /rules in detail and never say less.
 * When their meaning changes: raise the number here and in `dock_rules_version()` in the database, and everybody is asked again.
 */
export const DOCK_RULES_VERSION = 1;

export type DockRule = { t: string; why: string; do?: string[]; dont?: string[] };
type Text = { hello: (name: string) => string; lead: string; doTitle: string; dontTitle: string; rules: DockRule[]; end: string; tick: string; accept: string; no: string; noNote: string; back: string; saving: string };

export const DOCK_RULES: Record<Lang, Text> = {
  en: {
    hello: (name) => `Hi ${name}! I’m Justo. I keep the rules here.`,
    lead: "Read them before you come in. They are the same for everyone, and they count in the chat, watch rooms, voice rooms and live games.",
    doTitle: "Please do",
    dontTitle: "Not here",
    rules: [
      {
        t: "Be kind",
        why: "Everyone here is learning. People only try when they feel safe.",
        do: ["Speak to others as you want them to speak to you.", "If you don’t agree, talk about the idea, not the person.", "If someone asks you to stop, stop."],
        dont: ["Insults, threats, bullying or harassment, also as a “joke”.", "Putting people down for their race, language, religion, gender, sexual orientation, disability or origin.", "Rude names, pictures or room names."],
      },
      {
        t: "Mistakes are welcome",
        why: "This is a place to practise English.",
        do: ["Try to write in English in the English channels. Easy words are fine.", "Correct people gently, and only the important things."],
        dont: ["Laughing at someone’s English or accent."],
      },
      {
        t: "Keep private things private",
        why: "You don’t know everybody here, and what you write can be copied.",
        do: ["Use your first name or a nickname.", "Leave and report when someone asks for private things."],
        dont: ["Phone numbers, addresses, school names, passwords or card details, yours or anyone else’s.", "Sharing someone’s photo, message or voice without permission.", "Asking people for money, or sending it."],
      },
      {
        t: "Be old enough",
        why: "MIMO’s terms say this, and it protects you.",
        do: ["You must be at least 15.", "If you are under 18, your parents or guardian must know and agree."],
        dont: ["Romantic or sexual talk with or about anyone under 18. This is a ban, and we tell the authorities."],
      },
      {
        t: "What you can’t share",
        why: "Some things are illegal or hurt people. They go at once.",
        dont: ["Sexual content of any kind.", "Things that praise violence, terrorism, drugs or illegal betting.", "Things that push people to hurt themselves. If someone is in danger, call 112 in Türkiye and tell us.", "Pirate books, films, files or links to them.", "Scams, harmful software, and exam questions or help with cheating."],
      },
      {
        t: "No spam and no adverts",
        why: "I check every message, and I stop these by myself.",
        do: ["Use the channel that fits.", "Use 3 links or fewer and 5 names or fewer in one message."],
        dont: ["The same message again and again, or long rows of the same letter.", "Adverts, and invite links to other groups."],
      },
      {
        t: "Watch rooms",
        why: "Not everybody likes the same videos, but everybody must be able to watch them.",
        do: ["Choose videos that are fine for all ages.", "The person who made the room looks after it."],
        dont: ["Pirate uploads, age-limited or upsetting videos."],
      },
      {
        t: "Voice rooms",
        why: "Nobody at MIMO listens, so everyone in the room looks after it.",
        do: ["Mute yourself when it is loud around you.", "Let others finish.", "Remember that the devices in a room may connect directly, and can then see each other’s internet address (IP)."],
        dont: ["Recording people without asking everyone first.", "Shouting, playing loud sounds, or rude talk."],
      },
      {
        t: "Be yourself",
        why: "Trust needs real people.",
        dont: ["Acting as Arjen, a moderator, a bot or another member.", "A second account to get around a mute or a ban.", "Trying to break MIMO or get into someone’s account."],
      },
      {
        t: "If you see a problem",
        why: "Tell us. Nobody sees that it was you, only the team.",
        do: ["Choose “Report” in the menu of the message or the person.", "Block the person if you want peace.", "Leave the room, and don’t argue. We look at it."],
      },
      {
        t: "What happens if you break a rule",
        why: "The answer fits the problem. Very bad things mean a ban at once.",
        do: ["In the chat channels, my first answer is a warning. After that you can’t write for 10 minutes, then an hour, a day and 3 days. After 24 hours without a problem I start again.", "Moderators can delete a message, mute you or take you out of a room.", "Arjen can ban an account.", "If you think we are wrong, write to us from the feedback page."],
      },
    ],
    end: "That’s all. Do you accept the rules?",
    tick: "I read the rules, I am at least 15, and I will follow them.",
    accept: "Accept and come in",
    no: "I don’t accept",
    noNote: "That’s okay. The Dock stays closed until you accept, but the rest of MIMO is open for you.",
    back: "Back to MIMO",
    saving: "Opening…",
  },
  tr: {
    hello: (name) => `Merhaba ${name}! Ben Justo. Buranın kurallarından ben sorumluyum.`,
    lead: "İçeri girmeden önce bunları oku. Kurallar herkes için aynı; sohbette, izleme odalarında, sesli odalarda ve canlı oyunlarda geçerli.",
    doTitle: "Böyle yap",
    dontTitle: "Burada yok",
    rules: [
      {
        t: "Nazik ol",
        why: "Burada herkes öğreniyor. İnsan ancak kendini güvende hissedince dener.",
        do: ["Sana nasıl davranılmasını istiyorsan öyle davran.", "Katılmıyorsan kişiyi değil, fikri konuş.", "Biri “dur” derse dur."],
        dont: ["“Şaka” bile olsa hakaret, tehdit, zorbalık ve taciz.", "Irk, dil, din, cinsiyet, cinsel yönelim, engellilik ya da köken yüzünden aşağılamak.", "Kaba isim, resim ya da oda adı."],
      },
      {
        t: "Hata yapmak serbest",
        why: "Burası İngilizce pratik yapma yeri.",
        do: ["İngilizce kanallarında İngilizce yazmayı dene. Basit kelimeler yeter.", "Düzeltirken nazik ol, yalnızca önemli olanı düzelt."],
        dont: ["Birinin İngilizcesiyle ya da aksanıyla dalga geçmek."],
      },
      {
        t: "Özel bilgini koru",
        why: "Buradaki herkesi tanımıyorsun, yazdığın şey de kopyalanabilir.",
        do: ["Adını ya da bir takma ad kullan.", "Biri özel bilgi isterse çık ve şikâyet et."],
        dont: ["Telefon, adres, okul adı, şifre ya da kart bilgisi; ne kendininki ne başkasınınki.", "Birinin fotoğrafını, mesajını ya da sesini izinsiz paylaşmak.", "Para istemek ya da göndermek."],
      },
      {
        t: "Yaş sınırı",
        why: "MIMO’nun kullanım şartları böyle ve bu seni korur.",
        do: ["En az 15 yaşında olmalısın.", "18 yaşından küçüksen ailenin ya da vasinin haberi ve izni olmalı."],
        dont: ["18 yaşından küçük biriyle ya da onun hakkında romantik veya cinsel konuşma. Hesap yasaklanır ve yetkililere bildiririz."],
      },
      {
        t: "Paylaşılamayacak şeyler",
        why: "Bazı şeyler yasa dışıdır ya da insanlara zarar verir. Hemen silinir.",
        dont: ["Her türlü cinsel içerik.", "Şiddeti, terörü, uyuşturucuyu ya da yasa dışı bahsi öven şeyler.", "Kendine zarar vermeyi özendiren şeyler. Biri tehlikedeyse Türkiye’de 112’yi ara ve bize bildir.", "Korsan kitap, film, dosya ya da bunların bağlantıları.", "Dolandırıcılık, zararlı yazılım, sınav soruları ve kopya."],
      },
      {
        t: "Spam ve reklam yok",
        why: "Her mesaja bakıyorum ve bunları kendim durduruyorum.",
        do: ["Konuya uygun kanalı kullan.", "Bir mesajda en fazla 3 bağlantı ve 5 isim kullan."],
        dont: ["Aynı mesajı tekrar tekrar yazmak ya da aynı harfi uzatıp durmak.", "Reklam ve başka gruplara davet bağlantısı."],
      },
      {
        t: "İzleme odaları",
        why: "Herkes aynı videoyu sevmez, ama herkes izleyebilmeli.",
        do: ["Her yaşa uygun videolar seç.", "Odayı kuran kişi odadan sorumludur."],
        dont: ["Korsan yüklemeler, yaş sınırlı ya da rahatsız edici videolar."],
      },
      {
        t: "Sesli odalar",
        why: "MIMO’da kimse dinlemez; bu yüzden odaya odadakiler sahip çıkar.",
        do: ["Etrafın gürültülüyse mikrofonunu kapat.", "Başkasının sözünü bitirmesini bekle.", "Odadaki cihazların birbirine doğrudan bağlanabileceğini ve o zaman birbirinin internet adresini (IP) görebileceğini unutma."],
        dont: ["Herkesten izin almadan ses kaydetmek.", "Bağırmak, yüksek ses çalmak ya da kaba konuşmak."],
      },
      {
        t: "Kendin ol",
        why: "Güven için gerçek insanlar gerekir.",
        dont: ["Arjen, moderatör, bot ya da başka bir üye gibi davranmak.", "Susturma ya da yasaktan kaçmak için ikinci hesap açmak.", "MIMO’yu bozmaya ya da birinin hesabına girmeye çalışmak."],
      },
      {
        t: "Bir sorun görürsen",
        why: "Bize söyle. Bunu senin yaptığını yalnızca ekip görür.",
        do: ["Mesajın ya da kişinin menüsünden “Report” seç.", "Rahat etmek istersen kişiyi engelle.", "Odadan çık, tartışma. Biz bakarız."],
      },
      {
        t: "Kuralı çiğnersen ne olur",
        why: "Karşılık, olayın ağırlığına göredir. Çok ağır şeylerde hesap hemen yasaklanır.",
        do: ["Sohbet kanallarında ilk seferde uyarırım. Sonra 10 dakika, bir saat, bir gün ve 3 gün yazamazsın. 24 saat sorun çıkmazsa baştan başlarım.", "Moderatörler mesajı silebilir, seni susturabilir ya da odadan çıkarabilir.", "Arjen hesabı yasaklayabilir.", "Yanıldığımızı düşünüyorsan geri bildirim sayfasından bize yaz."],
      },
    ],
    end: "Hepsi bu. Kuralları kabul ediyor musun?",
    tick: "Kuralları okudum, en az 15 yaşındayım ve kurallara uyacağım.",
    accept: "Kabul et ve gir",
    no: "Kabul etmiyorum",
    noNote: "Sorun değil. Kabul edene kadar The Dock kapalı kalır, ama MIMO’nun geri kalanı sana açık.",
    back: "MIMO’ya dön",
    saving: "Açılıyor…",
  },
};
