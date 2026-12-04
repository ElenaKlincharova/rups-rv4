# Meridiani – Git potek dela

Vsaka naloga dobi svojo vejo, jo pošljete na GitHub in z "pull requestom" združite v `dev`, ko je končana. Spodaj so pojmi in koraki, ki jih potrebujete. Pri vsakem koraku so navodila za terminal in za GitHub Desktop.

## 1. Kaj pomenijo pojmi

| Pojem | Kaj to pomeni |
|---|---|
| Repozitorij (repo) | Mapa projekta na GitHubu, kjer je vsa koda. Naš repozitorij je fork `ElenaKlincharova/rups-rv4`. |
| Veja (branch) | Ločena kopija kode, kjer delate svojo nalogo, ne da bi pokvarili delo drugih. |
| Commit | Shranjena sprememba kode s kratkim opisom. |
| Push | Svoje commite pošljete na GitHub. |
| Pull | Nove spremembe z GitHuba potegnete k sebi. |
| Pull request (PR) | Prošnja, da se vaša veja združi z vejo `dev`. Najprej jo pregleda še kdo drug. |
| Merge | Združitev dveh vej v eno. |

## 2. Veje

Uporabljamo samo tri vrste vej:

| Veja | Za kaj je |
|---|---|
| `main` | Končna, stabilna različica (za predstavitev in oddajo). Nanjo ne delamo neposredno. |
| `dev` | Glavna delovna veja. Sem se združi vse, kar je končano. |
| `RNM-12-kratek-opis` | Vaša veja za eno nalogo. Naredite jo iz `dev`, po koncu jo izbrišete. |

- Nikoli ne delajte neposredno na `main` ali `dev`.
- Ime veje se vedno začne z ključem naloge iz Jire (`RNM-številka`), sledi kratek opis z vezaji, npr. `RNM-12-weekly-leaderboard`.
- Ko je stabilna različica pripravljena za predstavitev ali oddajo, naredimo PR iz `dev` v `main`.

## 3. Delo korak za korakom

### A. Začetek naloge

1. V Jiri kliknite na nalogo (task), nato na **Create branch**.
2. Izberite *Branch from*: `dev` in kliknite **Create branch**.
3. Na GitHubu preverite, da se je veja res naredila.
4. Na svojem računalniku potegnite spremembe in preklopite na novo vejo.

*Če Jira ni povezana z GitHubom, vejo naredite ročno iz posodobljene veje `dev`:*

**Terminal:**
```
git switch dev
git pull
git switch -c RNM-12-kratek-opis
git push -u origin RNM-12-kratek-opis
```

**GitHub Desktop:**
- Kliknite **Current Branch** in izberite `dev`, nato **Pull origin**.
- V meniju **Branch** izberite **New Branch...**, vpišite ime (npr. `RNM-12-kratek-opis`), preverite, da je veja narejena iz `dev`, in kliknite **Create Branch**.

*Če je veja narejena v Jiri:*

**Terminal:**
```
git pull
git switch ime-nove-veje
```

**GitHub Desktop:**
- Zgoraj kliknite **Fetch origin** (če se gumb spremeni v **Pull origin**, kliknite nanj).
- Kliknite **Current Branch**, poiščite novo vejo in jo izberite.

### B. Delo in commiti

5. Če ima naloga podnaloge (subtaske), velja: en commit = ena podnaloga. Če jih nima, je en task = en commit.
6. Ko končate podnalogo ali nalogo, naredite commit in ga pošljite na GitHub.

**Terminal:**
```
git add -A
git commit -m "RNM-10 implementiral profile stran"
git push
```

**GitHub Desktop:**
- V levem stolpcu (zavihek **Changes**) so vse spremenjene datoteke; pustite jih obkljukane.
- Spodaj v polje **Summary** vpišite opis commita, npr. `RNM-10 implementiral profile stran`.
- Kliknite **Commit to ime-veje**, nato zgoraj **Push origin**.

Opis commita se vedno začne s ključem naloge iz Jire (npr. `RNM-10`), nato kratko napišete, kaj ste naredili.

### C. Pull request (ko je cela naloga končana)

