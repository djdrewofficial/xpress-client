import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type PropsWithChildren } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { AppState } from 'react-native';

import { useAuth } from '@/lib/auth';
import { fetchEventCard } from '@/lib/eventCard';
import { getMyEvents, type EventLite } from '@/lib/planning';
import { selectedEventKey } from '@/lib/selectedEvent';

/* One shared "which event am I looking at" for the whole signed-in app. Couples
   usually have one event; some have several. Staff pick an event from the events
   list and land in that same planner. The selection is remembered per user so a
   relaunch reopens where they left off. */

type EventState = {
  loading: boolean;
  /** The last load could not reach the server and found nothing, so an empty
      `events` does not mean "no events". */
  loadError: boolean;
  /** Events the user can switch between inline (couples/guests). Empty for staff — they use the events list. */
  events: EventLite[];
  /** The currently-selected event (name/date/cover for the header + screens). */
  event: EventLite | null;
  eventId: string | null;
  /** True while XOS Demo Mode is on for the current event (sample planner data). */
  demoMode: boolean;
  /** Select an event (from the switcher or the staff list) and remember it. */
  selectEvent: (e: EventLite) => void;
  /** Prefer this event the next time the list reloads (after a link or a join code). */
  focusEvent: (id: string) => void;
  /** Re-read `event.demoMode` from the mobile event card (banner hides when false). */
  refreshDemoFlag: () => Promise<void>;
  reload: () => Promise<void>;
};

const EventContext = createContext<EventState>({
  loading: true,
  loadError: false,
  events: [],
  event: null,
  eventId: null,
  demoMode: false,
  selectEvent: () => {},
  focusEvent: () => {},
  refreshDemoFlag: async () => {},
  reload: async () => {},
});

const keyFor = selectedEventKey;

export function EventProvider({ children }: PropsWithChildren) {
  const { profile, session } = useAuth();
  const uid = session?.user.id ?? null;
  const [events, setEvents] = useState<EventLite[]>([]);
  const [eventId, setEventId] = useState<string | null>(null);
  const [selected, setSelected] = useState<EventLite | null>(null); // resolves the header title for staff picks
  const [demoMode, setDemoMode] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const preferId = useRef<string | null>(null);
  const loadGen = useRef(0);
  const demoGen = useRef(0);

  const persist = useCallback(
    (id: string | null) => {
      if (!uid) return;
      if (id) AsyncStorage.setItem(keyFor(uid), id).catch(() => {});
      else AsyncStorage.removeItem(keyFor(uid)).catch(() => {});
    },
    [uid],
  );

  /** Authoritative Demo Mode flag from GET /api/mobile/events/:id (`event.demoMode`). */
  const refreshDemoMode = useCallback(async (id: string | null, hint?: boolean) => {
    const gen = ++demoGen.current;
    if (!id) {
      setDemoMode(false);
      return;
    }
    if (hint === true) setDemoMode(true);
    const card = await fetchEventCard(id);
    if (gen !== demoGen.current) return;
    setDemoMode(card?.demoMode === true);
  }, []);

  const selectEvent = useCallback(
    (e: EventLite) => {
      setSelected(e);
      setEventId(e.id);
      persist(e.id);
      void refreshDemoMode(e.id, e.demoMode === true);
    },
    [persist, refreshDemoMode],
  );

  const focusEvent = useCallback(
    (id: string) => {
      preferId.current = id;
      persist(id);
    },
    [persist],
  );

  const load = useCallback(async () => {
    const gen = ++loadGen.current;
    if (!profile || !uid) {
      setLoadError(false);
      setEvents([]);
      setEventId(null);
      setSelected(null);
      setDemoMode(false);
      setLoading(false);
      return;
    }
    setLoading(true);
    const saved = await AsyncStorage.getItem(keyFor(uid)).catch(() => null);
    if (gen !== loadGen.current) return;

    // Staff don't get an inline switcher — they choose from the events list, and
    // always start there on a fresh launch. The selection lives only for the
    // session (set via selectEvent when they open a card).
    if (profile.accountType === 'staff') {
      setLoadError(false);
      setEvents([]);
      setSelected(null);
      setEventId(null);
      setDemoMode(false);
      setLoading(false);
      return;
    }

    const result = await getMyEvents({ clientId: profile.clientId, eventGuestId: profile.eventGuestId }).catch(() => ({
      events: [] as EventLite[],
      failed: true,
    }));
    if (gen !== loadGen.current) return;
    if (result.failed) {
      // Keep whatever list and selection a previous load produced.
      setLoadError(true);
      setLoading(false);
      return;
    }
    setLoadError(false);
    const list = result.events;
    setEvents(list);
    const preferred = preferId.current ? list.find((e) => e.id === preferId.current) : undefined;
    if (preferred) preferId.current = null;
    const remembered = saved ? list.find((e) => e.id === saved) : undefined;
    const initial = preferred ?? remembered ?? list[0] ?? null;
    setSelected(initial);
    setEventId(initial?.id ?? null);
    if (initial) persist(initial.id);
    void refreshDemoMode(initial?.id ?? null, initial?.demoMode === true);
    setLoading(false);
  }, [profile, uid, persist, refreshDemoMode]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    if (!loadError) return;
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') void load();
    });
    return () => sub.remove();
  }, [loadError, load]);

  const event = useMemo(
    () => events.find((e) => e.id === eventId) ?? (selected && selected.id === eventId ? selected : null),
    [events, eventId, selected],
  );

  const refreshDemoFlag = useCallback(async () => {
    await refreshDemoMode(eventId, event?.demoMode === true);
  }, [refreshDemoMode, eventId, event?.demoMode]);

  return (
    <EventContext.Provider
      value={{ loading, loadError, events, event, eventId, demoMode, selectEvent, focusEvent, refreshDemoFlag, reload: load }}>
      {children}
    </EventContext.Provider>
  );
}

export const useEvent = () => useContext(EventContext);
