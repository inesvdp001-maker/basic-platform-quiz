'use client';

import React, { useMemo, useState } from "react";
import jsPDF from "jspdf";
import {
  Radar, RadarChart, PolarGrid, PolarAngleAxis, PolarRadiusAxis, ResponsiveContainer, Tooltip
} from "recharts";
// Wellbeing Base Platform Questionnaire
// Built from the user's attached file (Dutch questions).
// Features
// - Clean, single-file React app ready for Visual Studio (Vite/CRA) or Next.js
// - Sections with progress indicator
// - Supports single choice, multiple choice, and yes/no questions
// - Autosaves to localStorage
// - Export answers to JSON (CSV easy to add later)
// - Hook points for scoring logic (see TODO at bottom)

// -----------------------------
// Types
// -----------------------------

type Option = { value: string; label: string };

// Quote score function
function getQuote(score: number) {
  if (score >= 90) return "Je basis is ijzersterk – blijf vooral zo doorgaan!";
  if (score >= 75) return "Je bent goed op weg – kleine aanpassingen maken het verschil.";
  if (score >= 60) return "Een solide basis, met ruimte om je gezondheid te versterken.";
  if (score >= 40) return "Er is werk aan de winkel – kies één gewoonte om nu aan te pakken.";
  return "Begin klein, maar begin vandaag – elke stap telt.";
}

type QuestionBase = {
  id: string;
  text: string;
  help?: string;
};

type SingleQuestion = QuestionBase & {
  kind: "single"; // radio group
  options: Option[];
};

type MultiQuestion = QuestionBase & {
  kind: "multi"; // checkbox group
  options: Option[];
};

type BoolQuestion = QuestionBase & {
  kind: "bool"; // yes / no
};

type Question = SingleQuestion | MultiQuestion | BoolQuestion;

interface Section {
  id: string;
  title: string;
  questions: Question[];
}

// -----------------------------
// Schema (from the uploaded .docx)
// -----------------------------

