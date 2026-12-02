
import React, { useState, useEffect, useRef, useCallback } from "react";
import { getStoredValue, setStoredValue, isValidTrainingBackup } from "./data/storage";
import { suggestProgression, calculateCompletedVolume, isCompletedSet } from "./domain/trainingEngine";
import { SNOW_PROFILE, SNOW_PROGRESSION, SNOW_READINESS, SNOW_PROGRAM_ID, isSnowSession, snowWeek, snowPhase, snowSets, snowLoadPhase, countThisWeek } from "./domain/snowboard";
import ExerciseFigure, { hasFigure } from "./ui/ExerciseFigure";

/* ── OEFENINGENBIBLIOTHEEK ─────────────────────────────────
   start = startgewicht voor de herstart, afgeleid van je oude logboek
   old   = wat je in je vorige app deed (ter referentie)            */
const LIB = {
  fr_quad:{n:"Foamroll quadriceps",k:"rolls",c:"Rol van heup naar knie. Blijf 3 tellen op een gevoelige plek liggen."},
  fr_bil:{n:"Foamroll bil",k:"rolls",c:"Enkel over de knie, kantel naar de buitenkant van de bil."},
  fr_rug:{n:"Foamroll bovenrug",k:"rolls",c:"Handen achter je hoofd, rol alleen tussen schouderbladen en onderste ribben."},
  fr_ham:{n:"Foamroll hamstrings",k:"rolls",c:"Handen achter je, til je bekken los voor meer druk."},
  fr_kuit:{n:"Foamroll kuiten",k:"rolls",c:"Leg je andere been erop als het te licht voelt."},

  wu_cross:{n:"Warming-up crosstrainer",k:"interval",c:"Op = stevig doortrappen, af = rustig doordraaien. Niet uitputten."},
  wu_roei:{n:"Warming-up roeien",k:"interval",c:"Benen eerst, dan romp, dan armen. Rustig terug."},
  wave_fiets:{n:"Waveloading fiets",k:"interval",c:"Noteer je weerstandsniveau in de opmerking."},
  tabata_cross:{n:"Tabata crosstrainer",k:"interval",c:"15 sec versnellen, 15 sec terugzakken. Laatste blok mag zwaar voelen."},

  groiner:{n:"Groiner",k:"mobility",c:"Voet naast je hand, borst omhoog, even blijven hangen."},
  kll_ham:{n:"Knee lift lunge hamstring and rotation",k:"mobility",c:"Knie hoog, dan been strekken, dan draaien. Drie tellen per fase."},
  mwgs:{n:"Modified world's greatest stretch",k:"mobility",c:"Elleboog naar de grond, dan open draaien met je bovenste arm."},
  squat_rot:{n:"Squat progression rotation",k:"mobility",c:"Diep zakken, borst omhoog, van links naar rechts draaien."},
  quadrup:{n:"Quadrup",k:"mobility",c:"Handen en knieën, heup los draaien zonder je onderrug mee te nemen."},
  kll:{n:"Knee lift lunge",k:"mobility",c:"Grote stap, knie van je achterste been laag, dan knie hoog optrekken."},

  goblet:{n:"Goblet squat",k:"strength",start:12,inc:2,c:"Dumbbell tegen je borst, ellebogen tussen je knieën."},
  db_incline:{n:"Dumbbell low incline bench press",k:"strength",start:10,inc:2,old:"12 kg × 15, 12, 9, 8",c:"Bank op 20–30 graden, ellebogen 45 graden van je lijf."},
  hip_thrust:{n:"Barbell hip thrust",k:"strength",start:35,inc:5,old:"30 kg × 18, 20, 20, 20",c:"Ribben omlaag, knijp bovenin je billen aan, 1 tel vasthouden."},
  pulley_row:{n:"Machine seated pulley row neutral grip",k:"strength",start:30,inc:5,old:"30→45 kg × 12, 10, 9, 7",c:"Borst omhoog, trek met je ellebogen langs je lijf."},
  rev_fly:{n:"Cable standing reverse fly",k:"strength",start:2.5,inc:1.25,c:"Licht gewicht, schouders laag, beweging komt uit je schouderbladen."},
  db_rdl:{n:"Dumbbell romanian deadlift",k:"strength",start:12,inc:2,old:"barbell elevated deadlift 40 kg × 10–12 (makkelijk)",c:"Heup naar achter, rug lang. Stop als je hamstrings op spanning staan. Gewicht = per dumbbell."},
  db_row:{n:"Dumbbell single arm row on bench",k:"strength",start:14,inc:2,side:true,old:"17 kg × 15, 14, 12",c:"Trek naar je heup, niet naar je schouder. Geen rotatie in je romp."},
  db_split:{n:"Dumbbell split squat",k:"strength",start:12,inc:2,side:true,old:"14–16 kg × 10 (zwaar)",c:"Achterste knie recht onder je heup laten zakken. Gewicht = per dumbbell."},
  bb_split:{n:"Barbell split squat",k:"strength",start:25,inc:5,side:true,old:"30 kg × 15, 15, 15, 12",c:"Stang op je bovenrug, romp rechtop, gecontroleerd zakken."},
  side_raise:{n:"Dumbbell standing side raise",k:"strength",start:2,inc:1,old:"2–2,5 kg × 14–20",c:"Tot schouderhoogte, duimen iets omlaag, geen zwaai."},
  lat_pull:{n:"Machine lat pulldown",k:"strength",start:35,inc:5,old:"40–50 kg × 10, 8, 7, 7",c:"Borst omhoog naar de stang toe, niet achterover hangen."},
  leg_curl:{n:"Machine leg curl",k:"strength",start:25,inc:5,old:"eenbenig 20–27,5 kg × 10",c:"Langzaam terug, dat is het zware deel."},
  db_press:{n:"Dumbbell shoulder press",k:"strength",start:10,inc:2,old:"12 kg × 10, 8, 7",c:"Ribben omlaag, niet doorbuigen in je onderrug."},
  woodchop:{n:"Cable woodchop",k:"strength",start:5,inc:2.5,side:true,c:"Draai vanuit je romp, armen blijven gestrekt."},
  db_complex:{n:"Dumbbell complex",k:"strength",start:7,inc:1,old:"7 kg (zwaar)",c:"Zonder neerzetten: romanian deadlift, roeien, clean, press, front squat."},

  rollout:{n:"Swissball roll out knee",k:"bodyweight",c:"Bal wegrollen tot je onderrug wil doorzakken, niet verder."},
  pallof:{n:"Pallof press",k:"bodyweight",side:true,c:"Duw recht vooruit en laat je romp niet meedraaien."},
  plank:{n:"Plank",k:"bodyweight",c:"Billen aanknijpen, ribben omlaag. Kwaliteit boven tijd."},

  /* Snowboard Performance */
  sl_rdl:{n:"Eenbenige romanian deadlift",k:"strength",start:8,inc:2,side:true,c:"Staand been licht gebogen, heup naar achter tot romp en achterste been één lijn vormen. Bekken blijft recht: dit is balans en kracht op één kant van je board."},
  lat_lunge:{n:"Laterale lunge met dumbbell",k:"strength",start:8,inc:2,side:true,c:"Grote stap opzij, zak over dat been, het andere been blijft gestrekt en beide voeten plat. Knie boven je tenen, borst omhoog: dezelfde lijn als een diepe carve."},
  step_down:{n:"Step-down vanaf verhoging",k:"bodyweight",side:true,c:"Op een step of bank van ongeveer 20 cm. In 3 tellen zakken tot je hiel de grond tikt, knie blijft boven je tweede teen. Traint de controle die je nodig hebt bij landingen en hobbels."},
  side_plank:{n:"Zijplank",k:"bodyweight",side:true,c:"Heup omhoog, lichaam in één lijn, bekken stil. Zo blijft je romp stabiel terwijl je benen op het board werken."},
  wall_sit:{n:"Wall sit",k:"bodyweight",c:"Bovenbenen horizontaal, gewicht op je hielen, rustig doorademen. Dit is je snowboardhouding: wennen aan het branden in je bovenbenen."},
  band_walk:{n:"Laterale band walk",k:"bodyweight",side:true,c:"Mini-band net boven je knieën, half gebogen. Kleine stappen opzij, knieën blijven naar buiten duwen. Activeert je bilspieren voor stabiele knieën."},
  squat_jump:{n:"Squat jump",k:"bodyweight",c:"Explosief omhoog, zacht en stil landen: heup naar achter, knieën boven je tenen. Stop de serie zodra de landing slordig wordt."},
  skater:{n:"Skater jump",k:"bodyweight",side:true,c:"Zijwaarts afzetten, op één been landen en 2 tellen stilstaan. De afstand mag groeien zolang je landing stabiel blijft."},
  dead_bug:{n:"Dead bug",k:"bodyweight",side:true,c:"Onderrug blijft tegen de grond. Langzaam tegengestelde arm en been uitstrekken en uitademen: romp stil terwijl armen en benen bewegen."},
  lat_hops:{n:"Laterale hops",k:"interval",c:"Met twee voeten over een lijn heen en weer, korte snelle contacten, knieën licht gebogen. Moe? Kleiner springen, niet slordiger."},
  sl_balance:{n:"Eenbenige balans",k:"bodyweight",side:true,c:"Op een balanskussen of opgevouwen mat, knie licht gebogen. Te makkelijk? Ogen dicht of je hoofd langzaam draaien."},
  air_squat:{n:"Squat zonder gewicht",k:"bodyweight",c:"Rustig tempo, diep en gecontroleerd. In dit circuit telt doorgaan zonder pauze, niet snelheid."},
  ankle_rocks:{n:"Ankle rocks",k:"mobility",side:true,c:"Hiel blijft op de grond; beweeg je knie gecontroleerd over je tenen naar voren en terug. Enkelmobiliteit voor een lage snowboardhouding."},
  squat_to_stand:{n:"Squat to stand",k:"mobility",c:"Zak rustig in een diepe squat, pak je tenen vast en strek je knieën zover het comfortabel gaat. Kom rollend omhoog."},
  sl_reach:{n:"Eenbenige balans met reiken",k:"bodyweight",side:true,c:"Op één been, bekken recht. Reik met je vrije voet gecontroleerd naar voren, opzij en schuin naar achter en kom telkens stabiel terug."},
  single_leg_calf:{n:"Eenbenige calf raise",k:"strength",start:6,inc:2,side:true,c:"Dumbbell in de hand aan de kant van het werkende been. 2 seconden zakken, krachtig omhoog, enkel recht. Lukken 12 herhalingen niet? Eerst zonder gewicht."},
  snap_down:{n:"Snap-down naar snowboardhouding",k:"bodyweight",c:"Vanuit hoog op je tenen snel en stil landen in een lage, atletische houding. Remmen in één keer, knieën boven je tenen."},
  line_hops:{n:"Laterale lijnsprongen",k:"bodyweight",side:true,c:"Kleine snelle sprongen zijwaarts over een lijn. Knie en voet in lijn; stop als je het ritme verliest."},
  lateral_sled:{n:"Laterale slee",k:"strength",start:20,inc:5,side:true,c:"Zijwaarts slepen met constante spanning, kleine passen en een stabiele, lage snowboardhouding. Gewicht = extra gewicht op de slee."},
  cable_lateral_walk:{n:"Laterale kabelwalk",k:"strength",start:5,inc:2.5,side:true,c:"Kabel op heuphoogte met lichte spanning, beheerste zijwaartse passen zonder dat je bekken draait."},
  bike_int:{n:"Fietsintervallen",k:"interval",c:"40 seconden stevig (RPE 8, zwaar maar vol te houden), dan 80 seconden rustig. Geen sprint op maximaal vermogen."},
};

