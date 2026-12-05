import type { LngLat } from './types';
import type { AnswerFormat } from './mixedTypes';

export const CATEGORY = {
  capitals: 1,
  countries: 2,
  guessCountry: 3,
  landmarks: 4,
  geopolitics: 5,
  pictures: 6,
  rivers: 7,
  mountains: 8,
} as const;

// Slike so v public/questions. Za prave fotografije zamenjaj samo `src`.
export const IMAGES = {
  eiffel: { src: '/questions/eiffel.svg', alt: 'Ilustracija znamenitega železnega stolpa' },
  colosseum: { src: '/questions/colosseum.svg', alt: 'Ilustracija starodavnega amfiteatra z lokastimi odprtinami' },
  pyramids: { src: '/questions/pyramids.svg', alt: 'Ilustracija piramid v puščavi' },
  pisa: { src: '/questions/pisa.svg', alt: 'Ilustracija nagnjenega zvonika' },
  parthenon: { src: '/questions/parthenon.svg', alt: 'Ilustracija antičnega templja s stebri' },
  matterhorn: { src: '/questions/matterhorn.svg', alt: 'Ilustracija koničastega zasneženega vrha' },
  fuji: { src: '/questions/fuji.svg', alt: 'Ilustracija vulkana s stožčasto obliko in snežno kapo' },
  'flag-france': { src: '/questions/flag-france.svg', alt: 'Zastava: modra, bela, rdeča navpična pasova' },
  'flag-italy': { src: '/questions/flag-italy.svg', alt: 'Zastava: zelena, bela, rdeča navpična pasova' },
  'flag-germany': { src: '/questions/flag-germany.svg', alt: 'Zastava: črna, rdeča, zlata vodoravna pasova' },
  'flag-ireland': { src: '/questions/flag-ireland.svg', alt: 'Zastava: zelena, bela, oranžna navpična pasova' },
  'flag-netherlands': { src: '/questions/flag-netherlands.svg', alt: 'Zastava: rdeča, bela, modra vodoravna pasova' },
  'flag-hungary': { src: '/questions/flag-hungary.svg', alt: 'Zastava: rdeča, bela, zelena vodoravna pasova' },
  'flag-austria': { src: '/questions/flag-austria.svg', alt: 'Zastava: rdeč, bel, rdeč vodoravni pas' },
  'flag-poland': { src: '/questions/flag-poland.svg', alt: 'Zastava: bel in rdeč vodoravni pas' },
  'flag-belgium': { src: '/questions/flag-belgium.svg', alt: 'Zastava: črn, rumen, rdeč navpični pas' },
  'flag-romania': { src: '/questions/flag-romania.svg', alt: 'Zastava: modra, rumena, rdeča navpična pasova' },
} as const;

export type ImageKey = keyof typeof IMAGES;

export type Variant = {
  format: AnswerFormat;
  prompt: string;
  hint: string;
  image?: ImageKey;
  highlight?: string[];
};

export type Concept = {
  id: string;
  topic: string;
  categoryId: number;
  name: string;
  aliases: string[];
  locations: LngLat[];
  clickCountry?: string;
  toleranceKm: number;
  fact: string;
  variants: Variant[];
};

const at = (lng: number, lat: number): LngLat => ({ lng, lat });

type Img = ImageKey | undefined;

const capital = (
  slug: string,
  name: string,
  acc: string,
  countryGen: string,
  _geoCountry: string,
  loc: [number, number],
  fact: string,
  aliases: string[] = [],
  image?: Img,
): Concept => ({
  id: `cap-${slug}`,
  topic: `cap-${slug}`,
  categoryId: CATEGORY.capitals,
  name,
  aliases,
  locations: [at(...loc)],
  toleranceKm: 60,
  fact,
  variants: [
    { format: 'map', prompt: `Označi ${acc} na zemljevidu.`, hint: `Glavno mesto ${countryGen}.` },
    { format: 'text', prompt: `Katero mesto je glavno mesto ${countryGen}?`, hint: 'Vpiši ime mesta.' },
    ...(image
      ? ([
          { format: 'text', prompt: 'Katero mesto je glavno mesto države, v kateri stoji znamenitost s slike?', hint: 'Vpiši ime mesta.', image },
          { format: 'map', prompt: 'Označi glavno mesto države, v kateri stoji znamenitost s slike.', hint: 'Klikni mesto na zemljevidu.', image },
        ] satisfies Variant[])
      : []),
  ],
});

