export const IPHONE_TIERS = [
  "VALUE",
  "MINI",
  "STANDARD",
  "PLUS",
  "AIR",
  "PRO",
  "PRO_MAX",
] as const;

export type IPhoneTier = (typeof IPHONE_TIERS)[number];

export type IPhonePosition = {
  generation: number;
  tier: IPhoneTier;
};

const tierRank: Record<IPhoneTier, number> = {
  VALUE: 0,
  MINI: 1,
  STANDARD: 2,
  PLUS: 3,
  AIR: 3,
  PRO: 4,
  PRO_MAX: 5,
};

const legacyGeneration: Record<string, number> = {
  "iphone x": 10,
  "iphone xr": 10,
  "iphone xs": 10,
  "iphone xs max": 10,
};

function tierFromSuffix(suffix: string | undefined, hasValueSuffix: boolean) {
  if (hasValueSuffix) return "VALUE" as const;
  if (!suffix) return "STANDARD" as const;

  const normalized = suffix.trim().toLocaleLowerCase("es-CO");
  if (normalized === "mini") return "MINI" as const;
  if (normalized === "plus") return "PLUS" as const;
  if (normalized === "air") return "AIR" as const;
  if (normalized === "pro") return "PRO" as const;
  if (normalized === "pro max") return "PRO_MAX" as const;
  return null;
}

/** Parses only model names whose hierarchy can be evaluated deterministically. */
export function parseIPhonePosition(model: string): IPhonePosition | null {
  const normalized = model.trim().replaceAll(/\s+/g, " ").toLocaleLowerCase("es-CO");

  if (normalized === "iphone air") {
    return { generation: 17, tier: "AIR" };
  }

  if (Object.hasOwn(legacyGeneration, normalized)) {
    return {
      generation: legacyGeneration[normalized],
      tier: normalized.endsWith("max") ? "PRO_MAX" : "STANDARD",
    };
  }

  const match = /^iphone\s+(\d+)(e)?(?:\s+(mini|plus|air|pro(?:\s+max)?))?$/i.exec(
    normalized,
  );
  if (!match) return null;

  const generation = Number(match[1]);
  const tier = tierFromSuffix(match[3], Boolean(match[2]));
  if (!Number.isSafeInteger(generation) || generation < 1 || !tier) return null;
  return { generation, tier };
}

export function getIPhoneTierRank(tier: IPhoneTier) {
  return tierRank[tier];
}

/**
 * A higher generation is always an upgrade. Within the same generation, only a
 * strictly higher tier is accepted. Unknown current models return null so the
 * engine can disclose that it could not apply the hierarchy rule.
 */
export function isStrictIPhoneUpgrade(
  currentModel: string,
  candidate: { model: string; generation?: number; tier?: IPhoneTier },
): boolean | null {
  const current = parseIPhonePosition(currentModel);
  const parsedCandidate = parseIPhonePosition(candidate.model);
  const candidatePosition =
    candidate.generation !== undefined && candidate.tier
      ? { generation: candidate.generation, tier: candidate.tier }
      : parsedCandidate;

  if (!current || !candidatePosition) return null;
  if (candidatePosition.generation > current.generation) return true;
  if (candidatePosition.generation < current.generation) return false;
  return tierRank[candidatePosition.tier] > tierRank[current.tier];
}

export function describeIPhoneUpgrade(
  currentModel: string,
  candidate: { model: string; generation?: number; tier?: IPhoneTier },
) {
  if (isStrictIPhoneUpgrade(currentModel, candidate) !== true) return null;
  const current = parseIPhonePosition(currentModel)!;
  const target =
    candidate.generation !== undefined && candidate.tier
      ? { generation: candidate.generation, tier: candidate.tier }
      : parseIPhonePosition(candidate.model)!;

  return target.generation > current.generation
    ? `${candidate.model} es una generación posterior a ${currentModel}.`
    : `${candidate.model} es una categoría superior dentro de la generación ${current.generation}.`;
}
