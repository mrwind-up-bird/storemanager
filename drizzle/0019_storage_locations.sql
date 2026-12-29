CREATE TABLE "storage_locations" (
	"id" serial PRIMARY KEY NOT NULL,
	"tenant_id" integer NOT NULL,
	"room" text NOT NULL,
	"shelf" text DEFAULT '' NOT NULL,
	"compartment" text DEFAULT '' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now(),
	CONSTRAINT "storage_locations_tenant_id" UNIQUE("tenant_id","id")
);
--> statement-breakpoint
ALTER TABLE "purchases" ADD COLUMN "storage_location_id" integer;--> statement-breakpoint
ALTER TABLE "storage_locations" ADD CONSTRAINT "storage_locations_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "storage_locations_tenant_place" ON "storage_locations" USING btree ("tenant_id",lower("room"),lower("shelf"),lower("compartment"));--> statement-breakpoint
ALTER TABLE "purchases" ADD CONSTRAINT "purchases_storage_location_fk" FOREIGN KEY ("tenant_id","storage_location_id") REFERENCES "public"."storage_locations"("tenant_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "purchases_storage_location_idx" ON "purchases" USING btree ("tenant_id","storage_location_id");