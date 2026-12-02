# RLS tests

SQL scripts that pretend to be each role (member, trainer, exco, ...) and check
what they can and cannot read or write. Added from Phase 1.

Run them against the local database with:

```bash
npm run db:start
npx supabase test db
```
