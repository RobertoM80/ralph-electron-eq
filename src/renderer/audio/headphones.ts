import type { ParametricBand } from "../../shared/eqSettings";

/** Measured corrections from the AutoEq project (MIT licence). */
const AUTOEQ_URL = "https://raw.githubusercontent.com/jaakkopasanen/AutoEq/master/results/";

export const MAX_CORRECTION_BANDS = 20;

export interface HeadphoneProfile {
  name: string;
  source: string;
  path: string;
}

/** Index lines look like: - [Name](./source/type/Name) by source on rig */
export function parseHeadphoneIndex(markdown: string): HeadphoneProfile[] {
  return Array.from(markdown.matchAll(/^- \[(.+?)\]\(\.\/(.+)\) by (.+)$/gm), (match) => ({
    name: match[1],
    path: match[2],
    source: match[3]
  }));
}

export function searchHeadphones(profiles: HeadphoneProfile[], query: string): HeadphoneProfile[] {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  return words.length === 0
    ? []
    : profiles.filter(({ name }) => words.every((word) => name.toLowerCase().includes(word)));
}

const FILTER_TYPES: Record<string, BiquadFilterType> = {
  PK: "peaking",
  PEQ: "peaking",
  LS: "lowshelf",
  LSC: "lowshelf",
  HS: "highshelf",
  HSC: "highshelf",
  LP: "lowpass",
  LPQ: "lowpass",
  HP: "highpass",
  HPQ: "highpass",
  NO: "notch"
};

/** Reads the "ParametricEQ.txt" format shared by AutoEq and Equalizer APO. */
export function parseParametricEq(text: string): ParametricBand[] {
  const bands: ParametricBand[] = [];
  for (const line of text.split(/\r?\n/)) {
    const match = /^\s*Filter\s*\d*:\s*ON\s+([A-Z]+)\b(.*)$/i.exec(line);
    if (!match) {
      continue;
    }
    const type = FILTER_TYPES[match[1].toUpperCase()];
    const read = (key: string) => {
      const value = new RegExp(`\\b${key}\\s+(-?[\\d.]+)`, "i").exec(match[2]);
      return value ? Number(value[1]) : undefined;
    };
    const frequency = read("Fc");
    if (!type || !frequency) {
      throw new Error(`This filter is not supported: ${line.trim()}`);
    }
    bands.push({ type, frequency, gain: read("Gain") ?? 0, q: read("Q") || Math.SQRT1_2 });
  }
  if (bands.length === 0) {
    throw new Error("No filters were found in this file.");
  }
  if (bands.length > MAX_CORRECTION_BANDS) {
    throw new Error(`This file has more than ${MAX_CORRECTION_BANDS} filters.`);
  }
  return bands;
}

const download = async (path: string): Promise<string> => {
  const response = await fetch(AUTOEQ_URL + path);
  if (!response.ok) {
    throw new Error(`The headphone list answered with error ${response.status}.`);
  }
  return response.text();
};

export const fetchHeadphoneIndex = async () => parseHeadphoneIndex(await download("INDEX.md"));

export const fetchHeadphoneBands = async ({ name, path }: HeadphoneProfile) =>
  parseParametricEq(await download(`${path}/${encodeURIComponent(name)}%20ParametricEQ.txt`));
