# Personal Training OS

Persoonlijke trainingsapp (React + TypeScript + Vite) voor het A/B/C-programma, met
gewichtsadvies, rust- en intervaltimers, voortgang en een bewegende illustratie per oefening.
Werkt offline als installeerbare webapp (PWA) op Android.

## Gebruiken

```bash
npm install
npm run dev        # ontwikkelen op http://localhost:5173
npm test           # rekenregels testen (Vitest)
npm run build      # productieversie in dist/
```

De map `dist/` (ook meegeleverd in de zip) kan zo op elke https-host: GitHub Pages,
Cloudflare Pages of Netlify. Paden zijn relatief, dus een submap zoals
`https://<naam>.github.io/trainingsapp/` werkt ook. Open de site op je telefoon in Chrome
en kies **Toevoegen aan startscherm**. Na het eerste bezoek werkt de app offline.

## Je gegevens overzetten

De app bewaart alles op je telefoon (IndexedDB, met localStorage als reserve). Een app op
een ander adres kan de gegevens van je oude HTML-bestand niet zien. Overzetten gaat daarom
via de back-up:

1. Oude app: **Voortgang → Logboek downloaden als back-up**.
2. Nieuwe app: **Voortgang → Back-up terugzetten**. Het bestand wordt eerst gecontroleerd.

Maak regelmatig een back-up: browsergegevens wissen verwijdert ook je trainingen.

## Wat er in v0.2 veranderde

- **Gewichtsadvies kijkt alleen naar series op het werkgewicht.** 10 × 12, 10 × 12, 14 × 12
  geeft nu 14 kg (was 16).
- **Zonder ingevulde zwaarte gaat het gewicht niet omhoog.**
- **Oude trainingen tellen weer mee.** Series zonder vinkje maar met ingevulde cijfers
  (oudere logs) gelden als gedaan; alleen een serie die je bewust uitvinkt telt niet.
  In v0.1 vielen al je oude trainingen weg en zakte het advies naar het startgewicht.
- **Herstart- en deloadweken worden beoordeeld op het aantal series van die week.**
- **Decimale komma** (12,5) wordt overal goed gelezen.
- **Updates komen aan.** De offline-cache haalt de pagina eerst van het netwerk; v0.1 bleef
  voor altijd de eerst bewaarde versie tonen.
- **Offline al na het eerste bezoek**, PNG-iconen (192, 512, maskable) voor Android,
  relatieve paden.
- **Illustratie per oefening** (alle 33): tik op **Hoe?** op een oefenkaart. Tik op het
  figuur om de animatie te pauzeren. Bij "minder beweging" in je telefooninstellingen zie
  je start- en eindhouding over elkaar.

## Wat er in v0.7 veranderde: Snowboard Performance · gevorderd piste

Het snowboardprogramma is vervangen door een versie voor gevorderde pistesnowboarders
(ontwerp: `SNOWBOARD-PROGRAMMA` uit ChatGPT, ingebouwd in de bestaande app):

- **2 trainingen per week**, SB-A *Kracht & edge control* en SB-B *Laterale power & conditie*,
  48–72 uur ertussen. Vervangt twee reguliere trainingen; niet bovenop drie zware krachttrainingen.
- **8-wekenopbouw** (`src/domain/snowboard.ts`): de snowboardweek telt vanaf je eerste SB-training.
  Hoofdsets (met RPE) en skater bounds volgen de fasen (week 1–2: 3 sets, week 7: volume omlaag,
  week 8: taper); fietsintervallen 4 → 5 → 6 → 4 → 2 rondes van 40/80 sec.
- Op het startscherm: huidige fase, de volledige opbouw en 4 readiness-checks om af te vinken.
- Bij oefeningen: tempo, RPE, afstand in meters, de landingswaarschuwing bij skater bounds en het
  alternatief voor de slee (kabelwalk, anders band walk).
- Weekteller per programma (A/B/C x/3, snowboard x/2); SB-trainingen tellen niet mee in A/B/C.
- Nieuwe sessies bewaren `programId: "snowboard"` en `snowWeek`; oude logs blijven werken,
  dezelfde opslagsleutel. S1–S3 (v0.6) staan niet meer in de keuze maar blijven leesbaar in de historie.
- Bestaande oefeningen hergebruikt (wall sit, step-down, laterale lunge, eenbenige RDL, zijplank,
  skater), zodat de historie per oefening doorloopt. Nieuw: ankle rocks, squat to stand, balans met
  reiken, eenbenige calf raise, snap-down, laterale lijnsprongen, laterale slee, laterale kabelwalk,
  fietsintervallen.
- Gewichtsadvies kijkt naar het aantal sets dat in díe eerdere training was voorgeschreven.
- Lange koppen breken af op smalle schermen (bijv. Galaxy S9+, 320 px).