const country = (
  slug: string,
  categoryId: number,
  name: string,
  gen: string,
  geoCountry: string,
  loc: [number, number],
  fact: string,
  aliases: string[] = [],
  flag?: Img,
): Concept => ({
  id: `cnt-${categoryId}-${slug}`,
  topic: `cnt-${slug}`,
  categoryId,
  name,
  aliases,
  locations: [at(...loc)],
  clickCountry: geoCountry,
  toleranceKm: 0,
  fact,
  variants: [
    { format: 'map', prompt: `Izberi točko znotraj ${gen}.`, hint: 'Klikni kamorkoli v državo.' },
    {
      format: 'text',
      prompt: 'Katera država je označena na zemljevidu?',
      hint: 'Vpiši ime države.',
      highlight: [geoCountry],
    },
    ...(flag
      ? ([
          { format: 'text', prompt: 'Katera država ima to zastavo?', hint: 'Vpiši ime države.', image: flag },
          { format: 'map', prompt: 'Izberi državo, ki ima to zastavo.', hint: 'Klikni državo na zemljevidu.', image: flag },
        ] satisfies Variant[])
      : []),
  ],
});

const landmark = (
  slug: string,
  name: string,
  acc: string,
  loc: [number, number],
  clue: string,
  fact: string,
  aliases: string[] = [],
  image?: Img,
): Concept => ({
  id: `lm-${slug}`,
  topic: `lm-${slug}`,
  categoryId: CATEGORY.landmarks,
  name,
  aliases,
  locations: [at(...loc)],
  toleranceKm: 60,
  fact,
  variants: [
    { format: 'map', prompt: `Poišči ${acc} na zemljevidu.`, hint: 'Klikni kraj, kjer stoji.' },
    { format: 'text', prompt: `${clue} Kako se imenuje?`, hint: 'Vpiši ime znamenitosti.' },
    ...(image
      ? ([
          { format: 'text', prompt: 'Katera znamenitost je prikazana na sliki?', hint: 'Vpiši ime znamenitosti.', image },
          { format: 'map', prompt: 'Kje stoji znamenitost s slike? Označi jo na zemljevidu.', hint: 'Klikni kraj na zemljevidu.', image },
        ] satisfies Variant[])
      : []),
  ],
});

const politics = (
  slug: string,
  name: string,
  geoCountry: string,
  loc: [number, number],
  clue: string,
  fact: string,
  aliases: string[] = [],
  flag?: Img,
): Concept => ({
  id: `gp-${slug}`,
  topic: `cnt-${slug}`,
  categoryId: CATEGORY.geopolitics,
  name,
  aliases,
  locations: [at(...loc)],
  clickCountry: geoCountry,
  toleranceKm: 0,
  fact,
  variants: [
    { format: 'map', prompt: `${clue} Izberi državo na zemljevidu.`, hint: 'Klikni kamorkoli v državo.' },
    { format: 'text', prompt: `${clue} Katera država je to?`, hint: 'Vpiši ime države.' },
    ...(flag
      ? ([
          { format: 'text', prompt: 'Katera država ima to zastavo?', hint: 'Vpiši ime države.', image: flag },
          { format: 'map', prompt: 'Izberi državo, ki ima to zastavo.', hint: 'Klikni državo na zemljevidu.', image: flag },
        ] satisfies Variant[])
      : []),
  ],
});

type PictureOptions = {
  slug: string;
  name: string;
  aliases?: string[];
  loc: [number, number];
  image: ImageKey;
  fact: string;
  clickCountry?: string;
  textPrompt?: string;
  mapPrompt?: string;
};

const picture = ({ slug, name, aliases = [], loc, image, fact, clickCountry, textPrompt, mapPrompt }: PictureOptions): Concept => ({
  id: `pic-${slug}`,
  topic: `pic-${slug}`,
  categoryId: CATEGORY.pictures,
  name,
  aliases,
  locations: [at(...loc)],
  clickCountry,
  toleranceKm: clickCountry ? 0 : 60,
  fact,
  variants: [
    { format: 'text', prompt: textPrompt ?? 'Kaj je prikazano na sliki?', hint: 'Vpiši ime.', image },
    { format: 'map', prompt: mapPrompt ?? 'Kje je to? Označi kraj na zemljevidu.', hint: 'Klikni kraj na zemljevidu.', image },
  ],
});

const river = (
  slug: string,
  name: string,
  acc: string,
  points: [number, number][],
  clue: string,
  fact: string,
  aliases: string[] = [],
  image?: { key: ImageKey; text: string; map: string },
): Concept => ({
  id: `riv-${slug}`,
  topic: `riv-${slug}`,
  categoryId: CATEGORY.rivers,
  name,
  aliases,
  locations: points.map((point) => at(...point)),
  toleranceKm: 60,
  fact,
  variants: [
    { format: 'map', prompt: `Označi reko ${acc} na zemljevidu.`, hint: 'Klikni kamorkoli ob reki.' },
    { format: 'text', prompt: `${clue} Katera reka je to?`, hint: 'Vpiši ime reke.' },
    ...(image
      ? ([
          { format: 'text', prompt: image.text, hint: 'Vpiši ime reke.', image: image.key },
          { format: 'map', prompt: image.map, hint: 'Klikni kamorkoli ob reki.', image: image.key },
        ] satisfies Variant[])
      : []),
  ],
});

