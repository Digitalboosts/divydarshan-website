// Login is by email now, on /user/login. The old login modal (phone number) is replaced by
// that page in public/assets/theme/divydarshan.js; anything that still calls this gets a
// clear error instead of a phone OTP.
import { ApiError } from "@/lib/http";
import { legacyRoute } from "@/lib/legacy";

export const POST = legacyRoute(async () => {
  throw new ApiError(410, "phone_login_removed", "Please log in with your email on the login page.");
});
