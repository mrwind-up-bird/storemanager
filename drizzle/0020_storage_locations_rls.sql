ALTER TABLE "storage_locations" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "storage_locations" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "storage_locations" ALTER COLUMN "tenant_id" SET DEFAULT NULLIF(current_setting('app.current_tenant', true), '')::int;
--> statement-breakpoint
CREATE POLICY "tenant_isolation" ON "storage_locations"
  USING ("tenant_id" = NULLIF(current_setting('app.current_tenant', true), '')::int)
  WITH CHECK ("tenant_id" = NULLIF(current_setting('app.current_tenant', true), '')::int);
--> statement-breakpoint
CREATE POLICY "superadmin_bypass" ON "storage_locations"
  USING (current_setting('app.is_superadmin', true) = 'true')
  WITH CHECK (current_setting('app.is_superadmin', true) = 'true');
--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE, DELETE ON "storage_locations" TO qr_app;
--> statement-breakpoint
GRANT USAGE, SELECT ON SEQUENCE "storage_locations_id_seq" TO qr_app;