const SECTIONS: Section[] = [
  {
    id: "dna",
    title: "DNA",
    questions: [
      {
        id: "dna_obesitas_naturel",
        text: "Ik ben van nature:",
        kind: "single",
        options: [
          { value: "slank", label: "slank" },
          { value: "mollig", label: "mollig" },
          { value: "zwaarlijvig", label: "zwaarlijvig" },
        ],
      },
      {
        id: "dna_obesitas_kind",
        text: "Als kind was ik:",
        kind: "single",
        options: [
          { value: "slank", label: "slank" },
          { value: "mollig", label: "mollig" },
          { value: "zwaarlijvig", label: "zwaarlijvig" },
        ],
      },
      {
        id: "dna_obesitas_familie",
        text: "In mijn directe familie komt obesitas voor:",
        kind: "bool",
      },
      {
        id: "dna_vakantie_verdik",
        text: "Ik verdik snel gedurende vakantieperiodes of feestdagen:",
        kind: "bool",
      },
      {
        id: "dna_kilos_kwijt",
        text: "De kilo's die ik bijkom tijdens vakantieperiodes of feestdagen geraak ik gemakkelijk kwijt:",
        kind: "bool",
      },
      {
        id: "dna_tevr_gewicht",
        text: "Ik ben tevreden met mijn gewicht:",
        kind: "bool",
      },
      {
        id: "dna_tevr_lichaam",
        text: "Ik ben algemeen tevreden met mijn lichaam:",
        kind: "bool",
      },
    ],
  },
  {
    id: "bouw",
    title: "Lichaamsbouw",
    questions: [
      {
        id: "bouw_probleemzones",
        text: "Mijn lichaam heeft welbepaalde probleemzones:",
        kind: "single",
        options: [
          { value: "neen", label: "Neen" },
          { value: "bovenarmen", label: "Bovenarmen" },
          { value: "benen", label: "Benen" },
          { value: "buik", label: "Buik" },
          { value: "billen", label: "Billen" },
          { value: "geheel", label: "Over mijn ganse lichaam" },
        ],
      },
      { id: "bouw_proportie", text: "Is mijn lichaam goed in proportie?", kind: "bool" },
      {
        id: "bouw_proportie_ontevreden",
        text: "Ik ben niet tevreden over de proportie van:",
        kind: "single",
        options: [
          { value: "algemeen tevreden", label: "Algemeen tevreden" },
          { value: "bovenarmen", label: "Bovenarmen" },
          { value: "benen", label: "Benen" },
          { value: "buik", label: "Buik" },
          { value: "billen", label: "Billen" },
          { value: "geheel", label: "Over mijn ganse lichaam" },
        ],
      },
      { id: "bouw_gespierd", text: "Ik ben gespierd:", kind: "bool" },
      { id: "bouw_spiermassa_makkelijk", text: "Mijn lichaam ontwikkelt gemakkelijk spiermassa na training:", kind: "single", options: [
        { value: "ja", label: "ja" },
        { value: "neen", label: "neen" },
        { value: "weetniet", label: "weet ik niet" },
      ] },
      {
        id: "bouw_spierverdeling",
        text: "Ik ben gelijkmatig gespierd:",
        kind: "single",
        options: [
          { value: "gelijkmatig", label: "gelijkmatig" },
          { value: "armen", label: "armen" },
          { value: "benen", label: "benen" },
          { value: "buik", label: "buik" },
          { value: "rug", label: "rug" },
          { value: "schouders", label: "schouders" },
          { value: "borst", label: "borst" },
        ],
      },
      { id: "bouw_tevr_algemeen", text: "Ik ben tevreden met mijn algemene lichaamsbouw:", kind: "bool" },
    ],
  },
  {
    id: "gedrag",
  title: "Gedragskenmerken",
  questions: [
    { id: "gedrag_sportief_gezin", text: "Ik groeide op in een sportief gezin?", kind: "bool" },

    {
      id: "gedrag_kwaliteit",
      text: "Deze kwaliteit kenmerkt me het meest:",
      kind: "single",
      options: [
        { value: "doorzettingsvermogen", label: "doorzettingsvermogen" },
        { value: "positiviteit", label: "positiviteit" },
        { value: "geduld", label: "geduld" },
        { value: "creativiteit", label: "creativiteit" },
        { value: "realistisch", label: "realistisch" },
        { value: "eerlijk", label: "eerlijk" },
        { value: "discipline", label: "discipline" },
        { value: "geen", label: "geen van bovenstaande" },
      ],
    },

    {
      id: "gedrag_validatie",
      text: "Ik hecht veel belang aan de validatie door anderen",
      kind: "single",
      options: [
        { value: "altijd", label: "altijd" },
        { value: "meestal", label: "meestal" },
        { value: "soms", label: "soms" },
        { value: "zelden", label: "zelden" },
        { value: "nooit", label: "nooit" },
      ],
    },

    {
      id: "gedrag_motivatie_sport",
      text: "Ik kan mezelf gemakkelijk motiveren om sport te beoefenen:",
      kind: "single",
      options: [
        { value: "altijd", label: "altijd" },
        { value: "meestal", label: "meestal" },
        { value: "soms", label: "soms" },
        { value: "nooit", label: "nooit" },
      ],
    },

    {
      id: "gedrag_bereid_inspanning",
      text: "Ik ben bereid om inspanningen te leveren om mijn optimale gezondheid te bereiken",
      kind: "single",
      options: [
        { value: "absoluut", label: "absoluut" },
        { value: "regelmatig", label: "regelmatig maar niet altijd" },
        { value: "af_en_toe", label: "af en toe" },
        { value: "nooit", label: "nooit" },
      ],
    },

    {
      id: "gedrag_stappen",
      text: "Ik ben bereid om gemiddeld x aantal stappen per dag te zetten",
      kind: "single",
      options: [
        { value: "2000", label: "Ongeveer 2000 stappen" },
        { value: "4000", label: "Ongeveer 4000 stappen" },
        { value: "6000", label: "Ongeveer 6000 stappen" },
        { value: "meer_dan_6000", label: "Meer dan 6000 stappen" },
      ],
    },

    {
  id: "gedrag_mentale_klachten",
  text: "Ik heb gemakkelijk last van:",
  kind: "multi",
  options: [
    { value: "stress", label: "stress" },
    { value: "angst", label: "angstgevoelens" },
    { value: "depressie", label: "depressie" },
    { value: "negatieve_gedachten", label: "repetitief negatieve gedachten" },
    { value: "zelfmoordgedachten", label: "zelfmoordgedachten" },
    { value: "geen", label: "geen" },
  ],
},

    {
      id: "gedrag_gym",
      text: "Ik ga of ben bereid om gemiddeld x keer per week naar de gym te gaan",
      kind: "single",
      options: [
        { value: "max_1", label: "Maximum 1 keer per week" },
        { value: "2_3", label: "Twee of drie keer per week" },
        { value: "meer_dan_3", label: "Meer dan drie keer per week" },
      ],
    },

  ],
},
 {
    id: "darmflora",
    title: "Darmflora",
    questions: [
      {
        id: "darm_stoelgang",
        text: "Mijn stoelgang is:",
        kind: "single",
        options: [
          { value: "stabiel", label: "Meestal stabiel" },
          { value: "afwisselend", label: "Eerder afwisselend: van constipatie tot diarree" },
          { value: "geconstipeerd", label: "Voornamelijk geconstipeerd" },
          { value: "diarree_makkelijk", label: "Zeer gemakkelijk diarree" },
        ],
      },
      { id: "darm_problemen", text: "Ik heb last van darmproblemen (PDS, glutenintolerantie, ...):", kind: "bool" },
      {
        id: "darm_familie",
        text: "De algemene darmgezondheid van mijn familie kan omschreven worden als:",
        kind: "single",
        options: [
          { value: "ziektes", label: "Er komen darmziektes en darmproblemen voor in mijn familie" },
          { value: "gevoelig", label: "In mijn familie hebben verschillende personen overgevoelige darmen" },
          { value: "geen", label: "Er komen geen chronische darmproblemen of darmziektes voor in mijn familie" },
        ],
      },
      { id: "darm_neuro_familie", text: "In mijn familie komen neurodegeneratieve ziektes voor zoals Alzheimer, Parkinson, ...", kind: "bool" },
      { id: "darm_huisdieren_kind", text: "Als kind kwam ik veel in aanraking met huisdieren of boerderijdieren:", kind: "bool" },
      { id: "darm_keizersnede", text: "Ik werd geboren via een keizersnede:", kind: "bool" },
      {
        id: "darm_borstvoeding",
        text: "Ik kreeg borstvoeding als baby",
        kind: "single",
        options: [
          { value: "neen", label: "neen" },
          { value: "3m", label: "gedurende de eerste 3 maanden" },
          { value: "6mplus", label: "gedurende de eerste 6 maanden of langer" },
        ],
      },
    ],
  },
  {
    id: "hormonen",
    title: "Hormonen",
    questions: [
      {
        id: "horm_status",
        text: "Ik ben op dit moment:",
        kind: "single",
        options: [
          { value: "menopauze", label: "in menopauze (met hinderlijke symptomen)" },
          { value: "pre", label: "in pre-menopauze (met hinderlijke symptomen)" },
          { value: "menopauze_pre_zonder_klachten", label: "in menopauze of pre-menopauze maar zonder hinderlijke symptomen" },
          { value: "geen_problemen", label: "niet in menopauze en geen noemenswaardige hormonale problemen" },
          { value: "wel_schommelingen", label: "niet in menopauze en wel last door hormonale schommelingen" },
        ],
      },
      { id: "horm_suikerpieken", text: "Ik heb veel last van suikerpieken- en dalen:", kind: "bool" },
      {
        id: "horm_libido",
        text: "Mijn libido is:",
        kind: "single",
        options: [
          { value: "onbestaand", label: "onbestaand" },
          { value: "laag", label: "laag" },
          { value: "normaal", label: "normaal" },
          { value: "hoog", label: "hoog" },
        ],
      },
      {
        id: "horm_klachten",
        text: "Ik heb last van (meer dan één optie mogelijk):",
        kind: "multi",
        options: [
          { value: "stemmingswisselingen", label: "stemmingswisselingen" },
          { value: "drogehuid", label: "erg droge huid" },
          { value: "vettehuid", label: "erg vette huid" },
          { value: "vocht", label: "vochtopstapeling" },
          { value: "lagebd", label: "lage bloeddruk" },
          { value: "hogebd", label: "hoge bloeddruk" },
          { value: "opgeblazen", label: "opgeblazen gevoel" },
          { value: "geen", label: "geen van bovenstaande" },
        ],
      },
    ],
  },
  {
    id: "klok",
    title: "Biologische klok",
    questions: [
      {
        id: "klok_ritme",
        text: "Mijn ideaal ritme is:",
        kind: "single",
        options: [
          { value: "ext_ochtend", label: "extreem ochtend type (20:00–04:30)" },
          { value: "ochtend", label: "ochtend type (21:30–05:30)" },
          { value: "neutraal", label: "neutraal type (23:00–07:30)" },
          { value: "avond", label: "avond type (01:00–09:30)" },
          { value: "ext_avond", label: "extreme avond type (02:30–11:00)" },
        ],
      },
      {
        id: "klok_schema_aanpassen",
        text: "Ik kan mijn schema in grote mate aanpassen aan mijn ideale ritme:",
        kind: "single",
        options: [
          { value: "altijd", label: "altijd" },
          { value: "meestal", label: "meestal" },
          { value: "soms", label: "soms" },
          { value: "zelden", label: "zelden" },
        ],
      },
      { id: "klok_fysiek_moe", text: "Ik ben overdag dikwijls fysiek moe:", kind: "single", options: [
        { value: "ja", label: "ja" },
        { value: "neen", label: "neen" },
        { value: "soms", label: "soms" },
      ] },
      { id: "klok_mentaal_moe", text: "Ik ben overdag dikwijls mentaal moe:", kind: "single", options: [
        { value: "ja", label: "ja" },
        { value: "neen", label: "neen" },
        { value: "soms", label: "soms" },
      ] },
      {
        id: "klok_inslapen",
        text: "'s Avonds geraak ik vlot in slaap:",
        kind: "single",
        options: [
          { value: "altijd", label: "altijd" },
          { value: "meestal", label: "meestal" },
          { value: "soms", label: "soms" },
          { value: "zelden", label: "zelden" },
          { value: "nooit", label: "nooit" },
        ],
      },
      {
        id: "klok_wakker_worden",
        text: "'s Nachts word ik wakker en blijf langer wakker dan 20 minuten:",
        kind: "single",
        options: [
          { value: "nooit", label: "nooit" },
          { value: "zelden", label: "zelden" },
          { value: "soms", label: "soms" },
          { value: "meestal", label: "meestal" },
          { value: "altijd", label: "altijd" },
        ],
      },
    ],
  },
  {
    id: "extern",
    title: "Externe factoren",
    questions: [
      {
        id: "extern_gezinssamenstelling",
        text: "Mijn gezinssamenstelling ziet er als volgt uit:",
        kind: "multi",
        options: [
          { value: "alleen", label: "alleenstaand" },
          { value: "partner", label: "enkel een partner" },
          { value: "alleen_klein", label: "alleenstaand met kleine kinderen" },
          { value: "alleen_groot", label: "alleenstaand met grote kinderen (+16)" },
          { value: "partner_klein", label: "partner en kleine kinderen" },
          { value: "partner_groot", label: "partner en grote kinderen (+16)" },
          { value: "huisdieren", label: "huisdieren" },
          { value: "boerderijdieren", label: "boerderijdieren" },
        ],
      },
      {
        id: "extern_woning",
        text: "Ik woon in:",
        kind: "single",
        options: [
          { value: "appartement", label: "een appartement" },
          { value: "huis_tuin", label: "een huis met tuin" },
          { value: "huis_geen_tuin", label: "een huis zonder tuin" },
        ],
      },
      {
        id: "extern_werk",
        text: "Mijn werk bestaat uit:",
        kind: "single",
        options: [
          { value: "zittend_voltijd", label: "overwegend zittend werk - voltijds" },
          { value: "zittend_deeltijd", label: "overwegend zittend werk - deeltijds" },
          { value: "actief", label: "werk met actieve beweging" },
          { value: "werkloos", label: "werkloos" },
          { value: "langdurig_ziek", label: "langdurig ziek" },
          { value: "werkzoekend", label: "werkzoekend" },
        ],
      },
      {
        id: "extern_tijd_vrijmaken",
        text: "Ik kan tijd vrijmaken om (meer dan één optie mogelijk):",
        kind: "multi",
        options: [
          { value: "sporten", label: "te sporten" },
          { value: "koken", label: "verse maaltijden te koken" },
          { value: "slapen", label: "voldoende te slapen" },
          { value: "ontspannen", label: "mentaal te ontspannen" },
        ],
      },
    ],
  },
  {
    id: "voeding",
    title: "Voedingsmiddelen",
    questions: [
      {
        id: "voedingsleer",
        text: "Volg ik een specifieke voedingsleer:",
        kind: "multi",
        options: [
          { value: "keto", label: "keto" },
          { value: "vegetarisch", label: "vegetarisch" },
          { value: "vegan", label: "veganisch" },
          { value: "vasten", label: "periodiek of wisselend vasten" },
          { value: "geenvoedingsleer", label: "neen" },
        ],
      },
      {
        id: "groenten",
        text: "Ik eet dagelijks groene of kleurrijke groenten?",
        kind: "single",
        options: [
          { value: "meer_dan_een", label: "ja, meer dan één portie per dag" },
          { value: "een_portie", label: "ja, één portie per dag" },
          { value: "3x_week", label: "neen, ongeveer 3 keer per week" },
          { value: "1x_week", label: "neen, ongeveer 1 keer per week" },
        ],
      },
      {
        id: "fruit",
        text: "Ik eet dagelijks fruit?",
        kind: "single",
        options: [
          { value: "meer_dan_een", label: "ja, meer dan één portie per dag" },
          { value: "een_portie", label: "ja, één portie per dag" },
          { value: "3x_week", label: "neen, ongeveer 3 keer per week" },
          { value: "1x_week", label: "neen, ongeveer 1 keer per week" },
        ],
      },
      {
        id: "vis",
        text: "Ik eet vis:",
        kind: "single",
        options: [
          { value: "dagelijks", label: "dagelijks" },
          { value: "meer_dan_2", label: "meer dan 2 keer per week" },
          { value: "1_2", label: "1 à 2 keer per week" },
          { value: "zelden", label: "zelden" },
          { value: "nooit", label: "nooit" },
        ],
      },
      {
        id: "vlees",
        text: "Ik eet mager vlees en gevogelte:",
        kind: "single",
        options: [
          { value: "dagelijks", label: "dagelijks" },
          { value: "meer_dan_2", label: "meer dan 2 keer per week" },
          { value: "1_2", label: "1 à 2 keer per week" },
          { value: "zelden", label: "zelden" },
          { value: "nooit", label: "nooit" },
        ],
      },
      {
        id: "ultra_verwerkt_week",
        text: "De volgende voedingsmiddelen eet ik minstens één keer per week (meerdere opties mogelijk):",
        kind: "multi",
        options: [
          { value: "chips", label: "chips" },
          { value: "koekjes", label: "koekjes" },
          { value: "alcohol", label: "alcohol" },
          { value: "diepvriespizza", label: "diepvriespizza" },
          { value: "ijs", label: "ijs" },
          { value: "taart", label: "taart" },
          { value: "borrelnootjes", label: "borrelnootjes" },
          { value: "geen", label: "geen" },
        ],
      },
      {
        id: "alcohol",
        text: "Ik drink:",
        kind: "single",
        options: [
          { value: "1pw", label: "Gemiddeld één tot drie glazen alcohol per week" },
          { value: "1pd", label: "Gemiddeld één glas alcohol per dag" },
          { value: "meer_dan_1pd", label: "Meer dan één glas alcohol per dag" },
          { value: "zelden", label: "Zelden" },
          { value: "nooit", label: "Nooit" },
        ],
      },
      {
        id: "verwerkt",
        text: "Ik eet verwerkte producten zoals diepvriespizza, snacks, chips, koekjes, ...",
        kind: "single",
        options: [
          { value: "1pw", label: "Gemiddeld één keer per week" },
          { value: "1pd", label: "Gemiddeld één keer per dag" },
          { value: "meer_dan_1pd", label: "Meer dan één eenheid per dag" },
          { value: "zelden", label: "Zelden" },
          { value: "nooit", label: "Nooit" },
        ],
      },
      {
        id: "frisdrank_suiker",
        text: "Ik drink gesuikerde frisdranken",
        kind: "single",
        options: [
          { value: "1pw", label: "Gemiddeld één keer per week" },
          { value: "1pd", label: "Gemiddeld één keer per dag" },
          { value: "meer_dan_1pd", label: "Meer dan één eenheid per dag" },
          { value: "zelden", label: "Zelden" },
          { value: "nooit", label: "Nooit" },
        ],
      },
      {
        id: "frisdrank_suikervrij",
        text: "Ik drink suikervrije frisdranken",
        kind: "single",
        options: [
          { value: "1pw", label: "Gemiddeld één keer per week" },
          { value: "1pd", label: "Gemiddeld één keer per dag" },
          { value: "meer_dan_1pd", label: "Meer dan één eenheid per dag" },
          { value: "zelden", label: "Zelden" },
          { value: "nooit", label: "Nooit" },
        ],
      },
    ],
  },
  {
  id: "metabolisme",
  title: "Metabolisme",
  questions: [
    {
      id: "meta_eet_meer",
      text: "Ik eet merkbaar meer dan leeftijdsgenoten met een gelijkaardig lichaamstype zonder aan te komen?",
      kind: "single",
      options: [
        { value: "nee", label: "Nee" },
        { value: "soms", label: "Soms" },
        { value: "ja", label: "Ja" },
      ],
    },
    {
      id: "meta_warm",
      text: "Ik heb het vaak warm of ga snel zweten bij lichte inspanning of na het eten?",
      kind: "single",
      options: [
        { value: "zelden", label: "Zelden" },
        { value: "soms", label: "Soms" },
        { value: "vaak", label: "Vaak" },
      ],
    },
    {
      id: "meta_friemelen",
      text: "Ik kan moeilijk stilzitten (veel friemelen, rondlopen, kleine bewegingen)?",
      kind: "single",
      options: [
        { value: "zelden", label: "Zelden" },
        { value: "soms", label: "Soms" },
        { value: "vaak", label: "Vaak" },
      ],
    },
    {
      id: "meta_stoelgang",
      text: "Ik heb een vlotte stoelgang zonder klachten (ongeveer 1 à 3 keer per dag)?",
      kind: "single",
      options: [
        { value: "zelden", label: "Zelden" },
        { value: "soms", label: "Soms" },
        { value: "meestal", label: "Meestal" },
      ],
    },
  ],
},
  {
    id: "gezondheid",
    title: "Ziektes of gevoeligheden",
    questions: [
      { id: "chronisch", text: "Ik lijd aan een chronische ziekte", kind: "bool" },
      {
        id: "allergie",
        text: "Ik lijd aan allergieën",
        kind: "single",
        options: [
          { value: "voedsel", label: "Voedselallergie" },
          { value: "huisstof", label: "Huisstoffenallergie" },
          { value: "dieren", label: "Dierenallergie" },
          { value: "andere", label: "Andere" },
          { value: "geen", label: "Geen allergieën" },
        ],
      },
      {
        id: "gevoeligheden",
        text: "Ik ben erg gevoelig voor (meer dan één optie mogelijk):",
        kind: "multi",
        options: [
          { value: "verkoudheden", label: "Verkoudheden" },
          { value: "griep", label: "Griep" },
          { value: "darmklachten", label: "Darmklachten" },
          { value: "maagklachten", label: "Maagklachten" },
          { value: "hoofdpijn", label: "Hoofdpijn" },
          { value: "spierpijn", label: "Spierpijn" },
          { value: "spierkrampen", label: "Spierkrampen" },
          { value: "gewrichtspijn", label: "Gewrichtspijn" },
          { value: "geen", label: "Geen van bovenstaande" },
        ],
      },
    ],
  },
];

