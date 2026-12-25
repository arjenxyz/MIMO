-- JUSTO's word filter, made stronger: a much longer list (Turkish and English, with sexual words), and the tricks people use
-- to get around it: the same word twice (piçpiç), words glued together (amkpiç), split words (p i ç, s iktir, o.ç), hidden
-- letters (s*k), other letters (siqtir, 0rospu). "am" is rude alone and in Turkish, and fine in English (I am, am I, 10 am).

-- The text in small letters. Turkish letters stay; a capital I (it can be i or ı) becomes ɨ; other marks go.
create or replace function public.bot_letters(p text)
returns text language sql immutable set search_path = public as $$
  select translate(
    regexp_replace(
      regexp_replace(
        replace(replace(replace(replace(replace(
          lower(replace(replace(normalize(left(coalesce(p, ''), 8000), NFKD), U&'I\0307', 'i'), 'I', 'ɨ')),
          U&'c\0327', 'ç'), U&'s\0327', 'ş'), U&'g\0306', 'ğ'), U&'o\0308', 'ö'), U&'u\0308', 'ü'),
        U&'[\0300-\036F\00AD\200B-\200F\2060\FEFF]', '', 'g'),
      'https?://([^/[:space:]]+)[^[:space:]]*', '\1', 'g'),
    'асеорхуіктҫ', 'aceopxyiktç')
$$;

