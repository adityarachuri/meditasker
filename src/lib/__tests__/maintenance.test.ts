import {
  buildTimeMaintenanceStatus,
  fetchMaintenanceStatus,
  installMaintenanceFetchGuard,
  isMaintenanceResponse,
  MAINTENANCE_DISABLED,
  MAINTENANCE_HTTP_STATUS,
  maintenanceUrl,
  parseMaintenanceStatus,
  resolveMaintenanceStatus,
  type FetchLike,
} from '../maintenance';

const originalFetch = globalThis.fetch;

afterEach(() => {
  globalThis.fetch = originalFetch;
});

function jsonResponse(body: unknown, ok = true, status?: number): Response {
  return {
    ok,
    status: status ?? (ok ? 200 : 500),
    json: async () => body,
  } as unknown as Response;
}

describe('maintenanceUrl', () => {
  it('resolves public assets relative to the deployed base', () => {
    expect(maintenanceUrl('maintenance.json')).toBe(
      new URL('maintenance.json', document.baseURI).toString(),
    );
    expect(maintenanceUrl('maintenance.html')).toContain('maintenance.html');
  });
});

describe('parseMaintenanceStatus', () => {
  it('returns the disabled status for non-object payloads', () => {
    expect(parseMaintenanceStatus('nope')).toEqual(MAINTENANCE_DISABLED);
    expect(parseMaintenanceStatus(null)).toEqual(MAINTENANCE_DISABLED);
    expect(parseMaintenanceStatus(42)).toEqual(MAINTENANCE_DISABLED);
  });

  it('parses a full status payload', () => {
    expect(
      parseMaintenanceStatus({
        enabled: true,
        since: '2025-01-02T03:04:05.000Z',
        message: 'Deploying v2',
      }),
    ).toEqual({
      enabled: true,
      since: '2025-01-02T03:04:05.000Z',
      message: 'Deploying v2',
    });
  });

  it('normalizes wrong-typed and missing fields', () => {
    expect(
      parseMaintenanceStatus({ enabled: 'yes', since: 123, message: false }),
    ).toEqual({ enabled: false, since: null, message: null });
    expect(parseMaintenanceStatus({})).toEqual(MAINTENANCE_DISABLED);
  });
});

describe('fetchMaintenanceStatus', () => {
  it('returns null when fetch is unavailable', async () => {
    globalThis.fetch = undefined as unknown as typeof fetch;
    await expect(fetchMaintenanceStatus()).resolves.toBeNull();
    await expect(
      fetchMaintenanceStatus(null as unknown as FetchLike),
    ).resolves.toBeNull();
  });

  it('fetches maintenance.json with no-store and parses the payload', async () => {
    const fetchMock = jest
      .fn()
      .mockResolvedValue(
        jsonResponse({ enabled: true, since: '2025-01-02T03:04:05.000Z', message: 'Hi' }),
      );
    const result = await fetchMaintenanceStatus(fetchMock as unknown as FetchLike);
    expect(result).toEqual({
      enabled: true,
      since: '2025-01-02T03:04:05.000Z',
      message: 'Hi',
    });
    expect(fetchMock).toHaveBeenCalledWith(
      maintenanceUrl('maintenance.json'),
      expect.objectContaining({
        cache: 'no-store',
        headers: { Accept: 'application/json' },
      }),
    );
  });

  it('uses globalThis.fetch by default', async () => {
    globalThis.fetch = jest
      .fn()
      .mockResolvedValue(jsonResponse({ enabled: false })) as unknown as typeof fetch;
    await expect(fetchMaintenanceStatus()).resolves.toEqual(MAINTENANCE_DISABLED);
  });

  it('returns null when the response is not ok', async () => {
    const fetchMock = jest
      .fn()
      .mockResolvedValue(jsonResponse(null, false, MAINTENANCE_HTTP_STATUS));
    await expect(
      fetchMaintenanceStatus(fetchMock as unknown as FetchLike),
    ).resolves.toBeNull();
  });

  it('returns null when fetch rejects', async () => {
    const fetchMock = jest.fn().mockRejectedValue(new Error('network down'));
    await expect(
      fetchMaintenanceStatus(fetchMock as unknown as FetchLike),
    ).resolves.toBeNull();
  });

  it('returns null when the body is not valid JSON', async () => {
    const fetchMock = jest.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => {
        throw new Error('bad json');
      },
    } as unknown as Response);
    await expect(
      fetchMaintenanceStatus(fetchMock as unknown as FetchLike),
    ).resolves.toBeNull();
  });
});