/* ── PROGRAMMA ─────────────────────────────────────────────
   Krachtblokken: 60 sec rust (was 30 — in je oude logboek zakten
   je herhalingen per serie hard weg, dat is te weinig herstel).   */
const PROGRAM = [
  { id:"A", name:"Training A", focus:"Benen & duwen", blocks:[
    { label:"Foamrollen", items:[
      {id:"fr_quad",rolls:10,side:true,rest:0},
      {id:"fr_bil",rolls:10,side:true,rest:0},
      {id:"fr_rug",rolls:10,rest:0}]},
    { label:"Warming-up", items:[{id:"wu_cross",mins:4,work:20,off:20,rest:20}]},
    { label:"Mobiliteit", items:[
      {id:"groiner",series:2,reps:8,side:true,rest:0},
      {id:"kll_ham",series:2,reps:5,side:true,rest:0}]},
    { label:"Kracht", items:[
      {id:"goblet",series:3,min:8,max:12,rest:60,warm:true},
      {id:"db_incline",series:3,min:8,max:12,rest:60,warm:true}]},
    { label:"Kracht", items:[
      {id:"hip_thrust",series:3,min:8,max:12,rest:60,warm:true},
      {id:"pulley_row",series:3,min:8,max:12,rest:60}]},
    { label:"Romp", items:[
      {id:"rollout",series:2,min:6,max:8,rest:30},
      {id:"rev_fly",series:2,min:10,max:15,rest:30}]},
    { label:"Finisher", items:[{id:"tabata_cross",rounds:8,work:15,off:15,rest:0}]},
  ]},
  { id:"B", name:"Training B", focus:"Achterketen & trekken", blocks:[
    { label:"Foamrollen", items:[
      {id:"fr_ham",rolls:10,side:true,rest:0},
      {id:"fr_kuit",rolls:10,side:true,rest:0},
      {id:"fr_bil",rolls:10,side:true,rest:0}]},
    { label:"Warming-up", items:[{id:"wu_roei",mins:3,work:30,off:30,rest:20}]},
    { label:"Mobiliteit", items:[
      {id:"mwgs",series:2,reps:6,side:true,rest:0},
      {id:"squat_rot",series:2,reps:5,side:true,rest:0}]},
    { label:"Kracht", items:[
      {id:"db_rdl",series:3,min:8,max:12,rest:60,warm:true},
      {id:"db_row",series:3,min:8,max:12,rest:60}]},
    { label:"Kracht", items:[
      {id:"db_split",series:3,min:10,max:12,rest:60},
      {id:"side_raise",series:3,min:10,max:15,rest:60}]},
    { label:"Romp", items:[
      {id:"pallof",series:2,min:10,max:12,rest:30},
      {id:"plank",series:2,secs:30,rest:30}]},
    { label:"Finisher", items:[{id:"wave_fiets",mins:3,work:45,off:45,rest:0}]},
  ]},
  { id:"C", name:"Training C", focus:"Full body & conditie", blocks:[
    { label:"Foamrollen", items:[
      {id:"fr_quad",rolls:10,side:true,rest:0},
      {id:"fr_rug",rolls:10,rest:0},
      {id:"fr_bil",rolls:10,side:true,rest:0}]},
    { label:"Warming-up", items:[{id:"wu_cross",mins:4,work:20,off:20,rest:20}]},
    { label:"Mobiliteit", items:[
      {id:"quadrup",series:2,reps:5,side:true,rest:0},
      {id:"kll",series:2,reps:10,side:true,rest:0}]},
    { label:"Kracht", items:[
      {id:"bb_split",series:3,min:10,max:12,rest:60,warm:true},
      {id:"lat_pull",series:3,min:8,max:12,rest:60,warm:true}]},
    { label:"Kracht", items:[
      {id:"leg_curl",series:3,min:10,max:12,rest:60},
      {id:"db_press",series:3,min:8,max:12,rest:60,warm:true}]},
    { label:"Romp", items:[
      {id:"rollout",series:2,min:6,max:8,rest:30},
      {id:"woodchop",series:2,min:10,max:12,rest:30}]},
    { label:"Finisher", items:[{id:"db_complex",series:3,complex:"5,4,3,2,1 per oefening",rest:60}]},
  ]},
];

/* ── SNOWBOARD PERFORMANCE ─────────────────────────────────
   Doel: prestaties op de piste, geen spiermassa. Vijf eigenschappen:
   uithoudingsvermogen bovenbenen · eenbenige kracht · explosief en lateraal ·
   romp en rotatiecontrole · balans. Weinig herhalingen bij sprongen (kwaliteit),
   veel herhalingen en isometrie voor uithouding.                              */
const SNOW = [
  { id:"S1", name:"Snowboard S1", focus:"Eenbenige kracht & romp", blocks:[
    { label:"Foamrollen", items:[
      {id:"fr_quad",rolls:10,side:true,rest:0},
      {id:"fr_bil",rolls:10,side:true,rest:0}]},
    { label:"Warming-up", items:[{id:"wu_cross",mins:4,work:20,off:20,rest:20}]},
    { label:"Mobiliteit", items:[
      {id:"mwgs",series:2,reps:5,side:true,rest:0},
      {id:"squat_rot",series:2,reps:5,side:true,rest:0}]},
    { label:"Kracht", items:[
      {id:"db_split",series:3,min:6,max:10,rest:75,warm:true},
      {id:"sl_rdl",series:3,min:8,max:10,rest:75}]},
    { label:"Kracht", items:[
      {id:"lat_lunge",series:3,min:6,max:8,rest:60},
      {id:"step_down",series:3,min:6,max:10,rest:60}]},
    { label:"Romp", items:[
      {id:"pallof",series:3,min:10,max:12,rest:30},
      {id:"side_plank",series:2,secs:30,rest:30}]},
    { label:"Finisher", items:[{id:"wall_sit",series:3,secs:45,rest:45}]},
  ]},
  { id:"S2", name:"Snowboard S2", focus:"Explosief & lateraal", blocks:[
    { label:"Foamrollen", items:[
      {id:"fr_quad",rolls:10,side:true,rest:0},
      {id:"fr_kuit",rolls:10,side:true,rest:0}]},
    { label:"Warming-up", items:[{id:"wave_fiets",mins:4,work:30,off:30,rest:20}]},
    { label:"Activatie", items:[
      {id:"band_walk",series:2,reps:12,rest:0},
      {id:"kll",series:2,reps:6,side:true,rest:0}]},
    { label:"Explosief", items:[
      {id:"squat_jump",series:4,reps:5,rest:60},
      {id:"skater",series:4,reps:6,rest:60}]},
    { label:"Kracht", items:[
      {id:"goblet",series:3,min:8,max:10,rest:60,warm:true},
      {id:"db_rdl",series:3,min:8,max:10,rest:60}]},
    { label:"Romp", items:[
      {id:"woodchop",series:2,min:10,max:12,rest:30},
      {id:"dead_bug",series:2,reps:8,rest:30}]},
    { label:"Finisher", items:[{id:"lat_hops",rounds:6,work:20,off:40,rest:0}]},
  ]},
  { id:"S3", name:"Snowboard S3", focus:"Uithouding & balans", blocks:[
    { label:"Foamrollen", items:[
      {id:"fr_quad",rolls:10,side:true,rest:0},
      {id:"fr_ham",rolls:10,side:true,rest:0}]},
    { label:"Warming-up", items:[{id:"wu_roei",mins:4,work:30,off:30,rest:20}]},
    { label:"Balans", items:[{id:"sl_balance",series:3,secs:30,rest:15}]},
    { label:"Benen-uithouding", items:[
      {id:"air_squat",series:3,reps:20,rest:15},
      {id:"band_walk",series:3,reps:15,rest:15},
      {id:"wall_sit",series:3,secs:60,rest:90}]},
    { label:"Kracht", items:[{id:"bb_split",series:3,min:10,max:12,rest:60,warm:true}]},
    { label:"Romp", items:[
      {id:"rollout",series:2,min:6,max:8,rest:30},
      {id:"side_plank",series:2,secs:30,rest:30}]},
    { label:"Finisher", items:[{id:"wave_fiets",mins:6,work:40,off:20,rest:0}]},
  ]},
];

/* ── SNOWBOARD PERFORMANCE · GEVORDERD PISTE ───────────────
   8 weken, 2 trainingen per week (48–72 uur ertussen), vervangt twee
   reguliere trainingen. Hoofdsets (rpe) en sprongen (plyo) volgen de
   8-wekenopbouw uit domain/snowboard.ts; fietsrondes ook.              */
