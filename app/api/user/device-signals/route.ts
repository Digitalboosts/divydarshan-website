// Device details the old JavaScript reports after login (for the old backend's analytics).
// Nothing is stored.
import { legacyJson, legacyRoute } from "@/lib/legacy";

export const POST = legacyRoute(async () => legacyJson({ received: true }));