const mountain = (
  slug: string,
  name: string,
  phrase: string,
  points: [number, number][],
  toleranceKm: number,
  clue: string,
  fact: string,
  aliases: string[] = [],
  image?: { key: ImageKey; text: string; map: string },
  textQuestion = 'Kako se imenuje?',
): Concept => ({
  id: `mnt-${slug}`,
  topic: `mnt-${slug}`,
  categoryId: CATEGORY.mountains,
  name,
  aliases,
  locations: points.map((point) => at(...point)),
  toleranceKm,
  fact,
  variants: [
    { format: 'map', prompt: `Označi ${phrase} na zemljevidu.`, hint: 'Klikni kamorkoli v gorovje ali na vrh.' },
    { format: 'text', prompt: `${clue} ${textQuestion}`, hint: 'Vpiši ime.' },
    ...(image
      ? ([
          { format: 'text', prompt: image.text, hint: 'Vpiši ime.', image: image.key },
          { format: 'map', prompt: image.map, hint: 'Klikni kamorkoli v gorovje ali na vrh.', image: image.key },
        ] satisfies Variant[])
      : []),
  ],
});

const CAPITALS: Concept[] = [
  capital('pariz', 'Pariz', 'Pariz', 'Francije', 'France', [2.3522, 48.8566], 'V Parizu se nahajata Eifflov stolp in muzej Louvre.', ['Paris'], 'eiffel'),
  capital('budimpesta', 'Budimpešta', 'Budimpešto', 'Madžarske', 'Hungary', [19.0402, 47.4979], 'Budim in Pešta sta se leta 1873 združila v eno mesto.', ['Budapest']),
  capital('ljubljana', 'Ljubljana', 'Ljubljano', 'Slovenije', 'Slovenia', [14.5058, 46.0569], 'Ljubljanski zmaj je eden najbolj prepoznavnih simbolov mesta.'),
  capital('dunaj', 'Dunaj', 'Dunaj', 'Avstrije', 'Austria', [16.3738, 48.2082], 'Na Dunaju so v 18. stoletju delovali Haydn, Mozart in Beethoven.', ['Wien', 'Vienna']),
  capital('rim', 'Rim', 'Rim', 'Italije', 'Italy', [12.4964, 41.9028], 'Rim imenujejo tudi večno mesto.', ['Roma', 'Rome'], 'colosseum'),
  capital('berlin', 'Berlin', 'Berlin', 'Nemčije', 'Germany', [13.405, 52.52], 'Berlinski zid je od leta 1961 do 1989 delil mesto na dva dela.'),
  capital('madrid', 'Madrid', 'Madrid', 'Španije', 'Spain', [-3.7038, 40.4168], 'Madrid je najvišje ležeče glavno mesto v Evropski uniji.'),
  capital('lizbona', 'Lizbona', 'Lizbono', 'Portugalske', 'Portugal', [-9.1393, 38.7223], 'Lizbona stoji ob izlivu reke Tejo v Atlantski ocean.', ['Lisabon', 'Lisbon']),
  capital('atene', 'Atene', 'Atene', 'Grčije', 'Greece', [23.7275, 37.9838], 'Atene veljajo za zibelko demokracije.', ['Athens', 'Atena'], 'parthenon'),
  capital('varsava', 'Varšava', 'Varšavo', 'Poljske', 'Poland', [21.0122, 52.2297], 'Staro mestno jedro Varšave so po drugi svetovni vojni skrbno obnovili.', ['Warsaw']),
];

