-- Add a first-class activity entity type for workspace/system-setting audit entries.
ALTER TYPE "ActivityEntityType" ADD VALUE IF NOT EXISTS 'SYSTEM_SETTING';