describe('buildTimeMaintenanceStatus', () => {
  it('is disabled when no env override is set (default env)', () => {
    expect(buildTimeMaintenanceStatus()).toEqual(MAINTENANCE_DISABLED);
    expect(buildTimeMaintenanceStatus({})).toEqual(MAINTENANCE_DISABLED);
  });

  it('is disabled for non-true modes', () => {
    expect(buildTimeMaintenanceStatus({ MAINTENANCE_MODE: 'false' })).toEqual(
      MAINTENANCE_DISABLED,
    );
    expect(buildTimeMaintenanceStatus({ VITE_MAINTENANCE_MODE: '1' })).toEqual(
      MAINTENANCE_DISABLED,
    );
  });

  it('is enabled via MAINTENANCE_MODE with MAINTENANCE_MESSAGE', () => {
    expect(
      buildTimeMaintenanceStatus({
        MAINTENANCE_MODE: 'true',
        MAINTENANCE_MESSAGE: 'Down for deploy',
      }),
    ).toEqual({ enabled: true, since: null, message: 'Down for deploy' });
  });

  it('is enabled via MAINTENANCE_MODE with no message', () => {
    expect(buildTimeMaintenanceStatus({ MAINTENANCE_MODE: 'true' })).toEqual({
      enabled: true,
      since: null,
      message: null,
    });
  });

  it('falls back to VITE_-prefixed vars', () => {
    expect(
      buildTimeMaintenanceStatus({
        VITE_MAINTENANCE_MODE: 'true',
        VITE_MAINTENANCE_MESSAGE: 'Vite message',
      }),
    ).toEqual({ enabled: true, since: null, message: 'Vite message' });
  });

  it('prefers MAINTENANCE_* over VITE_* vars', () => {
    expect(
      buildTimeMaintenanceStatus({
        MAINTENANCE_MODE: 'true',
        VITE_MAINTENANCE_MODE: 'false',
        MAINTENANCE_MESSAGE: 'Primary',
        VITE_MAINTENANCE_MESSAGE: 'Secondary',
      }),
    ).toEqual({ enabled: true, since: null, message: 'Primary' });
  });
});

describe('resolveMaintenanceStatus', () => {
  it('prefers the runtime flag when it is reachable', async () => {
    const fetchMock = jest
      .fn()
      .mockResolvedValue(jsonResponse({ enabled: false }));
    const result = await resolveMaintenanceStatus(
      fetchMock as unknown as FetchLike,
      { MAINTENANCE_MODE: 'true', MAINTENANCE_MESSAGE: 'env says on' },
    );
    expect(result).toEqual(MAINTENANCE_DISABLED);
  });

  it('falls back to the build-time env when the flag is unreachable', async () => {
    const fetchMock = jest.fn().mockRejectedValue(new Error('offline'));
    const result = await resolveMaintenanceStatus(
      fetchMock as unknown as FetchLike,
      { MAINTENANCE_MODE: 'true', MAINTENANCE_MESSAGE: 'env says on' },
    );
    expect(result).toEqual({ enabled: true, since: null, message: 'env says on' });
  });

  it('falls back to disabled when neither source enables it', async () => {
    globalThis.fetch = jest
      .fn()
      .mockRejectedValue(new Error('offline')) as unknown as typeof fetch;
    await expect(resolveMaintenanceStatus()).resolves.toEqual(MAINTENANCE_DISABLED);
  });
});

describe('isMaintenanceResponse', () => {
  it('detects 503 responses only', () => {
    expect(isMaintenanceResponse({ status: MAINTENANCE_HTTP_STATUS })).toBe(true);
    expect(isMaintenanceResponse({ status: 200 })).toBe(false);
    expect(isMaintenanceResponse({ status: 500 })).toBe(false);
  });
});

describe('installMaintenanceFetchGuard', () => {
  it('returns null when there is no fetch to wrap', () => {
    globalThis.fetch = undefined as unknown as typeof fetch;
    expect(installMaintenanceFetchGuard(jest.fn())).toBeNull();
    expect(
      installMaintenanceFetchGuard(jest.fn(), null as unknown as FetchLike),
    ).toBeNull();
  });

  it('invokes the callback on 503 responses and returns the response', async () => {
    const response = { ok: false, status: 503, json: async () => ({}) } as unknown as Response;
    const base = jest.fn().mockResolvedValue(response);
    globalThis.fetch = base as unknown as typeof fetch;
    const onMaintenance = jest.fn();
    const uninstall = installMaintenanceFetchGuard(onMaintenance);
    expect(uninstall).not.toBeNull();

    const result = await globalThis.fetch('/api/tasks');

    expect(result).toBe(response);
    expect(onMaintenance).toHaveBeenCalledWith(response);
    expect(globalThis.fetch).not.toBe(base);
    uninstall!();
    expect(globalThis.fetch).toBe(base);
  });

  it('passes non-503 responses through without invoking the callback', async () => {
    const response = jsonResponse({ ok: true });
    const base = jest.fn().mockResolvedValue(response);
    globalThis.fetch = base as unknown as typeof fetch;
    const onMaintenance = jest.fn();
    const uninstall = installMaintenanceFetchGuard(onMaintenance);

    const result = await globalThis.fetch('/api/tasks');

    expect(result).toBe(response);
    expect(onMaintenance).not.toHaveBeenCalled();
    uninstall!();
  });

  it('propagates rejections from the original fetch', async () => {
    const failure = new Error('network down');
    globalThis.fetch = jest
      .fn()
      .mockRejectedValue(failure) as unknown as typeof fetch;
    const onMaintenance = jest.fn();
    const uninstall = installMaintenanceFetchGuard(onMaintenance);

    await expect(globalThis.fetch('/api/tasks')).rejects.toBe(failure);
    expect(onMaintenance).not.toHaveBeenCalled();
    uninstall!();
  });
});
