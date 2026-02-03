CREATE TABLE "admins" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"code" text NOT NULL,
	"password_hash" text NOT NULL,
	"role" text NOT NULL,
	"email" text,
	"name" text NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"last_login_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "admins_code_unique" UNIQUE("code"),
	CONSTRAINT "admins_email_unique" UNIQUE("email")
);
--> statement-breakpoint
ALTER TABLE "tenants" ADD COLUMN "password_hash" text DEFAULT '' NOT NULL;--> statement-breakpoint
CREATE INDEX "idx_admin_code" ON "admins" USING btree ("code");--> statement-breakpoint
CREATE INDEX "idx_admin_email" ON "admins" USING btree ("email");--> statement-breakpoint
CREATE INDEX "idx_admin_role" ON "admins" USING btree ("role");--> statement-breakpoint
CREATE INDEX "idx_admin_is_active" ON "admins" USING btree ("is_active");