# Sounds and music

Every file in `public/sounds/` comes from the sources below. Only the detective case files at the
end were made by us; nothing is taken from Kahoot or made to sound like it. Each file was only shortened
in size (MP3), evened out in loudness and given a short fade in and out.

## Music: Tanner Helland, CC BY 4.0

Licence: Creative Commons Attribution 4.0 (https://creativecommons.org/licenses/by/4.0/).
Commercial use is allowed; the only condition is credit. The credit (artist,
song names, licence link, source link and the changes we made) is on the Licences page
(`app/licenses/page.tsx`, /licenses), linked from Settings and About.

Source: https://github.com/tannerhelland/free-music (licence in its LICENSE.md),
artist page https://tannerhelland.com/music.html

| File | Original song | Used for |
| --- | --- | --- |
| music-lobby.mp3 | Fate | waiting for players |
| music-question.mp3 | Wild Waters | while a question is open |
| music-podium.mp3 | Daybreak | winners |

## Sound effects: Kenney, CC0

Licence: Creative Commons Zero (public domain, https://creativecommons.org/publicdomain/zero/1.0/).
Free for personal, educational and commercial use; credit not needed (we give it anyway).

Source: Kenney "Interface Sounds" pack, https://kenney.nl/assets/interface-sounds,
taken from the copy at https://github.com/Calinou/kenney-interface-sounds
(which keeps Kenney's original licence file).

| File | Original file | Used for |
| --- | --- | --- |
| tick.mp3 | tick_004.ogg | last seconds of a question, "get ready" count |
| time-up.mp3 | bong_001.ogg | time is up, the answer shows |
| question.mp3 | maximize_006.ogg | a new question opens |
| join.mp3 | pluck_002.ogg | a player joins |
| board.mp3 | glass_002.ogg | the leaderboard shows |
| tap.mp3 | select_002.ogg | a player taps an answer |
| correct.mp3 | confirmation_002.ogg | right answer (phone) |
| wrong.mp3 | error_006.ogg | wrong answer or too late (phone) |

## Lofi room: Open Lo-Fi, CC0

The lofi-lounge voice channel plays the lofi station of CC0 Radio
(https://cc0.tymh.app/stream/lofi, now playing from /stream/lofi/info). Its own guide
(https://cc0.tymh.app/llms.txt) says: free, no API key, open to every site, CC0, no
attribution needed; apps should not wait on it, should fall back once to music they ship,
and should hide "now playing" when it can't be read. `lib/voice/lofi.ts` does all three.

All its lofi tracks come from Open Lo-Fi (https://github.com/btahir/open-lofi, CC0 1.0).
Its maker says the tracks were made with Suno v5 on a paid plan and given to the public domain.

Fallback files in `public/sounds/lofi/`, taken unchanged from the 96 kbps copy at
https://github.com/MdShahnawazSheikh/thaxas-lofi (CC0, same files as Open Lo-Fi, re-encoded):

| File | Track |
| --- | --- |
| dust-on-the-morning-keys.mp3 | Dust on the Morning Keys |
| window-seat-daydream.mp3 | Window Seat Daydream |
| soft-gold-sky.mp3 | Soft Gold Sky |
| stacks-of-quiet-books.mp3 | Stacks of Quiet Books |

## Detective case: made for MIMO

Made from scratch by `scripts/sounds/case_music.py`, which builds every note from sine waves and
filtered noise (no samples, no recordings). They belong to MIMO; there is nothing to credit.

| File | Used for |
| --- | --- |
| music-case-story.mp3 | the story, the clues and the answers (slow noir jazz, loops) |
| music-case-think.mp3 | while the class answers (ticking suspense, loops) |
| music-case-solved.mp3 | the case is solved (plays once) |
| stamp.mp3 | a stamp lands on a clue or a photo |
| type.mp3 | the typewriter in the case story |