-- The lists, in plain small letters. whole: the word itself. start: the word begins so. inside: anywhere in a word. split: also when written in pieces.
create or replace function public.bot_word_list(p_kind text)
returns text[] language sql immutable set search_path = public as $$
  select regexp_split_to_array(btrim(case p_kind
  when 'whole' then '
    ahmak ahmaklar amck amcuk aminako aminakodugumun aminakodumun aminakoyayim aminakoydugum aminakoyim amk amkk amkm amnk amq anani ananin ananisikim ananiza ananizi
    ananizin andaval andavallar aptal aptallar aptallik aptalsin aq asufte avradin avradini avratini beyinsiz beyinsizler bok boka bokcu boklar boklu bokluk boktan boku
    bokum bokun bokuna bokunu dallama dallamalar dangalak dangalaklar dingilsin embesil embesiller esoglu esogluesek essoglu essogluesek gavat gavatlar geber geberik
    geberin gebersin gebertecegim gebertecem gebertirim gerzek gerzekler godos godoslar hodug hoduk hodukler ibne ipne itoglu itogluit lavuk lavuklar malsin malsiniz mk
    mnk mq nonos nonoslar orsp orspu pust pustlar pustluk pustsun pustu pustun salaga salagi salagin salak salaklar salaklik salaksin sicarim sicariz sicarlar sicarsin
    sicayim siciyor siciyorsun siciyorum sicma sicmak sicmis sicmissin sicti sictigim sictigimin sictik sictilar sictim sictin sictir sictirme sikdir sikko siko sjktir
    skecem skerim skeyim skiyim sktigim sktir sktirgit sktr syktir syktr yosma zikerim zikeyim zikicem ziktir
    amcigi amcik domal domaldi domalin domalip domalir domaliyor domalma domalmak domalsana domalt domalttim ensest ereksiyon eskort eskortlar eskortluk fuhsa fuhus
    genelev genelevde geneleve jigolo jigololar kerhane kerhaneci klitoris mastubasyon memeler memeleri memelerim memelerimi memelerin memelerinden memelerine memelerini
    orgazm sakso saksocu saksocular saksoya sekis seks seksi seksilik seksin seksler sekso sekssever sekste seksten sevisebilir sevisecegim sevisecegiz sevisecek sevisek
    seviselim sevisen seviserek sevisir sevisirim sevisiriz sevisirken sevisiyor sevisiyorlar sevisiyoruz sevisme sevismeden sevismek sevismeye sevismeyi sevissek
    sevissene sevisti sevistik sevistim sexi sexs tecavuz tecavuzcu tecavuzculer tecavuze tecavuzler tecavuzu vajina vajinal vajinasi
    apeshit arse arsehole arseholes arses ashole asholes assclown assface asshat asshats asshole assholes asslick asslicker asswipe asswipes ballsack bastard bastards
    batshit beaner beaners bellend beotch biatch biatches bich biches bollocks btch btches bullshit buttface butthead butthole buttholes bytch bytches chink chinks cock
    cocks cocksucker coon coons crackwhore cretin cuck cuckold cucks cunt cunts cunty darkie darkies dick dickface dickless dicks dickwad dipshit douche douchebag
    douchebags douches dumbass dumbasses fatass fck fcked fcker fckin fcking fckn fcks fuc fucc fuk fuker fukin fuking fuks fuq fuxk fuxking fvck fvcking gobshite gook
    gooks gtfo horseshit imbecile imbeciles jackass jackasses jigaboo kike kikes kunt kunts kys lardass mofo mofos moron moronic morons mothafucka mthrfckr nazi neonazi
    nutsack paki pakis phuck phuk prick pricks raghead ragheads retard retarded retards scumbag scumbags shat shiit shit shitbag shite shitface shithead shitheads
    shithole shitholes shitpost shits shitshow shittier shitting shitty shyt skank skanks skanky slut sluts slutt slutty sluty smartass spic spics stfu thot thots tosser
    tossers towelhead towelheads trannies tranny twat twats wank wanker wankers wanking wanks wetback wetbacks wtf zipperhead
    anal anus anuses bangbros bdsm blowjob blowjobs bondage boner boners boob boobie boobies boobjob boobs brazzers bukkake buttplug callgirl callgirls cameltoe camgirl
    camgirls chaturbate cialis clit clitoris clits cooch coochie creampie creampies cum cummed cumming cums cumshot cumshots cumslut cunnilingus deepthroat deepthroating
    dildo dildos dilf doggystyle dominatrix ejaculate ejaculated ejaculates ejaculating ejaculation erection erections escortgirl felching fellatio fetis fetish fetishes
    fetisler fleshlight footjob foursomes gangbang gangbanged gangbangs gigolo gigolos gilf handjob handjobs hentai hooker hookers hornier horniest horny incest
    incestuous jizz jizzed milf milfs molest molestation molested molester molesters molesting nipple nipples nsfw nudes onlyfans orgasm orgasmic orgasms orgies orgy
    paedo paedos pedo pedos penis penises penisi penisim poontang prostitute prostitutes prostitution punani pussies pussy pusy queef rape raped rapes raping rapist
    rapists redtube rimjob rimjobs sex sexcam sexchat sexo sexs sexted sexting sexvideo sexx sexy strapon stripper strippers striptease striptiz swinger swingers
    threesome threesomes tiddies titjob tits tittie titties titty upskirt upskirts vagina vaginal vaginas viagra vibrator vibrators vulva xhamster xnxx xvideo xvideos
    youporn
    arschloch blyad blyat cabron connard connasse cyka encule fotze gilipollas hurensohn kosomak kosomk maricon merde pendejo pendejos pizdec putain salope scheisse
    sharmouta sharmuta wichser
  '
  when 'start' then '
    amcig amcik aminako aminakoy aminoglu bitch bullshit cocksuck dalyar dalyarak dasag dasak dassak dickhead dicksuck dumbuk faggot fahise fuck gerizekal gotlek
    gotoglani gotos gotumden gotume gotumu gotunden gotune gotunu gotunuz gotveren hasikdir hasiktir hassiktir haysiyetsiz kahbe kahpe kaltag kaltak kancig kancik kehbe
    kevase mastirbas masturb masturbas mothafuck motherf muthaf namussuz namusuz nemfoman nigga nigger niggr nymphoman orosbu orospi orospo orospu orozpu orusbu oruspu
    paedophil pedofil pedophil pezeven pezeveng phuck pickurusu piclig piclik porn pornhub pr0n pzvnk qehbe serefsiz sillig sillik surtug surtuk tasag tasak tassak whore
    xvideos yarak yarrag yarrak yarrakk yarram yavsag yavsak
  '
  when 'inside' then '
    aminako bitch cocksuck dalyarak dalyarrak fuck gerizekal gotveren motherfuc nigga nigger orosbu orospu oruspu pezevenk pornhub sikerim sikeyim sikiyim siktirgit
    yarrak
  '
  else '
    amcik asshole bastard bitch bitches blowjob bullshit cunt fuck fucked fucker fuckin fucking gavat hasiktir hentai kahpe motherfucker nigga nigger orospu oruspu
    pezevenk pornhub porno pussy serefsiz shit sikerim sikeyim sikik sikiyim siktir siktirgit yarak yarrak
  ' end, E' \n'), '\s+')
$$;

-- "am" in a list of words: rude alone or in Turkish, fine in English and when people talk about grammar.
create or replace function public.bot_am_bad(t text[], p_turkish boolean)
returns boolean language plpgsql immutable set search_path = public as $$
declare
  i int;
  a text;
  b text;
  -- Talk about the word: "am, is, are", "am ne zaman kullanılır".
  v_talk boolean := exists (select 1 from unnest(t) w where w = any ('{is,are,be,was,were,been,verb,verbs,grammar,tobe,ne,neden,nerede,nereye,hangi,hangisi,fark,farki,ile,eki,ozne,oznesi}'::text[])
    or w ~ '^(kullan|gramer|fiil|cumle|kelime|ingilizce|yardimci|olumsuz|anlam|demek|yazil|yaziyo|yazma|yaziy|cevap|bosluk|dogru|yanlis|present|simple|tense|gelir|gelmeli|gelecek)');
begin
  if t <@ array['am', ''] then return 'am' = any (t); end if;
  for i in 1 .. cardinality(t) loop
    if t[i] <> 'am' then continue; end if;
    a := coalesce(t[i - 1], '');
    b := coalesce(t[i + 1], '');
    -- I am, am I, who am I, I also am.
    if a in ('i', 'l') or b in ('i', 'l', 'not', 'nt') then continue; end if;
    if a = any ('{taze,islak,killi,kilsiz,dar,sulu,azgin,karinin,kizin,hatunun,bacinin,yala,yalarim,got,meme,pembe,sik}'::text[])
       or b = any ('{got,gotu,meme,sik,yala,yalama,yalamak,yalarim,yalayan,yaliyorum,yalayici,yalatan,yalat,kili,killari,suyu,biti,bitleri,salak,salagi,feryadi,kokusu,kafali,koyim,koyayim,lan,deligi,resmi,foto,fotosu,fotolari,dudagi,sikis,gibi,istiyorum,var,yok}'::text[]) then return true; end if;
    if v_talk or a = any ('{also,really,still,always,never,just,only,truly,certainly,definitely,actually,usually,currently,now,already,often,sometimes,probably,who,what,where,why,how,when,and,or,than,as,yes,no}'::text[])
       or b ~ '^[a-z]{2,}(ing|ed)$'
       or b = any ('{a,an,the,at,in,on,from,to,so,very,too,really,just,also,still,always,never,here,there,happy,sad,sorry,glad,fine,good,great,ok,okay,ready,sure,new,old,young,bad,sick,ill,busy,free,late,early,hungry,thirsty,hot,cold,afraid,alone,back,home,english,turkish,kurdish,american,german,student,your,my,gonna,able,about,and,or,better,well,right,wrong,only,now,proud,lost,done}'::text[]) then continue; end if;
    if p_turkish then return true; end if;
  end loop;
  return false;
end $$;

create or replace function public.bot_words_bad(p text, p_blocked text[], p_allowed text[])
returns boolean language plpgsql immutable set search_path = public as $$
declare
  v text := public.bot_letters(p);
  v_plain text;
  v_run text := '';
  v_turkish boolean;
  t text[] := '{}';   -- the words, with their Turkish letters
  a text[] := '{}';   -- the same words in plain letters
  x text[];           -- everything to look up: the words, and what the tricks turn into
  w text;
  f text;
  i int;
  n int;
begin
  -- Times are not words: 10 am, 7am, a.m.
  v := regexp_replace(' ' || v || ' ', '[0-9] ?[ap]\.? ?m(\.(?![a-zçğıöşüɨ])|(?![a-zçğıöşüɨ.]))', ' ', 'g');
  v := regexp_replace(v, '(?<![a-zçğıöşüɨ.])[ap]\.m(\.(?![a-zçğıöşüɨ])|(?![a-zçğıöşüɨ.]))', ' ', 'g');
  -- English endings: it's, who're.
  v := regexp_replace(v, '[''’](s|t|m|d|re|ll|ve)(?![a-zçğıöşüɨ])', ' ', 'g');
  -- Normal phrases with a word from the list.
  v := regexp_replace(v, '(?<![a-zçğıöşüɨ])(s[iɨ]k s[iɨ]k|([çc]ok|daha|en|ne kadar|bu kadar|o kadar|pek) s[iɨ]k|moby d[iɨ]ck|cum laude|bok choy|boku no (hero|p[iɨ]co)|maine coon|gotu kola|booby traps?|(opposite|same|both|male|female) sex(es)?|sex education|dick van dyke|s[iɨ]kk[iɨ]m|göttingen[a-zçğıöşü]*|göteborg[a-zçğıöşü]*|götze|d[iɨ]ckins|n[iɨ]ggard(ly)?|mk ?[0-9]+|(age|birth|gender|name)[, ]+(and |or )?sex|the sex of the (baby|child|animal))(?![a-zçğıöşüɨ])', ' ', 'g');
  v_turkish := v ~ '[çğışöü]' ;

  -- Hidden letters: s*k, f**k, or*spu.
  for w in select m[1] from regexp_matches(v, '(?<![a-zçğıöşüɨ])([a-zçğıöşüɨ]+(?:[*#]+[a-zçğıöşüɨ]+)+)(?![a-zçğıöşüɨ])', 'g') m loop
    f := '^' || regexp_replace(translate(w, 'ɨıçğöşü#', 'iicgosu*'), '\*', '[a-z]', 'g') || '$';
    if exists (select 1 from unnest('{sik,siktir,sikik,sikerim,sikeyim,sikim,amk,amina,amcik,orospu,yarak,yarrak,pezevenk,ibne,serefsiz,gavat,kahpe,fuck,fucking,fucked,fucker,shit,bitch,bitches,cunt,dick,cock,pussy,asshole,bastard,whore,slut,nigger,nigga,porn,porno,sex,sexy,ass,tits,boobs}'::text[]) s
      where s ~ f and s <> all (p_allowed)) or translate(w, 'ɨı', 'ii') ~ '^(p[*#]+ç|p[*#]+çler|g[*#]+t|g[*#]+tün.*|o[*#]+ospu.*|s[*#]+kt[*#]*r)$' then return true; end if;
  end loop;

  -- Letters with signs between them: p.i.ç, o.ç, a.q, or-os-pu.
  x := array(select f2 from (select distinct regexp_replace(m[1], '[^a-zçğıöşüɨ0-9]+', '', 'g') f2
      from regexp_matches(v, '(?<![a-zçğıöşüɨ0-9])([a-zçğıöşüɨ0-9]+(?:[._*~^,/\\|:;+=-]+[a-zçğıöşüɨ0-9]+)+)(?![a-zçğıöşüɨ0-9])', 'g') m) s
    where char_length(f2) between 2 and 14 and f2 !~ '^([0-9]+|p[eə]nis|anal|sexy?|mk|mq|cum|tits|ass)$'
      and (f2 <> 'aq' or v ~ 'a[._-]q')
      and translate(f2, 'ɨıçğöşü', 'iicgosu') <> all (p_allowed));
  if v ~ '(?<![a-zçğıöşüɨ0-9])s[._-]e[._-]x(?![a-zçğıöşüɨ0-9])' then return true; end if;

  -- s2k, s2m, 31 çek
  if v ~ '(?<![0-9:.,])(31|otuz ?b[iɨ]r) ?([çc]ek(?!(oslovak|irdek|im|ili[şs]|ici))|e [çc]ek)' or v ~ '(?<![a-zçğıöşüɨ0-9])s2(k|m|ş|sş|tir|er[iɨ]m)(?![a-zçğıöşüɨ0-9])' then return true; end if;
  if v ~ '(?<![a-zçğıöşüɨ])am[''’]?[ıiɨ]?na? (ko[ydk]|sok|s[iɨ]k)' and v !~ '(?<![a-zçğıöşüɨ])(am[iɨ]|am[iɨ]n|ama) (ko|so)' or v ~ '(?<![a-zçğıöşüɨ])am[''’]a (ko[yd]|sok)' then return true; end if;
  -- Numbers alone, and codes like A55, are not words. The other numbers can stand for letters.
  v := regexp_replace(v, '(?<![a-zçğıöşüɨ0-9])([0-9]+|[0-9]+[a-zğıöşüɨ][0-9]*|[a-zçğıöşüɨ][0-9]+)(?![a-zçğıöşüɨ0-9])', ' ', 'g');
  v := regexp_replace(v, '[!|+]+(?![a-zçğıöşüɨ0-9])|(?<![a-zçğıöşüɨ0-9])[!|+]+', ' ', 'g');
  v := translate(v, '0134578@$!|+', 'oieastbasiit');

  -- The words in order. A word the developer allows is a gap.
  foreach w in array regexp_split_to_array(v, '[^a-zçğıöşüɨ]+') loop
    if w = '' then continue; end if;
    f := translate(w, 'ɨıçğöşü', 'iicgosu');
    if f = any (p_allowed) then w := ''; f := ''; end if;
    t := t || w;
    a := a || f;
  end loop;
  if cardinality(t) = 0 then return false; end if;
  v_plain := ' ' || array_to_string(a, ' ') || ' ';

  -- The developer's own words, also with a space in them.
  foreach w in array p_blocked loop
    if position(' ' in w) > 0 and position(' ' || rtrim(w, '*') || case when right(w, 1) = '*' then '' else ' ' end in v_plain) > 0 then return true; end if;
  end loop;

  -- Phrases.
  if v_plain ~ (' (amina ?(ko[yid]|k |q |s[io]k)|ha siktir|mal (misin|misiniz|herif|oglu mal)|geri zekal|or?ospu cocu|oc cocu|pic (kuru|herif|misin|oglu)|it (oglu it|soyu)|itin oglu|kopek (oglu|soyu)|e(s|ss)(ek|oglu) ?(oglu|esek)|anani (avrad|sat)|anasini (sat|avrad|s[io]k)|veledi zina'
      || '|escort (bayan|kiz|istanbul|ankara|izmir|hizmet)|bayan (escort|arkadas ariyorum)|meme (uc|goster|foto|resm)|memeni |memelerini |ciplak (foto|resim|resm|video|poz)|got deli|xxx (video|film|porn|site|izle)|oral (seks|sex)'
      || '|kendini (oldur(?!me)|as )|intihar (et |etsene|etmeli)|kill (yourself|urself|ur self)|hang yourself|go (kill|hang) your|(you|youre an?|you are an?|ur an?|such an?|stupid|fucking) (idiot|moron)s? |suck (my|his|this) (d|c|b|n|t|a)[a-z]*|(blow|hand|rim) job|deep throat|jerk(ing)? off|jack(ing)? off|piss off|send (me )?nudes|nude (pic|photo|foto|video)|butt plug|heil hitler|son of a (b|w)[a-z]*ch?)') then return true; end if;

  -- One letter at a time (p i ç), and a word in two or three pieces (s iktir, or os pu).
  for i in 1 .. cardinality(t) + 1 loop
    if char_length(coalesce(t[i], '')) = 1 then v_run := v_run || t[i];
    elsif v_run <> '' then
      f := translate(v_run, 'ɨı', 'ii');
      if v_run ~ '^(o+ç+|f+u+)$' or f ~ '(piç|göt)' or (char_length(f) > 2 and translate(f, 'çğöşü', 'cgosu') ~ '(amk|amina|sikt|sikey|siker|orospu|yarr?ak|fuck|shit|bitch|cunt|porno|pussy|pezevenk|ibne|nigg)')
         or (v_run ~ '^a[mɨ]*m$' and cardinality(t) = 2 and v !~ '\.') then return true; end if;
      if char_length(v_run) > 2 then x := x || v_run; end if;
      v_run := '';
    end if;
    if coalesce(t[i], '') <> '' and coalesce(t[i + 1], '') <> '' then
      for n in 1 .. 2 loop
        exit when n = 2 and coalesce(t[i + 2], '') = '';
        w := t[i] || t[i + 1] || case when n = 2 then t[i + 2] else '' end;
        exit when char_length(w) > 14;
        if (translate(w, 'ɨıçğöşü', 'iicgosu') = any (public.bot_word_list('split')) and a[i] <> 'sh')
           or translate(w, 'ɨ', 'i') ~ '^(p[iı]ç|göt|am[iı]na|am[iı]n[iı]|amc[iı]k)$' and w ~ '[çöı]' then return true; end if;
      end loop;
    end if;
  end loop;

  -- The same thing again and again (piçpiç), and rude words glued to others (götsurat, amkpiç).
  foreach w in array t loop
    n := char_length(w);
    if n > 1 then x := x || w; end if;
    if n < 4 then continue; end if;
    for i in 2 .. n / 2 loop
      if n % i = 0 and repeat(left(w, i), n / i) = w then x := x || left(w, i); exit; end if;
    end loop;
    f := regexp_replace(translate(w, 'ɨ', 'i'), '(.)\1{2,}', '\1', 'g');
    if f = 'picpic' or f ~ '^((lan|ulan|mal|salak|aptal|git|ol|sen|siz|herif|surat|kafal?i?|cocu[gğ]?k?u?|evlad?i?|oğlu|oglu|you|face|head|hole|bag)*(amk|amq|aq|piç|göt|oç|sik|sikik|siktir|orospu|yarr?ak|amc[iı]k|ibne|puşt|gavat|pezevenk|kahpe|serefsiz|şerefsiz|fuck|shit|bitch|cunt|dick|pussy))+(ler|lar|in|i|im|sin|lan|ulan|mal|salak|aptal|git|ol|sen|siz|herif|surat|kafal?i?|cocu[gğ]?k?u?|evlad?i?|oğlu|oglu|you|face|head|hole|bag|s)*$'
       and f !~ '^(sik|dick|cunt)s?$' and f !~ '^(aq|oç|sik|dick)(i|im|in|s)$' then return true; end if;
  end loop;

  if exists (
    with c as (select distinct u from unnest(x) u where char_length(u) > 1),
    d as (select u, translate(u, 'ɨ', 'i') tr, translate(u, 'ɨıçğöşü', 'iicgosu') tok, translate(u, 'ɨçğöşü', 'ıcgosu') raw from c),
    g as (select d.*, regexp_replace(tok, '(.)\1+', '\1', 'g') one, regexp_replace(tok, '(.)\1{2,}', '\1\1', 'g') two, regexp_replace(tok, '(.)\1{2,}', '\1', 'g') three,
      regexp_replace(tr, '(.)\1+', '\1', 'g') tr1, regexp_replace(replace(raw, 'q', 'k'), '(.)\1+', '\1', 'g') raw1, regexp_replace(replace(tok, 'q', 'k'), '(.)\1+', '\1', 'g') onek from d),
    k as (select distinct s from g, unnest(array[tok, two, case when three !~ '^(bok|god|sic)$' then three end, case when one not in ('bok', 'fuc', 'bobs', 'cum', 'mk', 'seks', 'raped', 'raping', 'boner', 'shite', 'anus', 'anani', 'ananin') then one end, case when tok like '%q%' then replace(tok, 'q', 'k') end, case when tok like '%q%' then replace(one, 'q', 'k') end]) s where s is not null)
    select 1 from k join unnest(public.bot_word_list('whole')) l on l = k.s
    union all select 1 from k join unnest(p_blocked) l on l = k.s or (right(l, 1) = '*' and starts_with(k.s, rtrim(l, '*')))
    union all select 1 from k, unnest(public.bot_word_list('start')) l where starts_with(k.s, l)
    union all select 1 from k, unnest(public.bot_word_list('inside')) l where position(l in k.s) > 0 and k.s !~ '^snigg?er'
    union all select 1 from g where
      -- These need their Turkish letters: "pic", "got" and "oc" are fine.
      tr1 ~ '^p[iı]ç' or (tr1 ~ '^göt' and tr1 !~ '^götü?r') or tr1 ~ '^oç(u|un|lar.*|luk|sun.*|um|uz)?$' or tr1 ~ '^çük(ü.*|ler.*|e|süz)?$' or tr1 ~ '^döl(ü|ünü|üm|ümü|lerimi?|lerini)?$'
      or tr1 ~ '^s[iı]ç(t[iı]|ay|ar(d|s|l|[iı]m|$)|[iı]yo|m[aı]|[iı]p|[iı]n|[iı]c)' or tr1 ~ '^(yarağ|amcığ|şıll[iı]|dölle(rim|yeyim))'
      -- amı, amın, amına: with ı. "Amina" and "amin" are fine.
      or u ~ '^amı(n|na|nda|ndan|nı|nız|nıza|nızı|m|ma|mı|nakoy.*|nako[dyi].*|nak|naq|nas[iıo]k.*|noğlu)?$' or tr1 ~ '^am(ları|lar)$'
      or tok ~ '^(as{2,}|n+i+g{2,}(a+|e+r+)[a-z]?s?|fag{1,}(ot)?s?)$' and tok not in ('fagot', 'fagots')
      -- "sık", "sıkıldım" and "şık" are normal words; the rude ones have a dotted i. "sıktir" and "sıkerim" are not words.
      or raw1 ~ '^sık(tir|er[ıi]|ey|ti[mn]|ec|ic[ae])' or (u ~ '^sık+t[ıi]r$' and v_plain ~ ' siktir (git|lan|ol|la|ordan|burdan) ')
      or raw1 !~ 's+ı+k' and (onek ~ '^sik(im.*|in[ei].*|ik.*|is|isme.*|tir.*|tig.*|tim|er.*|ey.*|iy.*|ec.*|ic[ae].*|sok.*|ler|le(mi.*|me.*|r[iı]m.*|di.*|yen.*)|se[mnk]?|sin(ler)?|me.*)?$' and onek !~ '^sikint'
        or u ~ '^si+k+[a-zçğıöşü]*[şçğöüı]' and u !~ '^si+k+(ç|ı|la|lo|lü|a)')
  ) then return true; end if;

  return 'am' = any (a) and public.bot_am_bad(a, v_turkish or v_plain ~ ' (bir|bi|ve|bu|su|o|ben|sen|senin|benim|onun|biz|siz|de|da|mi|cok|guzel|iyi|kotu|lan|kiz|kari|kadin|hatun|bana|sana|gel|git|ver|ister|seni|beni|abi|kanka|buyuk|kocaman|sicak|haha.*|icin|gore|kadar) ');
end $$;

-- "am / is / are" as the answers of a poll are a question about English.
do $$
declare v text := pg_get_functiondef('public.chat_poll(text,text,text[],boolean,integer)'::regprocedure);
  v_old text := 'from unnest(v_opts) o where public.chat_text_bad(o))';
begin
  if position(v_old in v) = 0 then raise exception 'chat_poll is not as expected'; end if;
  execute replace(v, v_old, 'from unnest(v_opts) o where public.chat_text_bad(o)
    and not (lower(o) = ''am'' and exists (select 1 from unnest(v_opts) k where lower(k) in (''is'', ''are'', ''be'', ''was'', ''were'', ''do'', ''have''))))');
end $$;

revoke all on function public.bot_letters(text), public.bot_word_list(text), public.bot_am_bad(text[], boolean), public.bot_words_bad(text, text[], text[]) from public, anon, authenticated;
