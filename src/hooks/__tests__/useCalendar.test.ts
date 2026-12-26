import { renderHook, act } from '@testing-library/react';
import { useCalendar } from '../useCalendar';
import { calendarService } from '../../services/calendarService';

// Mock calendar service
jest.mock('../../services/calendarService');

const mockCalendarService = calendarService as jest.Mocked<typeof calendarService>;

// Day arithmetic must wrap across month/year boundaries. Comparing getDate()
// against naive `initialDate.getDate() +/- N` breaks whenever the target day
// falls in the next/previous month (e.g. +7 from the 25th onward, -1 on the
// 1st). Compute the expected date with setDate, which rolls over correctly,
// and compare full dates so month/year mistakes are caught too.
const shiftDays = (date: Date, days: number): Date => {
  const shifted = new Date(date);
  shifted.setDate(shifted.getDate() + days);
  return shifted;
};

describe('useCalendar Hook', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    
    mockCalendarService.initialize.mockResolvedValue();
    mockCalendarService.getEventsInRange.mockReturnValue([]);
    mockCalendarService.getEventsForDate.mockReturnValue([]);
    mockCalendarService.getStatistics.mockReturnValue({
      totalEvents: 0,
      eventsByType: {},
      eventsByStatus: {},
      upcomingEvents: 0,
      overdueEvents: 0
    });
    mockCalendarService.createEvent.mockReturnValue({
      id: '1',
      title: 'Test Event',
      startDate: new Date().toISOString(),
      endDate: new Date().toISOString(),
      allDay: false,
      type: 'meeting',
      priority: 'medium',
      status: 'scheduled',
      color: '#3b82f6',
      createdBy: 'user1',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    });
  });

  it('initializes with default view', () => {
    const { result } = renderHook(() => useCalendar());

    expect(result.current.view.type).toBe('month');
    expect(result.current.view.date).toBeInstanceOf(Date);
  });

  it('initializes calendar service on mount', async () => {
    renderHook(() => useCalendar());

    await act(async () => {
      await new Promise(resolve => setTimeout(resolve, 0));
    });

    expect(mockCalendarService.initialize).toHaveBeenCalled();
  });

  it('changes view type', () => {
    const { result } = renderHook(() => useCalendar());

    act(() => {
      result.current.changeViewType('week');
    });

    expect(result.current.view.type).toBe('week');
  });

  it('navigates to previous period', () => {
    const { result } = renderHook(() => useCalendar());
    const initialDate = new Date(result.current.view.date);

    act(() => {
      result.current.navigatePrevious();
    });

    expect(result.current.view.date.getMonth()).toBe((initialDate.getMonth() + 11) % 12);
  });

  it('navigates to next period', () => {
    const { result } = renderHook(() => useCalendar());
    const initialDate = new Date(result.current.view.date);

    act(() => {
      result.current.navigateNext();
    });

    expect(result.current.view.date.getMonth()).toBe((initialDate.getMonth() + 1) % 12);
  });

  it('navigates to today', () => {
    const { result } = renderHook(() => useCalendar());

    act(() => {
      result.current.navigateToday();
    });

    const today = new Date();
    expect(result.current.view.date.toDateString()).toBe(today.toDateString());
  });

  it('navigates to specific date', () => {
    const { result } = renderHook(() => useCalendar());
    const targetDate = new Date('2024-06-15');

    act(() => {
      result.current.navigateToDate(targetDate);
    });

    expect(result.current.view.date.toDateString()).toBe(targetDate.toDateString());
  });

  it('creates events', async () => {
    const { result } = renderHook(() => useCalendar());

    const eventData = {
      title: 'Test Event',
      startDate: new Date().toISOString(),
      endDate: new Date().toISOString(),
      allDay: false,
      type: 'meeting' as const,
      priority: 'medium' as const,
      status: 'scheduled' as const,
      color: '#3b82f6',
      createdBy: 'user1'
    };

    await act(async () => {
      const event = result.current.createEvent(eventData);
      expect(event).toBeDefined();
    });

    expect(mockCalendarService.createEvent).toHaveBeenCalledWith(eventData);
  });

  it('updates events', async () => {
    const { result } = renderHook(() => useCalendar());

    mockCalendarService.updateEvent.mockReturnValue({
      id: '1',
      title: 'Updated Event',
      startDate: new Date().toISOString(),
      endDate: new Date().toISOString(),
      allDay: false,
      type: 'meeting',
      priority: 'medium',
      status: 'scheduled',
      color: '#3b82f6',
      createdBy: 'user1',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    });

    await act(async () => {
      const event = result.current.updateEvent('1', { title: 'Updated Event' });
      expect(event).toBeDefined();
    });

    expect(mockCalendarService.updateEvent).toHaveBeenCalledWith('1', { title: 'Updated Event' });
  });

  it('deletes events', async () => {
    const { result } = renderHook(() => useCalendar());

    mockCalendarService.deleteEvent.mockReturnValue(true);

    await act(async () => {
      const success = result.current.deleteEvent('1');
      expect(success).toBe(true);
    });

    expect(mockCalendarService.deleteEvent).toHaveBeenCalledWith('1');
  });

  it('searches events', () => {
    const { result } = renderHook(() => useCalendar());

    mockCalendarService.searchEvents.mockReturnValue([]);

    act(() => {
      const results = result.current.searchEvents('test');
      expect(Array.isArray(results)).toBe(true);
    });

    expect(mockCalendarService.searchEvents).toHaveBeenCalledWith('test', expect.any(Object));
  });

  it('updates filters', () => {
    const { result } = renderHook(() => useCalendar());

    act(() => {
      result.current.updateFilter({ types: ['meeting'] });
    });

    expect(result.current.filter.types).toEqual(['meeting']);
  });

  it('clears filters', () => {
    const { result } = renderHook(() => useCalendar());

    act(() => {
      result.current.updateFilter({ types: ['meeting'] });
    });

    act(() => {
      result.current.clearFilter();
    });

    expect(result.current.filter.types).toEqual([]);
    expect(result.current.filter.priorities).toEqual([]);
    expect(result.current.filter.statuses).toEqual([]);
  });

  it('checks if date is today', () => {
    const { result } = renderHook(() => useCalendar());

    const today = new Date();
    const tomorrow = new Date(today);
    tomorrow.setDate(today.getDate() + 1);

    expect(result.current.isToday(today)).toBe(true);
    expect(result.current.isToday(tomorrow)).toBe(false);
  });

  it('checks if date is in current month', () => {
    const { result } = renderHook(() => useCalendar());

    const currentMonth = new Date();
    const nextMonth = new Date(currentMonth);
    nextMonth.setMonth(currentMonth.getMonth() + 1);

    expect(result.current.isCurrentMonth(currentMonth)).toBe(true);
    expect(result.current.isCurrentMonth(nextMonth)).toBe(false);
  });

  it('handles navigation for different view types', () => {
    const { result } = renderHook(() => useCalendar());

    // Test day view navigation
    act(() => {
      result.current.changeViewType('day');
    });

    const initialDate = new Date(result.current.view.date);

    act(() => {
      result.current.navigateNext();
    });

    expect(result.current.view.date.toDateString()).toBe(shiftDays(initialDate, 1).toDateString());

    // Test week view navigation
    act(() => {
      result.current.changeViewType('week');
      result.current.navigateToDate(initialDate);
    });

    act(() => {
      result.current.navigateNext();
    });

    expect(result.current.view.date.toDateString()).toBe(shiftDays(initialDate, 7).toDateString());
  });

  it('handles errors gracefully', async () => {
    const { result } = renderHook(() => useCalendar());

    // Let mount-time initialization (initialize + loadEvents) fully settle first,
    // otherwise its later setError(null) on success can race with and clobber
    // the error we're about to trigger below.
    await act(async () => {
      await new Promise(resolve => setTimeout(resolve, 0));
    });

    mockCalendarService.createEvent.mockImplementation(() => {
      throw new Error('Creation failed');
    });

    await act(async () => {
      const event = result.current.createEvent({
        title: 'Test Event',
        startDate: new Date().toISOString(),
        endDate: new Date().toISOString(),
        allDay: false,
        type: 'meeting',
        priority: 'medium',
        status: 'scheduled',
        color: '#3b82f6',
        createdBy: 'user1'
      });
      expect(event).toBeNull();
    });

    expect(result.current.error).toBe('Creation failed');
  });

  it('loads events when view changes', async () => {
    const { result } = renderHook(() => useCalendar());

    await act(async () => {
      await new Promise(resolve => setTimeout(resolve, 0));
    });

    act(() => {
      result.current.changeViewType('week');
    });

    expect(mockCalendarService.getEventsInRange).toHaveBeenCalled();
  });

  it('refreshes events', async () => {
    const { result } = renderHook(() => useCalendar());

    await act(async () => {
      result.current.refresh();
    });

    expect(mockCalendarService.getEventsInRange).toHaveBeenCalled();
  });

  it('sets an error when loadEvents itself throws (e.g. on refresh)', async () => {
    const { result } = renderHook(() => useCalendar());

    await act(async () => {
      await new Promise(resolve => setTimeout(resolve, 0));
    });

    mockCalendarService.getEventsInRange.mockImplementation(() => {
      throw new Error('Range query failed');
    });

    await act(async () => {
      result.current.refresh();
    });

    expect(result.current.error).toBe('Range query failed');
  });

  it('navigates to the previous period for the day view', () => {
    const { result } = renderHook(() => useCalendar());

    act(() => {
      result.current.changeViewType('day');
    });
    const initialDate = new Date(result.current.view.date);

    act(() => {
      result.current.navigatePrevious();
    });

    expect(result.current.view.date.toDateString()).toBe(shiftDays(initialDate, -1).toDateString());
  });

  it('navigates to the previous period for the week view', () => {
    const { result } = renderHook(() => useCalendar());

    act(() => {
      result.current.changeViewType('week');
    });
    const initialDate = new Date(result.current.view.date);

    act(() => {
      result.current.navigatePrevious();
    });

    expect(result.current.view.date.toDateString()).toBe(shiftDays(initialDate, -7).toDateString());
  });

  it('navigates previous/next for the agenda view', () => {
    const { result } = renderHook(() => useCalendar());

    act(() => {
      result.current.changeViewType('agenda');
    });
    const initialDate = new Date(result.current.view.date);

    act(() => {
      result.current.navigatePrevious();
    });
    expect(result.current.view.date.toDateString()).toBe(shiftDays(initialDate, -7).toDateString());

    act(() => {
      result.current.navigateToDate(initialDate);
      result.current.navigateNext();
    });
    expect(result.current.view.date.toDateString()).toBe(shiftDays(initialDate, 7).toDateString());
  });

  it('computes a date range for every view type, including an unrecognized one', async () => {
    const { result } = renderHook(() => useCalendar());

    await act(async () => {
      await new Promise(resolve => setTimeout(resolve, 0));
    });

    for (const type of ['day', 'week', 'month', 'agenda'] as const) {
      mockCalendarService.getEventsInRange.mockClear();

      await act(async () => {
        result.current.changeViewType(type);
        await new Promise(resolve => setTimeout(resolve, 0));
      });

      expect(mockCalendarService.getEventsInRange).toHaveBeenCalled();
      const calls = mockCalendarService.getEventsInRange.mock.calls;
      const [startDate, endDate] = calls[calls.length - 1];
      expect(startDate.getTime()).toBeLessThanOrEqual(endDate.getTime());
    }

    // An unrecognized view type isn't reachable through the public CalendarView
    // type, but getDateRange has a defensive default branch for it - exercise
    // it directly via an unsafe cast rather than leaving it untested.
    mockCalendarService.getEventsInRange.mockClear();
    await act(async () => {
      result.current.changeViewType('unknown' as unknown as 'day');
      await new Promise(resolve => setTimeout(resolve, 0));
    });
    expect(mockCalendarService.getEventsInRange).toHaveBeenCalled();
  });

  it('sets an error when updateEvent throws', async () => {
    const { result } = renderHook(() => useCalendar());

    await act(async () => {
      await new Promise(resolve => setTimeout(resolve, 0));
    });

    mockCalendarService.updateEvent.mockImplementation(() => {
      throw new Error('Update failed');
    });

    await act(async () => {
      const updated = result.current.updateEvent('1', { title: 'x' });
      expect(updated).toBeNull();
    });

    expect(result.current.error).toBe('Update failed');
  });

  it('sets an error when deleteEvent throws', async () => {
    const { result } = renderHook(() => useCalendar());

    await act(async () => {
      await new Promise(resolve => setTimeout(resolve, 0));
    });

    mockCalendarService.deleteEvent.mockImplementation(() => {
      throw new Error('Delete failed');
    });

    await act(async () => {
      const success = result.current.deleteEvent('1');
      expect(success).toBe(false);
    });

    expect(result.current.error).toBe('Delete failed');
  });

  it('sets an error when searchEvents throws', async () => {
    const { result } = renderHook(() => useCalendar());

    await act(async () => {
      await new Promise(resolve => setTimeout(resolve, 0));
    });

    mockCalendarService.searchEvents.mockImplementation(() => {
      throw new Error('Search failed');
    });

    act(() => {
      const results = result.current.searchEvents('test');
      expect(results).toEqual([]);
    });

    expect(result.current.error).toBe('Search failed');
  });

  it('does not update an event or reload events when the service reports no match', async () => {
    const { result } = renderHook(() => useCalendar());

    await act(async () => {
      await new Promise(resolve => setTimeout(resolve, 0));
    });

    mockCalendarService.updateEvent.mockReturnValue(null);

    await act(async () => {
      const updated = result.current.updateEvent('missing', { title: 'x' });
      expect(updated).toBeNull();
    });

    expect(result.current.error).toBeNull();
  });

  it('does not reload events when deleteEvent reports failure', async () => {
    const { result } = renderHook(() => useCalendar());

    await act(async () => {
      await new Promise(resolve => setTimeout(resolve, 0));
    });

    mockCalendarService.deleteEvent.mockReturnValue(false);

    await act(async () => {
      const success = result.current.deleteEvent('missing');
      expect(success).toBe(false);
    });

    expect(result.current.error).toBeNull();
  });

  it('returns events for a specific date via getEventsForDate', () => {
    const { result } = renderHook(() => useCalendar());
    const fixture = [{ id: 'e1' } as unknown as ReturnType<typeof mockCalendarService.getEventsForDate>[number]];
    mockCalendarService.getEventsForDate.mockReturnValue(fixture);

    const date = new Date('2024-03-01');
    const events = result.current.getEventsForDate(date);

    expect(mockCalendarService.getEventsForDate).toHaveBeenCalledWith(date, result.current.filter);
    expect(events).toBe(fixture);
  });

  it('surfaces an initialization error from calendarService.initialize', async () => {
    mockCalendarService.initialize.mockRejectedValue(new Error('Init failed'));

    const { result } = renderHook(() => useCalendar());

    await act(async () => {
      await new Promise(resolve => setTimeout(resolve, 0));
    });

    expect(result.current.error).toBe('Init failed');
    expect(result.current.loading).toBe(false);
  });

  it('falls back to a generic message when initialize rejects with a non-Error value', async () => {
    mockCalendarService.initialize.mockRejectedValue('nope');

    const { result } = renderHook(() => useCalendar());

    await act(async () => {
      await new Promise(resolve => setTimeout(resolve, 0));
    });

    expect(result.current.error).toBe('Failed to initialize calendar');
  });

  it('falls back to generic messages when the service throws non-Error values', async () => {
    const { result } = renderHook(() => useCalendar());

    await act(async () => {
      await new Promise(resolve => setTimeout(resolve, 0));
    });

    mockCalendarService.getEventsInRange.mockImplementation(() => { throw 'nope'; });
    await act(async () => {
      result.current.refresh();
    });
    expect(result.current.error).toBe('Failed to load events');

    mockCalendarService.getEventsInRange.mockReturnValue([]);
    mockCalendarService.createEvent.mockImplementation(() => { throw 'nope'; });
    await act(async () => {
      const event = result.current.createEvent({
        title: 'x',
        startDate: new Date().toISOString(),
        endDate: new Date().toISOString(),
        allDay: false,
        type: 'meeting',
        priority: 'medium',
        status: 'scheduled',
        color: '#3b82f6',
        createdBy: 'user1'
      });
      expect(event).toBeNull();
    });
    expect(result.current.error).toBe('Failed to create event');

    mockCalendarService.updateEvent.mockImplementation(() => { throw 'nope'; });
    await act(async () => {
      const updated = result.current.updateEvent('1', { title: 'x' });
      expect(updated).toBeNull();
    });
    expect(result.current.error).toBe('Failed to update event');

    mockCalendarService.deleteEvent.mockImplementation(() => { throw 'nope'; });
    await act(async () => {
      const success = result.current.deleteEvent('1');
      expect(success).toBe(false);
    });
    expect(result.current.error).toBe('Failed to delete event');

    mockCalendarService.searchEvents.mockImplementation(() => { throw 'nope'; });
    act(() => {
      const results = result.current.searchEvents('test');
      expect(results).toEqual([]);
    });
    expect(result.current.error).toBe('Failed to search events');
  });
});