import type { LocalizedText, Place } from "@/domain/types";

/**
 * Towns used when no database is connected. With Supabase, towns come from the `cities` table
 * instead. A place being here does not mean that a direct bus runs there.
 */
const districts = {
  thrissur: { en: "Thrissur", ml: "തൃശ്ശൂർ" },
  ernakulam: { en: "Ernakulam", ml: "എറണാകുളം" },
  palakkad: { en: "Palakkad", ml: "പാലക്കാട്" },
  kozhikode: { en: "Kozhikode", ml: "കോഴിക്കോട്" },
  kottayam: { en: "Kottayam", ml: "കോട്ടയം" },
  alappuzha: { en: "Alappuzha", ml: "ആലപ്പുഴ" },
  kollam: { en: "Kollam", ml: "കൊല്ലം" },
  thiruvananthapuram: { en: "Thiruvananthapuram", ml: "തിരുവനന്തപുരം" },
  kannur: { en: "Kannur", ml: "കണ്ണൂർ" },
  kasaragod: { en: "Kasaragod", ml: "കാസർഗോഡ്" },
  idukki: { en: "Idukki", ml: "ഇടുക്കി" },
} satisfies Record<string, LocalizedText>;

/** Town centres, for maps only. From GeoNames (CC BY 4.0), or Wikipedia where GeoNames has none. */
const locations: Record<string, [latitude: number, longitude: number]> = {
  kodungallur: [10.23263, 76.19513],
  thrissur: [10.51667, 76.21667],
  ernakulam: [9.98161, 76.29989],
  kochi: [9.93988, 76.26022],
  aluva: [10.10764, 76.35158],
  "north-paravur": [10.15, 76.23],
  mala: [10.24018, 76.26119],
  irinjalakuda: [10.34238, 76.21124],
  chalakudy: [10.30067, 76.33763],
  guruvayur: [10.5943, 76.0411],
  angamaly: [10.19055, 76.38789],
  vellangallur: [10.3013, 76.216],
  palakkad: [10.775, 76.651],
  kozhikode: [11.24802, 75.7804],
  kottayam: [9.58692, 76.52132],
  alappuzha: [9.49004, 76.3264],
  kollam: [8.88113, 76.58469],
  thiruvananthapuram: [8.4855, 76.94924],
  kannur: [11.86752, 75.35763],
  kasaragod: [12.49838, 74.98959],
  munnar: [10.08818, 77.06239],
};

function place(
  slug: string,
  en: string,
  ml: string,
  district: keyof typeof districts,
  aliases: string[] = [],
  featured?: Place["featured"],
): Place {
  const [latitude, longitude] = locations[slug] ?? [];
  const location =
    latitude !== undefined && longitude !== undefined ? { latitude, longitude } : null;
  return { slug, name: { en, ml }, district: districts[district], aliases, featured, location };
}

export const HOME_PLACE_SLUG = "kodungallur";

export const places: Place[] = [
  place("kodungallur", "Kodungallur", "കൊടുങ്ങല്ലൂർ", "thrissur", ["Cranganore", "Kodungalloor"]),
  place("thrissur", "Thrissur", "തൃശ്ശൂർ", "thrissur", ["Trichur", "തൃശൂർ"], "nearby"),
  place("ernakulam", "Ernakulam", "എറണാകുളം", "ernakulam", ["EKM"], "nearby"),
  place("kochi", "Kochi", "കൊച്ചി", "ernakulam", ["Cochin"], "nearby"),
  place("aluva", "Aluva", "ആലുവ", "ernakulam", ["Alwaye"], "nearby"),
  place(
    "north-paravur",
    "North Paravur",
    "വടക്കൻ പറവൂർ",
    "ernakulam",
    ["Paravur", "Paravoor", "N Paravur"],
    "nearby",
  ),
  place("mala", "Mala", "മാള", "thrissur", [], "nearby"),
  place(
    "irinjalakuda",
    "Irinjalakuda",
    "ഇരിങ്ങാലക്കുട",
    "thrissur",
    ["Irinjalakkuda", "IJK"],
    "nearby",
  ),
  place("chalakudy", "Chalakudy", "ചാലക്കുടി", "thrissur", ["Chalakkudy"], "nearby"),
  place("guruvayur", "Guruvayur", "ഗുരുവായൂർ", "thrissur", ["Guruvayoor"], "nearby"),
  place("angamaly", "Angamaly", "അങ്കമാലി", "ernakulam", ["Angamali"]),
  place("vellangallur", "Vellangallur", "വെള്ളാങ്ങല്ലൂർ", "thrissur", ["Vellangalloor"]),
  place("palakkad", "Palakkad", "പാലക്കാട്", "palakkad", ["Palghat"], "further"),
  place("kozhikode", "Kozhikode", "കോഴിക്കോട്", "kozhikode", ["Calicut"], "further"),
  place("kottayam", "Kottayam", "കോട്ടയം", "kottayam", [], "further"),
  place("alappuzha", "Alappuzha", "ആലപ്പുഴ", "alappuzha", ["Alleppey"], "further"),
  place("kollam", "Kollam", "കൊല്ലം", "kollam", ["Quilon"], "further"),
  place(
    "thiruvananthapuram",
    "Thiruvananthapuram",
    "തിരുവനന്തപുരം",
    "thiruvananthapuram",
    ["Trivandrum", "TVM"],
    "further",
  ),
  place("kannur", "Kannur", "കണ്ണൂർ", "kannur", ["Cannanore"], "further"),
  place("kasaragod", "Kasaragod", "കാസർഗോഡ്", "kasaragod", ["Kasargod"], "further"),
  place("munnar", "Munnar", "മൂന്നാർ", "idukki", [], "further"),
];

export function findPlace(source: Place[], slug: string): Place | null {
  return source.find((item) => item.slug === slug) ?? null;
}

/** Matches English, Malayalam and older spellings. Names that start with the text come first. */
export function searchPlaces(source: Place[], text: string): Place[] {
  const needle = text.normalize("NFC").trim().toLowerCase();
  if (!needle) return source;
  const rank = (item: Place) => {
    const names = [item.name.en, item.name.ml, ...item.aliases].map((n) => n.toLowerCase());
    if (names.some((name) => name.startsWith(needle))) return 0;
    return names.some((name) => name.includes(needle)) ? 1 : 2;
  };
  return source
    .map((item) => ({ item, score: rank(item) }))
    .filter(({ score }) => score < 2)
    .toSorted((a, b) => a.score - b.score)
    .map(({ item }) => item);
}
