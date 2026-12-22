# Production Readiness Evidence

- runId: 2026-12-22_04-42-41-497_UTC
- generatedAt: 2026-12-22T04:42:41.497Z
- branch: feat/maintenance-page
- commit: b928ada
- overallStatus: fail
- reportDirectory: docs/evidence/production-readiness/2026-12-22_04-42-41-497_UTC
- retentionPolicy: keep latest 20 runs
- prunedRuns: 0

## Command Evidence

### lint

- command: npm run lint
- status: pass
- exitCode: 0
- startedAt: 2026-12-22T04:42:41.514Z
- endedAt: 2026-12-22T04:44:03.629Z
- durationMs: 82115
- logFile: lint.log

### type-check

- command: npm run type-check
- status: pass
- exitCode: 0
- startedAt: 2026-12-22T04:44:03.633Z
- endedAt: 2026-12-22T04:46:06.159Z
- durationMs: 122526
- logFile: type-check.log

### test

- command: npm run test:coverage
- status: pass
- exitCode: 0
- startedAt: 2026-12-22T04:46:06.173Z
- endedAt: 2026-12-22T04:49:53.679Z
- durationMs: 227506
- logFile: test.log

### security-audit

- command: npm audit --audit-level=high
- status: fail
- exitCode: 1
- startedAt: 2026-12-22T04:49:53.843Z
- endedAt: 2026-12-22T04:50:09.678Z
- durationMs: 15836
- logFile: security-audit.log

## Checklist Mapping

| Step | Status | Evidence |
| --- | --- | --- |
| 1. code-quality | pass | lint + type-check |
| 2. testing | pass | test:coverage |
| 3. security | fail | npm audit |
| 4. build | fail | production build |