// -----------------------------
// Helpers
// -----------------------------

const STORAGE_KEY = "wellbeing_vragenlijst_v1";

function usePersistedState<T>(key: string, initial: T) {
  const [state, setState] = useState<T>(() => {
    if (typeof window === "undefined") return initial;
    try {
      const raw = localStorage.getItem(key);
      return raw ? (JSON.parse(raw) as T) : initial;
    } catch {
      return initial;
    }
  });
  React.useEffect(() => {
    try {
      localStorage.setItem(key, JSON.stringify(state));
    } catch {}
  }, [key, state]);
  return [state, setState] as const;
}

// Record of answers: id -> value (string | string[] | boolean)
export type Answers = Record<string, string | string[] | boolean | undefined>;

// -----------------------------
// UI Components (Tailwind only)
// -----------------------------

function SectionCard({ children, title }: { children: React.ReactNode; title: string }) {
  return (
    <div className="rounded-2xl shadow-md bg-white border border-gray-100 p-7 md:p-8 mb-8">
      <h2 className="text-2xl font-semibold mb-5 text-blue-600">{title}</h2>
      {children}
    </div>
  );
}

function RadioRow({ name, options, value, onChange }: { name: string; options: Option[]; value?: string; onChange: (v: string) => void }) {
  return (
    <div className="flex flex-col gap-2 pl-1 sm:pl-3 md:pl-6">
      {options.map((opt) => (
        <label key={opt.value} className="cursor-pointer select-none flex items-start gap-3">
          <input
            type="radio"
            name={name}
            className="mt-1 accent-black"
            checked={value === opt.value}
            onChange={() => onChange(opt.value)}
          />
          <span>{opt.label}</span>
        </label>
      ))}
    </div>
  );
}

