// Login modal, step 1: send the OTP. Body { contact: "+91XXXXXXXXXX", ... }.
// Answer { response: { requestId } }. See lib/legacy.ts.
import { randomUUID } from "node:crypto";
import { z } from "zod";
import { sendOtp } from "@/lib/auth";
import { clientIp, readJson } from "@/lib/http";
import { legacyJson, legacyRoute } from "@/lib/legacy";
import { normalizeIndianPhone } from "@/lib/phone";

export const POST = legacyRoute(async (req) => {
  const body = await readJson(req, z.object({ contact: z.string().min(10).max(20) }));
  const phone = normalizeIndianPhone(body.contact);
  const { expiresInSeconds, devCode } = await sendOtp(phone, clientIp(req));
  return legacyJson({ requestId: randomUUID(), expiresInSeconds, ...(devCode && { devCode }) });
});
