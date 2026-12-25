import { describe, expect, it } from "vitest";
import { WILAYAS, resolveWilaya, wilayaCode, wilayaLabel } from "@/lib/coddz";

describe("wilayaCode", () => {
  it("resolves code formats", () => {
    expect(wilayaCode("16")).toBe("16");
    expect(wilayaCode("01")).toBe("01");
    expect(wilayaCode("1")).toBe("01");
    expect(wilayaCode("DZ-16")).toBe("16");
    expect(wilayaCode("dz 6")).toBe("06");
    expect(wilayaCode("١٦")).toBe("16");
    expect(wilayaCode("58")).toBe("58");
  });

  it("resolves every wilaya from its code, Latin name, Arabic name and combined label", () => {
    for (const w of WILAYAS) {
      expect(wilayaCode(w.code)).toBe(w.code);
      expect(wilayaCode(w.latin)).toBe(w.code);
      expect(wilayaCode(w.ar)).toBe(w.code);
      expect(wilayaCode(`${w.code} - ${w.latin}`)).toBe(w.code);
      expect(wilayaCode(`${w.latin} / ${w.ar}`)).toBe(w.code);
    }
  });

  it("resolves the spellings stored by the forms, API and sync sources", () => {
    const cases: Array<[string, string]> = [
      ["Alger", "16"],
      ["Algiers", "16"],
      ["Algérie", "16"],
      ["16 - Alger", "16"],
      ["Alger Centre", "16"],
      ["Wilaya d'Alger", "16"],
      ["الجزائر", "16"],
      ["الجزائر العاصمة", "16"],
      ["ولاية الجزائر", "16"],
      ["Adrar - أدرار", "01"],
      ["31 - Oran", "31"],
      ["Oran", "31"],
      ["Oran Ville", "31"],
      ["وهران", "31"],
      ["Béjaïa", "06"],
      ["Bejaia", "06"],
      ["بجاية", "06"],
      ["Tizi-Ouzou", "15"],
      ["Tizi Ouzou", "15"],
      ["Aïn Témouchent", "46"],
      ["Ain Temouchent", "46"],
      ["M'Sila", "28"],
      ["Msila", "28"],
      ["El M'Ghair", "57"],
      ["Mghair", "57"],
      ["El Meniaa", "58"],
      ["El Menia", "58"],
      ["In Salah", "53"],
      ["Ain Salah", "53"],
      ["Wilaya de Tipaza", "42"],
      ["Tipasa", "42"],
      ["تيبازة", "42"],
      ["Bordj Bou Arreridj", "34"],
      ["Sidi Bel Abbes", "22"],
      ["Sidi Bel Abbès", "22"],
      ["El Bayadh", "32"],
      ["Bayadh", "32"],
      ["تيزي وزو", "15"],
    ];
    for (const [value, code] of cases) expect(wilayaCode(value), value).toBe(code);
  });

  it("does not force ambiguous or unknown values into a wilaya", () => {
    expect(wilayaCode("")).toBeNull();
    expect(wilayaCode("   ")).toBeNull();
    expect(wilayaCode(null)).toBeNull();
    expect(wilayaCode(undefined)).toBeNull();
    expect(wilayaCode("DZ-65")).toBeNull();
    expect(wilayaCode("Atlantis")).toBeNull();
    expect(wilayaCode("غير محدد")).toBeNull();
    expect(wilayaCode("Bab El Oued")).toBeNull();
  });
});

describe("resolveWilaya and wilayaLabel", () => {
  it("returns the canonical wilaya for any spelling", () => {
    expect(resolveWilaya("Algiers")?.code).toBe("16");
    expect(resolveWilaya("31 - Oran")?.latin).toBe("Oran");
  });

  it("localises resolved labels and keeps unknown values verbatim", () => {
    expect(wilayaLabel("Algiers", "ar")).toBe("الجزائر");
    expect(wilayaLabel("16 - Alger", "en")).toBe("Alger");
    expect(wilayaLabel("Alger", "fr")).toBe("Alger");
    expect(wilayaLabel("unknown", "ar")).toBe("unknown");
    expect(wilayaLabel("", "ar")).toBe("");
  });
});
