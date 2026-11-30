# kuyumcu — «Ювелир с кувалдой» (RU) / kuyumcu-en (EN, ElevenLabs "Roaming Parks – Expressive Narrator")

Voice: RU = the user's six takes (`voice/parts/part1..6.mp3`, joined with 0.32 s gaps, words timed with Whisper -> `voice/words.json`);
EN = ElevenLabs eleven_v4 take, pauses capped by `tools/bosluk_kes.py` (sentence end .42 s), tempo x1.06.
Every cut is pinned to a word: `W('слово', n)`. In the English cut `kuyumcu-en/voice/anchors.json` maps each Russian anchor to the matching English word.

| # | Scene | Camera |
|---|---|---|
| 1 | jeweller smashes his own window, ring on the pavement | low close-up -> glass -> wide shards -> ring |
| 2 | flashback: empty street, sad jeweller, moths, BANKRUPT sign | wide push-in through the window |
| 3 | three passers-by in shock | medium |
| 4 | sheriff over the shoulder, jeweller sips coffee | medium, push-in |
| 5 | temple tap, thought cloud (crossed-out billboard + money bag) | close-up |
| 6 | dome on the ring, bolts, sledgehammer beside it | fly-around |
| 7 | the offer sign | extreme close-up |
| 8 | queue, hits on the dome, sparks | shaky, along the street |
| 9 | crowd with phones + LIVE news van | from above |
| 10 | strongman throws the hammer down | medium |
| 11 | armoured-glass cross-section, bullet bounces | cut-away |
| 12 | jeweller at the open door, customers, money sacks | pull-back |

Render: `node engine/render.mjs kuyumcu`, sound: `python engine/audio/mix.py stories/kuyumcu heist` (English: `kuyumcu-en`).
Style kit additions: `toon.js` got glasses, waistcoat, badge, sheriff hat, cap, phone/cup/bag/mic/camera props, red flush, `armW`.
