import { act, render, screen } from '@testing-library/react';
import { MaintenanceGate, MaintenanceOverlay } from '../MaintenanceGate';
import { DEFAULT_MAINTENANCE_MESSAGE, maintenanceUrl } from '../../../lib/maintenance';

const originalFetch = globalThis.fetch;

afterEach(() => {
  globalThis.fetch = originalFetch;
});

function statusResponse(body: unknown, ok = true): Response {
  return {
    ok,
    status: ok ? 200 : 500,
    json: async () => body,
  } as unknown as Response;
}

describe('MaintenanceGate', () => {
  it('renders children unchanged when maintenance is disabled', async () => {
    globalThis.fetch = jest.fn().mockResolvedValue(
      statusResponse({ enabled: false, since: null, message: null }),
    ) as unknown as typeof fetch;

    render(
      <MaintenanceGate>
        <div>app content</div>
      </MaintenanceGate>,
    );

    expect(await screen.findByText('app content')).toBeInTheDocument();
    expect(screen.queryByTestId('maintenance-overlay')).not.toBeInTheDocument();
  });

  it('renders the overlay with message and since when enabled', async () => {
    globalThis.fetch = jest.fn().mockResolvedValue(
      statusResponse({
        enabled: true,
        since: '2025-01-02T03:04:05.000Z',
        message: 'Deploying v2',
      }),
    ) as unknown as typeof fetch;

    render(
      <MaintenanceGate>
        <div>app content</div>
      </MaintenanceGate>,
    );

    const overlay = await screen.findByTestId('maintenance-overlay');
    expect(overlay).toHaveTextContent('Deploying v2');
    expect(overlay).toHaveTextContent('2025-01-02T03:04:05.000Z');
    expect(screen.queryByText('app content')).not.toBeInTheDocument();
  });

  it('falls back to the default message and hides since when not provided', async () => {
    globalThis.fetch = jest.fn().mockResolvedValue(
      statusResponse({ enabled: true }),
    ) as unknown as typeof fetch;

    render(
      <MaintenanceGate>
        <div>app content</div>
      </MaintenanceGate>,
    );

    const overlay = await screen.findByTestId('maintenance-overlay');
    expect(overlay).toHaveTextContent(DEFAULT_MAINTENANCE_MESSAGE);
    expect(overlay.querySelector('time')).toBeNull();
  });

  it('renders children when the flag file is unreachable and no env override is set', async () => {
    globalThis.fetch = undefined as unknown as typeof fetch;

    render(
      <MaintenanceGate>
        <div>app content</div>
      </MaintenanceGate>,
    );

    expect(await screen.findByText('app content')).toBeInTheDocument();
    expect(screen.queryByTestId('maintenance-overlay')).not.toBeInTheDocument();
  });

  it('shows the overlay when a fetch response is a 503', async () => {
    const flagBodies = [
      { enabled: false },
      { enabled: true, message: 'Down for maintenance' },
    ];
    globalThis.fetch = jest.fn().mockImplementation(async (input: RequestInfo | URL) => {
      if (String(input).includes('maintenance.json')) {
        return statusResponse(flagBodies.shift() ?? { enabled: false });
      }
      return { ok: false, status: 503, json: async () => ({ error: 'maintenance' }) } as unknown as Response;
    }) as unknown as typeof fetch;

    render(
      <MaintenanceGate>
        <div>app content</div>
      </MaintenanceGate>,
    );
    expect(await screen.findByText('app content')).toBeInTheDocument();

    await act(async () => {
      await globalThis.fetch('/api/tasks');
    });

    const overlay = await screen.findByTestId('maintenance-overlay');
    expect(overlay).toHaveTextContent('Down for maintenance');
  });
});

describe('MaintenanceOverlay', () => {
  it('renders a custom message and the since timestamp', () => {
    render(
      <MaintenanceOverlay
        status={{ enabled: true, since: '2025-05-06T07:08:09.000Z', message: 'Custom down' }}
      />,
    );

    const overlay = screen.getByTestId('maintenance-overlay');
    expect(overlay).toHaveTextContent('Custom down');
    const time = overlay.querySelector('time');
    expect(time).not.toBeNull();
    expect(time).toHaveAttribute('datetime', '2025-05-06T07:08:09.000Z');
    expect(time).toHaveTextContent('2025-05-06T07:08:09.000Z');
  });

  it('renders the default message and no timestamp when fields are missing', () => {
    render(<MaintenanceOverlay status={{ enabled: true, since: null, message: null }} />);

    const overlay = screen.getByTestId('maintenance-overlay');
    expect(overlay).toHaveTextContent(DEFAULT_MAINTENANCE_MESSAGE);
    expect(overlay.querySelector('time')).toBeNull();
  });

  it('renders the default message for an empty message and links to the static page', () => {
    render(<MaintenanceOverlay status={{ enabled: true, since: null, message: '' }} />);

    const overlay = screen.getByTestId('maintenance-overlay');
    expect(overlay).toHaveTextContent(DEFAULT_MAINTENANCE_MESSAGE);
    expect(screen.getByRole('link', { name: 'Maintenance status page' })).toHaveAttribute(
      'href',
      maintenanceUrl('maintenance.html'),
    );
  });
});
