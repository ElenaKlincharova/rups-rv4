# E2E testi (Playwright)

Testi v brskalniku preizkusijo glavne poti skozi aplikacijo: registracijo in prijavo,
igro na zemljevidu z lestvico ter dnevni izziv z dnevno lestvico.

## Zagon

1. Zaženi aplikacijo v korenu repozitorija: `docker compose up --build -d`
2. V mapi `e2e`:

```bash
npm install
npx playwright install chromium   # samo prvič
npm test
```

Poročilo z zaslonskimi slikami napak odpre `npm run report`.

## Nastavitve

| Spremenljivka | Privzeto | Pomen |
|---|---|---|
| `E2E_BASE_URL` | `http://localhost:3000` | naslov frontenda |
| `E2E_API_URL` | `http://localhost:8080/api` | naslov API-ja (registracija testnih uporabnikov) |
| `E2E_CHANNEL` | – | `chrome` uporabi nameščen Google Chrome namesto Playwrightovega Chromiuma |

## Dobro je vedeti

- Vsak test ustvari svojega uporabnika `e2e_…`, zato jih lahko poženeš večkrat. Testni uporabniki
  ostanejo v lokalni bazi; ničesar drugega testi ne spreminjajo ali brišejo.
- Ploščice zemljevida (zunanji strežnik) so v testih zamenjane s preprostim slogom, meje držav
  pa so del aplikacije. Tako testi ne odpovejo, če zunanji strežnik ni dosegljiv.