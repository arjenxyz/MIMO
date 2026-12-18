import { examplesFor, ipaForForm, patternOf, type VerbExample } from "./irregularTeaching";
import { VERB_LEVEL, poolFor, type VerbLevel } from "./irregularPool";

export type { VerbLevel } from "./irregularPool";

/** Modern English irregular verbs. Alternative forms are accepted where both are standard. */
const rows = `
abide|abode,abided|abode,abided|katlanmak; uymak
alight|alighted,alit|alighted,alit|inmek; konmak
backslide|backslid|backslidden,backslid|eski kötü alışkanlığa dönmek
befall|befell|befallen|başına gelmek
beget|begot|begotten|meydana getirmek
behold|beheld|beheld|görmek; seyretmek
beset|beset|beset|kuşatmak; başını derde sokmak
bespeak|bespoke|bespoken|göstermek; önceden ayırtmak
bid|bid,bade|bid,bidden|teklif vermek; buyurmak
chide|chided,chid|chided,chidden|azarlamak
clothe|clothed,clad|clothed,clad|giydirmek
crow|crowed,crew|crowed|ötmek; sevinçle bağırmak
forsake|forsook|forsaken|terk etmek
gainsay|gainsaid|gainsaid|karşı çıkmak; yalanlamak
gird|girded,girt|girded,girt|kuşatmak; çevrelemek
hew|hewed|hewn,hewed|yontmak; kesmek
partake|partook|partaken|paylaşmak; katılmak
rend|rent|rent|yırtmak; parçalamak
shoe|shod|shod|nal çakmak; ayakkabı giydirmek
smite|smote|smitten|şiddetle vurmak
strew|strewed|strewn,strewed|saçmak; etrafa yaymak
thrive|thrived,throve|thrived,thriven|gelişmek; başarılı olmak
typeset|typeset|typeset|dizgi yapmak
unbind|unbound|unbound|bağını çözmek
underlie|underlay|underlain|temelinde yatmak
upset|upset|upset|üzmek; devirmek
wed|wed,wedded|wed,wedded|evlenmek
withhold|withheld|withheld|alıkoymak; esirgemek
arise|arose|arisen|ortaya çıkmak
awake|awoke|awoken|uyanmak
be|was,were|been|olmak
bear|bore|borne,born|taşımak; doğurmak
beat|beat|beaten|vurmak; yenmek
become|became|become|olmak
begin|began|begun|başlamak
bend|bent|bent|bükmek
bet|bet,betted|bet,betted|bahse girmek
bind|bound|bound|bağlamak
bite|bit|bitten|ısırmak
bleed|bled|bled|kanamak
blow|blew|blown|esmek; üflemek
break|broke|broken|kırmak
breed|bred|bred|yetiştirmek; üremek
bring|brought|brought|getirmek
broadcast|broadcast,broadcasted|broadcast,broadcasted|yayın yapmak
build|built|built|inşa etmek
burn|burned,burnt|burned,burnt|yanmak; yakmak
burst|burst|burst|patlamak
buy|bought|bought|satın almak
cast|cast|cast|atmak; rol vermek
catch|caught|caught|yakalamak
choose|chose|chosen|seçmek
cling|clung|clung|sıkıca tutunmak
come|came|come|gelmek
cost|cost|cost|mal olmak
creep|crept|crept|sürünmek; sinsice ilerlemek
cut|cut|cut|kesmek
deal|dealt|dealt|ilgilenmek; dağıtmak
dig|dug|dug|kazmak
dive|dived,dove|dived|dalmak
do|did|done|yapmak
draw|drew|drawn|çizmek; çekmek
dream|dreamed,dreamt|dreamed,dreamt|rüya görmek
drink|drank|drunk|içmek
drive|drove|driven|sürmek
eat|ate|eaten| yemek
fall|fell|fallen|düşmek
feed|fed|fed|beslemek
feel|felt|felt|hissetmek
fight|fought|fought|savaşmak; kavga etmek
find|found|found|bulmak
fit|fit,fitted|fit,fitted|uymak
flee|fled|fled|kaçmak
fling|flung|flung|fırlatmak
fly|flew|flown|uçmak
forbid|forbade|forbidden|yasaklamak
forecast|forecast,forecasted|forecast,forecasted|tahmin etmek
foresee|foresaw|foreseen|önceden görmek
forget|forgot|forgotten|unutmak
forgive|forgave|forgiven|affetmek
freeze|froze|frozen|donmak; dondurmak
get|got|got,gotten|almak; elde etmek
give|gave|given|vermek
go|went|gone|gitmek
grind|ground|ground|öğütmek
grow|grew|grown|büyümek; yetiştirmek
hang|hung,hanged|hung,hanged|asmak; idam etmek
have|had|had|sahip olmak
hear|heard|heard|duymak
hide|hid|hidden|saklanmak; gizlemek
hit|hit|hit|vurmak
hold|held|held|tutmak
hurt|hurt|hurt|incitmek; acımak
keep|kept|kept|tutmak; saklamak
kneel|knelt,kneeled|knelt,kneeled|diz çökmek
know|knew|known|bilmek; tanımak
lay|laid|laid|koymak; sermek
lead|led|led|yol göstermek; yönetmek
lean|leaned,leant|leaned,leant|yaslanmak
leap|leaped,leapt|leaped,leapt|sıçramak
learn|learned,learnt|learned,learnt|öğrenmek
leave|left|left|ayrılmak; bırakmak
lend|lent|lent|ödünç vermek
let|let|let|izin vermek
lie|lay|lain|uzanmak
light|lit,lighted|lit,lighted|yakmak; aydınlatmak
lose|lost|lost|kaybetmek
make|made|made|yapmak; üretmek
mean|meant|meant|anlamına gelmek
meet|met|met|buluşmak; tanışmak
mislead|misled|misled|yanıltmak
mistake|mistook|mistaken|yanlış anlamak; sanmak
mow|mowed|mown,mowed|çim biçmek
overcome|overcame|overcome|üstesinden gelmek
overtake|overtook|overtaken|geçip gitmek
pay|paid|paid|ödemek
plead|pleaded,pled|pleaded,pled|yalvarmak; savunma yapmak
prove|proved|proved,proven|kanıtlamak
put|put|put|koymak
quit|quit,quitted|quit,quitted|bırakmak; işi bırakmak
read|read|read|okumak
rid|rid|rid|kurtulmak
ride|rode|ridden|binmek; sürmek
ring|rang|rung|çalmak; telefon etmek
rise|rose|risen|yükselmek; doğmak
run|ran|run|koşmak; işletmek
saw|sawed|sawn,sawed|testereyle kesmek
say|said|said|söylemek
see|saw|seen|görmek
seek|sought|sought|aramak
sell|sold|sold|satmak
send|sent|sent|göndermek
set|set|set|koymak; ayarlamak
sew|sewed|sewn,sewed|dikmek
shake|shook|shaken|sallamak
shave|shaved|shaved,shaven|tıraş olmak; tıraş etmek
shear|sheared|shorn,sheared|kırkmak
shed|shed|shed|dökmek
shine|shone,shined|shone,shined|parlamak
shoot|shot|shot|ateş etmek; çekim yapmak
show|showed|shown,showed|göstermek
shrink|shrank,shrunk|shrunk,shrunken|küçülmek
shut|shut|shut|kapatmak
sing|sang|sung|şarkı söylemek
sink|sank,sunk|sunk|batmak
sit|sat|sat|oturmak
slay|slew|slain|öldürmek
sleep|slept|slept|uyumak
slide|slid|slid|kaymak
sling|slung|slung|fırlatmak
slink|slunk|slunk|sessizce sıvışmak
slit|slit|slit|boydan boya kesmek
smell|smelled,smelt|smelled,smelt|koklamak; kokmak
sow|sowed|sown,sowed|tohum ekmek
speak|spoke|spoken|konuşmak
speed|sped,speeded|sped,speeded|hızlanmak
spell|spelled,spelt|spelled,spelt|hecelemek
spend|spent|spent|harcamak; vakit geçirmek
spill|spilled,spilt|spilled,spilt|dökmek
spin|spun|spun|döndürmek
spit|spat,spit|spat,spit|tükürmek
split|split|split|bölmek; ayrılmak
spoil|spoiled,spoilt|spoiled,spoilt|bozmak; şımartmak
spread|spread|spread|yaymak
spring|sprang,sprung|sprung|sıçramak; fırlamak
stand|stood|stood|ayakta durmak
steal|stole|stolen|çalmak
stick|stuck|stuck|yapışmak; batırmak
sting|stung|stung|sokmak
stink|stank,stunk|stunk|kötü kokmak
stride|strode|stridden|uzun adımlarla yürümek
strike|struck|struck,stricken|vurmak; grev yapmak
string|strung|strung|dizmek; ip geçirmek
strive|strove,strived|striven,strived|çabalamak
swear|swore|sworn|yemin etmek; küfretmek
sweep|swept|swept|süpürmek
swell|swelled|swollen,swelled|şişmek
swim|swam|swum|yüzmek
swing|swung|swung|sallanmak; sallamak
take|took|taken|almak; götürmek
teach|taught|taught|öğretmek
tear|tore|torn|yırtmak
tell|told|told|anlatmak; söylemek
think|thought|thought|düşünmek
throw|threw|thrown|atmak; fırlatmak
thrust|thrust|thrust|itmek; saplamak
tread|trod|trodden,trod|basmak; çiğnemek
undergo|underwent|undergone|geçirmek; maruz kalmak
understand|understood|understood|anlamak
undertake|undertook|undertaken|üstlenmek
undo|undid|undone|geri almak; çözmek
wake|woke,waked|woken,waked|uyanmak; uyandırmak
wear|wore|worn|giymek; takmak
weave|wove|woven|dokumak; örmek
weep|wept|wept|ağlamak
wet|wet,wetted|wet,wetted|ıslatmak
win|won|won|kazanmak
wind|wound|wound|kurmak; sarmak
withdraw|withdrew|withdrawn|geri çekmek; para çekmek
withstand|withstood|withstood|dayanmak
wring|wrung|wrung|burmak; sıkmak
write|wrote|written|yazmak
`.trim();

