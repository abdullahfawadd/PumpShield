export const MAX_DISPATCH_FILE_BYTES = 4_000_000;
export const dispatchFileColumns = {
  gantry: "gantry_slip_url",
  depot: "depot_dip_slip_url",
  seals: "dispatch_seal_photo_url",
} as const;
export const dispatchFileKinds = ["gantry", "depot", "seals"] as const;
export type DispatchFileKind = (typeof dispatchFileKinds)[number];

export function pakistaniMobile(raw: string) {
  if (!raw.trim()) return null;
  const digits = raw.replace(/[\s()+-]/g, "");
  const number = digits.startsWith("03") ? `92${digits.slice(1)}` : digits;
  if (!/^923\d{9}$/.test(number))
    throw new Error(
      "Enter a Pakistani mobile number, for example 0300 1234567.",
    );
  return number;
}

export function dispatchFileType(bytes: Uint8Array) {
  const matches = (signature: number[]) =>
    signature.every((value, i) => bytes[i] === value);
  if (matches([37, 80, 68, 70, 45]))
    return { mime: "application/pdf", extension: "pdf" };
  if (matches([255, 216, 255])) return { mime: "image/jpeg", extension: "jpg" };
  if (matches([137, 80, 78, 71, 13, 10, 26, 10]))
    return { mime: "image/png", extension: "png" };
  return null;
}