7. Na GitHubu odprite repo, zgoraj kliknite **Pull requests** in nato **Compare & pull request**.
8. Preverite nastavitve (**pomembno**, ker je naš repo fork):
   - **base repository: `ElenaKlincharova/rups-rv4`** (ne izvirni `trajkovskim/rups-rv4`!),
   - **base: `dev`** (vedno!),
   - **compare:** vaša veja.
9. Kliknite **Create pull request** in v opis napišite ključ naloge (npr. `RNM-10`) ter kaj je narejeno.
10. Prosite drugega člana ekipe za pregled (glej poglavje 4). Ko je pregled odobren, kliknite **Merge pull request**, **Confirm merge** in **Delete branch**.

**GitHub Desktop:** po koraku Push se zgoraj prikaže gumb **Create Pull Request** (ali v meniju **Branch** izberite **Create Pull Request**). Odpre se GitHub v brskalniku, kjer nadaljujete od koraka 8 naprej. Pri nastavitvi forka v GitHub Desktop je izbrana možnost *For my own purposes*, da PR-ji privzeto ostanejo v našem repozitoriju.

### D. Pospravljanje na svojem računalniku

11. Ko je PR združen, preklopite nazaj na `dev`, potegnite spremembe in izbrišite staro vejo.

**Terminal:**
```
git switch dev
git pull
git branch
git branch -d ime-veje
```

`git branch` pokaže vse veje; kopirajte ime veje, ki ste jo že združili, in jo izbrišite z zadnjim ukazom.

**GitHub Desktop:**
- Kliknite **Current Branch** in izberite `dev`, nato **Pull origin**.
- V meniju **Branch** izberite **Delete...** in potrdite brisanje stare veje.

## 4. Pregled kode (code review)

- Svojega PR-ja ne združite sami: vsaj en drug član ekipe ga mora pregledati in odobriti.
- Če pregledovalec napiše komentar, popravite kodo v isti veji, naredite nov commit in ga pošljite (push). PR se posodobi sam.
- Kaj pregledovalec preveri:
  - koda se zažene (tudi v Dockerju, če je naloga povezana z okoljem),
  - koda je razumljiva in smiselno strukturirana,
  - v kodi ni skrivnosti (gesla, ključi, povezave do baze) in ni nepotrebnih datotek,
  - pravilni odgovori se odjemalcu ne pošljejo pred odgovorom igralca,
  - sprememba izpolnjuje opis naloge v Jiri.

## 5. Jira stanja

| Kdaj | Stanje naloge |
|---|---|
| Naloga je na seznamu | To Do |
| Naredite vejo in začnete delati | In Progress |
| Odprete pull request | In Review |
| PR je združen v `dev` | Done |

Če se stanje samo ne premakne, ga premaknite ročno.

## 6. Če pride do konflikta

Konflikt nastane, ko sta dva spremenila isto vrstico. Rešite ga takole:

**Terminal:**
```
git switch dev
git pull
git switch ime-veje
git merge dev
```

Git označi vrstice, kjer je konflikt. Odprite datoteko, izberite pravilno različico, shranite, nato izvedite `git add -A`, `git commit` in `git push`.

**GitHub Desktop:**
- Izberite svojo vejo, nato v meniju **Branch** kliknite **Merge into current branch...** in izberite `dev`.
- Če pride do konflikta, GitHub Desktop prikaže seznam datotek s konfliktom in gumb **Open in Visual Studio Code** (ali drug urejevalnik). Tam izberite pravilno različico in shranite.
- Nato kliknite **Commit merge** in **Push origin**.

## 7. Povzetek

- Vsaka sprememba gre skozi Jira nalogo, svojo vejo in pull request.
- Veja se naredi iz `dev`, ime veje vsebuje ključ naloge (`RNM-12-weekly-leaderboard`).
- Commit se začne s ključem `RNM-številka`.
- PR gre vedno v `ElenaKlincharova/rups-rv4`, base: `dev`, pregleda ga vsaj en drug član ekipe.
- Po merge-u izbrišete vejo na GitHubu in na svojem računalniku.
- Vsi člani ekipe morajo biti sodelavci (collaborators) v forku, da lahko pošiljajo veje.