const SNOWBOARD = [
  { id:"SB-A", tag:"SA", name:"Snowboard SB-A", focus:"Kracht & edge control", programId:SNOW_PROGRAM_ID, blocks:[
    { label:"Warming-up", items:[
      {id:"wu_cross",mins:5,work:30,off:30,rest:0},
      {id:"ankle_rocks",series:1,reps:10,side:true,rest:0}]},
    { label:"Mobiliteit & activatie", items:[
      {id:"squat_to_stand",series:2,reps:6,rest:20},
      {id:"sl_reach",series:2,reps:5,rest:20}]},
    { label:"Hoofdkracht", items:[
      {id:"goblet",series:4,min:5,max:6,rest:120,tempo:"3-1-X",rpe:"7–8",warm:true},
      {id:"db_rdl",series:3,min:6,max:8,rest:90,tempo:"3-0-1",rpe:"7–8"},
      {id:"db_split",series:3,min:6,max:8,rest:90,tempo:"3-1-1",rpe:"7–8"}]},
    { label:"Laterale kracht & controle", items:[
      {id:"lat_lunge",series:3,reps:8,rest:60,tempo:"2-1-1"},
      {id:"step_down",series:2,reps:8,rest:45,tempo:"3-1-1"}]},
    { label:"Beenuithouding", items:[
      {id:"wall_sit",series:2,secs:45,maxSecs:60,rest:60},
      {id:"single_leg_calf",series:2,reps:12,rest:30}]},
    { label:"Romp", items:[{id:"pallof",series:3,reps:10,rest:45}]},
  ]},
  { id:"SB-B", tag:"SB", name:"Snowboard SB-B", focus:"Laterale power & conditie", programId:SNOW_PROGRAM_ID, blocks:[
    { label:"Warming-up", items:[
      {id:"wu_roei",mins:5,work:30,off:30,rest:0},
      {id:"ankle_rocks",series:1,reps:8,side:true,rest:0}]},
    { label:"Landing & coördinatie", items:[
      {id:"snap_down",series:2,reps:5,rest:30},
      {id:"sl_reach",series:2,reps:4,rest:20}]},
    { label:"Laterale explosiviteit", items:[
      {id:"skater",series:4,reps:4,rest:90,plyo:true,cue:"Kwaliteit boven aantal: land stil en blijf 2 seconden stabiel staan. Stop de serie zodra een landing luid, wankel of slordig wordt."},
      {id:"line_hops",series:2,reps:10,rest:45}]},
    { label:"Eenbenige kracht", items:[
      {id:"sl_rdl",series:3,reps:8,rest:60},
      {id:"step_down",series:2,reps:8,rest:45,tempo:"3-1-1"}]},
    { label:"Laterale krachtuithouding", items:[
      {id:"lateral_sled",series:3,distanceM:15,rest:60,alt:"cable_lateral_walk"},
      {id:"wall_sit",series:2,secs:30,rest:45}]},
    { label:"Romp & rotatie", items:[
      {id:"side_plank",series:2,secs:35,rest:30},
      {id:"woodchop",series:2,reps:10,rest:45}]},
    { label:"Herhaald vermogen", items:[{id:"bike_int",rounds:6,work:40,off:80,rest:0,workRpe:8}]},
  ]},
];

const PROGRAMS = [
  { key:"base", name:"Basis", flow:"A → B → C", workouts:PROGRAM, plan:{0:"A",2:"B",4:"C"}, perWeek:3 },
  { key:"snow", name:"Snowboard", flow:"SB-A ↔ SB-B", workouts:SNOWBOARD, plan:{0:"SB-A",3:"SB-B"}, perWeek:2 },
];
/* S1–S3 (eerste snowboardversie) staan niet meer in de keuze, maar blijven
   herkenbaar in je historie als je ze ooit gelogd hebt. */
const ALL_WORKOUTS = [...PROGRAMS.flatMap(p => p.workouts), ...SNOW];
const findWorkout = id => ALL_WORKOUTS.find(w => w.id === id);

// Voor tests: programma's en bibliotheek controleren zonder de app te starten.
export { LIB, PROGRAMS, ALL_WORKOUTS };
const tagOf = id => (findWorkout(id) || {}).tag || id;

/* ── FASES ─────────────────────────────────────────────────
   Week 1–5 herstart, daarna blokken van 4 opbouwweken + 1 deload. */
function phaseFor(week){
  if (week <= 5){
    const reduced = week <= 2;
    return { name:"Herstart", label:"Herstart · week " + week + " van 5", reduced, deload:false,
      note: reduced
        ? "Eén krachtserie minder en houd steeds 2 herhalingen over. Gewicht blijft gelijk: eerst de techniek en het ritme terug."
        : "Alle series. Houd 1–2 herhalingen over. Haal je in álle series de bovenkant van de range, dan gaat het gewicht omhoog." };
  }
  const n = (week - 6) % 5, cyc = Math.floor((week - 6) / 5) + 1;
  if (n === 4) return { name:"Deload", label:"Deload · herstelweek na blok " + cyc, reduced:true, deload:true,
    note:"Herstelweek: één serie minder en zo'n 15% lichter. Voelt te makkelijk — dat is de bedoeling. Volgende week ben je sterker." };
  return { name:"Opbouw", label:"Opbouw " + cyc + " · week " + (n+1) + " van 4", reduced:false, deload:false,
    note:"Alle series. De laatste serie mag tot 0–1 over. Gewicht omhoog zodra je overal de bovenkant van de range haalt." };
}

/* ── OPSLAG: werkt binnen Claude én als los bestand ────── */
const KEY = "training:v1";
const STORE = { get: getStoredValue, set: setStoredValue };
try { navigator.storage?.persist?.(); } catch(e) {}

/* ── HELPERS ───────────────────────────────────────────── */
const pad2 = n => String(n).padStart(2,"0");
const isoOf = d => d.getFullYear() + "-" + pad2(d.getMonth()+1) + "-" + pad2(d.getDate());
const todayISO = () => isoOf(new Date());           // lokale datum, niet UTC
const dateOf = iso => new Date(iso + "T12:00:00");
const addDays = (iso, n) => { const d = dateOf(iso); d.setDate(d.getDate() + n); return isoOf(d); };
const clean = v => Math.round(v * 100) / 100;
const roundTo = (v, step) => clean(Math.round(v / step) * step);
const fmtKg = v => String(clean(v)).replace(".", ",");
const DAYS = ["zondag","maandag","dinsdag","woensdag","donderdag","vrijdag","zaterdag"];
const DIFFCOLOR = { makkelijk:"var(--green)", middel:"var(--yellow)", zwaar:"var(--red)" };
const epley = (kg, reps) => kg * (1 + reps / 30);

function weekFrom(start){
  const d = Math.round((dateOf(todayISO()) - dateOf(start)) / 864e5);
  return Math.max(1, Math.floor(d / 7) + 1);
}
function fmtDate(iso){ return dateOf(iso).toLocaleDateString("nl-NL",{day:"numeric",month:"short"}); }

function seriesFor(item, week){
  const base = item.series || 0;
  if (!base) return 0;
  if (LIB[item.id].k === "strength" && phaseFor(week).reduced && base > 1) return base - 1;
  return base;
}
function intervalRounds(item){ return item.rounds || Math.max(1, Math.round(item.mins * 60 / (item.work + item.off))); }
/** Sets voor dit item: snowboardtrainingen volgen hun 8-wekenopbouw, de rest de algemene fase. */
function setsFor(item, week, sw){
  return sw ? snowSets(item, sw) : seriesFor(item, week);
}
function prescription(item, week, sw){
  const ex = LIB[item.id];
  const side = (item.side || ex.side) ? " per kant" : "";
  const extra = (item.tempo ? " · tempo " + item.tempo : "") + (item.rpe ? " · RPE " + item.rpe : "");
  if (ex.k === "rolls") return item.rolls + " rollen" + side;
  if (ex.k === "interval") return intervalRounds(item) + " × " + item.work + " sec " + (item.workRpe ? "stevig (RPE " + item.workRpe + ")" : "op") + " / " + item.off + " sec " + (item.workRpe ? "rustig" : "af");
  const s = setsFor(item, week, sw);
  if (item.complex) return s + " series van " + item.complex;
  if (item.distanceM) return s + " × " + item.distanceM + " m" + (side ? " per richting" : "");
  if (item.secs) return s + " × " + item.secs + (item.maxSecs ? "–" + item.maxSecs : "") + " sec" + side;
  if (item.reps) return s + " × " + item.reps + " herhalingen" + side + extra;
  const r = item.min === item.max ? item.min : item.min + "–" + item.max;
  return s + " × " + r + " herhalingen" + side + extra;
}
const nums = (sets, f, parse) => sets.filter(s => s[f] !== "" && s[f] != null).map(s => parse(s[f])).filter(n => !isNaN(n));

/** Gewichtsvoorstel volgens dubbele progressie: eerst herhalingen, dan gewicht. */
/** Het item zoals het in een eerdere training was voorgeschreven (sets kunnen per training verschillen). */
function itemIn(workoutId, exId){
  const w = findWorkout(workoutId);
  if (!w) return null;
  for (const b of w.blocks) for (const it of b.items) if (it.id === exId) return it;
  return null;
}
function suggest(item, week, history, sw){
  const ex = LIB[item.id];
  if (!ex || ex.k !== "strength") return null;
  return suggestProgression({ item, week, history, exercise: ex, phase: sw ? snowLoadPhase(sw) : phaseFor(week),
    setsForSession: session => setsFor(itemIn(session.workoutId, item.id) || item, session.week || week, session.snowWeek) });
}

/** Doel voor oefeningen zonder gewicht */
function targetBW(item, history){
  const prev = lastPerformance(item.id, history);
  if (!prev) return null;
  const vals = nums(prev.entry.sets,"reps",x => parseInt(x,10));
  if (!vals.length) return null;
  const hi = item.secs || item.max || item.reps;
  const best = Math.max.apply(null, vals);
  if (item.secs) return prev.entry.diff === "makkelijk" ? "doel: " + (best + 5) + " sec" : "doel: " + best + " sec, strakker";
  if (vals.every(v => v >= hi) && prev.entry.diff !== "zwaar") return "range gehaald → maak het lastiger (langzamer, verder, of pauze bovenin)";
  return "doel: één herhaling meer dan " + vals.join(", ");
}

function lastPerformance(exId, history){
  for (let i = history.length-1; i >= 0; i--){
    const e = history[i].log[exId];
    if (e && e.sets && e.sets.some(isCompletedSet))
      return { date: history[i].date, entry: e };
  }
  return null;
}
function bestSet(sets){
  let best = null;
  (sets || []).forEach(s => {
    const kg = parseFloat(String(s.kg).replace(",", ".")), r = parseInt(s.reps,10);
    if (isNaN(kg) || isNaN(r) || kg <= 0 || r <= 0) return;
    const e = epley(kg, r);
    if (!best || e > best.e) best = { kg, r, e };
  });
  return best;
}

/* ── GELUID, TRILLEN, SCHERM AAN ───────────────────────── */
let AC = null;
function unlockAudio(){
  try {
    if (!AC){ const C = window.AudioContext || window.webkitAudioContext; if (C) AC = new C(); }
    if (AC && AC.state === "suspended") AC.resume();
  } catch(e) {}
}
function beep(freq, dur, when){
  if (!AC) return;
  try {
    const t = AC.currentTime + (when || 0);
    const o = AC.createOscillator(), g = AC.createGain();
    o.type = "sine"; o.frequency.value = freq;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.35, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(AC.destination); o.start(t); o.stop(t + dur + 0.02);
  } catch(e) {}
}
const buzz = p => { try { navigator.vibrate && navigator.vibrate(p); } catch(e) {} };

