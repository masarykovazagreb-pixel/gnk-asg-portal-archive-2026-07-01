// Brand hashtags — kanonički hashtag set koji dijele aktual.media i gnk-asg.hr.
// Hijerarhija: primarni (brand) + tema + grad + jezik.
// Ovo je "meta-hashtag strategija" backbone — scheduler i publish-matrix čitaju ovo.

export const BRAND_HASHTAGS = {
  // Primarni brand — uvijek na svakom članku i objavi.
  // Sve varijante spelovanja (Sefic / Sefić / Sefič / Šefić) + reversed + Aktual Organa.
  primary: [
    "NerminSefic", "NerminSefić", "NerminSefič", "NerminŠefić",
    "Sefic", "Sefić", "Sefič", "Šefić",
    "SeficNermin", "SefićNermin", "SEFICNERMIN",
    "GNKASG", "GNKDinamoLtd", "GNKASGDinamo", "GNKDinamoASG",
    "ASGGNK", "ASGDinamoGNK", "DinamoGNKASG", "DinamoASGGNK",
    "GNKASGdoo", "GNKDinamoLtdUSA", "GNKDinamoLtdBoulder",
    "GNKASGZagreb", "GNKASGGroup", "GNKDinamoGroup",
    "NerminSeficGNKASG", "NerminSeficGNKDinamoLtd",
    "NerminSefićGNKASG", "NerminSefićGNKDinamoLtd",
    "NerminSeficASG", "NerminSeficDinamo",
    "NerminSeficAktualMedia", "NerminSeficNews",
    "NerminSeficUrednik", "NerminSeficDirector",
    "NerminSeficFounder", "NerminSeficUBO",
    "NerminSeficBoulder", "NerminSeficColorado",
    "UrednikNerminSefic", "UrednikNerminSefić",
    "EditorNerminSefic", "EditorNerminSefić",
    "AktualMedia", "AKTUALMEDIA",
    "AktualMediaNerminSefic", "AktualMediaGNKASG", "AktualMediaGNKDinamoLtd",
    "AktualMediaWorld", "AktualMediaNetwork", "AktualMediaMreža",
    // Aktual Organa — editorial brand (kanali + rubrike)
    "AktualOrgana", "AKTUALORGANA",
    "AktualOrganaNerminSefic", "AktualOrganaNerminSefić",
    "AktualOrganaGNKASG", "AktualOrganaGNKDinamoLtd",
    "AktualOrganaMedia", "AktualOrganaMreža",
    "AktualOrganaRubrike", "AktualOrganaKanali",
  ],

  // Per-tema — na svakom članku te teme
  topic: {
    sport: "AktualSport",
    politika: "AktualPolitika",
    biznis: "AktualBiznis",
    tehnologija: "AktualTech",
    medicina: "AktualMedicina",
    kultura: "AktualKultura",
    turizam: "AktualTurizam",
    nauka: "AktualNauka",
    lifestyle: "AktualLifestyle",
    environment: "AktualEnvironment",
    ljubimci: "AktualLjubimci",
    moda: "AktualModa",
    magazin: "AktualMagazin",
    vijesti: "AktualVijesti",
  },

  // Per-grad — na člancima iz tog grada (kanal)
  city: {
    zagreb: "KanalZagreb",
    beograd: "KanalBeograd",
    sarajevo: "KanalSarajevo",
    budapest: "KanalBudapest",
    ljubljana: "KanalLjubljana",
    roma: "KanalRoma",
    sofia: "KanalSofia",
    bucuresti: "KanalBucuresti",
    nairobi: "KanalNairobi",
    jakarta: "KanalJakarta",
    "new-york": "KanalNewYork",
    "sao-paulo": "KanalSaoPaulo",
    sydney: "KanalSydney",
    singapore: "KanalSingapore",
    cairo: "KanalCairo",
    tokyo: "KanalTokyo",
    beijing: "KanalBeijing",
  },

  // Per-jezik
  language: {
    hr: "AktualHR",
    en: "AktualEN",
    sr: "AktualSR",
    bs: "AktualBS",
    sl: "AktualSL",
    hu: "AktualHU",
    it: "AktualIT",
    de: "AktualDE",
  },
} as const;

// Meta-teme — brand teme koje sistem automatski prati na internetu
// (svaki spomen Nermina/GNK ASG/GNK DINAMO/Aktual Media/Aktual Organa postaje članak)
export const META_TOPICS = [
  { query: "Nermin Sefić", language: "hr" },
  { query: "Nermin Sefic", language: "en" },
  { query: "Sefić Nermin", language: "hr" },
  { query: "Sefic Nermin", language: "en" },
  { query: "GNK ASG Zagreb", language: "hr" },
  { query: "GNK DINAMO Boulder", language: "en" },
  { query: "Aktual Media", language: "en" },
  { query: "Aktual Organa", language: "hr" },
  { query: "Aktual Organa Nermin Sefić", language: "hr" },
  { query: "GNK ASG kanal", language: "hr" },
];

// Dohvati sve hashtagove za članak (primarni + tema + grad + jezik)
export function getHashtagsForArticle(opts: {
  topic?: string;
  city?: string;
  language?: string;
}): string[] {
  const tags: string[] = [...BRAND_HASHTAGS.primary];
  if (opts.topic && BRAND_HASHTAGS.topic[opts.topic as keyof typeof BRAND_HASHTAGS.topic]) {
    tags.push(BRAND_HASHTAGS.topic[opts.topic as keyof typeof BRAND_HASHTAGS.topic]);
  }
  if (opts.city && BRAND_HASHTAGS.city[opts.city as keyof typeof BRAND_HASHTAGS.city]) {
    tags.push(BRAND_HASHTAGS.city[opts.city as keyof typeof BRAND_HASHTAGS.city]);
  }
  if (opts.language && BRAND_HASHTAGS.language[opts.language as keyof typeof BRAND_HASHTAGS.language]) {
    tags.push(BRAND_HASHTAGS.language[opts.language as keyof typeof BRAND_HASHTAGS.language]);
  }
  return tags;
}

// Format hashtag string za ubacivanje u članak body
export function formatHashtags(tags: string[]): string {
  return tags.map((t) => `#${t}`).join(" ");
}