function CheckboxGroup({ options, values, onChange }: { options: Option[]; values?: string[]; onChange: (v: string[]) => void }) {
  const set = new Set(values || []);
  return (
    <div className="flex flex-col gap-2 pl-1 sm:pl-3 md:pl-6">
      {options.map((opt) => {
        const checked = set.has(opt.value);
        return (
          <label key={opt.value} className="cursor-pointer select-none flex items-start gap-3">
            <input
              type="checkbox"
              className="mt-1 accent-black"
              checked={checked}
              onChange={(e) => {
              let next = new Set(set);
                if (e.target.checked) {
                  // Exclusiviteit voor "geen"
                  if (opt.value === "geen") {
                    next = new Set(["geen"]);
                  } else {
                    next.delete("geen");
                    next.add(opt.value);
                  }
                } else {
                  next.delete(opt.value);
                }
                onChange(Array.from(next));
              }}
            />
            <span>{opt.label}</span>
          </label>
        );
      })}
    </div>
  );
}

function BoolRow({ name, value, onChange }: { name: string; value?: boolean; onChange: (v: boolean) => void }) {
  const options: Option[] = [
    { value: "ja", label: "ja" },
    { value: "neen", label: "neen" },
  ];
  const str = value === undefined ? undefined : value ? "ja" : "neen";
  return <RadioRow name={name} options={options} value={str} onChange={(v) => onChange(v === "ja")} />;
}

// Simple progress across required questions (we treat all as required for now)
function useProgress(answers: Answers) {
  const allIds = useMemo(
    () => SECTIONS.flatMap((s) => s.questions.map((q) => q.id)),
    []
  );

  const total = allIds.length;

  const answered = allIds.reduce((cnt, id) => {
    const v = answers[id];
    const isAnswered =
      v !== undefined && (!(Array.isArray(v)) || v.length > 0);
    return cnt + (isAnswered ? 1 : 0);
  }, 0);

  const pct = Math.round((answered / total) * 100);
  return { total, answered, pct };
}
// -----------------------------
// Scoring (default start set)
// -----------------------------

type ProfileResult = { id: string; title: string; score: number; advice: string };

type ScoreBreakdown = { sectionScores: Record<string, number>; total: number; profiles: ProfileResult[] };

const WEIGHTS = {
  dna: 5,
  bouw: 9,
  gedrag: 5,
  darmflora: 13,
  hormonen: 13,
  klok: 13,
  extern: 9,
  voeding: 19,
  gezondheid: 4,
  metabolisme: 10, // nieuw
} as const;

type SectionId = keyof typeof WEIGHTS;
// 5 radar-factoren op basis van secties
// - Aanleg & genetica = dna + bouw + gedrag
// - Darmflora = darmflora
// - Hormoonbalans = hormonen
// - Biologische klok = klok
// - Specifieke eigenschappen = extern + gezondheid + voeding
const FACTOR_GROUPS: Record<string, SectionId[]> = {
  "Aanleg & genetica": ["dna", "bouw", "gedrag"],
  "Darmflora": ["darmflora"],
  "Hormoonbalans": ["hormonen"],
  "Biologische klok": ["klok"],
  "Specifieke eigenschappen": ["extern", "gezondheid", "voeding"],
};

function clamp01(n: number) { return Math.max(0, Math.min(1, n)); }

