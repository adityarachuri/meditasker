/**
 * Maintenance-mode guard for the static SPA build.
 *
 * Static hosting cannot flip an HTTP 503 at runtime by itself, so this app
 * uses the static pattern from docs/maintenance.md:
 *
 *   - `public/maintenance.json` is the runtime flag: flip `"enabled": true`
 *     and redeploy (one step in production) to turn maintenance mode on.
 *   - `public/maintenance.html` is the self-contained fallback page.
 *   - This module checks the flag on boot and on any HTTP 503 response; the
 *     `<MaintenanceGate>` component renders a full-screen overlay while
 *     maintenance mode is on.
 *
 * Build-time override: `vite.config.ts` exposes `MAINTENANCE_*` env vars via
 * `envPrefix`, so `MAINTENANCE_MODE=true npm run build` bakes maintenance ON
 * into the bundle (used when the JSON flag cannot be flipped). Precedence: the
 * runtime flag (maintenance.json, when reachable) wins over the build-time env.
 *
 * When maintenance mode is OFF there is zero behavior change.
 */

declare global {
  // Build-time maintenance override, exposed via `envPrefix` in vite.config.ts.
  interface ImportMetaEnv {
    MAINTENANCE_MODE?: string;
    MAINTENANCE_MESSAGE?: string;
    VITE_MAINTENANCE_MODE?: string;
    VITE_MAINTENANCE_MESSAGE?: string;
  }
}

export interface MaintenanceStatus {
  enabled: boolean;
  since: string | null;
  message: string | null;
}

/** Env vars honored at build time (exposed via `envPrefix` in vite.config). */
export interface MaintenanceBuildEnv {
  MAINTENANCE_MODE?: string;
  MAINTENANCE_MESSAGE?: string;
  VITE_MAINTENANCE_MODE?: string;
  VITE_MAINTENANCE_MESSAGE?: string;
}

export const MAINTENANCE_HTTP_STATUS = 503;

export const DEFAULT_MAINTENANCE_MESSAGE =
  'We are performing scheduled maintenance. Please check back soon.';

export const MAINTENANCE_DISABLED: MaintenanceStatus = {
  enabled: false,
  since: null,
  message: null,
};

/** Resolve a `public/` asset URL relative to the deployed base. */
export function maintenanceUrl(path: string): string {
  return new URL(path, document.baseURI).toString();
}

export type FetchLike = (
  input: RequestInfo | URL,
  init?: RequestInit,
) => Promise<Response>;

/** Normalize unknown JSON (from maintenance.json) into a MaintenanceStatus. */
export function parseMaintenanceStatus(raw: unknown): MaintenanceStatus {
  if (typeof raw !== 'object' || raw === null) {
    return { ...MAINTENANCE_DISABLED };
  }
  const record = raw as Record<string, unknown>;
  return {
    enabled: record.enabled === true,
    since: typeof record.since === 'string' ? record.since : null,
    message: typeof record.message === 'string' ? record.message : null,
  };
}

/**
 * Read the runtime flag from maintenance.json.
 *
 * Returns `null` when the flag file is unreachable or unreadable (so callers
 * can fall back to the build-time override); never throws.
 */
export async function fetchMaintenanceStatus(
  fetchImpl: FetchLike | undefined = globalThis.fetch,
): Promise<MaintenanceStatus | null> {
  if (typeof fetchImpl !== 'function') {
    return null;
  }
  try {
    const response = await fetchImpl(maintenanceUrl('maintenance.json'), {
      headers: { Accept: 'application/json' },
      cache: 'no-store',
    });
    if (!response.ok) {
      return null;
    }
    return parseMaintenanceStatus(await response.json());
  } catch {
    return null;
  }
}

/** Build-time override baked in via MAINTENANCE_MODE / MAINTENANCE_MESSAGE. */
export function buildTimeMaintenanceStatus(
  env: MaintenanceBuildEnv = import.meta.env,
): MaintenanceStatus {
  const mode = env.MAINTENANCE_MODE ?? env.VITE_MAINTENANCE_MODE;
  if (mode === 'true') {
    const message =
      env.MAINTENANCE_MESSAGE ?? env.VITE_MAINTENANCE_MESSAGE ?? null;
    return { enabled: true, since: null, message };
  }
  return { ...MAINTENANCE_DISABLED };
}

/**
 * Resolve the effective maintenance status. Precedence: the runtime flag
 * (maintenance.json, when reachable) wins over the build-time env override.
 */
export async function resolveMaintenanceStatus(
  fetchImpl: FetchLike | undefined = globalThis.fetch,
  env: MaintenanceBuildEnv = import.meta.env,
): Promise<MaintenanceStatus> {
  const runtime = await fetchMaintenanceStatus(fetchImpl);
  if (runtime !== null) {
    return runtime;
  }
  return buildTimeMaintenanceStatus(env);
}

/** True when an HTTP response is a maintenance-mode 503. */
export function isMaintenanceResponse(response: { status: number }): boolean {
  return response.status === MAINTENANCE_HTTP_STATUS;
}

/**
 * Wrap `globalThis.fetch` so any HTTP 503 response triggers `onMaintenance`
 * (the gate re-checks the flag and shows the overlay). Returns an uninstall
 * function, or `null` when there is no fetch to wrap.
 */
export function installMaintenanceFetchGuard(
  onMaintenance: (response: Response) => void,
  fetchImpl: FetchLike | undefined = globalThis.fetch,
): (() => void) | null {
  if (typeof fetchImpl !== 'function') {
    return null;
  }
  const original = fetchImpl;
  const wrapped: FetchLike = async (input, init) => {
    const response = await original(input, init);
    if (isMaintenanceResponse(response)) {
      onMaintenance(response);
    }
    return response;
  };
  globalThis.fetch = wrapped as typeof fetch;
  return () => {
    globalThis.fetch = original as typeof fetch;
  };
}
