# Interieur Toolkit voor SketchUp + Enscape

Eén paneel in SketchUp met acht onderdelen: **Licht, Varianten, Zon, Scènes, Tags, Kasten, Check en Materialen**.
Alles werkt via dingen die Enscape live uit SketchUp leest (componenten, materialen, tags, scènes en
de zonnestand). Wat je in het paneel verandert, zie je dus direct in Enscape.

Vereist SketchUp 2021 of nieuwer (Windows of Mac).

## Installeren

1. Download `dist/interieur_toolkit-1.0.0.rbz`.
2. SketchUp: **Extensies → Extensiebeheer → Extensie installeren** en kies het bestand.
3. De extensie is niet ondertekend. Krijg je een melding, zet dan in Extensiebeheer (tandwiel) het
   laadbeleid op **Onbeperkt**. Of laat het bestand gratis ondertekenen via
   [extensions.sketchup.com](https://extensions.sketchup.com) (Developer Center → Sign Extension).
4. Je krijgt een werkbalk **Interieur Toolkit** met drie knoppen: paneel, lamp plaatsen en render-check.
   Ook te vinden onder **Extensies → Interieur Toolkit**.

## Licht en spots

**Eenmalig per soort lamp:**

1. Maak in Enscape een licht (bijv. een spot) **tegen een plafond**, zodat het naar beneden schijnt.
   Stel in Enscape sterkte, kleur en bundel in.
2. Selecteer dat licht, open het paneel (tab **Licht**) en vul **Nieuw lamptype** in: naam, soort
   (inbouwspot, opbouwspot, hanglamp, wandlamp, ledstrip), kleurtemperatuur, maat en afwerking.
   Vink **Geselecteerd licht in dit type opnemen** aan.
3. Het lamptype is een component met armatuur én het Enscape-licht erin.

**Plaatsen:**

- **Klikken:** klik op plafond, wand of meubel. De lamp schijnt naar je toe. Shift = recht omlaag,
  pijl omhoog/omlaag = afstand tot het vlak, Esc = stoppen.
- **Raster:** selecteer een plafondvlak, kies hart-op-hartafstand (bijv. 1200 mm) of een aantal.
  Het raster volgt de langste wand en wordt netjes gecentreerd.
- **Op lijn:** teken een lijn (bijv. boven het kookeiland), selecteer hem en verdeel er 3 hanglampen over.

**Aanpassen:**

- **Alle lampen van een type tegelijk:** pas één lamp aan in Enscape (sterkte, kleur, bundel). Alle
  lampen van dat type volgen, omdat ze dezelfde component delen.
- **Eén afwijkend:** **Dupliceer** het type, pas de kopie aan in Enscape, selecteer de lampen en kies
  **Selectie → dit type**.
- **Hanglampen hoger of lager:** selecteer ze en gebruik **Verder van vlak / Dichter bij vlak**.
- **Lichtgroepen:** zet lampen in een groep (een tag die met "Licht – " begint). Groep uit = licht uit
  in Enscape.
- **Lichtscènes:** sla de stand van alle groepen op ("Avond", "Werklicht") en wissel met één klik.
- **Gloeiende lenzen:** elk armatuur krijgt een materiaal zoals `IT Lichtbron 2700K`. Zet daar in
  Enscape één keer zelfverlichting op, dan gloeien alle lenzen met die kleurtemperatuur.

Wil je een lamptype zonder Enscape-licht (alleen armatuur), laat het vinkje dan uit.

## Varianten

1. Selecteer bijv. alle vloervlakken en wijs het slot **Vloer** toe. Doe hetzelfde voor
   **Fronten**, **Wand accent** enz.
2. Zet de materialen zoals je ze wilt en kies **Huidige materialen opslaan** ("Variant A – eiken").
3. Verander de materialen, sla op als "Variant B". Daarna wissel je met **Toepassen**.

Er worden echte materialen gewisseld, dus de Enscape-instellingen per materiaal (ruwheid, reliëf)
blijven goed.

## Zon

Kies een preset (Ochtend, Middag, Gouden uur, Wintermiddag…) of schuif de tijd. Je vult de
kloktijd in; de toolkit rekent de zomertijd om. Stel de plaats en de noordrichting in, zodat het
licht klopt met de echte ligging.

## Scènes

- **Standaardcamera:** ooghoogte 1600 mm, vaste beeldhoek en tweepuntsperspectief (rechte verticale lijnen).
- **Combinaties genereren:** kies standpunten × zon-presets × lichtscènes × tag-presets. Elke
  combinatie wordt een scène. Render ze daarna in één keer met **batch-rendering** in Enscape.
- Scènes onthouden geen materialen (beperking van SketchUp). Render daarom per variant een batch.

## Tags

Tags aan/uit met zoekfunctie, tags toewijzen, en presets zoals "Leeg", "Gemeubileerd" of
"Optie kast B".

## Kasten en plinten

- **Kast:** breedte, hoogte, diepte, plaatdikte, aantal vakken, deuren/laden/open, legplanken,
  staafgreep/knop/greeploos, plint en materialen per onderdeel. Het vooraanzicht verandert mee.
  Na **Maken en plaatsen** klik je de kast op zijn plek.
- **Aanpassen:** selecteer een kast, wijzig de maten en klik **Bijwerken** (eventueel voor alle kopieën).
- **Wandplank:** kies type "Wandplank".
- **Plinten:** selecteer wandvlakken die tot de vloer lopen en klik **Plinten maken**.

## Render-check

Controleert voor het renderen op:

- vlakken met materiaal alleen op de achterkant (herstel met één klik);
- flikkerende vlakken (twee objecten op exact dezelfde plek);
- texturen groter dan 4096 px;
- vlakken zonder materiaal;
- lampen die verborgen zijn.

**Model opschonen** verwijdert ongebruikte componenten, materialen, tags en stijlen.

## Materialen

- Kies een map met `.skm`-bestanden (bijv. op de bureauserver). Vink materialen aan en laad ze in het model.
- Klik op een materiaal in het model om de **echte textuurmaat** in te stellen (bijv. plank 1200 mm),
  het op de selectie toe te passen of naar de bibliotheek te **exporteren**.

## Goed om te weten

- Elke actie is één ongedaan-maakstap (Ctrl+Z).
- Enscape heeft geen officiële programmeerkoppeling voor SketchUp. De toolkit stelt daarom geen
  Enscape-waarden zelf in (zoals lichtsterkte), maar laat Enscape die per lamptype of materiaal bewaren.
  Onder **Licht → Enscape-gegevens bekijken** zie je wat Enscape op een object opslaat.
- Gegevens zoals varianten en presets worden in het `.skp`-bestand bewaard. Collega's met de extensie
  zien ze dus ook.

## Ontwikkelen

```bash
ruby test/layout_test.rb   # rekenregels (raster, kastindeling, zomertijd)
ruby test/load_test.rb     # laadt alle code met een nep-SketchUp en controleert de paneelacties
./build.sh                 # tests + dist/interieur_toolkit-<versie>.rbz
```

Code: `src/interieur_toolkit/*.rb` (één module per tab), paneel in `src/interieur_toolkit/ui/`.
Tijdens het ontwikkelen in SketchUp: Ruby-console → `load 'pad/naar/bestand.rb'` om een bestand
opnieuw te laden.
