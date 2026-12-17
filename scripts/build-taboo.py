"""Build the Taboo deck from the dictionary export.

Input: a JSON export of the Oxford 3000 entries (lemma, pos, cefr, pack_id,
senses with definition, synonyms and collocations).
Output: lib/content/taboo.json, one card per describable word with five
forbidden words taken from the first meaning: its synonyms, the other words
of its collocations and the key words of its definition. Hand fixes in
lib/content/taboo-overrides.json win over the generated list.
"""
import json, re, sys

src, out, overrides_path = sys.argv[1], sys.argv[2], sys.argv[3]
data = json.load(open(src))
overrides = json.load(open(overrides_path))

KEEP_POS = {"noun", "verb", "adjective"}
STOP = set("""
a an the and or but if of to in on at by for from with without into onto over under about above below up down out off
as than then so such too very much many more most less least few little lot lots some any each every all both either neither
no not nor only just also even still yet again ever never always often usually sometimes perhaps maybe really quite rather
is are was were be been being am do does did done doing have has had having can could will would shall should may might must
i you he she it we they me him her us them my your his its our their mine yours this that these those there here what which
who whom whose when where why how whether while because since until unless although though after before during through
something someone somebody anything anyone anybody everything everyone nothing nobody thing things one ones way ways kind
type sort part kinds types used use using uses usual especially particular particularly certain often make makes made making
get gets got getting give gives gave given go goes went gone going come comes came take takes took taken put puts say says
said other another same different own like such etc e g ie per who's that's it's someone's something's person's
especially usually generally mainly mostly simply really especially often way able
having become becomes became seem seems seemed feel feels felt state quality fact act action process amount number
group set level form forms piece situation condition area place time times period
""".split())
# Words that are fine clues but too weak to be worth a forbidden slot.
WEAK = set("""good bad big small new old large great long short high low able sure special else exactly
between last next around based shown due connected finished wanted hoped raised developing weighing knowing facts
fairly highly closely carefully randomly almost likely possible normal general main whole real right wrong full
usual similar common important serious certain clear simple easy hard fine nice
two three together first second parts happen happens happening happened well purpose example examples keep keeps
show shows showing find finds true order position fixed longer including needs helps result better key sense object
objects involving involves involved related relating usually amounts quantity
themselves himself herself yourself itself fills describe describes""".split())
# Treat these pairs as one clue, so a card doesn't spend two slots on them.
SAME = [{"person", "people", "someone"}]

def words(text):
    return re.findall(r"[a-z][a-z'-]*[a-z]|[a-z]", text.lower())

def stem(w):
    for suf in ("ing", "ed", "es", "s", "er", "ly", "ness", "ment", "ion", "al", "y"):
        if len(w) > len(suf) + 3 and w.endswith(suf):
            return w[: -len(suf)]
    return w

def related(a, b):
    """True when a and b look like forms of one word (play / player)."""
    if a == b:
        return True
    sa, sb = stem(a), stem(b)
    if sa == sb:
        return True
    n = min(len(a), len(b))
    if n >= 4 and (a.startswith(b[:max(4, n - 1)]) or b.startswith(a[:max(4, n - 1)])):
        return True
    return False

LEMMAS = {e["lemma"].strip().lower() for e in data}

def known(w):
    """A word a learner of the Oxford 3000 is likely to know, or a simple form of one."""
    if w in LEMMAS:
        return True
    for suf, rep in (("ies", "y"), ("es", ""), ("s", ""), ("ied", "y"), ("ed", ""), ("ed", "e"), ("d", ""), ("ing", ""), ("ing", "e"), ("er", ""), ("est", "")):
        if w.endswith(suf) and w[: -len(suf)] + rep in LEMMAS:
            return True
    return False

cards = []
seen = set()
for e in data:
    lemma = e["lemma"].strip().lower()
    if e["pos"] not in KEEP_POS or lemma in seen or " " in lemma or len(lemma) < 3:
        continue
    if not e.get("senses"):
        continue
    if lemma in overrides.get("skip", []):
        continue
    seen.add(lemma)
    s = e["senses"][0]
    banned = {lemma, *[f.lower() for f in (e.get("family") or [])]}
    picks = []

    def add(w, from_definition=False):
        w = w.strip().lower()
        if not w or " " in w or len(w) < 3 or w in STOP or w in WEAK or not known(w):
            return
        if from_definition and (w.endswith("ly") or (w.endswith("ed") and w not in LEMMAS)):
            return
        if any(related(w, b) for b in banned):
            return
        if any(related(w, p) for p in picks):
            return
        if any(w in group and any(p in group for p in picks) for group in SAME):
            return
        picks.append(w)

    for syn in s.get("syn") or []:
        add(syn)
    col_words = []
    for col in s.get("col") or []:
        for w in words(col):
            col_words.append(w)
    defn = [w for w in words(s.get("en") or "")]
    # Definition words first come in only after one synonym and one collocation word,
    # so the card mixes the three kinds of clue.
    for w in col_words[:2]:
        add(w)
    for w in defn:
        add(w, from_definition=True)
    for w in col_words[2:]:
        add(w)
    # Second meaning's synonyms as a last resort.
    for s2 in e["senses"][1:2]:
        for syn in s2.get("syn") or []:
            add(syn)

    fixed = overrides.get("cards", {}).get(lemma)
    taboo = fixed if fixed else picks[:5]
    if len(taboo) < 4:
        continue
    cards.append({"w": lemma, "l": e["cefr"] or "", "p": e["pack_id"], "t": taboo})

json.dump(cards, open(out, "w"), ensure_ascii=False, separators=(",", ":"))
print(len(cards), "cards")
