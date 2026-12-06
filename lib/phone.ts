import { badRequest } from "./http";

/** Normalises an Indian mobile number to E.164 (+91XXXXXXXXXX). Throws on anything else. */
export function normalizeIndianPhone(input: string): string {
  const digits = input.replace(/[^\d]/g, "");
  let local = digits;
  if (local.length === 12 && local.startsWith("91")) local = local.slice(2);
  else if (local.length === 11 && local.startsWith("0")) local = local.slice(1);
  if (!/^[6-9]\d{9}$/.test(local)) {
    throw badRequest("Enter a valid 10-digit Indian mobile number.");
  }
  return `+91${local}`;
}

export function isSamePhone(a: string, b: string): boolean {
  try {
    return normalizeIndianPhone(a) === normalizeIndianPhone(b);
  } catch {
    return false;
  }
}