export type IrregularVerb = {
  base: string;
  past: string[];
  participle: string[];
  meaning: string;
  pattern: "AAA" | "ABB" | "ABA" | "ABC";
  ipa: { v1: string; v2: string[]; v3: string[] };
  /** CEFR level of the verb in the Oxford 3000 (A1–B2). */
  level: VerbLevel;
  /** One sentence per form, the first of each in the pool. */
  examples: VerbExample[];
  /** Every example sentence for this verb; screens and exercises pick from it at random. */
  pool: VerbExample[];
};

/** Only verbs from A1 to B2; the rest of the rows stay here for reference. */
export const IRREGULAR_VERBS: IrregularVerb[] = rows.split("\n").flatMap((row) => {
  const [base, past, participle, meaning] = row.split("|");
  const level = VERB_LEVEL[base];
  if (!level) return [];
  const pastForms = past.split(",");
  const participleForms = participle.split(",");
  const pool = poolFor(base, pastForms, participleForms);
  const fallback = examplesFor(base, pastForms[0], participleForms[0]);
  const examples = (["v1", "v2", "v3"] as const).map((form) => pool.find((item) => item.form === form) ?? fallback.find((item) => item.form === form)!);
  return [{
    base,
    past: pastForms,
    participle: participleForms,
    meaning: meaning.trim(),
    level,
    pattern: patternOf(base, pastForms[0], participleForms[0]),
    ipa: {
      v1: ipaForForm(base, "v1", base),
      v2: pastForms.map((form) => ipaForForm(base, "v2", form)),
      v3: participleForms.map((form) => ipaForForm(base, "v3", form)),
    },
    examples,
    pool: pool.length ? pool : fallback,
  }];
});