const WORLD_COUNTRIES: Concept[] = [
  country('portugalska', CATEGORY.countries, 'Portugalska', 'Portugalske', 'Portugal', [-8.22, 39.4], 'Portugalska je najzahodnejša država celinske Evrope.', ['Portugal']),
  country('francija', CATEGORY.countries, 'Francija', 'Francije', 'France', [2.21, 46.23], 'Celinsko Francijo zaradi njene oblike pogosto imenujejo šesterokotnik.', ['France'], 'flag-france'),
  country('hrvaska', CATEGORY.countries, 'Hrvaška', 'Hrvaške', 'Croatia', [16.0, 45.1], 'Hrvaška ima ob jadranski obali več kot tisoč otokov.', ['Croatia']),
  country('egipt', CATEGORY.countries, 'Egipt', 'Egipta', 'Egypt', [30.0, 26.8], 'Večina prebivalcev Egipta živi ob reki Nil.', ['Egypt']),
  country('japonska', CATEGORY.countries, 'Japonska', 'Japonske', 'Japan', [138.25, 36.2], 'Japonska je otoška država s skoraj sedmimi tisoč otoki.', ['Japan']),
  country('brazilija', CATEGORY.countries, 'Brazilija', 'Brazilije', 'Brazil', [-52.0, -10.0], 'Brazilija je največja država Južne Amerike.', ['Brazil']),
  country('indija', CATEGORY.countries, 'Indija', 'Indije', 'India', [79.0, 22.0], 'Indija je po površini sedma največja država na svetu.', ['India']),
  country('avstralija', CATEGORY.countries, 'Avstralija', 'Avstralije', 'Australia', [134.0, -25.0], 'Avstralija je hkrati država in celina.', ['Australia']),
  country('italija', CATEGORY.countries, 'Italija', 'Italije', 'Italy', [12.57, 42.8], 'Italijo zaradi oblike pogosto imenujejo škorenj.', ['Italy'], 'flag-italy'),
  country('kanada', CATEGORY.countries, 'Kanada', 'Kanade', 'Canada', [-100.0, 57.0], 'Kanada ima najdaljšo obalo med vsemi državami na svetu.', ['Canada']),
];

const EUROPE_COUNTRIES: Concept[] = [
  country('avstrija', CATEGORY.guessCountry, 'Avstrija', 'Avstrije', 'Austria', [14.55, 47.52], 'Večino Avstrije pokrivajo Alpe.', ['Austria'], 'flag-austria'),
  country('belgija', CATEGORY.guessCountry, 'Belgija', 'Belgije', 'Belgium', [4.47, 50.5], 'V Belgiji se govorijo trije uradni jeziki.', ['Belgium'], 'flag-belgium'),
  country('bolgarija', CATEGORY.guessCountry, 'Bolgarija', 'Bolgarije', 'Bulgaria', [25.5, 42.7], 'Bolgarija leži ob Črnem morju.', ['Bulgaria']),
  country('poljska', CATEGORY.guessCountry, 'Poljska', 'Poljske', 'Poland', [19.1, 52.1], 'Poljska ima ob Baltskem morju več kot 500 km obale.', ['Poland'], 'flag-poland'),
  country('romunija', CATEGORY.guessCountry, 'Romunija', 'Romunije', 'Romania', [24.97, 45.9], 'Skozi Romunijo se Donava izliva v Črno morje.', ['Romania'], 'flag-romania'),
  country('madzarska', CATEGORY.guessCountry, 'Madžarska', 'Madžarske', 'Hungary', [19.5, 47.16], 'Madžarska leži v Panonski nižini.', ['Hungary'], 'flag-hungary'),
  country('irska', CATEGORY.guessCountry, 'Irska', 'Irske', 'Ireland', [-8.0, 53.4], 'Irska je znana tudi kot Smaragdni otok.', ['Ireland'], 'flag-ireland'),
  country('nizozemska', CATEGORY.guessCountry, 'Nizozemska', 'Nizozemske', 'Netherlands', [5.3, 52.1], 'Velik del Nizozemske leži pod morsko gladino.', ['Netherlands', 'Holandija'], 'flag-netherlands'),
  country('nemcija', CATEGORY.guessCountry, 'Nemčija', 'Nemčije', 'Germany', [10.45, 51.16], 'Nemčija meji na devet držav.', ['Germany'], 'flag-germany'),
  country('slovaska', CATEGORY.guessCountry, 'Slovaška', 'Slovaške', 'Slovakia', [19.7, 48.7], 'Slovaška ima največ gradov na prebivalca v Evropi.', ['Slovakia']),
  country('srbija', CATEGORY.guessCountry, 'Srbija', 'Srbije', 'Serbia', [20.8, 44.0], 'Skozi Srbijo teče Donava, ob njej leži Beograd.', ['Serbia']),
  country('ceska', CATEGORY.guessCountry, 'Češka', 'Češke', 'Czechia', [15.47, 49.8], 'Praga je znana kot mesto stotih stolpov.', ['Czechia', 'Češka republika']),
];

