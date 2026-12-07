import type { LngLat } from '@/api/types';

const formatPointCount = (value: number) => {
  const lastTwoDigits = value % 100;
  const unit =
    lastTwoDigits === 1
      ? 'točka'
      : lastTwoDigits === 2
        ? 'točki'
        : lastTwoDigits === 3 || lastTwoDigits === 4
          ? 'točke'
          : 'točk';
  return `${value} ${unit}`;
};

export const gameText = {
  metadata: {
    title: 'Meridiani | Geografski izzivi sveta',
    description: 'Preveri in poglobi svoje znanje geografije in zgodovine z interaktivnimi izzivi na zemljevidu sveta.',
    template: '%s | Meridiani',
  },
  modes: {
    capitalCities: {
      name: 'Glavna mesta',
      description: 'Prepoznaj glavna mesta po svetu in preveri njihovo geografsko lego.',
      icon: '🏙️',
    },
    countriesAndRegions: {
      name: 'Države in regije',
      description: 'Preveri poznavanje držav in regij vseh celin ter njihovega geografskega položaja.',
      icon: '🗺️',
    },
    guessCountry: {
      name: 'Ugotovi državo',
      description: 'Prepoznaj evropske države po obliki, legi ali zastavi in jih poišči ali poimenuj.',
      icon: '🔎',
    },
    historicalLandmarks: {
      name: 'Zgodovinske znamenitosti',
      description: 'Prepoznaj pomembne zgodovinske objekte, spomenike in znamenitosti ter določi njihovo lokacijo.',
      icon: '🏛️',
    },
    geopolitics: {
      name: 'Geopolitika',
      description: 'Vprašanja o državah, mejah, političnih ureditvah, mednarodnih odnosih in pomembnih dogodkih.',
      icon: '🌐',
    },
    imageRecognition: {
      name: 'Prepoznavanje slik',
      description: 'Na podlagi slike prepoznaj geografski objekt, znamenitost ali državo ter jo poišči na zemljevidu.',
      icon: '🖼️',
    },
    rivers: {
      name: 'Reke',
      description: 'Prepoznaj najpomembnejše svetovne in evropske reke ter njihove geografske značilnosti.',
      icon: '🌊',
    },
    mountains: {
      name: 'Gorstva',
      description: 'Določi lokacije pomembnih gorstev, posameznih vrhov in drugih reliefnih značilnosti.',
      icon: '⛰️',
    },
      majorCities: {
      name: 'Mesta',
      description: 'Poišči velika in pomembna mesta, ki niso glavna mesta, ter določi njihovo lego.',
      icon: '🏘️',
    },
    landforms: {
      name: 'Površje',
      description: 'Poišči gorovja, nižine, polotoke in ognjenike ter spoznaj oblike površja.',
      icon: '🏔️',
    },
    seas: {
      name: 'Morja',
      description: 'Poišči morja, zalive in morske ožine ter preveri, kako dobro poznaš obale.',
      icon: '⚓',
    },
    islands: {
      name: 'Otoki',
      description: 'Poišči večje in manjše otoke ter določi njihovo lego na zemljevidu.',
      icon: '🏝️',
    },
    lakes: {
      name: 'Jezera',
      description: 'Poišči večja jezera in preveri poznavanje celinskih voda.',
      icon: '💧',
    },
    basins: {
      name: 'Povodja',
      description: 'Poišči območja, s katerih se voda steka v isto morje ali reko.',
      icon: '🧭',
    },
    startAction: 'Začni izziv',
    loadingAction: 'Nalaganje vprašanj…',
    emptyState: 'Trenutno ni aktivnih načinov igre.',
    actionArrow: '→',
  },
  dailyMode: {
    name: 'Dnevni izziv',
    description: 'Enak niz vprašanj za vse igralce, en poskus na dan.',
    icon: '📅',
  },
  leaderboard: {
    tabsLabel: 'Lestvice po načinu igre',
    loadingState: 'Nalaganje lestvice…',
    eyebrow: 'REZULTATI IGRALCEV',
    title: 'Najuspešnejši igralci',
    subtitle: 'S pravilnimi odgovori izboljšuješ svoj rezultat in napreduješ na lestvici.',
    periodLabel: 'TEDENSKO',
    scoreNote: 'Točke pridobivaš s pravilnimi odgovori.',
    youLabel: 'TI',
    pointsLabel: 'točk',
    emptyState: 'Lestvica še nima rezultatov. Reši izziv in prispevaj svoj prvi rezultat.',
    currentPlayerSummary: (rank: number) => `Trenutno si na ${rank}. mestu.`,
    rankUpChallenge: (points: number) => `Še ${formatPointCount(points)} do naslednjega mesta!`,
    topTenChallenge: (points: number) => `Še ${formatPointCount(points)} do vstopa med TOP 10!`,
    championMessage: 'Na vrhu lestvice si — obdrži krono!',
  },
  map: {
    loadingState: 'Nalaganje zemljevida…',
  },
  results: {
    heading: 'Konec igre',
    pointsLabel: (maximumPoints: number) => `od ${maximumPoints} točk`,
    resultMessage: (correctAnswers: number, totalQuestions: number, percentage: number) =>
      percentage === 100
        ? 'Odlično — dosegel si 100 % pravilnih odgovorov.'
        : `Pravilno si odgovoril na ${correctAnswers} od ${totalQuestions} vprašanj.`,
    correctLabel: 'Pravilno',
    partiallyCorrectLabel: 'Deloma',
    incorrectLabel: 'Napačno',
    reviewLabel: 'Pregled',
    answersHeading: 'Tvoji odgovori',
    questionLabel: (questionNumber: number) => `Vprašanje ${questionNumber}`,
    correctAnswerLabel: (answer: string) => `Odgovor: ${answer}`,
    pointsUnit: 'točk',
    replayLabel: 'Ponovi izziv',
  },
  guestPrompt: {
    badge: 'Rezultat ni povezan z računom',
    title: 'Rezultat ni shranjen v račun',
    description:
      'Ta rezultat je prišel iz igre na strežniku. Ustvari račun ali se prijavi, da bodo prihodnji rezultati povezani s tvojim profilom.',
    scoreLabel: 'Rezultat te igre',
    rankLabel: 'Na lestvici bi bil',
    rank: (rank: number) => `${rank}. mesto`,
    emptyLeaderboard: 'prvi',
    register: 'Ustvari račun',
    login: 'Prijava',
    loggedInTitle: (username: string) => `Prijavljen si kot ${username}`,
    accountLinkPending:
      'Pregled vseh odgovorov je še vedno prikazan zgoraj. Povezava igre z računom bo na voljo, ko bo dodana podpora strežnika.',
  },
  nav: {
    label: 'Glavna navigacija',
    brandName: 'Meridiani',
    brandTagline: 'Šolski projekt',
    home: 'Domov',
    daily: 'Dnevni izziv',
    leaderboard: 'Lestvica',
    profile: 'Profil',
  },
  resultsNav: {
    backToMap: 'Nazaj na zemljevid',
    classLeaderboard: 'Razredna lestvica',
    dailyRanking: 'Dnevna lestvica',
  },
  dailyPage: {
    eyebrow: 'DNEVNI IZZIV',
    title: 'Dnevni izziv',
    description:
      'Dnevni izziv je enak za vse uporabnike in vsebuje deset vprašanj iz različnih kategorij. Vsak dijak ima na voljo samo en poskus, rezultati pa se po zaključku shranijo za pravično primerjavo v razredu.',
    countdownLabel: 'Naslednji izziv čez',
    notAvailable: 'Dnevni izziv še ni na voljo. Do takrat lahko vadiš na zemljevidu.',
    alreadyPlayed: 'Današnji izziv si že rešil. Nov izziv te čaka jutri.',
    resultLabel: 'Tvoj današnji rezultat',
    resultSummary: (points: number, correct: number, total: number) =>
      `${points} točk · ${correct} od ${total} pravilnih odgovorov`,
    loading: 'Nalaganje dnevnega izziva…',
    mapAction: 'Odpri zemljevid',
    finishLabel: 'Poglej rezultat',
    challengeTitle: 'Svetovni mozaik',
    numberLabel: (number: number) => `DNEVNI IZZIV #${number}`,
    playedBadge: 'ŽE ODIGRANO',
    availableBadge: 'NA VOLJO',
    correctSummary: (correct: number, total: number) => `${correct} / ${total} pravilno`,
    rankOf: (rank: number, participants: number) => `${rank}. mesto od ${participants}`,
    endsInLabel: 'Izziv se konča čez',
    unplayedLabel: 'Današnji izziv te čaka',
    unplayedSummary: (total: number) => `${total} vprašanj · en poskus`,
    startAction: 'Začni izziv',
    loadingAction: 'Nalaganje…',
    viewResults: 'Poglej rezultate',
    comparisonTitle: 'Današnja lestvica',
    participants: (count: number) =>
      `${count} ${count % 100 === 1 ? 'sodelujoči' : count % 100 === 2 ? 'sodelujoča' : count % 100 === 3 || count % 100 === 4 ? 'sodelujoči' : 'sodelujočih'}`,
    comparisonLocked: 'Lestvico vidiš, ko rešiš današnji izziv.',
    comparisonLoading: 'Nalaganje lestvice…',
    rankingEmpty: 'Danes še nihče od prijavljenih igralcev ni zaključil izziva.',
    guestNote: 'Tvojega rezultata ni na lestvici, ker nisi bil prijavljen. Prijavi se pred naslednjim izzivom.',
    columns: { rank: 'Mesto', student: 'Dijak', correct: 'Pravilno', points: 'Točke' },
    youSuffix: 'Ti',
    duels: {
      title: 'Izzivi med dijaki',
      subtitle: 'Prejeti, poslani in zaključeni dvoboji na enakem naboru vprašanj.',
      sendAction: 'Pošlji nov izziv',
      received: (count: number) => `Prejeti izzivi (${count})`,
      sent: (count: number) => `Poslani izzivi (${count})`,
      finished: (count: number) => `Zaključeni izzivi (${count})`,
      questionsMeta: (category: string, count: number) => `${category} · ${count} VPRAŠANJ`,
      challengesYou: (name: string) => `${name} te izziva`,
      accept: 'Sprejmi',
      decline: 'Zavrni',
      accepted: 'SPREJETO',
      playNow: 'Odpri zemljevid',
      waiting: 'ČAKA NA ODZIV',
      yourResult: 'Tvoj rezultat:',
      sentToday: 'Poslano danes',
      challengeFor: (name: string) => `Izziv za ${name}`,
      versus: (name: string) => `Proti ${name}`,
      win: 'ZMAGA',
      loss: 'PORAZ',
      draw: 'IZENAČENO',
      emptyReceived: 'Trenutno nimaš prejetih izzivov.',
      emptySent: 'Nisi poslal nobenega izziva.',
      emptyFinished: 'Še ni zaključenih izzivov.',
      formTitle: 'Nov izziv',
      opponentLabel: 'Dijak',
      categoryLabel: 'Kategorija',
      loginToChallenge: 'Za pošiljanje in sprejemanje izzivov se prijavi.',
      createdAt: (date: string) => `Ustvarjeno ${date}`,
      send: 'Pošlji',
      cancel: 'Prekliči',
      receivedAgo: (value: string) => `Prejeto pred ${value}`,
    },
    homeCard: {
      pendingTitle: 'Dnevni izziv te čaka',
      playedTitle: 'Današnji izziv je rešen',
    },
  },
  profilePage: {
    eyebrow: 'PROFIL',
    title: 'Tvoj profil',
    guestTitle: 'Nisi prijavljen',
    guestDescription: 'Prijavi se, da se tvoji rezultati shranjujejo in da te vidijo na lestvici.',
    emailLabel: 'E-pošta',
    memberSinceLabel: 'Član od',
    loading: 'Nalaganje profila…',
    levelEyebrow: (level: number, title: string) => `RAVEN ${level} · ${title.toUpperCase()}`,
    newQuiz: 'Nov kviz',
    firstGameTitle: 'Tvoja prva igra se začne tukaj',
    firstGameDescription: 'Zaigraj kviz in začni graditi svojo statistiko. Z vsako igro zbiraš točke in XP ter odklepaš nove značke.',
    firstGameBenefits: {
      points: 'Točke in XP',
      levels: 'Napredek po ravneh',
      badges: 'Značke in dosežki',
    },
    playFirstGame: 'Zaigraj prvo igro',
    jumpLabel: 'Razdelki profila',
    jump: { level: 'Raven', improve: 'Izboljšave', history: 'Zgodovina', badges: 'Značke' },
    achievementEyebrow: 'NAPREDEK RAVNI IN ZNAČKA',
    achievement: (level: number, title: string, badge: string) =>
      `Raven ${level} (${title}) je dosežena, značka »${badge}« odklenjena!`,
    xpUnit: 'XP',
    levelProgress: (nextLevel: number, nextTitle: string) => `Napredek do Ravni ${nextLevel} (${nextTitle})`,
    stats: {
      gamesPlayed: 'Odigrane igre',
      questionsAnswered: 'Odgovorjena vprašanja',
      accuracy: 'Pravilni odgovori',
      totalPoints: 'Skupne točke',
    },
    trendTitle: 'Napredek skozi čas',
    trendDelta: (change: number) => `${change > 0 ? '+' : ''}${change} % zadnjih 30 dni`,
    trendLabel: (first: number, last: number) => `Natančnost se je gibala od ${first} % do ${last} %.`,
    trendEmpty: 'Za prikaz napredka zaključi vsaj dve igri.',
    categoriesTitle: 'Uspešnost po kategorijah',
    categoriesEmpty: 'Za zdaj še ni rezultatov po kategorijah.',
    continentsTitle: 'Uspešnost po celinah',
    continentsEmpty: 'Za zdaj še ni rezultatov po celinah.',
    historyTitle: 'Zgodovina doseženih rezultatov',
    historyEmpty: 'Še nimaš odigranih iger.',
    historyMore: 'Prikaži starejše igre',
    historyLoadingMore: 'Nalaganje…',
    historyUnknownMode: 'Drug način igre',
    historyColumns: { category: 'Kategorija', date: 'Datum', correct: 'Pravilno', points: 'Točke' },
    today: 'Danes',
    yesterday: 'Včeraj',
    badgesTitle: 'Značke in dosežki',
    badgesEmpty: 'Dosežki trenutno niso na voljo.',
    badgeUnlocked: 'Odklenjeno',
    badgeLocked: 'Zaklenjeno',
    improveTitle: 'Kaj lahko izboljšaš',
    improveCategories: 'Kategorije',
    improveContinents: 'Celine',
    improveEmpty: (minQuestions: number, goodAccuracy: number) =>
      `Za zdaj ni predlogov. Prikažemo jih, ko imaš v kategoriji ali na celini vsaj ${minQuestions} vprašanj in uspešnost pod ${goodAccuracy} %.`,
    improveQuestions: (count: number) =>
      `${count} ${count % 100 === 1 ? 'vprašanje' : count % 100 === 2 ? 'vprašanji' : count % 100 === 3 || count % 100 === 4 ? 'vprašanja' : 'vprašanj'}`,
    improvePlay: 'Vadi',
    improvePlayLabel: (name: string) => `Vadi kategorijo ${name}`,
    improveChoose: 'Izberi igro',
    improveChooseLabel: (name: string) => `Izberi igro za celino ${name}`,
  },
  achievements: {
    levelUpEyebrow: 'NOVA RAVEN!',
    levelUp: (level: number, title: string) => `Raven ${level} · ${title}`,
    badgeEyebrow: 'ZNAČKA ODKLENJENA!',
    dismiss: 'Zapri obvestilo',
    xpUnit: 'XP',
  },
  leaderboardPage: {
    title: 'Lestvica',
  },
  playerName: 'Igralec',
  playerPointsLabel: 'Točke',
  question: {
    label: (questionNumber: number, totalQuestions: number) => `Vprašanje ${questionNumber} od ${totalQuestions}`,
    selectedAnswerLabel: 'Izbrano:',
    checkingAnswerLabel: 'Preverjanje odgovora…',
    submitLabel: 'Oddaj odgovor',
    nextLabel: 'Naslednje vprašanje',
    formatMap: 'Klikni na zemljevid',
    formatText: 'Vpiši odgovor',
    formatImage: 'Slika',
    inputLabel: 'Tvoj odgovor',
    placeholder: 'Vpiši odgovor',
    skipLabel: 'Preskoči',
    wrongAnswer: 'Odgovor ni pravilen. Poskusi znova ali preskoči vprašanje.',
    typedAnswer: (answer: string) => `Tvoj odgovor: ${answer}`,
    skippedAnswer: 'Preskočeno',
    selectOnMapHint: 'Klikni na zemljevid in nato oddaj odgovor.',
    popupCorrect: 'Pravilno',
    popupPartial: 'Deloma',
    popupWrong: 'Napačno',
  },
  countryGuess: {
    label: (questionNumber: number, totalQuestions: number) => `Država ${questionNumber} od ${totalQuestions}`,
    prompt: 'Katera država je označena na zemljevidu?',
    inputLabel: 'Ime označene države',
    placeholder: 'Vpiši ime države',
    skipLabel: 'Naprej',
    wrongAnswer: 'Odgovor ni pravilen. Poskusi znova ali nadaljuj z naslednjo državo.',
    previousCorrect: (country: string) => `Pravilno: ${country}`,
    previousSkipped: (country: string) => `Prejšnji odgovor: ${country}`,
    skippedAnswer: 'Preskočeno',
    submittedAnswer: (answer: string) => `Tvoj odgovor: ${answer}`,
    hitsLabel: 'Zadetki',
    timeLabel: 'Čas',
    results: {
      pointsLabel: (totalQuestions: number) => `od ${totalQuestions} zadetkov`,
      resultMessage: (correctAnswers: number, totalQuestions: number, percentage: number) =>
        percentage === 100
          ? 'Odlično — prepoznal si vse označene države.'
          : `Prepoznal si ${correctAnswers} od ${totalQuestions} držav.`,
      pointsUnit: 'od 1',
    },
  },
  errors: {
    unknown: 'Prišlo je do nepričakovane napake. Poskusi znova.',
    mapApiFallback: (error: string) =>
      `Podatkov zemljevida ni bilo mogoče naložiti iz API-ja. Uporabljen bo priloženi zemljevid. ${error}`,
    leaderboardUnavailable: (error: string) => `Lestvica trenutno ni na voljo. ${error}`,
    noQuestions: 'Za izbrani način trenutno ni na voljo vprašanj.',
    loadQuestions: (error: string) => `Vprašanj ni bilo mogoče naložiti. ${error}`,
    checkAnswer: (error: string) => `Odgovora ni bilo mogoče preveriti. ${error}`,
    updateGame: (error: string) => `Igre ni bilo mogoče posodobiti. ${error}`,
  },
  feedback: {
    correct: 'Pravilen odgovor!',
    partiallyCorrect: 'Odgovor je delno pravilen.',
    correctLocation: (coordinates: string) => `Pravilna lokacija je ${coordinates}.`,
    correctWithName: 'Pravilno:',
    partialWithName: 'Deloma pravilno. Pravilen odgovor:',
    revealedName: 'Pravilen odgovor je',
  },
  instructions: {
    backLabel: 'Nazaj',
    eyebrow: 'KAKO IGRATI',
    title: 'Preveri svoje znanje geografije in zgodovine sveta, izziv za izzivom.',
    description:
      'Izberi geografski izziv. Vprašanja se izmenjujejo: včasih klikneš na zemljevid, včasih vpišeš odgovor, včasih prepoznaš sliko. Za pravilne odgovore pridobivaš točke.',
    steps: [
      {
        title: 'Izberi način igre.',
        description: 'Izberi področje, na katerem želiš preveriti svoje znanje.',
      },
      {
        title: 'Reši vprašanje.',
        description:
          'Preberi vprašanje in si oglej sliko, če je ob njem. Nato klikni na zemljevid ali vpiši odgovor.',
      },
      {
        title: 'Preveri rezultat.',
        description: 'Za vsak pravilen odgovor pridobiš točke. Končni rezultat odraža tvojo uspešnost pri reševanju.',
      },
    ],
  },
  controls: {
    themeToggleLabel: 'Preklopi temni način',
    pause: 'Začasno ustavi igro',
    stop: 'Končaj igro',
    back: 'Nazaj',
    pausedEyebrow: 'IGRA JE ZAČASNO USTAVLJENA',
    readyEyebrow: 'PRIPRAVLJEN NA IZZIV?',
    pausedTitle: 'Igra je začasno ustavljena',
    chooseModeTitle: 'Izberi način igre',
    pausedDescription: 'Nadaljuj začeto igro ali zaženi nov izziv.',
    chooseModeDescription: 'Izberi način igre in preveri svoje poznavanje svetovne geografije.',
    resume: 'Nadaljuj igro',
    newGame: 'Začni novo igro',
    start: 'Začni igro',
    continentLabel: 'Celina',
    continents: {
      world: 'Ves svet',
      europe: 'Evropa',
      asia: 'Azija',
      africa: 'Afrika',
      'north-america': 'Severna Amerika',
      'south-america': 'Južna Amerika',
      oceania: 'Oceanija',
    },
  },
  auth: {
    eyebrow: 'MERIDIANI',
    openLabel: 'Prijava',
    logoutLabel: 'Odjava',
    closeLabel: 'Zapri',
    emailLabel: 'E-pošta',
    usernameLabel: 'Uporabniško ime',
    passwordLabel: 'Geslo',
    passwordHint: 'Vsaj 8 znakov',
    showPassword: 'Pokaži geslo',
    hidePassword: 'Skrij geslo',
    login: {
      title: 'Prijava',
      description: 'Vpiši e-pošto in geslo.',
      submit: 'Prijavi se',
      switchQuestion: 'Še nimaš računa?',
      switchAction: 'Ustvari ga',
    },
    register: {
      title: 'Nov račun',
      description: 'Ustvari račun, shranjuj rezultate in spremljaj svoj napredek.',
      submit: 'Ustvari račun',
      switchQuestion: 'Že imaš račun?',
      switchAction: 'Prijavi se',
    },
    errors: {
      email: 'Vpiši veljaven e-poštni naslov.',
      username: 'Uporabniško ime ima od 3 do 50 znakov: črke, številke, pike, vezaje in podčrtaje.',
      passwordRequired: 'Vpiši geslo.',
      passwordLength: 'Geslo mora imeti od 8 do 128 znakov.',
      unavailable: 'Strežnik trenutno ni dosegljiv. Poskusi znova.',
    },
  },
  footer: {
    name: 'Meridiani',
    description: 'Interaktivno okolje za raziskovanje geografije in zgodovine sveta',
  },
} as const;

