-- Siddha Store, Panchang, Rashifal, Gyan, Blogs and Festivals are removed (see archive/removed-features).
-- The store never went live; remove any test rows that use the "product" values before the enum types change.
DELETE FROM "order_items" WHERE "item_type" = 'product';--> statement-breakpoint
DELETE FROM "wishlist" WHERE "item_type" = 'product';--> statement-breakpoint
UPDATE "coupons" SET "applies_to" = 'all', "is_active" = false WHERE "applies_to" = 'product';--> statement-breakpoint
ALTER TABLE "blog_categories" DISABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "blogs" DISABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "cities" DISABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "festivals" DISABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "gyan_articles" DISABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "product_categories" DISABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "products" DISABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "rashifal" DISABLE ROW LEVEL SECURITY;--> statement-breakpoint
DROP TABLE "blog_categories" CASCADE;--> statement-breakpoint
DROP TABLE "blogs" CASCADE;--> statement-breakpoint
DROP TABLE "cities" CASCADE;--> statement-breakpoint
DROP TABLE "festivals" CASCADE;--> statement-breakpoint
DROP TABLE "gyan_articles" CASCADE;--> statement-breakpoint
DROP TABLE "product_categories" CASCADE;--> statement-breakpoint
DROP TABLE "products" CASCADE;--> statement-breakpoint
DROP TABLE "rashifal" CASCADE;--> statement-breakpoint
ALTER TABLE "reviews" DROP CONSTRAINT IF EXISTS "reviews_product_id_products_id_fk";
--> statement-breakpoint
ALTER TABLE "coupons" ALTER COLUMN "applies_to" SET DATA TYPE text;--> statement-breakpoint
ALTER TABLE "coupons" ALTER COLUMN "applies_to" SET DEFAULT 'all'::text;--> statement-breakpoint
DROP TYPE "public"."coupon_scope";--> statement-breakpoint
CREATE TYPE "public"."coupon_scope" AS ENUM('all', 'puja', 'offering');--> statement-breakpoint
ALTER TABLE "coupons" ALTER COLUMN "applies_to" SET DEFAULT 'all'::"public"."coupon_scope";--> statement-breakpoint
ALTER TABLE "coupons" ALTER COLUMN "applies_to" SET DATA TYPE "public"."coupon_scope" USING "applies_to"::"public"."coupon_scope";--> statement-breakpoint
ALTER TABLE "order_items" ALTER COLUMN "item_type" SET DATA TYPE text;--> statement-breakpoint
DROP TYPE "public"."order_item_type";--> statement-breakpoint
CREATE TYPE "public"."order_item_type" AS ENUM('puja', 'offering');--> statement-breakpoint
ALTER TABLE "order_items" ALTER COLUMN "item_type" SET DATA TYPE "public"."order_item_type" USING "item_type"::"public"."order_item_type";--> statement-breakpoint
ALTER TABLE "wishlist" ALTER COLUMN "item_type" SET DATA TYPE text;--> statement-breakpoint
DROP TYPE "public"."wishlist_item_type";--> statement-breakpoint
CREATE TYPE "public"."wishlist_item_type" AS ENUM('puja', 'offering');--> statement-breakpoint
ALTER TABLE "wishlist" ALTER COLUMN "item_type" SET DATA TYPE "public"."wishlist_item_type" USING "item_type"::"public"."wishlist_item_type";--> statement-breakpoint
DROP INDEX IF EXISTS "reviews_product_idx";--> statement-breakpoint
ALTER TABLE "reviews" DROP COLUMN "product_id";--> statement-breakpoint
DROP TYPE "public"."gyan_type";--> statement-breakpoint
DROP TYPE "public"."rashifal_period";--> statement-breakpoint
DROP TYPE "public"."zodiac_sign";