-- Add USER entity type to support permission admin activity logs per user
ALTER TYPE "ActivityEntityType" ADD VALUE IF NOT EXISTS 'USER';
