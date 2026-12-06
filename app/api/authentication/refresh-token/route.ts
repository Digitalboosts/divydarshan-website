// The old JavaScript calls this after a 401 to renew its login. Sessions here last 30 days
// and need no renewal: 200 while the session cookie is valid, 401 (log in again) otherwise.
import { currentUser } from "@/lib/auth";
import { unauthorized } from "@/lib/http";
import { legacyJson, legacyRoute } from "@/lib/legacy";

export const POST = legacyRoute(async (req) => {
  if (!(await currentUser(req))) throw unauthorized();
  return legacyJson({ refreshed: true });
});