function scoreAll(answers: Answers): ScoreBreakdown {
  const s = (id: string) => answers[id] as string | undefined;
  const b = (id: string) => answers[id] as boolean | undefined;
  const a = (id: string) => (answers[id] as string[]) || [];

  function agg() {
    let val = 0, weight = 0;
    return {
      add(v: number, w = 1) { val += v * w; weight += w; },
      done() { return weight === 0 ? 1 : clamp01(val / weight); },
    };
  }

  // DNA
  function sDNA() {
    const A = agg();
    const naturel = s("dna_obesitas_naturel");
    if (naturel === "slank") A.add(1, 2); else if (naturel === "mollig") A.add(0.5, 2); else if (naturel === "zwaarlijvig") A.add(0, 2);
    const kind = s("dna_obesitas_kind");
    if (kind === "slank") A.add(1, 1); else if (kind === "mollig") A.add(0.5, 1); else if (kind === "zwaarlijvig") A.add(0, 1);
    A.add(b("dna_obesitas_familie") === false ? 1 : 0, 1);
    A.add(b("dna_vakantie_verdik") ? 0 : 1, 1);
    A.add(b("dna_kilos_kwijt") ? 1 : 0, 1);
    A.add(b("dna_tevr_gewicht") ? 1 : 0, 1);
    A.add(b("dna_tevr_lichaam") ? 1 : 0, 1);
    return A.done();
  }

  // Lichaamsbouw
  function sBouw() {
    const A = agg();
    const prob = s("bouw_probleemzones");
    if (prob === "neen") A.add(1, 2); else if (prob === "geheel") A.add(0, 2); else if (prob) A.add(0.5, 2);
    A.add(b("bouw_proportie") ? 1 : 0, 1);
    const ontev = s("bouw_proportie_ontevreden");
    if (ontev === "neen") A.add(1, 1); else if (ontev === "geheel") A.add(0, 1); else if (ontev) A.add(0.5, 1);
    A.add(b("bouw_gespierd") ? 1 : 0, 1);
    const spier = s("bouw_spiermassa_makkelijk");
    if (spier === "ja") A.add(1, 1); else if (spier === "neen") A.add(0, 1); else if (spier === "weetniet") A.add(0.5, 1);
    const verd = s("bouw_spierverdeling");
    if (verd === "gelijkmatig") A.add(1, 1); else if (verd) A.add(0.5, 1);
    A.add(b("bouw_tevr_algemeen") ? 1 : 0, 1);
    return A.done();
  }

 function sGedrag() {
  const A = agg();

  // 1) sportief gezin
  A.add(b("gedrag_sportief_gezin") ? 1 : 0.5, 1);

  // 2) kwaliteit (positieve anker)
  const kwal = s("gedrag_kwaliteit");
  const kwalMap: Record<string, number> = {
    discipline: 1, doorzettingsvermogen: 1,
    positiviteit: 0.9, realistisch: 0.9, eerlijk: 0.9, echtheid: 0.9,
    geduld: 0.85, creativiteit: 0.85, geen: 0.6
  };
  if (kwal) A.add(kwalMap[kwal] ?? 0.85, 1);

  // 3) validatie door anderen (minder = beter)
  const val = s("gedrag_validatie");
  const valMap: Record<string, number> = { nooit: 1, zelden: 0.9, soms: 0.7, meestal: 0.5, altijd: 0.3 };
  if (val) A.add(valMap[val] ?? 0.7, 1);

  // 5) motivatie voor sport
  const mot = s("gedrag_motivatie_sport");
  const motMap: Record<string, number> = { altijd: 1, meestal: 0.9, soms: 0.7, nooit: 0.4 };
  if (mot) A.add(motMap[mot] ?? 0.7, 1);

  // 6) bereidheid tot inspanning
  const insp = s("gedrag_bereid_inspanning");
  const inspMap: Record<string, number> = { absoluut: 1, regelmatig: 0.85, af_en_toe: 0.6, nooit: 0.2 };
  if (insp) A.add(inspMap[insp] ?? 0.7, 1);

  // 7) stappen/dag
  const stp = s("gedrag_stappen");
  const stpMap: Record<string, number> = { "2000": 0.4, "4000": 0.6, "6000": 0.8, meer_dan_6000: 1 };
  if (stp) A.add(stpMap[stp] ?? 0.7, 1);

  // 8) gym-frequentie
  const gym = s("gedrag_gym");
  const gymMap: Record<string, number> = { max_1: 0.5, "2_3": 1, meer_dan_3: 1 };
  if (gym) A.add(gymMap[gym] ?? 0.8, 1);

  // 9) mentale klachten (meer = slechter)
const klachten = a("gedrag_mentale_klachten");
const klachtenCount = klachten.includes("geen") ? 0 : klachten.length;
A.add(Math.max(0.4, 1 - klachtenCount * 0.15), 1);

  return A.done();
}

  // Darmflora
  function sDarm() {
    const A = agg();
    const stoel = s("darm_stoelgang");
    const stoelMap: Record<string, number> = { stabiel: 1, afwisselend: 0.5, geconstipeerd: 0.3, diarree_makkelijk: 0.3 };
    if (stoel) A.add(stoelMap[stoel] ?? 0.6, 2);
    A.add(b("darm_problemen") === false ? 1 : 0, 1.5);
    const fam = s("darm_familie");
    const famMap: Record<string, number> = { geen: 1, gevoelig: 0.7, ziektes: 0.4 };
    if (fam) A.add(famMap[fam] ?? 0.7, 1);
    A.add(b("darm_neuro_familie") ? 0.7 : 1, 0.5);
    A.add(b("darm_huisdieren_kind") ? 0.9 : 0.7, 0.5);
    A.add(b("darm_keizersnede") ? 0.5 : 1, 0.5);
    const borst = s("darm_borstvoeding");
    const borstMap: Record<string, number> = { "6mplus": 1, "3m": 0.8, neen: 0.5 };
    if (borst) A.add(borstMap[borst] ?? 0.8, 0.5);
    return A.done();
  }

  // Hormonen
  function sHormoon() {
    const A = agg();
    const st = s("horm_status");
    const stMap: Record<string, number> = { geen_problemen: 1, menopauze_pre_zonder_klachten: 1, wel_schommelingen: 0.6, pre: 0.85, menopauze: 0.85 };
    if (st) A.add(stMap[st] ?? 0.85, 1);
    A.add(b("horm_suikerpieken") ? 0 : 1, 1);
    const lib = s("horm_libido");
    const libMap: Record<string, number> = { hoog: 1, normaal: 1, laag: 0.6, onbestaand: 0.3 };
    if (lib) A.add(libMap[lib] ?? 0.8, 1);
    const k = a("horm_klachten").length;
    A.add(clamp01(1 - 0.12 * k), 1);
    return A.done();
  }

  // Biologische klok / slaap
  function sKlok() {
    const A = agg();
    const rit = s("klok_ritme");
    const ritMap: Record<string, number> = { neutraal: 1, ochtend: 0.9, ext_ochtend: 0.8, avond: 0.7, ext_avond: 0.5 };
    if (rit) A.add(ritMap[rit] ?? 0.8, 1);
    const aanp = s("klok_schema_aanpassen");
    const aanpMap: Record<string, number> = { altijd: 1, meestal: 0.9, soms: 0.7, zelden: 0.5 };
    if (aanp) A.add(aanpMap[aanp] ?? 0.7, 1);
    const moeF = s("klok_fysiek_moe");
    const moeMap: Record<string, number> = { neen: 1, soms: 0.7, ja: 0.4 };
    if (moeF) A.add(moeMap[moeF] ?? 0.7, 1);
    const moeM = s("klok_mentaal_moe");
    if (moeM) A.add(moeMap[moeM] ?? 0.7, 1);
    const ins = s("klok_inslapen");
    const insMap: Record<string, number> = { altijd: 1, meestal: 0.9, soms: 0.7, zelden: 0.5, nooit: 0.3 };
    if (ins) A.add(insMap[ins] ?? 0.7, 1);
    const wak = s("klok_wakker_worden");
    const wakMap: Record<string, number> = { nooit: 1, zelden: 0.9, soms: 0.7, meestal: 0.5, altijd: 0.3 };
    if (wak) A.add(wakMap[wak] ?? 0.7, 1);
    return A.done();
  }

  // Externe factoren
  function sExtern() {
    const A = agg();
    const won = s("extern_woning");
    const wonMap: Record<string, number> = { huis_tuin: 1, huis_geen_tuin: 0.9, appartement: 0.85 };
    if (won) A.add(wonMap[won] ?? 0.9, 0.5);
    const werk = s("extern_werk");
    const werkMap: Record<string, number> = { actief: 1, werkloos: 1, langdurig_ziek: 0, werkzoekend: 0.75, zittend_deeltijd: 0.75, zittend_voltijd: 0.6 };
    if (werk) A.add(werkMap[werk] ?? 0.75, 1.5);
    const tijd = a("extern_tijd_vrijmaken");
    const ratio = tijd.length / 4; // 0..1
    A.add(0.3 + 0.7 * ratio, 1);
    return A.done();
  }

  // Voeding
  function sVoeding() {
    const A = agg();
    const gro = s("groenten");
    const groMap: Record<string, number> = { meer_dan_een: 1, een_portie: 0.8, "3x_week": 0.5, "1x_week": 0.3 };
    if (gro) A.add(groMap[gro] ?? 0.6, 3);
    const fr = s("fruit");
    const frMap: Record<string, number> = { meer_dan_een: 1, een_portie: 0.85, "3x_week": 0.55, "1x_week": 0.35 };
    if (fr) A.add(frMap[fr] ?? 0.6, 2);
    const vis = s("vis");
    const visMap: Record<string, number> = { dagelijks: 1, meer_dan_2: 1, "1_2": 0.8, zelden: 0.5, nooit: 0.3 };
    if (vis) A.add(visMap[vis] ?? 0.7, 1);
    const vlees = s("vlees");
    const vleesMap: Record<string, number> = { "1_2": 0.6, meer_dan_2: 0.8, dagelijks: 1, zelden: 0.75, nooit: 0.7 };
    if (vlees) A.add(vleesMap[vlees] ?? 0.75, 1);
    const upf = a("ultra_verwerkt_week").length;
    A.add(Math.max(0.3, 1 - upf * 0.1), 2);
    const alc = s("alcohol");
    const alcMap: Record<string, number> = { nooit: 1, zelden: 0.9, "1pw": 0.8, "1pd": 0.5, meer_dan_1pd: 0.3 };
    if (alc) A.add(alcMap[alc] ?? 0.8, 2);
    const ver = s("verwerkt");
    const verMap: Record<string, number> = { nooit: 1, zelden: 0.9, "1pw": 0.7, "1pd": 0.4, meer_dan_1pd: 0.2 };
    if (ver) A.add(verMap[ver] ?? 0.7, 3);
    const soda = s("frisdrank_suiker");
    const sodaMap: Record<string, number> = { nooit: 1, zelden: 0.9, "1pw": 0.7, "1pd": 0.4, meer_dan_1pd: 0.2 };
    if (soda) A.add(sodaMap[soda] ?? 0.7, 2);
    const sodaz = s("frisdrank_suikervrij");
    const sodazMap: Record<string, number> = { nooit: 1, zelden: 0.9, "1pw": 0.85, "1pd": 0.6, meer_dan_1pd: 0.4 };
    if (sodaz) A.add(sodazMap[sodaz] ?? 0.8, 1);
    return A.done();
  }

  // Gezondheid
  function sGezondheid() {
    const A = agg();
    A.add(b("chronisch") ? 0.6 : 1, 1.5);
    const alg = s("allergie");
    const algMap: Record<string, number> = { geen: 1, voedsel: 0.85, huisstof: 0.85, dieren: 0.85, andere: 0.85 };
    if (alg) A.add(algMap[alg] ?? 0.9, 0.5);
    const sens = a("gevoeligheden");
    const count = sens.includes("geen") ? 0 : sens.length;
    A.add(Math.max(0.5, 1 - 0.1 * count), 1);
    return A.done();
  }

  // Metabolisme
  function sMetabolisme() {
  const A = agg();

  const eet = s("meta_eet_meer");
  const eetMap: Record<string, number> = { nee: 0.3, soms: 0.6, ja: 1 };
  if (eet) A.add(eetMap[eet] ?? 0.6, 1);

  const warm = s("meta_warm");
  const warmMap: Record<string, number> = { zelden: 0.3, soms: 0.6, vaak: 1 };
  if (warm) A.add(warmMap[warm] ?? 0.6, 1);

  const friem = s("meta_friemelen");
  const friemMap: Record<string, number> = { zelden: 0.3, soms: 0.6, vaak: 1 };
  if (friem) A.add(friemMap[friem] ?? 0.6, 1);

  const stool = s("meta_stoelgang");
  const stoolMap: Record<string, number> = { zelden: 0.3, soms: 0.6, meestal: 1 };
  if (stool) A.add(stoolMap[stool] ?? 0.6, 1);

  return A.done();
}  
  const sectionsRaw: Record<SectionId, number> = {
    dna: sDNA(),
    bouw: sBouw(),
    gedrag: sGedrag(),
    darmflora: sDarm(),
    hormonen: sHormoon(),
    klok: sKlok(),
    extern: sExtern(),
    voeding: sVoeding(),
    gezondheid: sGezondheid(),
    metabolisme: sMetabolisme(),
  
  };

  const sectionScores: Record<string, number> = {};
  let total = 0;
  (Object.keys(WEIGHTS) as SectionId[]).forEach((k) => {
    const pts = Math.round((sectionsRaw[k] || 0) * WEIGHTS[k]);
    sectionScores[k] = pts;
    total += pts;
  });

  // ---- Profiles (6–8 recognizable)
  const profiles: ProfileResult[] = [];
  function pushProfile(id: string, title: string, score: number, advice: string) {
  profiles.push({ id, title, score: clamp01(score), advice });
}

  // 1) Slaapritme & herstel
  pushProfile(
    "sleep",
    "Slaapritme & herstel",
    1 - sectionsRaw.klok,
    "Breng je ritme dichter bij je chronotype, vaste bedtijden, avondschermtijd beperken, ochtendlicht pakken, en cafeïne na 14u vermijden."
  );

  // 2) Suikerbalans & energie
  const _SODA: Record<string, number> = { nooit: 1, zelden: 0.9, "1pw": 0.7, "1pd": 0.4, meer_dan_1pd: 0.2 };
  const _VER: Record<string, number> = { nooit: 1, zelden: 0.9, "1pw": 0.7, "1pd": 0.4, meer_dan_1pd: 0.2 };
  const sugarLoad = (1 - (_SODA[s("frisdrank_suiker") || "nooit"] || 1)) * 0.6 + (1 - (_VER[s("verwerkt") || "nooit"] || 1)) * 0.4;
  pushProfile(
    "sugar",
    "Suikerbalans & energie",
    clamp01(sugarLoad),
    "Vervang gesuikerde dranken door water/thee, plan eiwitrijke maaltijden, en beperk ultra-bewerkte snacks tot <2×/week."
  );

  // 3) Darmflora-ondersteuning
  pushProfile(
    "gut",
    "Darmflora-ondersteuning",
    1 - sectionsRaw.darmflora,
    "Richt op 30 plantaardige soorten/week, gefermenteerde voeding (yoghurt, kefir, zuurkool) en voldoende vezels; overweeg bij aanhoudende klachten een arts."
  );

  // 4) Hormoonbalans
  pushProfile(
    "hormones",
    "Hormoonbalans",
    1 - sectionsRaw.hormonen,
    "Stabiele maaltijden (eiwit + vezels), krachttraining 2–3×/week, en slaapconsistentie helpen hormonale schommelingen dempen."
  );

  // 5) Lichaamscompositie focus
  const bodyNeed = (1 - sectionsRaw.bouw) * 0.6 + (1 - sectionsRaw.dna) * 0.4;
  pushProfile(
    "bodycomp",
    "Lichaamscompositie",
    clamp01(bodyNeed),
    "Combineer progressieve krachttraining met 1.6–2.2 g eiwit/kg/dag en 7–9k stappen/dag; calorie-dichte UPF beperken."
  );

  // 6) Beweging & werkhouding
  const moveNeed = 1 - sectionsRaw.extern;
  pushProfile(
    "movement",
    "Beweging & werkhouding",
    clamp01(moveNeed),
    "Staand/bureau afwisselen, microbewegingen elk uur, en 150–300 min matig-intensief per week; voeg korte mobiliteit toe."
  );

  // 7) Alcohol & leverrust
  const _ALC: Record<string, number> = { nooit: 1, zelden: 0.9, "1pw": 0.8, "1pd": 0.5, meer_dan_1pd: 0.3 };
  const alcScore = 1 - (_ALC[s("alcohol") || "nooit"] || 1);
  pushProfile(
    "alcohol",
    "Alcohol & leverrust",
    clamp01(alcScore),
    "Plan alcoholvrije weken, drink met maaltijden, en kies max 1–2 glazen op sociale momenten."
  );

  // 8) Sterk basisplatform (positief profiel)
  if (total >= 80) {
    profiles.push({ id: "strong", title: "Sterk basisplatform", score: total / 100, advice: "Zet de basis voort: behoud ritme, veel onbewerkte voeding, regelmatige kracht- en duurtraining." });
  }

  profiles.sort((x, y) => y.score - x.score);

  return { sectionScores, total, profiles };
}
// Bouw radar-data op uit sectionScores:
// pct = (som behaalde punten factor) / (som maximale punten factor) * 100
function computeFactorData(answers: Answers) {
  const { sectionScores } = scoreAll(answers);
  return Object.entries(FACTOR_GROUPS).map(([label, sections]) => {
    const maxPoints = sections.reduce((s, k) => s + WEIGHTS[k], 0);
    const earned = sections.reduce((s, k) => s + (sectionScores[k] ?? 0), 0);
    const pct = Math.round((earned / maxPoints) * 100);
    return { factor: label, score: pct };
  });
}

