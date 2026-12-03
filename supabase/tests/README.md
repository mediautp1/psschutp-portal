# Database (RLS) tests

SQL scripts that pretend to be each kind of user (signed out, pending, member,
trainer, exco, exco_admin, super_admin) and check what they can and cannot read
or change.

Each file runs inside `BEGIN … ROLLBACK`: the fake users and changes it makes are
thrown away at the end, so it is safe to run against our one hosted database
(docs/DECISIONS.md D-013).

```bash
npm run test:db
```

Needs the Supabase CLI to be logged in and linked (see README). A passing file prints
`passed`; a failing one prints the first `FAIL …` message.

Writing a new test file: copy the helper block at the top of `phase1_rls.sql`
(`tests.login`, `tests.logout`, `tests.throws`, `tests.rows`, `tests.eq`) and end the
file with `select '<name>: all tests passed' as result;` then `rollback;`.