## Wat er in v0.6 veranderde: Snowboard Performance (eerste versie)

Een tweede programma naast het basisschema. Kies op het startscherm **Basis** of **Snowboard**; de
app onthoudt je keuze en houdt per programma de volgorde bij. Historie, gewichtsadvies en timers
werken voor beide programma's hetzelfde.

Doel: prestaties op de piste, geen spiermassa. Begin 6 tot 8 weken voor je wintersport, 2 à 3 keer
per week (of 1× snowboard + 2× basis). Laatste week voor vertrek: alleen S3, licht.

| Training | Focus | Kern |
| --- | --- | --- |
| S1 | Eenbenige kracht & romp | split squat, eenbenige RDL, laterale lunge, step-down, pallof, zijplank, wall sit |
| S2 | Explosief & lateraal | band walk, squat jump, skater jump, goblet squat, RDL, woodchop, dead bug, laterale hops |
| S3 | Uithouding & balans | eenbenige balans, circuit (squats, band walk, wall sit), barbell split squat, rollout, fiets 6 × 40/20 |

12 nieuwe oefeningen, elk met een bewegend figuur (nog zonder foto of GIF). `src/programs.test.ts`
controleert dat elke oefening in elk programma bestaat, een figuur heeft en een geldig voorschrift.

## Wat er in v0.5 veranderde

- **GIF-animaties** (`public/exercise-gifs/`, gekoppeld via `manifest.json`) vervangen het bewegende
  vectorfiguur bij 29 oefeningen. Onder **Hoe?** kies je **Animatie** of **Foto**.
- Bij **side raise, rear delt fly, woodchop en groiner** blijft het vectorfiguur: die GIF's tonen de
  oefening niet correct (de reden staat per oefening in het manifest, met `gif: null`).
- GIF's en foto's laden lokaal en worden bij het eerste openen offline bewaard (samen ongeveer 3,4 MB).
- Met "minder beweging" aan op je telefoon opent de uitleg met de foto.

## Wat er in v0.4 veranderde

- **Alle 33 oefeningen hebben nu een afbeelding.** 15 nieuw: pulley row, single arm row, split squats,
  side raise, lat pulldown, leg curl, shoulder press, dumbbell complex, rollout, reverse fly, pallof press,
  plank, woodchop en roeien. Alle afbeeldingen samen zijn ongeveer 680 kB en worden offline bewaard.
- Leg curl: de afbeelding toont de variant met een dumbbell; het onderschrift zegt dat.

## Wat er in v0.3 veranderde

- **Afbeelding bij 18 oefeningen** (foamrollen, warming-up, mobiliteit, goblet squat, incline press,
  hip thrust, romanian deadlift). Tik op **Hoe?**; met **Bekijk de beweging** schakel je naar de
  animatie. De andere 15 oefeningen tonen het bewegende figuur.
- Afbeeldingen zijn gegenereerd (480 × 480 webp, samen 348 kB) en worden bij de eerste keer openen
  vooraf bewaard, zodat ze ook offline zichtbaar zijn. Het zijn uitlegbeelden, geen techniekcontrole:
  bij de hip thrust ontbreekt bijvoorbeeld de stang.
- Een afbeelding toevoegen: zet `<id>.webp` in `public/exercises/`, voeg hem toe aan `IMAGES` in
  `src/ui/exerciseFigures.ts` en aan `SHELL` in `public/sw.js` (en verhoog daar `VERSION`).

## Structuur

| Map | Inhoud |
| --- | --- |
| `src/domain/` | Rekenregels zonder React of opslag, met tests (`trainingEngine.test.ts`) |
| `src/data/` | Opslag in IndexedDB en controle van back-ups |
| `src/ui/` | Figuurtekenaar (`ExerciseFigure.tsx`), houdingen en afbeeldingen per oefening (`exerciseFigures.ts`) |
| `public/exercises/` | Foto's per oefening |
| `public/exercise-gifs/` | GIF-animaties per oefening + `manifest.json` (koppeling oefen-ID → GIF) |
| `src/App.jsx` | De schermen (wordt stap voor stap opgesplitst) |
| `gallery.html` | Ontwikkelpagina met alle figuren in start- en eindhouding (`npm run dev`, dan `/gallery.html`) |

## Nog niet af

- De schermen staan nog in één bestand (`App.jsx`, JavaScript).
- Opslag is nog één blok JSON; het datamodel met aparte tabellen en een snapshot van het
  voorschrift per training (zie het auditdocument) volgt.
- De fase volgt nog de kalender, niet het aantal voltooide trainingen.
- Getest in Chromium op telefoonformaat; nog niet op een echte Samsung.