function ResultCard({ result }: { result: ScoreBreakdown }) {
  const entries = Object.entries(result.sectionScores);
  return (
    <section className="mb-10">
      <div className="rounded-2xl bg-white border border-gray-100 shadow-md p-6 md:p-8">
        <h2 className="text-2xl font-semibold mb-4 text-green-600">Resultaten</h2>
       <p className="text-blue-600 text-lg font-bold italic mb-4">
        {getQuote(result.total)}
        </p>
        <div className="flex items-center gap-4 mb-6">
          <div className="text-4xl font-extrabold">{result.total}/100</div>
          <div className="w-56 h-2 bg-gray-200 rounded-full overflow-hidden" aria-label={`Score ${result.total}`}>
            <div className="h-full bg-black" style={{ width: `${result.total}%` }} />
          </div>
        </div>

        <div className="grid sm:grid-cols-2 md:grid-cols-3 gap-3 mb-6">
          {entries.map(([k, v]) => (
            <div key={k} className="flex items-center justify-between rounded-xl bg-gray-50 px-3 py-2">
              <span className="capitalize">{k}</span>
              <span className="font-semibold">{v} / {WEIGHTS[k as keyof typeof WEIGHTS]}</span>
            </div>
          ))}
        </div>

        <h3 className="text-lg font-semibold mb-2">Top 3 profielen</h3>
        <div className="space-y-3">
          {result.profiles.slice(0, 3).map((p) => (
            <div key={p.id} className="rounded-xl border border-gray-200 p-3">
              <div className="flex items-center justify-between">
                <div className="font-medium">{p.title}</div>
                <div className="text-sm text-gray-600">match {Math.round(p.score * 100)}%</div>
              </div>
              <p className="text-sm text-gray-700 mt-1 leading-relaxed">{p.advice}</p>
            </div>
          ))}
          {result.profiles.length === 0 && (
            <p className="text-gray-600">Nog geen duidelijke profielen — vul meer vragen in en dien in.</p>
          )}
        </div>
      </div>
    </section>
  );
}
function getFactorAdvice(factor: string, pct: number): string {
  const hi = pct >= 75;
  const mid = pct >= 50;

  switch (factor) {
    case "Aanleg & genetica":
      return hi
        ? "Sterke basis vanuit DNA/gedrag; focus op behoud en finetunen."
        : mid
        ? "Goede basis; werk aan consistente gewoonten voor extra winst."
        : "Aanleg is deels gegeven; compenseer met structuur in bewegen, slaap en voeding.";

    case "Darmflora":
      return hi
        ? "Darmgezondheid oogt sterk; behoud diversiteit en vezels."
        : mid
        ? "Prima richting; voeg gefermenteerde voeding toe en mik op 25–35 g vezels/dag."
        : "Versterk met vezelrijke planten, gefermenteerd en regelmaat; bespreek klachten met arts indien nodig.";

    case "Hormoonbalans":
      return hi
        ? "Stabiele signalen; blijf focussen op slaap en eiwitrijke maaltijden."
        : mid
        ? "Redelijk stabiel; let op suikerschommelingen en stressmanagement."
        : "Beperk suikerdips, structureer maaltijden en prioriteer slaap & krachttraining.";

    case "Biologische klok":
      return hi
        ? "Ritme past goed; hou vaste bed- en wektijden aan."
        : mid
        ? "Werk aan regelmaat (licht in de ochtend, cafeïne na 14u beperken)."
        : "Zet in op vaste routine, schermvrij uur en ochtendlicht voor betere synchronisatie.";

    case "Specifieke eigenschappen":
      return hi
        ? "Externe context, gezondheid en voeding ondersteunen je goed."
        : mid
        ? "Kleine verbeteringen mogelijk (UPF beperken, beweging inbouwen)."
        : "Pak laaghangend fruit aan: minder UPF, meer stappen, eenvoudige meal prep.";
    default:
      return "";
  }
}
function FactorRadar({ answers }: { answers: Answers }) {
  const data = computeFactorData(answers); // [{ factor, score }]

  return (
    <section className="mb-10">
      <div className="rounded-2xl bg-white border border-gray-100 shadow-md p-6 md:p-8">
        <h2 className="text-2xl font-semibold mb-4 text-blue-600">Radar Chart – 5 factoren</h2>

        <div className="w-full h-[380px]">
          <ResponsiveContainer width="100%" height="100%">
            <RadarChart data={data}>
              <PolarGrid />
              <PolarAngleAxis dataKey="factor" />
              <PolarRadiusAxis angle={30} domain={[0, 100]} tickCount={6} />
              {/* ▼ Tooltip voor exacte waarden */}
              <Tooltip formatter={(v: number) => [`${v}%`, "Score"]} />
              {/* ▼ Markers inschakelen met kleine puntjes */}
              <Radar
                name="Score (%)"
                dataKey="score"
                stroke="#2563eb"
                fill="#2563eb"
                fillOpacity={0.45}
                dot={{ r: 3 }}
              />
            </RadarChart>
          </ResponsiveContainer>
        </div>

        {/* ▼ Korte factoruitleg onder de grafiek */}
        <div className="mt-6 grid gap-3 sm:grid-cols-2">
          {data.map((row) => (
            <div key={row.factor} className="rounded-xl border border-gray-200 p-3">
              <div className="flex items-center justify-between">
                <div className="font-medium">{row.factor}</div>
                <div className="text-sm text-gray-600">{row.score}%</div>
              </div>
              <p className="text-sm text-gray-700 mt-1 leading-relaxed">
                {getFactorAdvice(row.factor, row.score)}
              </p>
            </div>
          ))}
        </div>

        <p className="text-xs text-gray-600 mt-4">
          Waarden zijn percentages (0–100), berekend op basis van je secties en hun weging in dit model.
        </p>
      </div>
    </section>
  );
}