const LANDMARKS: Concept[] = [
  landmark('eiffel', 'Eifflov stolp', 'Eifflov stolp', [2.2945, 48.8584], 'Železni stolp v prestolnici Francije, zgrajen za svetovno razstavo leta 1889.', 'Eifflov stolp je visok okoli 330 metrov in je bil dolgo najvišja zgradba na svetu.', ['Eiffel tower', 'Eifflov stolp v Parizu'], 'eiffel'),
  landmark('kolosej', 'Kolosej', 'Kolosej', [12.4922, 41.8902], 'Starorimski amfiteater v središču Rima, kjer so potekali gladiatorski boji.', 'Kolosej je sprejel več deset tisoč gledalcev.', ['Colosseum', 'Koloseum'], 'colosseum'),
  landmark('giza', 'Piramide v Gizi', 'piramide v Gizi', [31.1342, 29.9792], 'Starodavne grobnice faraonov blizu Kaira, med njimi je Keopsova piramida.', 'Keopsova piramida je skoraj štiri tisoč let veljala za najvišjo zgradbo na svetu.', ['Piramide', 'Giza', 'Keopsova piramida', 'Gizeh'], 'pyramids'),
  landmark('pisa', 'Poševni stolp v Pisi', 'poševni stolp v Pisi', [10.3966, 43.723], 'Zvonik pri katedrali v italijanskem mestu ob reki Arno, znan po nagibu.', 'Stolp se je začel nagibati že med gradnjo, ker so bila tla premehka.', ['Pisa', 'Stolp v Pisi', 'Poševni stolp', 'Leaning tower of Pisa'], 'pisa'),
  landmark('partenon', 'Partenon', 'Partenon', [23.7267, 37.9715], 'Tempelj boginji Ateni na atenski Akropoli.', 'Partenon so zgradili v 5. stoletju pred našim štetjem.', ['Parthenon', 'Akropola'], 'parthenon'),
  landmark('brandenburg', 'Brandenburška vrata', 'Brandenburška vrata', [13.3777, 52.5163], 'Klasicistična vrata v Berlinu, simbol delitve in ponovne združitve Nemčije.', 'Vrata so v času delitve mesta stala tik ob berlinskem zidu.', ['Brandenburg gate', 'Brandenburška vrata v Berlinu']),
  landmark('stonehenge', 'Stonehenge', 'Stonehenge', [-1.8262, 51.1789], 'Prazgodovinski krog velikih kamnov na ravnici Salisbury v Angliji.', 'Stonehenge je star več kot štiri tisoč let.'),
  landmark('hagia-sofija', 'Hagia Sofija', 'Hagio Sofijo', [28.98, 41.0086], 'Nekdanja bizantinska cerkev v Istanbulu, ki je bila pozneje mošeja.', 'Zgradili so jo v 6. stoletju za časa cesarja Justinijana.', ['Hagia Sophia', 'Aja Sofija', 'Ayasofya']),
];

const POLITICS: Concept[] = [
  politics('rusija', 'Rusija', 'Russia', [95.0, 62.0], 'Največja država na svetu po površini, razprostira se čez Evropo in Azijo.', 'Rusija ima enajst časovnih pasov.', ['Russia', 'Ruska federacija']),
  politics('zk', 'Združeno kraljestvo', 'United Kingdom', [-2.0, 53.0], 'Monarhija s prestolnico London, ki je leta 2020 izstopila iz Evropske unije.', 'Združeno kraljestvo sestavljajo Anglija, Škotska, Wales in Severna Irska.', ['Velika Britanija', 'VB', 'UK', 'United Kingdom', 'Anglija']),
  politics('nemcija', 'Nemčija', 'Germany', [10.45, 51.16], 'Zvezna republika s prestolnico Berlin in največjim gospodarstvom v Evropski uniji.', 'Nemčija je zvezna država, sestavljena iz šestnajstih zveznih dežel.', ['Germany'], 'flag-germany'),
  politics('belgija', 'Belgija', 'Belgium', [4.47, 50.5], 'Država, v kateri imata sedež Evropska komisija in zveza NATO.', 'Bruselj velja za neuradno prestolnico Evropske unije.', ['Belgium'], 'flag-belgium'),
  politics('hrvaska', 'Hrvaška', 'Croatia', [16.0, 45.1], 'Sosednja država Slovenije s prestolnico Zagreb, članica EU od leta 2013.', 'Hrvaška je uvedla evro leta 2023.', ['Croatia']),
  politics('avstrija', 'Avstrija', 'Austria', [14.55, 47.52], 'Zvezna republika severno od Slovenije z glavnim mestom Dunaj.', 'Avstrija je od leta 1955 nevtralna država.', ['Austria'], 'flag-austria'),
  politics('italija', 'Italija', 'Italy', [12.57, 42.8], 'Država na Apeninskem polotoku, ustanovna članica Evropske unije in skupine G7.', 'Znotraj Italije ležita še državi Vatikan in San Marino.', ['Italy'], 'flag-italy'),
  politics('brazilija', 'Brazilija', 'Brazil', [-52.0, -10.0], 'Največja država Južne Amerike, kjer je uradni jezik portugalščina.', 'Brazilija meji na vse južnoameriške države razen Čila in Ekvadorja.', ['Brazil']),
  politics('turcija', 'Turčija', 'Turkey', [35.2, 39.0], 'Država, ki leži v Evropi in Aziji ter je od leta 1952 članica zveze NATO.', 'Istanbul leži na dveh celinah.', ['Turkey', 'Turkiye', 'Türkiye']),
  politics('irska', 'Irska', 'Ireland', [-8.0, 53.4], 'Otoška republika zahodno od Velike Britanije, članica EU od leta 1973.', 'Irska je članica EU, Severna Irska pa je del Združenega kraljestva.', ['Ireland'], 'flag-ireland'),
];

