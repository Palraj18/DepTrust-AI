-- Extend input type validation only; owner RLS and service-only immutable writer remain unchanged.
BEGIN;
ALTER TABLE public.scan_reports ADD CONSTRAINT scan_reports_source_type_phase7_check
CHECK (source_type IN ('manual','package.json','requirements.txt','source_code','files','project_zip','github','manifest','lockfile')) NOT VALID;
ALTER TABLE public.scan_reports VALIDATE CONSTRAINT scan_reports_source_type_phase7_check;
ALTER TABLE public.scan_reports DROP CONSTRAINT scan_reports_source_type_check;
ALTER TABLE public.scan_reports RENAME CONSTRAINT scan_reports_source_type_phase7_check TO scan_reports_source_type_check;
COMMIT;
