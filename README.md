# balimba-leest
## Anker 5: rondes van 12

Een editie met `"vorm": "rondes"` in `data/edities.json` werkt anders dan anker 3 en 4: in één ronde
doet ze elk blad één keer, en pas als alle bladen een sticker hebben begint de volgende ronde.
Een blad is verdeeld in stukjes van tien woorden. De kaart is een circuit, met een liggende en een
staande versie in `data/anker5/tocht.json`.

- `index.html?anker=5` opent anker 5. Zonder `?anker=` opent het anker dat daar het laatst gekozen is.
- `index.html?anker=5&proef` is om uit te proberen: niets telt mee.
- `opname.html?anker=5` is de opnamepagina voor de woorden van anker 5.

### Score op meer apparaten

`js/samen.js` houdt de voortgang van anker 5 gelijk via een aparte **privé**-opslagplaats op GitHub.
De ouder koppelt een apparaat in `ouders.html?anker=5`. De sleutel staat alleen op die apparaten en hoort
nooit in deze openbare code. Voortgang kan alleen groeien, dus samenvoegen gooit nooit iets weg.
Zonder verbinding speelt het spel gewoon door en werkt het later bij.

`js/qrcode.js` is qrcode-generator 2.0.4 van Kazuhiko Arase (MIT).

### Feestjes onderweg

Na 4 bladen volgt een pitstop, na 8 een vliegende auto en na 12 de finish met een beker (brons, zilver,
goud, diamant voor ronde 1 tot en met 4). De tekeningen en bewegingen staan in `js/feestjes.js`.
Bekijken zonder dat het meetelt: `index.html?anker=5&proef&toon=pitstop` (of `vliegauto`, `finish`).