const PICTURES: Concept[] = [
  picture({ slug: 'eiffel', name: 'Eifflov stolp', aliases: ['Eiffel tower', 'Eiffel', 'Eifflov stolp v Parizu'], loc: [2.2945, 48.8584], image: 'eiffel', fact: 'Eifflov stolp je zgrajen iz kovanega železa in stoji v Parizu.' }),
  picture({ slug: 'kolosej', name: 'Kolosej', aliases: ['Colosseum', 'Koloseum'], loc: [12.4922, 41.8902], image: 'colosseum', fact: 'Kolosej v Rimu je največji ohranjeni antični amfiteater.' }),
  picture({ slug: 'giza', name: 'Piramide v Gizi', aliases: ['Piramide', 'Giza', 'Keopsova piramida'], loc: [31.1342, 29.9792], image: 'pyramids', fact: 'Piramide v Gizi stojijo ob robu puščave blizu Kaira.' }),
  picture({ slug: 'pisa', name: 'Poševni stolp v Pisi', aliases: ['Pisa', 'Stolp v Pisi', 'Poševni stolp'], loc: [10.3966, 43.723], image: 'pisa', fact: 'Poševni stolp je zvonik pisanske katedrale.' }),
  picture({ slug: 'partenon', name: 'Partenon', aliases: ['Parthenon', 'Akropola'], loc: [23.7267, 37.9715], image: 'parthenon', fact: 'Partenon stoji na atenski Akropoli.' }),
  picture({ slug: 'matterhorn', name: 'Matterhorn', aliases: ['Cervino', 'Materhorn'], loc: [7.6586, 45.9763], image: 'matterhorn', fact: 'Matterhorn leži v Alpah na meji med Švico in Italijo.', textPrompt: 'Kateri znani alpski vrh je prikazan na sliki?' }),
  picture({ slug: 'fuji', name: 'Fuji', aliases: ['Fudži', 'Gora Fuji', 'Mount Fuji'], loc: [138.7274, 35.3606], image: 'fuji', fact: 'Fuji je z 3776 metri najvišja gora na Japonskem.', textPrompt: 'Katera gora je prikazana na sliki?' }),
  picture({ slug: 'francija', name: 'Francija', aliases: ['France'], loc: [2.21, 46.23], clickCountry: 'France', image: 'flag-france', fact: 'Francoska trobojnica ima navpične modre, bele in rdeče pasove.', textPrompt: 'Katera država ima to zastavo?', mapPrompt: 'Izberi državo, ki ima to zastavo.' }),
  picture({ slug: 'italija', name: 'Italija', aliases: ['Italy'], loc: [12.57, 42.8], clickCountry: 'Italy', image: 'flag-italy', fact: 'Italijanska zastava je zelena, bela in rdeča.', textPrompt: 'Katera država ima to zastavo?', mapPrompt: 'Izberi državo, ki ima to zastavo.' }),
  picture({ slug: 'irska', name: 'Irska', aliases: ['Ireland'], loc: [-8.0, 53.4], clickCountry: 'Ireland', image: 'flag-ireland', fact: 'Irska zastava je zelena, bela in oranžna.', textPrompt: 'Katera država ima to zastavo?', mapPrompt: 'Izberi državo, ki ima to zastavo.' }),
  picture({ slug: 'nizozemska', name: 'Nizozemska', aliases: ['Netherlands', 'Holandija'], loc: [5.3, 52.1], clickCountry: 'Netherlands', image: 'flag-netherlands', fact: 'Nizozemska zastava ima vodoravne rdeče, bele in modre pasove.', textPrompt: 'Katera država ima to zastavo?', mapPrompt: 'Izberi državo, ki ima to zastavo.' }),
  picture({ slug: 'poljska', name: 'Poljska', aliases: ['Poland'], loc: [19.1, 52.1], clickCountry: 'Poland', image: 'flag-poland', fact: 'Poljska zastava je zgoraj bela, spodaj rdeča.', textPrompt: 'Katera država ima to zastavo?', mapPrompt: 'Izberi državo, ki ima to zastavo.' }),
  picture({ slug: 'romunija', name: 'Romunija', aliases: ['Romania'], loc: [24.97, 45.9], clickCountry: 'Romania', image: 'flag-romania', fact: 'Romunska zastava ima navpične modre, rumene in rdeče pasove.', textPrompt: 'Katera država ima to zastavo?', mapPrompt: 'Izberi državo, ki ima to zastavo.' }),
];

