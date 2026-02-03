CREATE TABLE "audit_log" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" text NOT NULL,
	"action" text NOT NULL,
	"entity_type" text NOT NULL,
	"entity_id" text NOT NULL,
	"changes" jsonb,
	"ip_address" text,
	"user_agent" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "notifications" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid,
	"title" text NOT NULL,
	"message" text NOT NULL,
	"type" text NOT NULL,
	"is_read" boolean DEFAULT false NOT NULL,
	"sent_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "properties" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" text NOT NULL,
	"address" text NOT NULL,
	"city" text NOT NULL,
	"postal_code" text,
	"total_units" integer NOT NULL,
	"occupied_units" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "units" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"property_id" uuid NOT NULL,
	"tenant_id" uuid,
	"unit_number" text NOT NULL,
	"status" text NOT NULL,
	"monthly_rent" numeric(12, 2),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
DROP INDEX "idx_status";--> statement-breakpoint
ALTER TABLE "invoices" ADD COLUMN "type" text DEFAULT 'rent' NOT NULL;--> statement-breakpoint
ALTER TABLE "invoices" ADD COLUMN "items" jsonb;--> statement-breakpoint
ALTER TABLE "invoices" ADD COLUMN "late_fees_applied" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "invoices" ADD COLUMN "late_fee_amount" numeric(12, 2) DEFAULT '0' NOT NULL;--> statement-breakpoint
ALTER TABLE "leases" ADD COLUMN "property_id" uuid NOT NULL;--> statement-breakpoint
ALTER TABLE "leases" ADD COLUMN "unit_id" uuid;--> statement-breakpoint
ALTER TABLE "leases" ADD COLUMN "escalation_rate" numeric(5, 2);--> statement-breakpoint
ALTER TABLE "leases" ADD COLUMN "escalation_frequency" text;--> statement-breakpoint
ALTER TABLE "leases" ADD COLUMN "updated_at" timestamp with time zone DEFAULT now() NOT NULL;--> statement-breakpoint
ALTER TABLE "tenants" ADD COLUMN "property_id" uuid;--> statement-breakpoint
ALTER TABLE "tenants" ADD COLUMN "unit_id" uuid;--> statement-breakpoint
ALTER TABLE "tenants" ADD COLUMN "status" text DEFAULT 'active' NOT NULL;--> statement-breakpoint
ALTER TABLE "user" ADD COLUMN "role" text DEFAULT 'tenant' NOT NULL;--> statement-breakpoint
ALTER TABLE "notifications" ADD CONSTRAINT "notifications_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "units" ADD CONSTRAINT "units_property_id_properties_id_fk" FOREIGN KEY ("property_id") REFERENCES "public"."properties"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "units" ADD CONSTRAINT "units_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "idx_user_id_audit" ON "audit_log" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "idx_entity_type" ON "audit_log" USING btree ("entity_type");--> statement-breakpoint
CREATE INDEX "idx_action" ON "audit_log" USING btree ("action");--> statement-breakpoint
CREATE INDEX "idx_audit_created_at" ON "audit_log" USING btree ("created_at");--> statement-breakpoint
CREATE INDEX "idx_tenant_id_notif" ON "notifications" USING btree ("tenant_id");--> statement-breakpoint
CREATE INDEX "idx_notif_type" ON "notifications" USING btree ("type");--> statement-breakpoint
CREATE INDEX "idx_notif_is_read" ON "notifications" USING btree ("is_read");--> statement-breakpoint
CREATE INDEX "idx_city" ON "properties" USING btree ("city");--> statement-breakpoint
CREATE INDEX "idx_property_id_unit" ON "units" USING btree ("property_id");--> statement-breakpoint
CREATE INDEX "idx_tenant_id_unit" ON "units" USING btree ("tenant_id");--> statement-breakpoint
CREATE INDEX "idx_unit_status" ON "units" USING btree ("status");--> statement-breakpoint
ALTER TABLE "leases" ADD CONSTRAINT "leases_property_id_properties_id_fk" FOREIGN KEY ("property_id") REFERENCES "public"."properties"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "leases" ADD CONSTRAINT "leases_unit_id_units_id_fk" FOREIGN KEY ("unit_id") REFERENCES "public"."units"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tenants" ADD CONSTRAINT "tenants_property_id_properties_id_fk" FOREIGN KEY ("property_id") REFERENCES "public"."properties"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tenants" ADD CONSTRAINT "tenants_unit_id_units_id_fk" FOREIGN KEY ("unit_id") REFERENCES "public"."units"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "idx_type_invoice" ON "invoices" USING btree ("type");--> statement-breakpoint
CREATE INDEX "idx_property_id_lease" ON "leases" USING btree ("property_id");--> statement-breakpoint
CREATE INDEX "idx_unit_id_lease" ON "leases" USING btree ("unit_id");--> statement-breakpoint
CREATE INDEX "idx_lease_status" ON "leases" USING btree ("status");--> statement-breakpoint
CREATE INDEX "idx_property_id_tenant" ON "tenants" USING btree ("property_id");--> statement-breakpoint
CREATE INDEX "idx_unit_id_tenant" ON "tenants" USING btree ("unit_id");--> statement-breakpoint
CREATE INDEX "idx_tenant_status" ON "tenants" USING btree ("status");