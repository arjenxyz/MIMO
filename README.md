# MIMO

Üniversite öğrencileri için kelime öğrenme sitesi. Her kelimenin her anlamı dört adımda öğretilir: tanı, hatırla, cümlede kullan, duyup yaz. Tekrarlar FSRS ile planlanır, cevaplar otomatik puanlanır. Giriş yapmadan çalışır; giriş yapınca ilerleme cihazlar arasında eşitlenir ve paket oluşturup paylaşılabilir.

Eski sürüm (sosyal, gramer, fotoğraf, mobil uygulama) `legacy` dalında duruyor.

**Teknoloji:** Next.js 14, TypeScript, Tailwind, Supabase (Postgres, Auth, Edge Functions). Vercel yalnızca siteyi barındırır.

## Yerel çalıştırma

```bash
npm install
npm run dev
```

`.env.local` boşsa site gömülü örnek içerikle (16 AWL kelimesi, birkaç DET sorusu) çalışır, giriş ve paylaşım kapalı olur. Supabase'e bağlamak için `.env.example` dosyasındaki iki `NEXT_PUBLIC_` değişkenini doldur.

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
| `lib/store` | IndexedDB (misafir), Supabase çağrıları, `.mimo` paket dosyası |
| `lib/content` | Veri tipleri ve Supabase yokken kullanılan örnek içerik |
| `app` | Sayfalar: Bugün, Çalış, Paketler, Pratik (DET), İlerleme, Ayarlar |
| `supabase/migrations` | Şema, RLS ve RPC'ler |
| `supabase/functions/generate` | Yapay zekâ ile içerik üreten tek yer (cron ile çalışır) |

## Supabase kurulumu

1. **Şema:** `supabase/migrations/20261211000000_vocab_core.sql` dosyasını SQL Editor'da çalıştır (ya da `supabase db push`). Eski tablolara dokunmaz; eski `det_exercises` okuma parçalarını `det_items` tablosuna kopyalar.
2. **Giriş:** Authentication → Providers → Google'ı aç. Redirect URL listesine `https://<site>/auth/callback` ekle.
3. **Üretim fonksiyonu:**
   ```bash
   supabase functions deploy generate --no-verify-jwt
   supabase secrets set CRON_SECRET=<uzun-rastgele> GEMINI_API_KEY=<anahtar>
   ```
   İsteğe bağlı: `GEMINI_MODEL`, `GEN_BATCH`, `GEN_DAILY_CALLS`, `GEN_DAILY_DET_PASSAGES`, `GEN_DAILY_DET_SENTENCES`.
4. **cron-job.org:** 10 dakikada bir `GET` ya da `POST https://<proje>.supabase.co/functions/v1/generate`, başlık `Authorization: Bearer <CRON_SECRET>`. Fonksiyon hemen 202 döner ve işi arka planda sürdürür, bu yüzden cron-job.org'un 30 saniyelik zaman aşımı sorun olmaz.

### Üretim nasıl çalışır

- Kullanıcı istekleri yapay zekâ çağırmaz. Sözlükte olmayan kelime `request_word` ile kuyruğa (`gen_jobs`) yazılır (giriş yapmış kullanıcı başına günde 30).
- Her cron çağrısı en fazla `GEN_BATCH` iş alır, ikişer ikişer işler ve 100. saniyede yeni iş almayı bırakır. Günlük model çağrısı `GEN_DAILY_CALLS` ile sınırlı; 429 gelirse işler kuyruğa geri döner.
- Kelime girdisi açık sözlük anlamlarına (dictionaryapi.dev) dayanarak yazılır, ikinci bir çağrı her parçayı denetler. Yalnızca "ok" denen anlamlar, örnekler ve eşdizimler kalır. Bir anlam düşerse kelime `draft` olarak insan onayına kalır.
- Her gün bir okuma-tamamlama ve bir dinle-yaz seti üretilip `det_items` tablosuna yazılır. Pratik sayfası bu havuzdan okur.
- Yayındaki ya da elle yazılmış bir kelime asla yeniden üretilmez (öğrencilerin tekrar geçmişi anlam kimliklerine bağlı).
- Üç kullanıcı bildirimi alan girdi otomatik gizlenir.

### Resmî listeler

`supabase/migrations/20261211010000_awl.sql` Academic Word List'i (Coxhead, 570 kelime) 10 resmî paket olarak ekler (`awl-1` … `awl-10`) ve her kelimeyi üretim kuyruğuna koyar; önce 1. alt liste üretilir. Paketler boş başlar ve kelimeler yayına girdikçe kendiliğinden dolar. Cihazlar resmî paketin yeni sürümünü açılışta indirir. İlk kelimeler hazır olana kadar yeni kullanıcılara gömülü örnek paket gösterilir.

Hız: her kelime 2 model çağrısı. `GEN_DAILY_CALLS=150` ile günde yaklaşık 75 kelime, yani bütün liste 8 gün civarında biter. Kotayı yükseltirsen daha hızlı biter.

İnsan onayına kalan kelimeler (`status = 'draft'`) pakete girmez. Kontrol edip yayına almak için:

```sql
select l.lemma, s.position, s.tr, s.en from lexemes l join senses s on s.lexeme_id = l.id where l.status = 'draft';
update lexemes set status = 'live' where lemma = 'analyse';
select refresh_packs_for('analyse');
```

Başka bir liste eklemek için `packs` tablosuna `kind = 'official'` bir satır, `official_list_items` tablosuna kelimeleri ve `gen_jobs` tablosuna `word` işlerini ekle. Yayıncı listelerini (ör. sınav kitaplarındaki listeler) kopyalama; AWL, NGSL/NAWL gibi açık listeler ve kendi derlediğiniz listeler sorunsuz.

## Paket dosyası (.mimo)

Zip içinde `manifest.json` ve `entries.json`. En fazla 2 MB, 2000 girdi, girdi başına 3 anlam. İçe aktarma tarayıcıda yapılır, yapay zekâ kullanmaz.
