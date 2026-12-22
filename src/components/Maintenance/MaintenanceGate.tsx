import { useCallback, useEffect, useState, type ReactNode } from 'react';
import {
  DEFAULT_MAINTENANCE_MESSAGE,
  installMaintenanceFetchGuard,
  maintenanceUrl,
  resolveMaintenanceStatus,
  type MaintenanceStatus,
} from '../../lib/maintenance';

const INITIAL_STATUS: MaintenanceStatus = {
  enabled: false,
  since: null,
  message: null,
};

/** Full-screen, self-contained maintenance overlay (inline styles only). */
export function MaintenanceOverlay({ status }: { status: MaintenanceStatus }) {
  return (
    <div
      role="alert"
      aria-live="assertive"
      data-testid="maintenance-overlay"
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 2147483647,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        background: '#0f172a',
        color: '#e2e8f0',
        fontFamily:
          'ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, Helvetica, Arial, sans-serif',
        textAlign: 'center',
        padding: '2rem',
      }}
    >
      <div
        style={{
          maxWidth: '34rem',
          background: '#1e293b',
          border: '1px solid #334155',
          borderRadius: '1rem',
          padding: '2.5rem',
          boxShadow: '0 20px 50px rgba(0,0,0,.4)',
        }}
      >
        <h1 style={{ fontSize: '1.75rem', margin: '0 0 .75rem' }}>
          We’ll be right back
        </h1>
        <p style={{ lineHeight: 1.6, color: '#cbd5e1' }}>
          {status.message || DEFAULT_MAINTENANCE_MESSAGE}
        </p>
        {status.since ? (
          <p style={{ fontSize: '.85rem', color: '#94a3b8' }}>
            Under maintenance since <time dateTime={status.since}>{status.since}</time>
          </p>
        ) : null}
        <p>
          <a style={{ color: '#93c5fd' }} href={maintenanceUrl('maintenance.html')}>
            Maintenance status page
          </a>
        </p>
      </div>
    </div>
  );
}

/**
 * Boot-time guard: checks maintenance.json on mount and re-checks on any
 * HTTP 503 response, rendering the maintenance overlay while enabled. When
 * disabled, renders children unchanged (zero behavior change).
 */
export function MaintenanceGate({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<MaintenanceStatus>(INITIAL_STATUS);
  const refresh = useCallback(() => {
    void resolveMaintenanceStatus().then(setStatus);
  }, []);
  useEffect(() => {
    refresh();
    const uninstall = installMaintenanceFetchGuard(() => {
      refresh();
    });
    return () => {
      if (uninstall) {
        uninstall();
      }
    };
  }, [refresh]);
  if (status.enabled) {
    return <MaintenanceOverlay status={status} />;
  }
  return <>{children}</>;
}
