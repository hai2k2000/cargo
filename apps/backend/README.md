# Cargo Backend

## Current schema files
- `prisma/schema.prisma` — full Cargo schema baseline
- `prisma/schema.foundation.prisma` — wave 1 foundation-only schema for first migration preparation

## Next step
1. Replace `CHANGE_ME` in `/root/.openclaw/workspace/cargo/.env.backend`
2. Create DB/user locally
3. Generate first migration from `schema.foundation.prisma` or split full schema into migration waves