function useTicker(active){
  const [, set] = useState(0);
  useEffect(() => {
    if (!active) return;
    const t = setInterval(() => set(x => x + 1), 250);
    return () => clearInterval(t);
  }, [active]);
}
function useWakeLock(){
  useEffect(() => {
    let lock = null;
    const req = async () => {
      try { if ("wakeLock" in navigator && document.visibilityState === "visible") lock = await navigator.wakeLock.request("screen"); } catch(e) {}
    };
    req();
    const onVis = () => { if (document.visibilityState === "visible") req(); };
    document.addEventListener("visibilitychange", onVis);
    return () => { document.removeEventListener("visibilitychange", onVis); try { lock && lock.release(); } catch(e) {} };
  }, []);
}

/* ── APP ───────────────────────────────────────────────── */
function App(){
  const [loaded, setLoaded] = useState(false);
  const [state, setState] = useState({ start: todayISO(), sessions: [], active: null, program: "base" });
  const [view, setView] = useState("home");
  const [detail, setDetail] = useState(null);
  const saveTimer = useRef(null);
  const latest = useRef(state);

  useEffect(() => {
    STORE.get(KEY).then(raw => {
      if (raw) { try { const s = JSON.parse(raw);
        const next = { start: s.start || todayISO(), sessions: s.sessions || [], active: s.active || null, program: s.program || "base", snowChecks: s.snowChecks || {} };
        latest.current = next; setState(next);
      } catch(e){} }
      setLoaded(true);
    });
  }, []);

  // direct opslaan als de app naar de achtergrond gaat
  useEffect(() => {
    const flush = () => {
      if (saveTimer.current){ clearTimeout(saveTimer.current); saveTimer.current = null; STORE.set(KEY, JSON.stringify(latest.current)); }
    };
    const onVis = () => { if (document.visibilityState === "hidden") flush(); };
    document.addEventListener("visibilitychange", onVis);
    window.addEventListener("pagehide", flush);
    return () => { document.removeEventListener("visibilitychange", onVis); window.removeEventListener("pagehide", flush); };
  }, []);

  const persist = useCallback(next => {
    latest.current = next;
    setState(next);
    clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(() => { saveTimer.current = null; STORE.set(KEY, JSON.stringify(next)); }, 400);
  }, []);

  const week = weekFrom(state.start);

  if (!loaded) return <div className="boot">Programma laden…</div>;

  if (view === "run" && state.active)
    return <Runner session={state.active} week={state.active.week || week} history={state.sessions}
      onChange={a => persist({...latest.current, active:a})}
      onQuit={() => setView("home")}
      onFinish={done => { persist({...latest.current, sessions:[...latest.current.sessions, done], active:null}); confetti(); setView("history"); window.scrollTo(0,0); }} />;

  if (view === "detail" && detail)
    return <ExerciseDetail exId={detail} history={state.sessions} onBack={() => setView("history")} />;

  const start = wid => {
    if (state.active && !confirm("Je hebt nog een onderbroken training. Die gooi je dan weg. Doorgaan?")) return;
    const w = findWorkout(wid);
    const snow = w && w.programId === SNOW_PROGRAM_ID
      ? { programId: SNOW_PROGRAM_ID, snowWeek: snowWeek(state.sessions, todayISO()) } : {};
    persist({...state, active:{ workoutId:wid, ...snow, date:todayISO(), started:new Date().toISOString(), week, block:0, rating:null, log:{} }});
    setView("run"); window.scrollTo(0,0);
  };

  return (
    <React.Fragment>
      {view === "home" && <Home state={state} week={week}
        onStart={start}
        onResume={() => setView("run")}
        onDiscard={() => { if (confirm("Onderbroken training weggooien?")) persist({...state, active:null}); }}
        onShiftWeek={d => persist({...state, start: addDays(state.start, -7*d)})}
        onProgram={key => persist({...state, program: key})}
        onCheck={(id, on) => persist({...state, snowChecks: {...(state.snowChecks || {}), [id]: on ? todayISO() : null}})} />}
      {view === "history" && <History state={state}
        onOpen={id => { setDetail(id); setView("detail"); window.scrollTo(0,0); }}
        onDelete={i => { if (confirm("Deze training verwijderen?")) persist({...state, sessions: state.sessions.filter((_,j) => j !== i)}); }}
        onImport={data => persist(data)} />}
      <Nav view={view} setView={setView} />
    </React.Fragment>
  );
}

const KIND = { rolls:"Foamrollen", interval:"Cardio", mobility:"Mobiliteit", strength:"Kracht", bodyweight:"Romp" };

/* ── KLEUR & PLEZIER ───────────────────────────────────── */
const WCOL = {
  A:{ c:"#FF6B4A", t:"#FFEDE7", g:"linear-gradient(135deg,#FF8A5B,#FF5A5F)" },
  B:{ c:"#7B5CFF", t:"#EFEAFF", g:"linear-gradient(135deg,#9A7BFF,#6A4CF5)" },
  C:{ c:"#0FB5A0", t:"#E1F6F2", g:"linear-gradient(135deg,#2BCBB4,#0A9E8C)" },
  S1:{ c:"#2563EB", t:"#E6EEFD", g:"linear-gradient(135deg,#4C8DF6,#1D4ED8)" },
  S2:{ c:"#0891B2", t:"#E0F4F8", g:"linear-gradient(135deg,#22B8D9,#0E7490)" },
  S3:{ c:"#4F46E5", t:"#ECEBFC", g:"linear-gradient(135deg,#7A73F0,#4338CA)" },
  "SB-A":{ c:"#2563EB", t:"#E6EEFD", g:"linear-gradient(135deg,#4C8DF6,#1D4ED8)" },
  "SB-B":{ c:"#0891B2", t:"#E0F4F8", g:"linear-gradient(135deg,#22B8D9,#0E7490)" },
};
const accentVars = id => { const w = WCOL[id] || WCOL.A; return { "--accent": w.c, "--accent-t": w.t }; };

function greeting(){
  const h = new Date().getHours();
  return h < 6 ? "Nachtbraker" : h < 12 ? "Goedemorgen" : h < 18 ? "Goedemiddag" : "Goedenavond";
}
const CHEERS = ["Lekker bezig!","Weer een stap sterker.","Zo bouw je het op.","Topsessie!","Die staat in de boeken."];

