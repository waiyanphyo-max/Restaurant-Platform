# Reproduced PostgreSQL acceptance harness setup failure

24 November 2026, Asia/Bangkok. Component/owner: backend acceptance harness,
`PlatformBootstrapDatabaseChecks.verifyConcurrentRetryAndRollback`.

The first complete host-context Maven run discovered 662 tests and executed 606,
with one failure, zero errors and 56 explicit opt-in skips. All 23 mandatory PostgreSQL 17 cases
executed; `bootstrapConcurrentRetriesAndTransactionRollbackAreSafe` failed at
the ten-second readiness assertion, before the coordinator released either
bootstrap operation. The unchanged focused case reproduced the same failure
(one executed test, one failure, zero errors/skips).

```powershell
& $env:MAVEN_CMD --batch-mode --no-transfer-progress -f app/api/pom.xml `
  '-Dtest=PostgresMigrationSchemaTest#bootstrapConcurrentRetriesAndTransactionRollbackAreSafe' test
```

The helper creates each EntityManager transaction, begins it and executes its
`SET LOCAL lock_timeout = '8s'` before constructing repository/service fixtures
and counting down readiness. This suite uses `DriverManagerDataSource`, with
fresh connections rather than a one-connection pool. A task-owned JVM thread
snapshot during the bounded diagnostic rerun showed both workers inside
`Services.<init> → Mockito.mock`: one blocked on ByteBuddy's type-cache lock,
the other actively instrumenting the mocked class. This identifies pending
fixture construction, not a business-operation deadlock. Raw thread/command
logs remain private under ignored `.tmp/`.

The focused fix gives this pre-start setup a bounded 60 seconds and the worker
start wait 65 seconds. If readiness fails, completed futures are read first so
their original exceptions propagate instead of being misreported as a missing
signal. Both workers must still reach the barrier inside live transactions
before the coordinator releases them together.

The actual eight-second database lock limit and twenty-second operation-result
deadlines are unchanged. The test still requires both responses to identify
the same committed UUID, exactly one category and one receipt, the correct
actor, changed-intent key rejection, rollback leaving no domain row/receipt,
and successful explicit recovery afterward. No application, migration,
authorization or payment logic changed. No assertion or case was disabled.

The bounded-setup focused rerun passed its one mandatory case with zero
failures/errors/skips. The required complete rerun and fail-closed PostgreSQL
acceptance guard are recorded separately in `regression-results.json` and
`regression-postgres17.json`; the focused result alone does not grant full
backend acceptance. The initial failed guard remains in
`regression-postgres17-initial.json`.

An earlier sandbox Maven attempt stalled in Windows Mockito attachment and was
interrupted after identifying only its task-owned Java processes. The complete
execution and reproduction above used the authorized host-context retry.
