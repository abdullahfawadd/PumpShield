export const OGRA_DEFAULT_MARGINS = { omc: 8.64, dealer: 9.98 };

export type OgraInputs = {
  fob: number;
  freight: number;
  exchange: number;
  ifem: number;
  omc: number;
  dealer: number;
  pdl: number;
  currentPrice: number;
  litres: number;
};

export function projectFuelPrice(input: OgraInputs) {
  if (
    Object.values(input).some(
      (value) => !Number.isFinite(value) || value < 0,
    ) ||
    input.fob === 0 ||
    input.exchange === 0 ||
    input.currentPrice === 0
  )
    return null;

  const landed = ((input.fob + input.freight) * input.exchange) / 158.987;
  const retail =
    landed * 1.1 + input.ifem + input.omc + input.dealer + input.pdl;
  const delta = retail - input.currentPrice;
  const impact = input.litres * delta;
  if (![landed, retail, delta, impact].every(Number.isFinite)) return null;
  const decision =
    delta >= 1.5 ? "maximize" : delta <= -1.5 ? "hold" : "neutral";
  return { landed, retail, delta, impact, decision } as const;
}
