# MIMO

Üniversite öğrencileri için kelime öğrenme sitesi. Her kelimenin her anlamı dört adımda öğretilir: tanı, hatırla, cümlede kullan, duyup yaz. Tekrarlar FSRS ile planlanır, cevaplar otomatik puanlanır. Kelimeler Oxford 3000 paketlerinden gelir (A1–B2). Giriş yapmadan çalışır; giriş yapınca ilerleme cihazlar arasında eşitlenir.

Eski sürüm (sosyal, gramer, fotoğraf, mobil uygulama) `legacy` dalında duruyor.

**Teknoloji:** Next.js 14, TypeScript, Tailwind, Supabase (Postgres, Auth, Edge Functions). Vercel yalnızca siteyi barındırır.

## Yerel çalıştırma

```bash
npm install
npm run dev
```

`.env.local` boşsa site gömülü örnek içerikle (Oxford 3000'den 16 kelime, birkaç DET sorusu) çalışır, giriş kapalı olur. Supabase'e bağlamak için `.env.example` dosyasındaki iki `NEXT_PUBLIC_` değişkenini doldur.

```bash
npm test          # motor, puanlama, paket dosyası ve içerik kontrolü testleri
npm run typecheck
npm run build
```

## Klasörler

| Yol | Ne var |
| --- | --- |
| `lib/engine` | FSRS planlama, günlükten yeniden oynatma, puanlama kuralları, oturum planı, soru üretimi |
| `lib/engine/grade.fixtures.json` | Puanlama kuralları için örnek cevaplar. Kural değişirse önce buraya ekle |
| `lib/store` | IndexedDB (misafir), Supabase çağrıları |
| `lib/content` | Veri tipleri ve Supabase yokken kullanılan örnek içerik |
| `app` | Sayfalar: Bugün, Çalış, Paketler, Pratik (DET), İlerleme, Ayarlar |
| `supabase/migrations` | Şema, RLS ve RPC'ler |
| `supabase/functions/generate` | Yapay zekâ ile içerik üreten tek yer (cron ile çalışır) |

## Supabase kurulumu

1. **Şema:** `supabase/migrations/20261211000000_vocab_core.sql` dosyasını SQL Editor'da çalıştır (ya da `supabase db push`). Eski tablolara dokunmaz; eski `det_exercises` okuma parçalarını `det_items` tablosuna kopyalar.
2. **Giriş:** Authentication → Providers → Google'ı aç. Redirect URL listesine `https://<site>/auth/callback` ekle.
3. **ArjenHub ile giriş (isteğe bağlı):** ArjenHub uygulamasında Websites bölümünden MIMO için bir **public / PKCE** OAuth istemcisi oluştur. İzin olarak `profile.name`, `profile.email` ve `profile.avatar` seç. Redirect URI listesine hem giriş sayfasını (`https://<site>/login`) hem geliştirici panelini (`https://<site>/dev/`) ekle; yerel deneme için `http://localhost:3000/login` ve `http://localhost:3000/dev/` adreslerini de ekle. MIMO ortam değişkenlerini ayarla:
   - `NEXT_PUBLIC_ARJENHUB_SSO_URL`: `https://mcurnwkwitmpgqzqwbih.supabase.co/functions/v1/sso` (ArjenHub projesinde kullanılan SSO adresi)
   - `NEXT_PUBLIC_ARJENHUB_CLIENT_ID`: ArjenHub'ın verdiği `ah_...` istemci kimliği
   - `SUPABASE_SECRET_KEY`: MIMO Supabase projesinin sunucu tarafı secret/service-role anahtarı. Yalnızca sunucuda tutulur; ArjenHub e-postasını doğrulayıp MIMO oturumunu açmak için gerekir. `ARJENHUB_SSO_URL` sunucu değişkeni isteğe bağlıdır; boşsa `NEXT_PUBLIC_ARJENHUB_SSO_URL` kullanılır.

   ArjenHub OAuth dönüş adresi `/login` sayfasıdır. MIMO, belirteci sunucuda ArjenHub `userinfo` üzerinden doğrular ve doğrulanmış e-posta için Supabase oturumu kurar. İstemci kimliği herkese açık olabilir; Supabase secret anahtarını hiçbir `NEXT_PUBLIC_` değişkenine koyma.
4. **Üretim fonksiyonu:**
   ```bash
   supabase functions deploy generate --no-verify-jwt
   supabase secrets set CRON_SECRET=<uzun-rastgele> GEMINI_API_KEY=<anahtar>
   ```
   İsteğe bağlı: `GEMINI_MODEL`, `GEN_BATCH`, `GEN_DAILY_CALLS`, `GEN_DAILY_DET_PASSAGES`, `GEN_DAILY_DET_SENTENCES`.
5. **cron-job.org:** 10 dakikada bir `GET` ya da `POST https://<proje>.supabase.co/functions/v1/generate`, başlık `Authorization: Bearer <CRON_SECRET>`. Fonksiyon hemen 202 döner ve işi arka planda sürdürür, bu yüzden cron-job.org'un 30 saniyelik zaman aşımı sorun olmaz.

### Üretim nasıl çalışır

- Kullanıcı istekleri yapay zekâ çağırmaz. Sözlükte olmayan kelime `request_word` ile kuyruğa (`gen_jobs`) yazılır (giriş yapmış kullanıcı başına günde 30).
- Her cron çağrısı en fazla `GEN_BATCH` iş alır, ikişer ikişer işler ve 100. saniyede yeni iş almayı bırakır. Günlük model çağrısı `GEN_DAILY_CALLS` ile sınırlı; 429 gelirse işler kuyruğa geri döner.
- Kelime girdisi açık sözlük anlamlarına (dictionaryapi.dev) dayanarak yazılır, ikinci bir çağrı her parçayı denetler. Yalnızca "ok" denen anlamlar, örnekler ve eşdizimler kalır. Bir anlam düşerse kelime `draft` olarak insan onayına kalır.
- Her gün bir okuma-tamamlama ve bir dinle-yaz seti üretilip `det_items` tablosuna yazılır. Pratik sayfası bu havuzdan okur.
- Okuma-tamamlama parçaları Oxford 3000'e bağlıdır: her gün 24 B1-B2 kelime seçilir, yarısı öğrencilerin son iki haftada çalıştığı kelimelerden. Her parçada en az 3 boşluk bu kelimelerden, boşlukların en az %70'i Oxford 3000'den olmalı. Hiçbir parça buna uymazsa yeni çağrı yapılmaz, en yakın olanlar alınır. Oxford listesi yoksa parçalar eskisi gibi yazılır.
- Yayındaki ya da elle yazılmış bir kelime asla yeniden üretilmez (öğrencilerin tekrar geçmişi anlam kimliklerine bağlı).
- Üç kullanıcı bildirimi alan girdi otomatik gizlenir.

### Resmî listeler

Resmî liste **Oxford 3000** (Oxford University Press, A1–B2). `supabase/migrations/20261215000000_oxford3000.sql` eski Academic Word List paketlerini (`awl-1` … `awl-10`) siler ve yerine 2977 kelimeyi 30 resmî paket olarak ekler: her düzey alfabetik sırayla yaklaşık 100 kelimelik bölümlere ayrılır (`ox3000-a1-1` … `ox3000-b2-6`, A1'de 9, A2'de 8, B1'de 7, B2'de 6 paket). Birden fazla düzeyde geçen kelime (farklı anlam ya da sözcük türü) en düşük düzeyinde durur. Her kelime üretim kuyruğuna da girer; önce A1, sonra A2, B1, B2. Paketler yalnızca sözlükte yayında olan kelimeleri gösterir: migration'dan sonra boş başlar, aşağıdaki hazır kayıtlar yüklenince dolar. Cihazlar resmî paketin yeni sürümünü açılışta indirir, sunucuda artık olmayan resmî paketleri de cihazdan kaldırır. Öğrencilerin tekrar geçmişi anlamlara bağlı olduğu için silinmez. İlk kelimeler hazır olana kadar yeni kullanıcılara gömülü örnek paket gösterilir.

Hız: her kelime 2 model çağrısı. `GEN_DAILY_CALLS=150` ile günde yaklaşık 75 kelime üretilir. Resmî liste kuyrukta kullanıcı isteklerinin önünde durur.

#### Hazır sözlük kayıtları

Oxford 3000'in 2977 kelimesinin Türkçe anlamları, İngilizce tanımları, örnek cümleleri ve çekimleri hazır yazıldı: `supabase/seed/oxford3000/entries/<paket>.jsonl`. Bunları yüklemek için migration'dan sonra `supabase/seed/oxford3000/sql/` içindeki dosyaları sırayla SQL Editor'da çalıştır (`oxford3000_a1_1.sql` … `oxford3000_b2_2.sql`). Her dosya tek bir `do` bloğu, birkaç paketin kelimelerini sözlüğe ekler, kelimenin kuyruk işini kapatır ve Oxford paketlerini yeniden kurar. Sözlükte zaten yayında, gizli ya da elle yazılmış kelimeler atlanır; bir dosyayı iki kez çalıştırmak zarar vermez. Kuyruk yalnızca eksik kalanları yazar.

Kayıtları değiştirdikten sonra kontrol et ve SQL dosyalarını yeniden üret:

```bash
node --experimental-strip-types scripts/oxford3000/check.mts supabase/seed/oxford3000/entries/*.jsonl
node --experimental-strip-types scripts/oxford3000/build-sql.mts
```

Dosya adı paketin kimliğiyle başlar (`ox3000-a1-1.jsonl`), her satır bir kelimedir ve kelime o paketin listesinde olmalıdır (`supabase/seed/oxford3000/lists.json`). Eksik kelimeler hata sayılmaz. Bir satırın biçimi:

```json
{"lemma":"bank","pos":"noun","ipa":"/bæŋk/","family":["banker","banking"],"forms":["bank","banks"],
 "senses":[{"tr":"banka","en":"an organization that keeps and lends money","collocations":["bank account"],"synonyms":[],
   "examples":[{"en":"I opened a bank account with my first salary.","tr":"İlk maaşımla bir banka hesabı açtım.","form":"bank"},
               {"en":"Most banks in the city close at five on weekdays.","tr":"Şehirdeki bankaların çoğu hafta içi beşte kapanır.","form":"banks"}]}]}
```

Kurallar: 1–3 anlam; her anlamda tam 2 örnek cümle (6–24 kelime), cümlede geçen biçim `forms` listesinde olmalı; `tr` en fazla 8, `en` en fazla 20 kelime; `pos` İngilizce sözcük türü (`noun`, `verb`, `adjective` …); `ipa` iki eğik çizgi arasında; `forms`, `family` ve `synonyms` küçük harfli tek kelime ya da ifade.

İnsan onayına kalan kelimeler (`status = 'draft'`) pakete girmez. Kontrol edip yayına almak için:

```sql
select l.lemma, s.position, s.tr, s.en from lexemes l join senses s on s.lexeme_id = l.id where l.status = 'draft';
update lexemes set status = 'live' where lemma = 'analyse';
select refresh_packs_for('analyse');
```

Başka bir liste eklemek için `packs` tablosuna `kind = 'official'` bir satır, `official_list_items` tablosuna kelimeleri ve `gen_jobs` tablosuna `word` işlerini ekle. Yayıncı listelerinden yalnızca kelimelerin kendisini al; tanım, örnek cümle ya da başka içerik kopyalama. Anlamlar ve örnekler MIMO'da yazılır, yayıncının sözlüğünden alınmaz.

## Topluluk (sohbet)

`app/announcements` sayfası: haber kanalları, sohbet kanalları, konu (thread), tepkiler, sabitler, arama ve sesli lofi odası. Yazma kuralları (süzgeç, hız, susturma, roller) veritabanındaki `chat_*` fonksiyonlarındadır.

- **Okunmamışlar:** her kanalın en son okunduğu an cihazda, hesaba göre tutulur (`lib/chatUnread.ts`). Başka cihaza taşınmaz.
- **Yazıyor göstergesi:** canlı kanaldan yalnızca hesap kimliği gider, metin gitmez, hiçbir şey kaydedilmez (`lib/chatTyping.ts`). Okuması bir role bağlı kanallarda kapalıdır.
- **Metin biçimleri:** `**kalın**`, `*eğik*`, `~~üstü çizili~~`, `` `kod` `` ve `||dokununca açılan||` (`richParts`, `lib/chat.ts`).
- **Kelimeye dokun:** mesajdaki İngilizce kelime sözlük kartını açar (`WordSheet.tsx`). Çekimli biçimler de bulunur (went → go). "Add to My words" kelimeyi hesaptaki `saved_words` listesine ve cihazdaki `my-words` paketine ekler; bu paket çalışma sırasında öne alınır.
- **Düzeltme:** `chat_correct` düzeltmeyi mesajın altındaki konuya yazar, `chat_thank` ile yazan kişi teşekkür eder. Düzeltilen mesaj silinince düzeltmesi de silinir.
- **Günün sorusu:** `/api/word-of-the-day`, günün kelimesinden sonra soruyu bot adına yazar: `#english-practice` herkese açıksa oraya, değilse `#general` kanalına. Topluluk ayarlarından kapatılabilir.
- **Anket:** `chat_poll` anketi mesaj olarak yazar (soru metinde, şıklar `embed` içinde), oylar `chat_poll_votes` tablosundadır. Oylar gizli değildir. Anket düzenlenemez, yazan kişi veya moderatör erken bitirebilir.
- **Emoji:** liste `lib/emoji.ts` dosyasındadır ve veritabanındaki `chat_reactions_emoji_check` ile aynı olmalıdır (test bunu denetler).
- **Kısayollar:** Ctrl+K kanal ve kişi arar, Alt+↑/↓ kanallar arasında gezer. `?c=kanal&m=mesaj&t=konu` bağlantısı mesajı açar.
- **Birlikte izleme:** `watch-together` kanalı videoyu sohbetin yanında açar (`Watch.tsx`, `WatchPlayer.tsx`, `lib/watchRoom.ts`). Videoyu YouTube'un kendi oynatıcısı gösterir; `watch_room` tablosu yalnızca hangi videonun nerede olduğunu tutar ve yer sunucu saatine göre hesaplanır. Öneriler `/api/watch` üzerinden gelir (başlık YouTube'dan alınır), moderatör onaylar. Kanal arşivlenirse oda kapanır.
  - YouTube kuralları: oynatıcının üstüne bir şey çizilmez, sayfa görünmezken video durur, "Watch together"a basılmadan YouTube'a bağlanılmaz, şartlar ve gizlilik bağlantıları (`/watch-privacy`) kaldırılmaz.