const RIVERS: Concept[] = [
  river('donava', 'Donava', 'Donavo', [[8.5, 47.95], [12.1, 48.99], [16.37, 48.2], [19.05, 47.5], [20.45, 44.82], [25.95, 43.85], [29.0, 45.2]], 'Druga najdaljša reka v Evropi, teče skozi Dunaj, Budimpešto in Beograd.', 'Donava teče skozi deset držav, več kot katera koli druga reka na svetu.', ['Donau', 'Danube']),
  river('sava', 'Sava', 'Savo', [[14.55, 46.1], [15.2, 46.08], [15.97, 45.8], [18.0, 45.16], [20.45, 44.8]], 'Reka, ki izvira v Sloveniji, teče skozi Zagreb in se v Beogradu izliva v Donavo.', 'Sava je najdaljša reka, ki teče skozi Slovenijo.', ['Save']),
  river('ren', 'Ren', 'Ren', [[7.59, 47.56], [8.3, 49.0], [8.27, 50.0], [6.96, 50.94], [6.77, 51.43]], 'Reka, ki teče skozi Basel in Köln ter se izliva v Severno morje.', 'Ren je ena najbolj prometnih plovnih rek v Evropi.', ['Rhine']),
  river('nil', 'Nil', 'Nil', [[32.9, 24.09], [32.6, 25.7], [31.23, 30.05], [32.5, 15.6]], 'Ena najdaljših rek na svetu, ob kateri leži Kairo.', 'Nil se izliva v Sredozemsko morje.', ['Nile'], { key: 'pyramids', text: 'Znamenitost s slike stoji blizu velike reke. Katera reka je to?', map: 'Znamenitost s slike stoji blizu velike reke. Označi reko na zemljevidu.' }),
  river('sena', 'Sena', 'Seno', [[4.08, 48.3], [2.35, 48.85], [1.09, 49.44], [0.1, 49.43]], 'Reka, ki teče skozi Pariz in se izliva v Rokavski preliv.', 'Ob Seni stojijo Notre-Dame, Louvre in Eifflov stolp.', ['Seine'], { key: 'eiffel', text: 'Znamenitost s slike stoji ob reki. Katera reka je to?', map: 'Znamenitost s slike stoji ob reki. Označi reko na zemljevidu.' }),
  river('tibera', 'Tibera', 'Tibero', [[12.1, 42.7], [12.47, 41.89], [12.25, 41.75]], 'Reka, ob kateri leži Rim.', 'Po legendi sta Romul in Rem odraščala ob Tiberi.', ['Tiber', 'Tevere'], { key: 'colosseum', text: 'Znamenitost s slike stoji v mestu ob reki. Katera reka je to?', map: 'Znamenitost s slike stoji v mestu ob reki. Označi reko na zemljevidu.' }),
  river('volga', 'Volga', 'Volgo', [[39.9, 57.6], [49.1, 55.8], [50.1, 53.2], [44.5, 48.7], [48.0, 46.35]], 'Najdaljša reka v Evropi, ki se izliva v Kaspijsko jezero.', 'Volga ima dolžino več kot 3500 kilometrov.', ['Wolga']),
  river('temza', 'Temza', 'Temzo', [[-1.26, 51.75], [-0.12, 51.5], [0.36, 51.45]], 'Reka, ob kateri leži London.', 'Čez Temzo vodi Tower Bridge.', ['Thames']),
];

