// The old JavaScript looks up a name from a phone number to pre-fill forms. A name is
// personal data and this endpoint needs no login, so the answer is always "not found".
import { legacyJson, legacyRoute } from "@/lib/legacy";

export const POST = legacyRoute(async () => legacyJson({ found: false }));