export const formatTime = (milliseconds: number) => {
  const totalSeconds = Math.floor(milliseconds / 1000);
  const seconds = String(totalSeconds % 60).padStart(2, '0');
  return `${Math.floor(totalSeconds / 60)}:${seconds}`;
};

export const formatCoordinates = ({ lng, lat }: LngLat) => `${lat.toFixed(2)}, ${lng.toFixed(2)}`;

export const formatPlaceName = (city: string | undefined, country: string | undefined, coordinates: LngLat) =>
  city && country ? `${city}, ${country}` : (country ?? formatCoordinates(coordinates));

export const formatCountdown = (milliseconds: number) => {
  const totalSeconds = Math.max(0, Math.floor(milliseconds / 1000));
  const part = (value: number) => String(value).padStart(2, '0');
  return `${part(Math.floor(totalSeconds / 3600))}:${part(Math.floor(totalSeconds / 60) % 60)}:${part(totalSeconds % 60)}`;
};

export const formatPoints = (points: number) => String(Math.round(points)).replace(/\B(?=(\d{3})+(?!\d))/g, '.');

const pluralInstrumental = (value: number, one: string, two: string, few: string, many: string) => {
  const rest = value % 100;
  if (rest === 1) return `${value} ${one}`;
  if (rest === 2) return `${value} ${two}`;
  if (rest === 3 || rest === 4) return `${value} ${few}`;
  return `${value} ${many}`;
};

export const formatAgo = (minutes: number) =>
  minutes < 60
    ? pluralInstrumental(Math.max(1, minutes), 'minuto', 'minutama', 'minutami', 'minutami')
    : minutes < 60 * 24
      ? pluralInstrumental(Math.floor(minutes / 60), 'uro', 'urama', 'urami', 'urami')
      : pluralInstrumental(Math.floor(minutes / (60 * 24)), 'dnevom', 'dnevoma', 'dnevi', 'dnevi');
