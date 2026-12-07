# Meridiani

Učna igra iz geografije in zgodovine za 7., 8. in 9. razred osnovne šole. Učenec dobi nalogo, na primer »Glavno mesto Španije«, klikne na zemljevid sveta in takoj vidi pravilni odgovor, oddaljenost od njega, točke in zanimivost iz učne snovi.

Trenutno je v repozitoriju mock spletne strani v mapi [`mock`](mock), ki prikazuje potek igre in videz na treh vzorčnih nalogah. Podrobnosti so v [mock/README.md](mock/README.md).

## Zagon po kloniranju

Potrebuješ [Node.js](https://nodejs.org) 20.9 ali novejši.

```bash
cd mock
npm install
npm run dev
```

```bash
cd frontend
npm run build
npm run ui
```

.env.local
```bash
NEXT_PUBLIC_API_URL=http://localhost:8080/api
```

Vprašanja, odgovori in drugi dinamični podatki pridejo iz API-ja, zato mora teči backend (navodila so v [backend/README.md](../backend/README.md)). Aplikacija uporablja vdelan zemljevid sveta iz `ui/api/world.geo.json`; endpoint `/geojson` ni potreben. Aplikacija ne uporablja nadomestnih mock podatkov, ko backend ni dosegljiv.

Nato odpri [http://localhost:3000](http://localhost:3000).

Če si repozitorij samo posodobil (`git pull`), zaženi `npm install` v mapi `mock` še enkrat, ker so lahko vmes prišle nove odvisnosti.