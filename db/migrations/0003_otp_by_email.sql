-- Old phone OTP codes are short-lived; drop them so email can be NOT NULL.
DELETE FROM "otp_codes" WHERE "email" IS NULL;--> statement-breakpoint
ALTER TABLE "otp_codes" ALTER COLUMN "email" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "otp_codes" DROP COLUMN "phone";