export default function QuestionnaireApp() {
  const [answers, setAnswers] = usePersistedState<Answers>(STORAGE_KEY, {});
  const { pct, answered, total } = useProgress(answers);
  const [result, setResult] = useState<ScoreBreakdown | null>(null);
  const [submitted, setSubmitted] = useState(false);
  const [activeTab, setActiveTab] = useState<'vragenlijst' | 'resultaten' | 'radar'>('vragenlijst');

  function update(id: string, value: Answers[string]) {
    setAnswers((prev) => ({ ...prev, [id]: value }));
  }

function handleSubmit(e: React.FormEvent) {
  e.preventDefault();
  const r = scoreAll(answers);
  setResult({ ...r, profiles: r.profiles.slice(0, 3) });
  setSubmitted(true);
  setActiveTab('resultaten'); // <-- nieuw
}

function exportJSON() {
    const blob = new Blob(
      [JSON.stringify({ timestamp: new Date().toISOString(), answers }, null, 2)],
      { type: "application/json" }
    );
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "vragenlijst-antwoorden.json";
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="min-h-screen bg-gray-50 text-gray-900">
      <div className="max-w-5xl mx-auto px-4 py-8">
        <div className="mb-6">
    <img src="/TestjeBasis_banner.png" alt="Wellbeing Pyramid Banner" className="w-full rounded-xl shadow" />
  </div>
        <header className="mb-6 flex flex-wrap items-start justify-between gap-6 md:gap-12">
          <div className="space-y-6 md:space-y-8">
            <h1 className="text-3xl md:text-4xl font-extrabold leading-tight text-black">Test je Basisplatform</h1>
            <p className="text-base md:text-lg text-gray-600">
              Beantwoord volgende vragen en krijg een overzicht van je huidige basisplatform.
            </p>
          </div>
          <div className="mt-6 md:mt-0 flex items-center gap-4">
            <div className="text-sm font-semibold whitespace-nowrap">
              Voortgang:{" "}
              <span className="font-normal text-gray-700">
                {answered} / {total} ({pct}%)
              </span>
            </div>
            <div className="w-40 h-2 bg-gray-200 rounded-full overflow-hidden" aria-label={`Progress ${pct}%`}>
              <div className="h-full bg-black" style={{ width: `${pct}%` }} />
            </div>
          </div>
        </header>
          <div className="mb-6 border-b border-gray-200">
  <nav className="flex gap-4" role="tablist" aria-label="Vragenlijst tabs">
    <button
      type="button"
      role="tab"
      aria-selected={activeTab === 'vragenlijst'}
      onClick={() => setActiveTab('vragenlijst')}
      className={activeTab === 'vragenlijst'
        ? "px-3 py-2 border-b-2 border-black font-semibold"
        : "px-3 py-2 text-gray-600 hover:text-gray-900"}
    >
      Vragenlijst
    </button>
    <button
      type="button"
      role="tab"
      aria-selected={activeTab === 'resultaten'}
      onClick={() => setActiveTab('resultaten')}
      className={activeTab === 'resultaten'
        ? "px-3 py-2 border-b-2 border-black font-semibold"
        : "px-3 py-2 text-gray-600 hover:text-gray-900"}
    >
      Resultaten
    </button>
    <button
  type="button"
  role="tab"
  aria-selected={activeTab === 'radar'}
  onClick={() => setActiveTab('radar')}
  className={activeTab === 'radar'
    ? "px-3 py-2 border-b-2 border-black font-semibold"
    : "px-3 py-2 text-gray-600 hover:text-gray-900"}
>
  Radar Chart
</button>
  </nav>
</div>

{activeTab === 'vragenlijst' && (
        <form onSubmit={handleSubmit} className="space-y-6">
          {SECTIONS.map((section) => (
            <SectionCard key={section.id} title={section.title}>
              <div className="space-y-7">
                {section.questions.map((q, idx) => (
                  <div key={q.id} className="grid gap-2 md:gap-3">
                    <label className="font-medium leading-relaxed">
                      <span className="mr-2 inline-block rounded-lg bg-gray-100 px-2 py-0.5 text-xs">
                        {idx + 1}
                      </span>
                      {q.text}
                    </label>

                    {q.kind === "single" && (
                      <RadioRow
                        name={q.id}
                        options={q.options}
                        value={answers[q.id] as string | undefined}
                        onChange={(v) => update(q.id, v)}
                      />
                    )}

                    {q.kind === "multi" && (
                      <CheckboxGroup
                        options={q.options}
                        values={answers[q.id] as string[] | undefined}
                        onChange={(v) => update(q.id, v)}
                      />
                    )}

                    {q.kind === "bool" && (
                      <BoolRow
                        name={q.id}
                        value={answers[q.id] as boolean | undefined}
                        onChange={(v) => update(q.id, v)}
                      />
                    )}
                  </div>
                ))} 
              </div>
            </SectionCard>
          ))}

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="submit"
              className="rounded-2xl px-5 py-2.5 bg-black text-white font-medium shadow-sm hover:opacity-90"
            >
              Verzenden
            </button>
            

            <button
            type="button"
            onClick={() => {
            localStorage.removeItem(STORAGE_KEY);
            setAnswers({}); // <-- voegt de echte reset toe
            }}
            className="rounded-2xl px-5 py-2.5 bg-white border border-gray-300 font-medium shadow-sm hover:bg-gray-50"
            >
            Reset antwoorden
          </button>
            {submitted && <span className="text-green-700 text-sm">Resultaten berekend.</span>}
          </div>
        </form>
        )}
        {activeTab === 'resultaten' && (
        result ? (
    <ResultCard result={result} />
  ) : (
    <p className="text-gray-600">
      Nog geen resultaten — vul de vragenlijst in en klik <strong>Verzenden</strong>.
    </p>
  )
)
}
{activeTab === 'radar' && (
  <FactorRadar answers={answers} />
)}

        <footer className="mt-10 text-xs text-gray-500">
          <p>v1.0 – React + Tailwind – lokaal opslaan via localStorage</p>
        </footer>
      </div>
    </div>
  );
}