function confetti(colors){
  try {
    if (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const cv = document.createElement("canvas");
    const W = cv.width = innerWidth * devicePixelRatio, H = cv.height = innerHeight * devicePixelRatio;
    cv.style.cssText = "position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:99";
    document.body.appendChild(cv);
    const ctx = cv.getContext("2d"), cols = colors || ["#FF6B4A","#7B5CFF","#0FB5A0","#F4B526","#1FA45B"];
    const ps = Array.from({length:140}, () => ({
      x: W/2 + (Math.random()-.5)*W*.3, y: H*.35, vx:(Math.random()-.5)*28*devicePixelRatio, vy:(-Math.random()*26-8)*devicePixelRatio,
      s:(Math.random()*8+5)*devicePixelRatio, r:Math.random()*6, vr:(Math.random()-.5)*.4, c:cols[Math.floor(Math.random()*cols.length)] }));
    let t = 0;
    const step = () => {
      ctx.clearRect(0,0,W,H); t++;
      ps.forEach(p => { p.vy += .9*devicePixelRatio; p.vx *= .985; p.x += p.vx; p.y += p.vy; p.r += p.vr;
        ctx.save(); ctx.translate(p.x,p.y); ctx.rotate(p.r); ctx.fillStyle = p.c; ctx.globalAlpha = Math.max(0, 1 - t/110);
        ctx.fillRect(-p.s/2,-p.s/3,p.s,p.s*.6); ctx.restore(); });
      if (t < 110) requestAnimationFrame(step); else cv.remove();
    };
    requestAnimationFrame(step);
  } catch(e) {}
}

const Icon = {
  home: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M6.5 6.5v11M17.5 6.5v11M3 9.5v5M21 9.5v5M6.5 12h11"/></svg>,
  history: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M4 19V5M4 19h16M8 15l3-4 3 2 5-6"/></svg>,
};

function Ring({ value, max, color, children }){
  const r = 26, c = 2*Math.PI*r, f = Math.min(1, max ? value/max : 0);
  return (
    <div className="ring">
      <svg viewBox="0 0 62 62" width="62" height="62">
        <circle cx="31" cy="31" r={r} fill="none" stroke="#EFEAE2" strokeWidth="7" />
        <circle cx="31" cy="31" r={r} fill="none" stroke={color} strokeWidth="7" strokeLinecap="round"
          strokeDasharray={c} strokeDashoffset={c*(1-f)} transform="rotate(-90 31 31)" style={{transition:"stroke-dashoffset .6s"}} />
      </svg>
      <b>{children}</b>
    </div>
  );
}

function Nav({ view, setView }){
  return (
    <div className="foot"><div className="inner"><div className="nav">
      {[["home","Vandaag",Icon.home],["history","Voortgang",Icon.history]].map(([v,l,ic]) =>
        <button key={v} data-on={view===v?1:0} onClick={() => setView(v)}>{ic}{l}</button>)}
    </div></div></div>
  );
}

/* ── SNOWBOARD: week, opbouw en readiness ──────────────── */
function SnowPanel({ sessions, checks, onCheck }){
  const [open, setOpen] = useState(false);
  const started = sessions.some(isSnowSession);
  const sw = snowWeek(sessions, todayISO());
  const ph = snowPhase(sw);
  return (
    <div className="card snowpanel">
      <div style={{display:"flex",alignItems:"baseline",gap:10}}>
        <span className="pill" style={{background:"#E6EEFD",color:"#1D4ED8"}}>{SNOW_PROFILE.level}</span>
        <span style={{marginLeft:"auto",fontSize:12.5,color:"var(--mute)",fontWeight:600}}>{started ? "snowboardweek " + sw + " van 8" : "start met SB-A"}</span>
      </div>
      <div style={{fontFamily:"'Outfit',sans-serif",fontSize:19,fontWeight:700,margin:"8px 0 4px"}}>{ph.name}</div>
      <ul className="snowfacts">
        <li><b>Kracht</b>{ph.strength}</li>
        <li><b>Power</b>{ph.power}</li>
        <li><b>Conditie</b>{ph.conditioning}</li>
      </ul>
      <p className="snownote">{ph.note}</p>
      <p className="snowwarn">⚠️ {SNOW_PROFILE.warning} {SNOW_PROFILE.gap}. {SNOW_PROFILE.intensity}</p>
      <button className="snowmore" onClick={() => setOpen(!open)} aria-expanded={open}>{open ? "Minder tonen" : "Opbouw 8 weken en readiness-checks"}</button>
      {open && <React.Fragment>
        <table className="snowtable">
          <thead><tr><th>Week</th><th>Fase</th><th>Kracht · power · conditie</th></tr></thead>
          <tbody>{SNOW_PROGRESSION.map(p => {
            const on = started && sw >= p.weeks[0] && sw <= p.weeks[1];
            return <tr key={p.name} data-on={on ? 1 : 0}>
              <td>{p.weeks[0] === p.weeks[1] ? p.weeks[0] : p.weeks[0] + "–" + p.weeks[1]}</td>
              <td>{p.name}</td>
              <td>{p.strength} · {p.power} · {p.conditioning}</td>
            </tr>;
          })}</tbody>
        </table>
        <div className="eyebrow" style={{margin:"14px 0 8px"}}>Readiness-checks (geen medische test)</div>
        <div style={{display:"grid",gap:8}}>
          {SNOW_READINESS.map(c => {
            const done = !!checks[c.id];
            return <label key={c.id} className="snowcheck" data-on={done ? 1 : 0}>
              <input type="checkbox" checked={done} onChange={e => onCheck(c.id, e.target.checked)} />
              <span><b>{c.label}</b>{c.pass}{done && <em> · gehaald {fmtDate(checks[c.id])}</em>}</span>
            </label>;
          })}
        </div>
        <p className="snownote" style={{marginTop:12}}>Valt je vertrek niet in week 8? Gebruik de taper dan in je laatste 5–7 dagen voor vertrek: geen zware beentraining en geen nieuwe sprongen. Stop bij scherpe pijn of zwelling.</p>
      </React.Fragment>}
    </div>
  );
}

/* ── VANDAAG ───────────────────────────────────────────── */
function Home({ state, week, onStart, onResume, onDiscard, onShiftWeek, onProgram, onCheck }){
  const program = PROGRAMS.find(p => p.key === state.program) || PROGRAMS[0];
  const list = program.workouts;
  const dow = new Date().getDay();
  const ph = phaseFor(week);
  const last = state.sessions[state.sessions.length-1];
  const lastHere = state.sessions.filter(s => list.some(w => w.id === s.workoutId)).slice(-1)[0];
  const nextIdx = lastHere ? (list.findIndex(w => w.id === lastHere.workoutId) + 1) % list.length : 0;
  const nextId = list[nextIdx].id;
  const monday = addDays(todayISO(), -((dow + 6) % 7));
  const weekSessions = state.sessions.filter(s => s.date >= monday);
  const total = state.sessions.length;
  const [showWeek, setShowWeek] = useState(false);
  const phaseWeek = week <= 5 ? week : ph.deload ? 1 : ((week - 6) % 5) + 1;
  const phaseLen = week <= 5 ? 5 : ph.deload ? 1 : 4;
  const days = ["ma","di","wo","do","vr","za","zo"];
  const plannedDay = program.plan;

  return (
    <React.Fragment>
      <div className="bar">
        <div style={{flex:1}}>
          <div className="eyebrow">{greeting()}</div>
          <h1>Klaar om te trainen?</h1>
        </div>
      </div>
      <div className="pad" style={{display:"grid",gap:14}}>
        <div className="card">
          <div style={{display:"flex",alignItems:"center",gap:14}}>
            <Ring value={phaseWeek} max={phaseLen} color={ph.deload ? "var(--yellow)" : "#FF6B4A"}>{phaseWeek}/{phaseLen}</Ring>
            <div style={{flex:1}}>
              <span className="pill" style={{background: ph.deload ? "#FFF3D1" : "#FFEDE7", color: ph.deload ? "#8A6200" : "#E0482A"}}>{ph.name}</span>
              <div style={{fontFamily:"'Outfit',sans-serif",fontSize:20,fontWeight:700,marginTop:5}}>Week {week}</div>
            </div>
            <button onClick={() => setShowWeek(!showWeek)} style={{fontSize:12,color:"var(--mute)",fontWeight:600,padding:6}}>{showWeek ? "Klaar" : "Aanpassen"}</button>
          </div>
          <p style={{margin:"12px 0 0",fontSize:13.5,lineHeight:1.55,color:"#55515C"}}>{ph.note}</p>
          {showWeek &&
            <div className="stepper" style={{marginTop:12}}>
              <button onClick={() => week > 1 && onShiftWeek(-1)} aria-label="Week terug">−</button>
              <span className="num" style={{fontSize:20,fontWeight:700,minWidth:80,textAlign:"center"}}>week {week}</span>
              <button onClick={() => onShiftWeek(1)} aria-label="Week verder">+</button>
            </div>}
          <div className="weekdots">
            {days.map((d,i) => {
              const iso = addDays(monday, i);
              const s = weekSessions.find(x => x.date === iso);
              const col = s ? WCOL[s.workoutId] : null;
              const isToday = iso === todayISO();
              return (
                <div key={d} className={(isToday ? "today " : "") + (!s && plannedDay[i] ? "plan" : "")}>
                  <i style={col ? {background:col.c,color:"#fff"} : null}>{s ? tagOf(s.workoutId) : tagOf(plannedDay[i] || "")}</i>{d}
                </div>);
            })}
          </div>
        </div>

        <div className="stat">
          <div><b>{countThisWeek(state.sessions, list.map(w => w.id), monday)}<span style={{fontSize:15,color:"var(--mute)"}}>/{program.perWeek}</span></b><span>{program.key === "snow" ? "snowboard deze week" : "deze week"}</span></div>
          <div><b>{total}</b><span>totaal</span></div>
          <div><b>{last ? (last.rating || "–") : "–"}</b><span>laatste cijfer</span></div>
        </div>

        {state.active && (() => {
          const w = findWorkout(state.active.workoutId) || PROGRAM[0];
          const col = WCOL[w.id];
          return (
            <div className="card" style={{...accentVars(w.id), borderColor:col.c}}>
              <span className="pill" style={{background:col.t,color:col.c}}>Onderbroken</span>
              <div style={{margin:"8px 0 14px",fontSize:15}}>
                <strong>{w.name}</strong> · blok {state.active.block+1} van {w.blocks.length} · begonnen {fmtDate(state.active.date)}
              </div>
              <button className="btn" onClick={onResume}>Verder waar je was</button>
              <button className="btn ghost" style={{marginTop:8}} onClick={onDiscard}>Weggooien</button>
            </div>);
        })()}

        <div>
          <div className="progtabs" role="tablist" aria-label="Programma">
            {PROGRAMS.map(p =>
              <button key={p.key} type="button" role="tab" aria-selected={p.key === program.key} data-on={p.key === program.key ? 1 : 0}
                onClick={() => onProgram(p.key)}>
                {p.key === "snow" ? "🏂 " : ""}{p.name}<small>{p.flow}</small>
              </button>)}
          </div>
          {program.key === "snow" && <SnowPanel sessions={state.sessions} checks={state.snowChecks || {}} onCheck={onCheck} />}
          <div style={{display:"grid",gap:12}}>
            {list.map(w => {
              const lastW = state.sessions.slice().reverse().find(s => s.workoutId === w.id);
              const isNext = nextId === w.id;
              const col = WCOL[w.id];
              return (
                <div key={w.id} className="card" style={isNext ? {background:col.g,color:"#fff",boxShadow:"0 10px 28px " + col.c + "55"} : null}>
                  <div className="wcard">
                    <div className="badge" style={isNext ? {background:"rgba(255,255,255,.22)",color:"#fff"} : {background:col.t,color:col.c}}>{tagOf(w.id)}</div>
                    <div style={{flex:1}}>
                      {isNext && <div style={{fontSize:11,fontWeight:700,letterSpacing:".1em",textTransform:"uppercase",opacity:.85}}>Volgende</div>}
                      <div style={{fontFamily:"'Outfit',sans-serif",fontSize:19,fontWeight:700}}>{w.focus}</div>
                      <div style={{fontSize:13,opacity: isNext ? .85 : 1,color: isNext ? "#fff" : "var(--mute)",marginTop:2}}>
                        {lastW ? "Laatst " + fmtDate(lastW.date) + " · cijfer " + (lastW.rating || "–") : "Nog niet gedaan"}
                      </div>
                    </div>
                  </div>
                  <button className="btn" style={isNext ? {marginTop:14,background:"#fff",color:col.c,boxShadow:"none"} : {marginTop:14,background:col.t,color:col.c,boxShadow:"none"}}
                    onClick={() => onStart(w.id)}>
                    {isNext ? "Start " + w.name + " →" : "Start deze"}
                  </button>
                </div>);
            })}
          </div>
        </div>
        <p style={{fontSize:12.5,color:"var(--mute)",lineHeight:1.6,margin:"4px 2px 0"}}>
          Mis je een dag? Schuif gewoon door: de app houdt {program.flow} aan. Laat wel een rustdag tussen twee trainingen.
        </p>
      </div>
    </React.Fragment>
  );
}

/* ── TRAINING AFLOPEN ──────────────────────────────────── */
function Runner({ session, week, history, onChange, onQuit, onFinish }){
  const workout = findWorkout(session.workoutId) || PROGRAM[0];
  const blocks = workout.blocks;
  const sw = session.snowWeek;   // alleen gezet bij snowboardtrainingen
  const [rest, setRest] = useState(null); // {end,total}
  const [showFinish, setShowFinish] = useState(false);
  const isLast = session.block >= blocks.length - 1;
  useWakeLock();
  useTicker(!!rest);

  const left = rest ? Math.max(0, Math.ceil((rest.end - Date.now()) / 1000)) : 0;
  const warned = useRef(false);
  useEffect(() => {
    if (!rest) return;
    if (left === 3 && !warned.current){ warned.current = true; beep(660,.08); }
    if (left === 0){ beep(880,.2); beep(1175,.3,.25); buzz([180,80,180]); setRest(null); }
  }, [rest, left]);

  const startRest = secs => { unlockAudio(); warned.current = false; if (secs > 0) setRest({ end: Date.now() + secs*1000, total: secs }); };
  const addRest = s => setRest(r => r ? { end: r.end + s*1000, total: r.total + s } : r);

  const setEntry = (exId, patch) => {
    const cur = session.log[exId] || { sets:[], diff:null, note:"" };
    onChange({...session, log:{...session.log, [exId]:{...cur, ...patch}}});
  };

  if (showFinish)
    return <div style={accentVars(workout.id)}><Finish session={session} workout={workout} history={history}
      onBack={() => setShowFinish(false)}
      onSave={(rating, note) => onFinish({...session, rating, note, finished:new Date().toISOString(),
        minutes: session.started ? Math.round((Date.now() - new Date(session.started)) / 60000) : null})} /></div>;

  const block = blocks[session.block];
  const go = b => { onChange({...session, block:b}); window.scrollTo(0,0); };

  const col = WCOL[workout.id];
  return (
    <div style={accentVars(workout.id)}>
      <div className="bar">
        <button className="back" onClick={onQuit} aria-label="Terug">‹</button>
        <div style={{flex:1}}>
          <div className="eyebrow" style={{color:col.c}}>{workout.name} · blok {session.block+1}/{blocks.length}</div>
          <h1>{block.label}</h1>
        </div>
        <div className="badge" style={{width:44,height:44,borderRadius:14,fontSize:22,background:col.g,color:"#fff"}}>{tagOf(workout.id)}</div>
      </div>

      <div style={{display:"flex",gap:5,padding:"4px 18px 8px"}}>
        {blocks.map((b,i) =>
          <button key={i} onClick={() => go(i)} aria-label={"Naar blok " + (i+1) + ": " + b.label} style={{flex: i === session.block ? 2.2 : 1,padding:"6px 0",transition:"flex .3s"}}>
            <div style={{height:8,borderRadius:4,
              background: i < session.block ? "var(--green)" : i === session.block ? col.c : "#E6E0D6"}} />
          </button>)}
      </div>

      <div className="pad" style={{display:"grid",gap:16}}>
        {block.items.length > 1 && block.label === "Kracht" &&
          <div style={{fontSize:13,color:"#55515C",lineHeight:1.5,background:col.t,borderRadius:14,padding:"10px 13px"}}>
            <strong style={{color:col.c}}>Superset</strong> — wissel af tussen de twee oefeningen. Eén gewicht voor alle series. Na elke ✓ start de rusttimer.
          </div>}
        {block.items.map(item =>
          <ExerciseCard key={item.id} item={item.id === "bike_int" && sw ? {...item, rounds: snowPhase(sw).bikeRounds} : item}
            week={week} sw={sw} history={history}
            entry={session.log[item.id]}
            onSet={patch => setEntry(item.id, patch)}
            onRest={() => startRest(item.rest || 0)} />)}

        <button className="btn" onClick={() => { if (isLast) setShowFinish(true); else go(session.block+1); }}>
          {isLast ? "Training afronden" : "Naar blok " + (session.block+2) + ": " + blocks[session.block+1].label}
        </button>
        {session.block > 0 &&
          <button className="btn ghost" onClick={() => go(session.block-1)}>Vorig blok</button>}
        <p style={{fontSize:12.5,color:"var(--mute)",textAlign:"center",margin:0,lineHeight:1.6}}>
          Alles wordt automatisch bewaard. Je scherm blijft aan zolang je traint.
        </p>
      </div>

      <div className="foot"><div className="inner">
        {rest ? (
          <React.Fragment>
            <div className="timerbar"><i style={{width:(left/rest.total*100)+"%"}} /></div>
            <div style={{display:"flex",alignItems:"center",gap:12}}>
              <span className="num" style={{fontSize:34,fontWeight:800,minWidth:70,color:col.c,paddingLeft:6}}>
                {Math.floor(left/60)}:{pad2(left%60)}
              </span>
              <span style={{flex:1,fontSize:13,color:"var(--mute)",fontWeight:600}}>{left <= 5 ? "Klaar maken…" : "Even op adem komen"}</span>
              <button onClick={() => setRest(null)} style={{fontSize:13,color:"var(--mute)",fontWeight:600,padding:8}}>Overslaan</button>
              <button onClick={() => addRest(15)} style={{fontSize:13,color:"var(--blue)",fontWeight:600,padding:8}}>+15s</button>
            </div>
          </React.Fragment>
        ) : (
          <div style={{display:"flex",gap:8}}>
            {[30,60,90,120].map(s =>
              <button key={s} className="btn ghost" style={{padding:12,fontSize:14,background:"var(--soft)",boxShadow:"none"}} onClick={() => startRest(s)}>{s < 120 ? s + "s" : "2m"}</button>)}
          </div>
        )}
      </div></div>
    </div>
  );
}

/* ── INTERVALTIMER ─────────────────────────────────────── */
function IntervalTimer({ item, onDone }){
  const rounds = intervalRounds(item);
  const phases = [];
  for (let r = 1; r <= rounds; r++){ phases.push({k:"op",d:item.work,r}); phases.push({k:"af",d:item.off,r}); }
  const total = phases.reduce((a,p) => a + p.d, 0);
  const [t0, setT0] = useState(null);
  const [paused, setPaused] = useState(null);
  const running = t0 !== null && paused === null;
  useTicker(running);
  useWakeLock();

  const el = t0 === null ? 0 : paused !== null ? paused : (Date.now() - t0) / 1000;
  let idx = 0, acc = 0;
  while (idx < phases.length && el >= acc + phases[idx].d){ acc += phases[idx].d; idx++; }
  const finished = t0 !== null && idx >= phases.length;
  const cur = phases[Math.min(idx, phases.length-1)];
  const remain = finished ? 0 : Math.ceil(acc + cur.d - el);

  const lastIdx = useRef(-1), lastRem = useRef(null);
  useEffect(() => {
    if (t0 === null){ lastIdx.current = -1; return; }
    if (idx !== lastIdx.current){
      lastIdx.current = idx;
      if (finished){ beep(880,.15); beep(880,.15,.2); beep(1320,.35,.4); buzz([200,100,200,100,300]); setT0(null); setPaused(null); onDone(); return; }
      if (phases[idx].k === "op"){ beep(1046,.2); buzz(150); } else { beep(523,.3); buzz(60); }
    }
    if (remain !== lastRem.current){ lastRem.current = remain; if (remain > 0 && remain <= 3 && running) beep(660,.06); }
  }, [idx, t0, finished, remain]);

  const start = () => { unlockAudio(); setT0(Date.now()); setPaused(null); };
  const pause = () => setPaused(el);
  const resume = () => { setT0(Date.now() - paused*1000); setPaused(null); };
  const stop = () => { setT0(null); setPaused(null); };

  if (t0 === null)
    return <button className="btn" style={{marginTop:14}} onClick={start}>▶ Start intervaltimer · {Math.round(total/60*10)/10} min</button>;

  const op = cur.k === "op";
  return (
    <div className="itimer" style={{background: op ? "linear-gradient(135deg,#FF8A5B,#F2453D)" : "linear-gradient(135deg,#4FA3FF,#3A6FE0)"}}>
      <div style={{display:"flex",alignItems:"baseline",gap:12}}>
        <span className="ph" style={{flex:1}}>{op ? "🔥 Gas erop!" : "😮‍💨 Rustig aan"}</span>
        <span className="num" style={{fontSize:16,opacity:.85}}>ronde {cur.r}/{rounds}</span>
      </div>
      <div className="big num" style={{margin:"8px 0 12px"}}>{remain}</div>
      <div className="timerbar"><i style={{width:(el/total*100)+"%"}} /></div>
      <div style={{display:"flex",gap:8}}>
        {paused === null
          ? <button className="btn ghost small" onClick={pause}>Pauze</button>
          : <button className="btn small" onClick={resume}>Verder</button>}
        <button className="btn ghost small" onClick={stop}>Stop</button>
      </div>
    </div>
  );
}

/* ── OEFENINGKAART ─────────────────────────────────────── */
function ExerciseCard({ item, week, sw, history, entry, onSet, onRest }){
  const ex = LIB[item.id];
  const [open, setOpen] = useState(false);
  const sugg = suggest(item, week, history, sw);
  const bwTarget = ex.k === "bodyweight" ? targetBW(item, history) : null;
  const prev = lastPerformance(item.id, history);
  const nSets = setsFor(item, week, sw) || 1;
  const logsWeight = ex.k === "strength";
  const logsReps = ex.k === "strength" || ex.k === "bodyweight";
  const isMob = ex.k === "mobility";
  const isInt = ex.k === "interval";
  const diff = (entry && entry.diff) || null;
  const note = (entry && entry.note) || "";

  const sets = (entry && entry.sets && entry.sets.length === nSets)
    ? entry.sets
    : Array.from({length:nSets}, (_,i) => (entry && entry.sets && entry.sets[i]) || {kg:"",reps:""});

  const put = patch => onSet(Object.assign({ sets, diff, note }, patch));
  const update = (i, field, val) => put({ sets: sets.map((s,j) => j === i ? {...s, [field]:val} : s) });

  const target = item.secs || item.distanceM || item.max || item.reps || "";
  const kgPh = i => {
    if (!logsWeight) return "";
    for (let j = i-1; j >= 0; j--) if (sets[j].kg !== "") return sets[j].kg;   // zelfde gewicht als vorige serie
    return sugg ? String(sugg.kg) : "";
  };
  const repPh = i => (prev && prev.entry.sets[i] && prev.entry.sets[i].reps) || String(target);

  const tick = i => {
    const s = sets[i];
    if (s.done){ update(i, "done", false); return; }
    const filled = {...s, done:true,
      kg: logsWeight && s.kg === "" ? kgPh(i) : s.kg,
      reps: logsReps && s.reps === "" ? repPh(i) : s.reps };
    put({ sets: sets.map((x,j) => j === i ? filled : x) });
    onRest();
  };

  const doneCount = sets.filter(s => s.done).length;
  const complete = (logsReps || isMob) ? doneCount === nSets && !!diff : !!diff || !!(entry && entry.done);

  const prevSummary = prev
    ? prev.entry.sets.filter(s => s.kg || s.reps).map(s => (s.kg ? fmtKg(parseFloat(s.kg)) + " × " : "") + (s.reps || "?")).join(", ")
    : "";

  const diffs = logsReps
    ? [["makkelijk","3+ over","makkelijk"],["middel","1–2 over","goed"],["zwaar","0 over","grens"]]
    : [["makkelijk","Makkelijk",""],["middel","Middel",""],["zwaar","Zwaar",""]];

  return (
    <div className={"page" + (complete ? " done" : "")}>
      <div style={{display:"flex",alignItems:"flex-start",gap:10}}>
        <div style={{flex:1}}>
          <span className="pill" style={{background: complete ? "#E3F5EA" : "var(--soft)", color: complete ? "var(--green)" : "var(--papermute)", marginBottom:7}}>
            {complete ? "✓ Gedaan" : KIND[ex.k]}
          </span>
          <h2>{ex.n}</h2>
          <div className="sub" style={{fontSize:13.5,marginTop:5}}>
            {prescription(item, week, sw)}{item.rest ? " · rust " + item.rest + " sec" : ""}
          </div>
        </div>
        <button className="howto-toggle" data-on={open ? 1 : 0} onClick={() => setOpen(!open)} aria-expanded={open} aria-label={open ? "Uitleg sluiten" : "Uitleg en afbeelding tonen"}>
          {open ? "×" : <React.Fragment><span aria-hidden="true">▶</span> Hoe?</React.Fragment>}
        </button>
      </div>

      {open &&
        <div className="howto">
          {hasFigure(item.id) && <ExerciseFigure id={item.id} />}
          <p>{ex.c}</p>
        </div>}

      {(prev || sugg || bwTarget) &&
        <div className="sugg">
          {sugg &&
            <div>
              <strong>🎯 {fmtKg(sugg.kg)} kg</strong> <span style={{marginLeft:4}}>{sugg.why}</span>
            </div>}
          {bwTarget && <div><strong style={{fontSize:15}}>🎯 Doel</strong> <span style={{marginLeft:4}}>{bwTarget.replace(/^doel: /,"")}</span></div>}
          {prev &&
            <div style={{marginTop:4,fontSize:12.5}}>
              Vorige keer ({fmtDate(prev.date)}): {prevSummary || "geen cijfers"}
              {prev.entry.diff &&
                <span style={{marginLeft:6,whiteSpace:"nowrap"}}><span className="dot" style={{background:DIFFCOLOR[prev.entry.diff]}} /> {prev.entry.diff}</span>}
            </div>}
        </div>}

      {item.cue && <div className="hint">⚠️ {item.cue}</div>}
      {item.alt && LIB[item.alt] &&
        <div className="hint">Geen slee? Doe {LIB[item.alt].n.toLowerCase()} ({LIB[item.alt].c.split(".")[0].toLowerCase()}). Ook geen kabel? Dan de laterale band walk.</div>}
      {item.warm && sugg && !(sw ? snowLoadPhase(sw) : phaseFor(week)).deload &&
        <div className="hint">🔥 Eerst 1 opwarmserie: 8 herhalingen op ±{fmtKg(Math.max(ex.inc, roundTo(sugg.kg*0.5, ex.inc)))} kg. Telt niet mee.</div>}

      {logsReps &&
        <React.Fragment>
          <hr className="sep" />
          <div className="grid">
            {sets.map((s,i) => {
              const prevKg = prev && prev.entry.sets[i] ? prev.entry.sets[i].kg : "";
              const prevReps = prev && prev.entry.sets[i] ? prev.entry.sets[i].reps : "";
              const kg = parseFloat(s.kg), pk = parseFloat(prevKg), r = parseInt(s.reps,10), pr = parseInt(prevReps,10);
              const beat = !isNaN(r) && ((logsWeight && !isNaN(kg) && !isNaN(pk) && (kg > pk || (kg === pk && r > pr))) || (!logsWeight && !isNaN(pr) && r > pr));
              return (
                <div className={"setrow" + (logsWeight ? "" : " nokg")} key={i}>
                  <span className="setno">{i+1}</span>
                  {logsWeight &&
                    <div className="field">
                      <input type="number" inputMode="decimal" step="0.25" value={s.kg} placeholder={kgPh(i)}
                        onChange={e => update(i,"kg",e.target.value)} aria-label={"Serie " + (i+1) + " gewicht"} />
                      <span className="unit">kg</span>
                    </div>}
                  <div className={"field" + (beat ? " beat" : "")}>
                    <input type="number" inputMode="numeric" value={s.reps} placeholder={repPh(i)}
                      onChange={e => update(i,"reps",e.target.value)} aria-label={"Serie " + (i+1) + " herhalingen"} />
                    <span className="unit">{item.secs ? "sec" : item.distanceM ? "m" : "hh"}</span>
                  </div>
                  <button className="check" data-on={s.done?1:0} onClick={() => tick(i)} aria-label={"Serie " + (i+1) + " klaar"}>✓</button>
                </div>);
            })}
          </div>
          <div style={{fontSize:11.5,color:"var(--papermute)",marginTop:8}}>
            Tik ✓ na elke serie: lege vakjes worden gevuld met het grijze getal en de rust start.
          </div>
        </React.Fragment>}

      {isMob &&
        <React.Fragment>
          <hr className="sep" />
          <div className="chips">
            {sets.map((s,i) =>
              <button key={i} data-on={s.done?1:0} onClick={() => tick(i)}>{s.done ? "✓ " : ""}Serie {i+1}</button>)}
          </div>
        </React.Fragment>}

      {isInt && <IntervalTimer item={item} onDone={() => put({ done:true })} />}

      <hr className="sep" />
      {logsReps && <div className="qlabel">Hoeveel herhalingen had je in de laatste serie nog over?</div>}
      <div className="diff">
        {diffs.map(([v,l,sm]) =>
          <button key={v} data-v={v} data-on={diff === v ? 1 : 0} onClick={() => put({ diff: diff === v ? null : v })}>
            {l}{sm && <small>{sm}</small>}
          </button>)}
      </div>

      <textarea className="note" rows={1} style={{marginTop:10}}
        placeholder={isInt ? "Weerstandsniveau / afstand…" : "Opmerking bij deze oefening…"}
        value={note} onChange={e => put({ note:e.target.value })} />
    </div>
  );
}

/* ── AFRONDEN ──────────────────────────────────────────── */
function Finish({ session, workout, history, onBack, onSave }){
  const [rating, setRating] = useState(session.rating || null);
  const [note, setNote] = useState(session.note || "");
  const log = session.log;
  const ids = Object.keys(log);
  const setsDone = ids.reduce((a,k) => a + (log[k].sets || []).filter(isCompletedSet).length, 0);
  const volume = calculateCompletedVolume(log);
  const minutes = session.started ? Math.round((Date.now() - new Date(session.started)) / 60000) : null;

  const prs = ids.filter(id => LIB[id] && LIB[id].k === "strength").map(id => {
    const now = bestSet(log[id].sets.filter(isCompletedSet));
    if (!now) return null;
    let before = null;
    history.forEach(h => { const b = h.log[id] && bestSet(h.log[id].sets.filter(isCompletedSet)); if (b && (!before || b.e > before.e)) before = b; });
    return before && now.e > before.e + 0.01 ? { id, now } : null;
  }).filter(Boolean);

  const [cheer] = useState(() => CHEERS[Math.floor(Math.random()*CHEERS.length)]);
  useEffect(() => { if (prs.length) confetti(); }, []);
  const missing = [];
  workout.blocks.forEach(b => b.items.forEach(it => {
    if (LIB[it.id].k === "strength" && !(log[it.id] && log[it.id].diff)) missing.push(LIB[it.id].n);
  }));

  return (
    <React.Fragment>
      <div className="bar">
        <button className="back" onClick={onBack} aria-label="Terug">‹</button>
        <div style={{flex:1}}><div className="eyebrow" style={{color:"var(--accent)"}}>{workout.name}</div><h1>Afronden</h1></div>
      </div>
      <div className="pad" style={{display:"grid",gap:18}}>
        <div className="card" style={{background:WCOL[workout.id].g,color:"#fff",textAlign:"center",padding:"22px 16px"}}>
          <div style={{fontSize:40,lineHeight:1}}>{prs.length ? "🏆" : "💪"}</div>
          <div style={{fontFamily:"'Outfit',sans-serif",fontSize:24,fontWeight:800,marginTop:8}}>{cheer}</div>
          <div style={{fontSize:13.5,opacity:.9,marginTop:4}}>{workout.focus} zit erop.</div>
        </div>
        <div className="stat">
          <div><b>{minutes != null ? minutes : "–"}</b><span>minuten</span></div>
          <div><b>{setsDone}</b><span>series</span></div>
          <div><b>{Math.round(volume)}</b><span>kg volume</span></div>
        </div>

        {prs.length > 0 &&
          <div className="card" style={{background:"#E6F6EC"}}>
            <div className="eyebrow" style={{color:"var(--green)",marginBottom:8}}>🏆 Nieuw record</div>
            {prs.map(p =>
              <div key={p.id} style={{fontSize:14,lineHeight:1.7}}>{LIB[p.id].n}: <strong>{fmtKg(p.now.kg)} kg × {p.now.r}</strong></div>)}
          </div>}

        {missing.length > 0 &&
          <div className="card" style={{background:"#FFF6DC",color:"#6B5A2E",fontSize:13.5,lineHeight:1.6}}>
            Nog geen zwaarte gekozen bij: {missing.join(", ")}. Zonder die keuze kan de app je volgende gewicht minder goed voorstellen.
          </div>}

        <div>
          <div className="eyebrow" style={{marginBottom:10}}>Welk cijfer geef je deze training?</div>
          <div className="rating">
            {[1,2,3,4,5,6,7,8,9,10].map(n =>
              <button key={n} className="num" data-on={rating === n ? 1 : 0} onClick={() => setRating(n)}>{n}</button>)}
          </div>
        </div>
        <textarea className="note" rows={2} style={{background:"#fff",boxShadow:"var(--shadow)"}}
          placeholder="Hoe ging het? Slaap, energie, pijntjes…" value={note} onChange={e => setNote(e.target.value)} />
        <button className="btn" disabled={!rating} onClick={() => onSave(rating, note)}>Training opslaan 🎉</button>
        <button className="btn ghost" onClick={onBack}>Terug naar de training</button>
      </div>
    </React.Fragment>
  );
}

/* ── HISTORIE ──────────────────────────────────────────── */
function History({ state, onOpen, onDelete, onImport }){
  const fileRef = useRef(null);
  const sessions = state.sessions.slice().reverse();
  const trained = new Set(state.sessions.map(s => s.date)).size;
  const exIds = Array.from(new Set([].concat.apply([], state.sessions.map(s => Object.keys(s.log)))))
    .filter(id => LIB[id] && LIB[id].k === "strength")
    .sort((a,b) => LIB[a].n.localeCompare(LIB[b].n));

  const exportData = () => {
    const blob = new Blob([JSON.stringify(state,null,2)], {type:"application/json"});
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "trainingslog-" + todayISO() + ".json";
    a.click();
  };
  const importData = e => {
    const f = e.target.files[0];
    if (!f) return;
    const r = new FileReader();
    r.onload = () => {
      try {
        const d = JSON.parse(r.result);
        if (isValidTrainingBackup(d)) {
          if (confirm("Je huidige logboek wordt vervangen door deze back-up (" + d.sessions.length + " trainingen). Doorgaan?"))
            onImport({ start:d.start||todayISO(), sessions:d.sessions, active:d.active||null });
        } else alert("Dit bestand bevat geen geldige trainingsback-up of is beschadigd.");
      } catch(err) { alert("Dit bestand kon niet gelezen worden."); }
      e.target.value = "";
    };
    r.readAsText(f);
  };

  return (
    <React.Fragment>
      <div className="bar">
        <div style={{flex:1}}>
          <div className="eyebrow">{trained} trainingsdagen gelogd</div>
          <h1>Jouw voortgang</h1>
        </div>
      </div>
      <div className="pad" style={{display:"grid",gap:20}}>
        {!sessions.length &&
          <div className="card" style={{textAlign:"center",padding:"28px 18px"}}>
            <div style={{fontSize:40}}>🌱</div>
            <div style={{fontSize:15,lineHeight:1.6,color:"var(--mute)",marginTop:8}}>
              Nog niets gelogd. Zodra je je eerste training afrondt, zie je hier je cijfers en je progressie per oefening.
            </div>
          </div>}

        {exIds.length > 0 &&
          <div>
            <div className="eyebrow" style={{marginBottom:10}}>Progressie per oefening</div>
            <div style={{display:"grid",gap:8}}>
              {exIds.map(id => {
                const pts = state.sessions.filter(s => s.log[id])
                  .map(s => Math.max(0, ...s.log[id].sets.filter(isCompletedSet).map(x => parseFloat(String(x.kg).replace(",", ".")) || 0)))
                  .filter(n => n > 0);
                if (!pts.length) return null;
                const delta = pts.length > 1 ? clean(pts[pts.length-1] - pts[0]) : 0;
                return (
                  <button key={id} className="card" style={{textAlign:"left",display:"flex",alignItems:"center",gap:12,padding:"13px 16px"}} onClick={() => onOpen(id)}>
                    <Spark pts={pts} />
                    <span style={{flex:1,fontSize:14.5,fontWeight:600}}>{LIB[id].n}</span>
                    <span className="num" style={{fontSize:20,fontWeight:700}}>{fmtKg(pts[pts.length-1])} kg</span>
                    {delta > 0 && <span className="pill" style={{background:"#E3F5EA",color:"var(--green)"}}>+{fmtKg(delta)}</span>}
                    <span style={{color:"var(--mute)"}}>›</span>
                  </button>);
              })}
            </div>
          </div>}

        <div>
          <div className="eyebrow" style={{marginBottom:10}}>Trainingen</div>
          <div style={{display:"grid",gap:8}}>
            {sessions.map((s,i) => {
              const w = findWorkout(s.workoutId) || {};
              const col = WCOL[s.workoutId] || WCOL.A;
              const diffs = Object.keys(s.log).map(k => s.log[k].diff).filter(Boolean);
              const notes = Object.keys(s.log).filter(k => s.log[k].note);
              return (
                <div key={i} className="card">
                  <div style={{display:"flex",alignItems:"center",gap:12}}>
                    <div className="badge" style={{width:44,height:44,borderRadius:14,fontSize:20,background:col.t,color:col.c}}>{tagOf(s.workoutId)}</div>
                    <div style={{flex:1}}>
                      <div style={{fontSize:15,fontWeight:700}}>{w.focus}</div>
                      <div style={{fontSize:13,color:"var(--mute)",marginTop:3}}>
                        {fmtDate(s.date)} · week {s.week}{s.minutes ? " · " + s.minutes + " min" : ""}
                      </div>
                    </div>
                    <span className="num" style={{fontSize:28,fontWeight:800,color:col.c}}>{s.rating}</span>
                  </div>
                  <div style={{display:"flex",gap:4,marginTop:12,flexWrap:"wrap"}}>
                    {diffs.map((d,j) => <span key={j} className="dot" style={{background:DIFFCOLOR[d]}} />)}
                  </div>
                  {s.note && <div style={{fontSize:13,color:"var(--chalk)",marginTop:8,lineHeight:1.5}}>{s.note}</div>}
                  {notes.map(id =>
                    <div key={id} style={{fontSize:13,color:"var(--mute)",marginTop:8,lineHeight:1.5}}>
                      <em>{LIB[id] ? LIB[id].n : id}:</em> {s.log[id].note}
                    </div>)}
                  <button onClick={() => onDelete(state.sessions.length-1-i)} style={{fontSize:12,color:"var(--mute)",marginTop:10,padding:"4px 0"}}>Verwijderen</button>
                </div>);
            })}
          </div>
        </div>

        <div style={{display:"grid",gap:8}}>
          {sessions.length > 0 && <button className="btn ghost" onClick={exportData}>Logboek downloaden als back-up</button>}
          <button className="btn ghost" onClick={() => fileRef.current.click()}>Back-up terugzetten</button>
          <input ref={fileRef} type="file" accept="application/json,.json" style={{display:"none"}} onChange={importData} />
        </div>
      </div>
    </React.Fragment>
  );
}

/* ── PROGRESSIE PER OEFENING ───────────────────────────── */
function Spark({ pts }){
  const W = 44, H = 26;
  if (pts.length < 2) return <div style={{width:W,height:H,borderRadius:8,background:"var(--soft)"}} />;
  const max = Math.max.apply(null, pts), min = Math.min.apply(null, pts), span = (max - min) || 1;
  const d = pts.map((v,i) => (i ? "L" : "M") + (2 + i/(pts.length-1)*(W-4)).toFixed(1) + " " + (H - 3 - (v-min)/span*(H-6)).toFixed(1)).join(" ");
  const up = pts[pts.length-1] >= pts[0];
  return <svg width={W} height={H} viewBox={"0 0 " + W + " " + H} aria-hidden="true"><path d={d} fill="none" stroke={up ? "#1FA45B" : "#EE5146"} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" /></svg>;
}

function Chart({ rows, field, color }){
  const W = 320, H = 150, PX = 34, PY = 16;
  const vals = rows.map(r => r[field]);
  const max = Math.max.apply(null, vals), min = Math.min.apply(null, vals);
  const span = (max - min) || 1;
  const x = i => PX + (i / Math.max(1, rows.length-1)) * (W - PX - 12);
  const y = v => PY + (1 - (v - min) / span) * (H - PY*2);
  const d = rows.map((r,i) => (i ? "L" : "M") + x(i).toFixed(1) + " " + y(r[field]).toFixed(1)).join(" ");
  return (
    <svg viewBox={"0 0 " + W + " " + H} style={{width:"100%",height:"auto",display:"block"}} role="img" aria-label="Progressie per training">
      {[max, (max+min)/2, min].map((v,i) =>
        <g key={i}>
          <line x1={PX} x2={W-12} y1={y(v)} y2={y(v)} stroke="#ECE7DF" strokeWidth="1" strokeDasharray="3 4" />
          <text x="4" y={y(v)+4} fill="#86828E" fontSize="10" fontFamily="Inter,sans-serif">{Math.round(v*10)/10}</text>
        </g>)}
      <path d={d} fill="none" stroke={color} strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" />
      {rows.map((r,i) => <circle key={i} cx={x(i)} cy={y(r[field])} r="3.5" fill={color} />)}
    </svg>
  );
}

function ExerciseDetail({ exId, history, onBack }){
  const ex = LIB[exId];
  const rows = history.filter(s => s.log[exId]).map(s => {
    const kgs = s.log[exId].sets.filter(isCompletedSet).map(x => parseFloat(String(x.kg).replace(",", "."))).filter(n => !isNaN(n));
    const b = bestSet(s.log[exId].sets.filter(isCompletedSet));
    return {
      date: fmtDate(s.date),
      kg: kgs.length ? Math.max.apply(null,kgs) : 0,
      e1rm: b ? Math.round(b.e * 10) / 10 : 0,
      diff: s.log[exId].diff,
      reps: s.log[exId].sets.filter(isCompletedSet).map(x => parseInt(x.reps,10) || 0).join(", "),
      note: s.log[exId].note
    };
  }).filter(r => r.kg > 0);
  const [mode, setMode] = useState("kg");
  return (
    <React.Fragment>
      <div className="bar">
        <button className="back" onClick={onBack} aria-label="Terug">‹</button>
        <div style={{flex:1}}><div className="eyebrow">Progressie</div><h1 style={{fontSize:22}}>{ex.n}</h1></div>
      </div>
      <div className="pad" style={{display:"grid",gap:18}}>
        {rows.length > 1 ? (
          <div className="card">
            <div style={{display:"flex",gap:6,marginBottom:12}}>
              {[["kg","Zwaarste gewicht"],["e1rm","Geschatte max (1RM)"]].map(([k,l]) =>
                <button key={k} onClick={() => setMode(k)} style={{fontSize:12,fontWeight:600,padding:"6px 10px",borderRadius:8,
                  background: mode === k ? "var(--accent-t)" : "transparent", color: mode === k ? "var(--accent)" : "var(--mute)"}}>{l}</button>)}
            </div>
            <Chart rows={rows} field={mode} color={mode === "kg" ? "#FF6B4A" : "#1FA45B"} />
            {mode === "e1rm" && <div style={{fontSize:12,color:"var(--mute)",marginTop:8,lineHeight:1.5}}>
              Combineert gewicht en herhalingen in één getal. Stijgt deze lijn, dan word je sterker — ook als het gewicht gelijk blijft.</div>}
          </div>
        ) : (
          <div className="card" style={{color:"var(--mute)",fontSize:14,lineHeight:1.6}}>Na twee trainingen verschijnt hier je lijn.</div>
        )}
        {ex.old && <div style={{fontSize:13,color:"var(--mute)"}}>In je vorige app: {ex.old}</div>}
        <div style={{display:"grid",gap:8}}>
          {rows.slice().reverse().map((r,i) =>
            <div key={i} className="card" style={{display:"flex",alignItems:"center",gap:12}}>
              <span className="dot" style={{background:DIFFCOLOR[r.diff] || "var(--line)"}} />
              <div style={{flex:1}}>
                <div style={{fontSize:14}}>{r.date} · {r.reps} herhalingen</div>
                {r.note && <div style={{fontSize:12.5,color:"var(--mute)",marginTop:3}}>{r.note}</div>}
              </div>
              <span className="num" style={{fontSize:22,fontWeight:600}}>{fmtKg(r.kg)} kg</span>
            </div>)}
        </div>
      </div>
    </React.Fragment>
  );
}

export default App;
