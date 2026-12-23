import { OWNER, contact, type LegalText } from "./types";

export const TERMS: LegalText = {
  tr: {
    title: "Kullanım şartları",
    intro: "MIMO’yu kullanırken geçerli olan kurallar. Hesap açarak bu şartları kabul edersin. Kabul etmiyorsan hesap açma.",
    sections: [
      {
        id: "taraflar",
        t: "1. Kim ve ne?",
        b: [
          `MIMO, ${OWNER.name} tarafından geliştirilen ve işletilen ücretsiz bir İngilizce kelime öğrenme sitesidir. Bu metinde “biz” MIMO’yu işleten kişi, “sen” ise siteyi kullanan kişidir.`,
          "[Gizlilik metni](/privacy) verilerini nasıl kullandığımızı, [topluluk kuralları](/rules) ise sohbette nasıl davranılacağını anlatır. Topluluk kuralları bu şartların parçasıdır.",
        ],
      },
      {
        id: "yas",
        t: "2. Yaş",
        b: ["Hesap açmak ve topluluğa katılmak için en az 15 yaşında olmalısın. 18 yaşından küçüksen MIMO’yu anne, baba ya da vasinin bilgisi ve izniyle kullan."],
      },
      {
        id: "hesap",
        t: "3. Hesabın",
        b: [
          [
            "Doğru bilgi ver ve başkasının kimliğine bürünme.",
            "Hesabını ve cihazını güvende tut. Hesabından yapılanlardan sen sorumlusun. İzinsiz kullanım görürsen bize yaz.",
            "Yasaklandıysan yeni hesap açarak geri dönme.",
            "Hesabını istediğin zaman [Hesap](/account) sayfasından silebilirsin.",
          ],
        ],
      },
      {
        id: "yasak",
        t: "4. Yapamayacakların",
        b: [
          [
            "Hukuka aykırı bir iş için MIMO’yu kullanmak ya da başkasının haklarını çiğnemek.",
            "Siteye, hesaplara ya da veritabanına izinsiz girmeye çalışmak; güvenlik önlemlerini aşmak; siteyi yavaşlatacak ya da bozacak yük oluşturmak.",
            "Yazılı iznimiz olmadan içeriği otomatik araçlarla toplu olarak kopyalamak, veri tabanı oluşturmak ya da yapay zekâ eğitmek için kullanmak.",
            "MIMO’yu ya da büyük bir bölümünü kopyalayıp başka bir ad altında yayınlamak ya da satmak.",
            "İzin almadan reklam yapmak, istenmeyen mesaj ya da zararlı bağlantı yollamak.",
            "Üyelerin bilgilerini toplamak ya da MIMO dışında paylaşmak.",
          ],
          "Bir güvenlik açığı bulursan kullanma ve yayma, bize bildir.",
        ],
      },
      {
        id: "bizim",
        t: "5. MIMO’nun hakları",
        b: [
          `MIMO’nun adı, logosu, tasarımı, çizimleri, kaynak kodu, Türkçe anlamları, örnek cümleleri, alıştırmaları ve veri düzeni üzerindeki haklar ${OWNER.name}’e ya da lisans verenlere aittir ve 5846 sayılı Fikir ve Sanat Eserleri Kanunu ile ilgili mevzuatın izin verdiği ölçüde korunur. **Tüm hakları saklıdır.**`,
          "Sana MIMO’yu kendi öğrenmen için, ticari olmayan şekilde kullanman için kişisel, devredilemez ve geri alınabilir bir izin veriyoruz. Dersinde göstermen ya da birkaç kelimeyi kaynak göstererek paylaşman serbesttir.",
          "Kaynak kodun internette görülebilmesi, onu kopyalama, değiştirme ya da yayınlama izni vermez. Bunun için yazılı izin iste.",
          "Bu haklara aykırı kullanımda içeriğin kaldırılmasını ve zararın giderilmesini isteme hakkımız saklıdır.",
        ],
      },
      {
        id: "baskalari",
        t: "6. Başkalarının hakları",
        b: [
          [
            "“Oxford 3000”, Oxford University Press’in kelime listesidir. MIMO, Oxford University Press ile bağlantılı değildir ve onun onayını taşımaz.",
            "“Tabu / Taboo” adı ve diğer markalar kendi sahiplerinindir. Bu sahiplerle bir bağımız yoktur.",
            "Müzik, ses ve telaffuz kaynakları kendi lisanslarıyla kullanılır: [Lisanslar](/licenses).",
            "Videoları YouTube oynatır. Videoların hakları sahiplerinindir ve [YouTube Hizmet Şartları](https://www.youtube.com/t/terms) da geçerlidir.",
          ],
        ],
      },
      {
        id: "senin",
        t: "7. Senin yazdıkların",
        b: [
          "Yazdığın içeriğin hakları sende kalır. Bize yalnızca şu kadar izin verirsin: içeriğini MIMO’yu çalıştırmak için saklamak, göstermek, teknik olarak biçimlendirmek ve kuralları uygulamak amacıyla incelemek. Bu izin ücretsizdir ve içerik silinince biter; şikâyet ve yasal nedenlerle tutulan kopyalar bunun dışındadır.",
          "Yazdıklarından sen sorumlusun. Yalnızca paylaşma hakkın olan şeyleri paylaş. Gönderdiğin fikirleri sana ödeme yapmadan MIMO’yu geliştirmek için kullanabiliriz.",
          "Üyelerin yazdıkları bizim görüşümüz değildir. Her içeriği yayınlanmadan önce kontrol etmeyiz.",
        ],
      },
      {
        id: "bildirim",
        t: "8. Hukuka aykırı içerik ve telif bildirimi",
        b: [
          "MIMO’da haklarını çiğneyen bir içerik görürsen mesajdaki “Report” düğmesini kullan ya da bize yaz. Mesajında şunlar olsun:",
          [
            "İçeriğin yeri (kanal, bağlantı ya da ekran görüntüsü).",
            "Hangi hakkının nasıl çiğnendiği; telifse eserin adı ve hak sahibi olduğunu gösteren bilgi.",
            "Adın ve sana ulaşabileceğimiz bir adres.",
          ],
          `Bildirim yolu: ${contact.tr}.`,
          "Bildirimi en kısa sürede inceleriz. Haklı bulursak ya da yetkili makam karar verirse içeriği kaldırırız. İçeriği kaldırılan kişi aynı yolla itiraz edebilir. Bilerek yanlış bildirim yapma. YouTube videosu için ayrıca YouTube’a başvurman gerekir; biz yalnızca MIMO’daki listeden kaldırabiliriz.",
        ],
      },
      {
        id: "yaptirim",
        t: "9. Kurallar çiğnenirse",
        b: [
          "Duruma göre mesajı silebilir, seni bir süre susturabilir, bir bölümü kapatabilir ya da hesabını yasaklayabiliriz. Ağır ya da tekrarlanan durumlarda önceden uyarmayabiliriz. Kararın yanlış olduğunu düşünüyorsan bize yaz, yeniden bakarız.",
        ],
      },
      {
        id: "hizmet",
        t: "10. Hizmet ve içerik",
        b: [
          [
            "MIMO ücretsizdir ve “olduğu gibi” sunulur. Kesintisiz ya da hatasız çalışacağına söz veremeyiz.",
            "İçeriğin bir bölümü yapay zekâ yardımıyla hazırlanır ve otomatik denetlenir. Yanlış olabilir. Üyelerin yaptığı düzeltmeler de yanlış olabilir.",
            "Belirli bir sınav sonucu ya da dil düzeyi için söz vermeyiz. Önemli bir iş için başka kaynaklardan da kontrol et.",
            "Özellikleri değiştirebilir, durdurabilir ya da MIMO’yu kapatabiliriz. Kapatırsak mümkünse önceden haber veririz.",
            "Hesapsız çalışıyorsan ilerlemen yalnızca cihazındadır. Tarayıcı verilerini silersen kaybolur.",
          ],
        ],
      },
      {
        id: "sorumluluk",
        t: "11. Sorumluluk",
        b: [
          "Hukukun izin verdiği ölçüde şunlardan sorumlu değiliz: üyelerin yazdıkları ve davranışları, bağlantı verilen siteler ve üçüncü taraf hizmetleri, kesintiler, veri kaybı ve hafif kusurumuzdan doğan dolaylı zararlar.",
          "Bu bölüm kastımız ya da ağır kusurumuzdan doğan sorumluluğu, kişisel verilerinle ilgili haklarını ve tüketici olarak vazgeçilemeyen haklarını sınırlamaz.",
          "Bu şartları ya da hukuku çiğneyerek bize zarar verirsen, bu zararı kusurun oranında senden isteyebiliriz.",
        ],
      },
      {
        id: "son",
        t: "12. Değişiklik, hukuk ve iletişim",
        b: [
          "Şartlar değişecekse yürürlüğe girmesinden **en az 30 gün önce** hesabındaki adrese e-posta yollarız ve yeni metni bu sayfada gösteririz. O güne kadar şimdiki şartlar geçerlidir. Yeni şartları kabul etmiyorsan o tarihten önce hesabını silebilirsin. Anlamı değiştirmeyen yazım düzeltmeleri ile kanunun ya da yetkili bir makamın daha kısa sürede zorunlu kıldığı değişiklikler bunun dışındadır.",
          "Türkiye Cumhuriyeti hukuku uygulanır ve Türk mahkemeleri yetkilidir. Tüketici olarak kendi yerleşim yerindeki tüketici hakem heyetine ya da mahkemesine başvurma hakkın saklıdır.",
          "Şartlardan biri geçersiz olursa diğerleri geçerli kalır. Türkçe ve İngilizce metin arasında fark olursa Türkçe metin geçerlidir.",
          `İletişim: ${contact.tr}.`,
        ],
      },
    ],
  },
  en: {
    title: "Terms of use",
    intro: "The rules for using MIMO. You accept these terms when you open an account. If you don’t accept them, please don’t open one.",
    sections: [
      {
        id: "taraflar",
        t: "1. Who and what",
        b: [
          `MIMO is a free site for learning English words, made and run by ${OWNER.name}. In this text, “we” is the person who runs MIMO and “you” is the person who uses it.`,
          "The [privacy notice](/privacy) says how we use your data. The [community rules](/rules) say how to behave in the chat, and they are part of these terms.",
        ],
      },
      { id: "yas", t: "2. Age", b: ["You must be at least 15 to open an account and join the community. If you are under 18, use MIMO with the knowledge and permission of your parent or guardian."] },
      {
        id: "hesap",
        t: "3. Your account",
        b: [
          [
            "Give correct information and don’t pretend to be someone else.",
            "Keep your account and device safe. You are responsible for what is done from your account. Write to us if someone else uses it.",
            "If you are banned, don’t come back with a new account.",
            "You can delete your account at any time on the [Account](/account) page.",
          ],
        ],
      },
      {
        id: "yasak",
        t: "4. What you can’t do",
        b: [
          [
            "Use MIMO for something illegal or break other people’s rights.",
            "Try to enter the site, accounts or database without permission, get around security, or overload or break the site.",
            "Copy content in bulk with automatic tools, build a database from it or train AI with it without our written permission.",
            "Copy MIMO or a large part of it and publish or sell it under another name.",
            "Advertise without permission, or send spam or harmful links.",
            "Collect members’ details or share them outside MIMO.",
          ],
          "If you find a security problem, don’t use it or spread it. Tell us.",
        ],
      },
      {
        id: "bizim",
        t: "5. MIMO’s rights",
        b: [
          `The rights in MIMO’s name, logo, design, drawings, source code, Turkish meanings, example sentences, exercises and data structure belong to ${OWNER.name} or to the people who license them to us. They are protected as far as Turkish Law No. 5846 on Intellectual and Artistic Works and related laws allow. **All rights reserved.**`,
          "We give you a personal permission to use MIMO for your own, non-commercial learning. You can’t pass it on, and we can take it back. You may show MIMO in your class, or share a few words if you name the source.",
          "The source code can be seen online, but that isn’t permission to copy, change or publish it. Ask us in writing for that.",
          "If these rights are broken, we keep the right to ask for the content to be removed and for the damage to be paid.",
        ],
      },
      {
        id: "baskalari",
        t: "6. Other people’s rights",
        b: [
          [
            "The “Oxford 3000” is a word list by Oxford University Press. MIMO isn’t connected with Oxford University Press or approved by it.",
            "The name “Taboo” and other trademarks belong to their owners. We have no connection with them.",
            "Music, sounds and pronunciations are used under their own licences: [Licences](/licenses).",
            "YouTube plays the videos. They belong to their owners, and the [YouTube Terms of Service](https://www.youtube.com/t/terms) apply too.",
          ],
        ],
      },
      {
        id: "senin",
        t: "7. What you write",
        b: [
          "You keep the rights in what you write. You only let us store it, show it, format it and check it against the rules, so that MIMO can work. This permission is free and ends when the content is deleted, except for copies kept for reports or legal reasons.",
          "You are responsible for what you write. Share only what you have the right to share. We may use the ideas you send us to improve MIMO without paying you.",
          "What members write isn’t our opinion. We don’t check everything before it appears.",
        ],
      },
      {
        id: "bildirim",
        t: "8. Illegal content and copyright notices",
        b: [
          "If something on MIMO breaks your rights, use “Report” on the message or write to us. Please include:",
          [
            "where it is (channel, link or screenshot);",
            "which right is broken and how; for copyright, the name of the work and something that shows it is yours;",
            "your name and an address where we can reach you.",
          ],
          `Send it through ${contact.en}.`,
          "We look at notices as soon as we can. If the notice is right, or an authority decides so, we remove the content. The person whose content was removed can object in the same way. Don’t send false notices on purpose. For a YouTube video you also need to write to YouTube: we can only take it off the list in MIMO.",
        ],
      },
      { id: "yaptirim", t: "9. If someone breaks the rules", b: ["We may delete a message, mute you for a while, close a section or ban your account. In serious or repeated cases we may not warn you first. If you think we made a mistake, write to us and we look again."] },
      {
        id: "hizmet",
        t: "10. The service and its content",
        b: [
          [
            "MIMO is free and comes “as it is”. We can’t promise that it always works or has no mistakes.",
            "Some content is made with the help of AI and checked automatically. It can be wrong. Members’ corrections can be wrong too.",
            "We don’t promise an exam result or a language level. For something important, check other sources as well.",
            "We may change or stop features, or close MIMO. If we close it, we tell you before when we can.",
            "Without an account, your progress is only on your device. If you clear your browser data, it is lost.",
          ],
        ],
      },
      {
        id: "sorumluluk",
        t: "11. Responsibility",
        b: [
          "As far as the law allows, we aren’t responsible for what members write or do, linked sites and other companies’ services, breaks in service, lost data, or indirect damage from our slight negligence.",
          "This doesn’t limit our responsibility for intent or gross negligence, your rights about your personal data, or consumer rights that can’t be given up.",
          "If you harm us by breaking these terms or the law, we can ask you to pay for the damage in proportion to your fault.",
        ],
      },
      {
        id: "son",
        t: "12. Changes, law and contact",
        b: [
          "If the terms are going to change, we email the address in your account **at least 30 days before** and show the new text on this page. Until that day, the terms of today count. If you don’t accept the new ones, you can delete your account before then. This doesn’t cover small spelling fixes, or changes that the law or an authority makes us do sooner.",
          "The law of the Republic of Türkiye applies and Turkish courts are competent. As a consumer you can still go to the consumer arbitration committee or court where you live.",
          "If one of these terms isn’t valid, the others still are. If the Turkish and English texts differ, the Turkish text counts.",
          `Contact: ${contact.en}.`,
        ],
      },
    ],
  },
};
