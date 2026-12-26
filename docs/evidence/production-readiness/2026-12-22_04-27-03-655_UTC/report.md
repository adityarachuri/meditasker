# Production Readiness Evidence

- runId: 2026-12-22_04-27-03-655_UTC
- generatedAt: 2026-12-22T04:27:03.655Z
- branch: feat/maintenance-page
- commit: b928ada
- overallStatus: fail
- reportDirectory: docs/evidence/production-readiness/2026-12-22_04-27-03-655_UTC
- retentionPolicy: keep latest 20 runs
- prunedRuns: 0

## Command Evidence

### lint

- command: npm run lint
- status: pass
- exitCode: 0
- startedAt: 2026-12-22T04:27:03.660Z
- endedAt: 2026-12-22T04:27:44.773Z
- durationMs: 41113
- logFile: lint.log

### type-check

- command: npm run type-check
- status: fail
- exitCode: 2
- startedAt: 2026-12-22T04:27:44.822Z
- endedAt: 2026-12-22T04:29:22.030Z
- durationMs: 97219
- logFile: type-check.log

## Checklist Mapping

| Step | Status | Evidence |
| --- | --- | --- |
| 1. code-quality | fail | lint + type-check |
| 2. testing | fail | test:coverage |
| 3. security | fail | npm audit |
| 4. build | fail | production build |