const MOUNTAINS: Concept[] = [
  mountain('alpe', 'Alpe', 'gorovje Alpe', [[6.87, 45.83], [7.66, 45.98], [10.5, 46.5], [11.0, 47.0], [13.84, 46.38]], 120, 'Največje gorovje v zahodni in srednji Evropi, ki se razteza od Francije do Slovenije.', 'Alpe se razprostirajo prek osmih držav.', ['Alps'], undefined, 'Katero gorovje je to?'),
  mountain('himalaja', 'Himalaja', 'gorovje Himalajo', [[86.93, 27.99], [88.15, 27.7], [84.0, 28.6], [81.0, 30.0]], 200, 'Gorovje v Aziji z najvišjo goro na svetu.', 'V Himalaji stoji Mount Everest, visok 8849 metrov.', ['Himalaya', 'Himalaje'], undefined, 'Katero gorovje je to?'),
  mountain('pireneji', 'Pireneji', 'gorovje Pireneje', [[-1.5, 43.0], [-0.3, 42.8], [0.66, 42.63], [1.5, 42.6], [2.8, 42.4]], 80, 'Gorovje, ki loči Francijo od Španije.', 'V Pirenejih leži tudi mala država Andora.', ['Pyrenees', 'Pireneje'], undefined, 'Katero gorovje je to?'),
  mountain('karpati', 'Karpati', 'gorovje Karpate', [[20.1, 49.2], [24.5, 48.5], [24.6, 45.6], [22.5, 45.4]], 120, 'Obokano gorovje v srednji in vzhodni Evropi, ki se vije skozi Slovaško, Poljsko in Romunijo.', 'Karpati so dolgi okoli 1500 kilometrov.', ['Carpathians', 'Karpate'], undefined, 'Katero gorovje je to?'),
  mountain('apenini', 'Apenini', 'gorovje Apenine', [[11.0, 44.0], [13.57, 42.47], [15.5, 40.0]], 80, 'Gorovje, ki poteka po dolžini Italijanskega polotoka.', 'Najvišji vrh Apeninov je Corno Grande v masivu Gran Sasso.', ['Apennines', 'Apenine'], undefined, 'Katero gorovje je to?'),
  mountain('triglav', 'Triglav', 'vrh Triglav', [[13.8367, 46.3786]], 40, 'Najvišji vrh Slovenije.', 'Triglav je visok 2864 metrov in leži v Julijskih Alpah.', [], undefined, 'Kateri vrh je to?'),
  mountain('mont-blanc', 'Mont Blanc', 'vrh Mont Blanc', [[6.8652, 45.8326]], 40, 'Najvišji vrh Alp.', 'Mont Blanc je visok okoli 4806 metrov.', [], undefined, 'Kateri vrh je to?'),
  mountain('kilimandzaro', 'Kilimandžaro', 'goro Kilimandžaro', [[37.3556, -3.0674]], 60, 'Najvišja gora v Afriki.', 'Kilimandžaro je ugasli vulkan v Tanzaniji.', ['Kilimanjaro', 'Kilimandzaro'], undefined, 'Katera gora je to?'),
  mountain('ural', 'Ural', 'gorovje Ural', [[59.0, 60.0], [59.5, 55.0], [60.0, 52.0], [60.5, 64.0]], 150, 'Gorovje v Rusiji, ki velja za mejo med Evropo in Azijo.', 'Ural se vleče od Arktike do kazahstanske stepe.', ['Uralsko gorovje', 'Ural mountains'], undefined, 'Katero gorovje je to?'),
  mountain('matterhorn', 'Matterhorn', 'vrh Matterhorn', [[7.6586, 45.9763]], 60, 'Koničast alpski vrh na meji med Švico in Italijo.', 'Matterhorn je visok okoli 4478 metrov.', ['Cervino', 'Materhorn'], { key: 'matterhorn', text: 'Kateri znani alpski vrh je prikazan na sliki?', map: 'Kje stoji gora s slike? Označi jo na zemljevidu.' }, 'Kateri vrh je to?'),
  mountain('fuji', 'Fuji', 'goro Fuji', [[138.7274, 35.3606]], 60, 'Najvišja gora na Japonskem, vulkan s skoraj pravilnim stožcem.', 'Fuji je visok 3776 metrov.', ['Fudži', 'Gora Fuji', 'Mount Fuji'], { key: 'fuji', text: 'Katera gora je prikazana na sliki?', map: 'Kje stoji gora s slike? Označi jo na zemljevidu.' }, 'Katera gora je to?'),
];

export const CONCEPTS_BY_CATEGORY: Record<number, Concept[]> = {
  [CATEGORY.capitals]: CAPITALS,
  [CATEGORY.countries]: WORLD_COUNTRIES,
  [CATEGORY.guessCountry]: EUROPE_COUNTRIES,
  [CATEGORY.landmarks]: LANDMARKS,
  [CATEGORY.geopolitics]: POLITICS,
  [CATEGORY.pictures]: PICTURES,
  [CATEGORY.rivers]: RIVERS,
  [CATEGORY.mountains]: MOUNTAINS,
};

export const ALL_CONCEPTS: Concept[] = Object.values(CONCEPTS_BY_CATEGORY).flat();