## Hukuki metinler

`/privacy` (KVKK aydınlatma), `/terms` ve `/rules` metinleri `lib/legal` klasöründedir; Türkçe metin geçerlidir. İşletenin adı ve iletişim adresi yalnızca `lib/legal/types.ts` içindeki `OWNER` alanından değişir.

- **Yeni veri toplayan ya da yeni bir hizmete veri yollayan her özellik önce bu metinlerin değişmesini gerektirir.**
- **Metin değiştirme:** Yürürlükteki metnin anlamını yerinde değiştirme. `lib/legal/changes.ts` içindeki `CHANGES` listesine yeni metni, `announced` ve `effective` günlerini ekle (arada en az 37 gün; test denetler). Günlük kontrol (`/api/cron/keepalive`) her üyeye Resend ile e-posta yollar, günde en çok 100. Kime ne zaman gittiği `legal_notices` tablosunda durur. Yeni metin gününde kendiliğinden geçer. 30 günden az kalmışken haber verilmemiş üye varsa `#system-logs` hata yazar: `effective` gününü ileri al.
- Gereken ayarlar (Vercel): `RESEND_API_KEY` ve `LEGAL_MAIL_FROM` (Resend'de doğrulanmış alan adından bir adres).

## Paketler

Sitede yalnızca Oxford 3000 paketleri var. Paketler ekranı düzeye göre (A1, A2, B1, B2) gruplanır; her paketin ilerlemesi cihazdaki tekrarlardan hesaplanır. Kullanıcı paketi oluşturma, kodla paket açma ve `.mimo` dosyası içe aktarma kaldırıldı; eski `/p/<kod>` bağlantıları paketler ekranına yönlenir. Daha önce cihaza eklenmiş başka paketler silinmez, ekranın altında "Cihazındaki diğer paketler" başlığıyla durur. Veritabanındaki kullanıcı paketlerine dokunulmadı.
