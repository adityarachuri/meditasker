# Production Readiness Evidence

- runId: 2026-12-22_04-34-06-364_UTC
- generatedAt: 2026-12-22T04:34:06.364Z
- branch: feat/maintenance-page
- commit: b928ada
- overallStatus: fail
- reportDirectory: docs/evidence/production-readiness/2026-12-22_04-34-06-364_UTC
- retentionPolicy: keep latest 20 runs
- prunedRuns: 0

## Command Evidence

### lint

- command: npm run lint
- status: pass
- exitCode: 0
- startedAt: 2026-12-22T04:34:06.372Z
- endedAt: 2026-12-22T04:34:28.001Z
- durationMs: 21629
- logFile: lint.log

### type-check

- command: npm run type-check
- status: pass
- exitCode: 0
- startedAt: 2026-12-22T04:34:28.006Z
- endedAt: 2026-12-22T04:35:04.723Z
- durationMs: 36717
- logFile: type-check.log

### test

- command: npm run test:coverage
- status: fail
- exitCode: 1
- startedAt: 2026-12-22T04:35:04.725Z
- endedAt: 2026-12-22T04:38:15.861Z
- durationMs: 191136
- logFile: test.log

## Checklist Mapping

| Step | Status | Evidence |
| --- | --- | --- |
| 1. code-quality | pass | lint + type-check |
| 2. testing | fail | test:coverage |
| 3. security | fail | npm audit |
| 4. build | fail | production build |
