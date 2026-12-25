import { createContext, useCallback, useContext, useState, type Dispatch, type ReactNode, type SetStateAction } from 'react';
import type { Account } from '../interfaces/account.interface';
import type { NotificationChannel, NotificationFilter, NotificationItem } from '../interfaces/notification.interface';
import { getValidChannelIds } from '../utils/channel.util';

/** Filters that stay after the page closes. The owner and channel filters are only in the URL. */
interface SavedFilter extends Pick<NotificationFilter, 'isPost'> {
  /** IDs of the recent choices of the channel filter, the newest choice first */
  recentChannels: string[];
}

interface DataContextValue {
  accounts: Account[];
  channels: NotificationChannel[];
  notifications: NotificationItem[];
  newNotificationIds: Set<string>;
  filter: NotificationFilter;
  setAccounts: Dispatch<SetStateAction<Account[]>>;
  setChannels: Dispatch<SetStateAction<NotificationChannel[]>>;
  setNotifications: Dispatch<SetStateAction<NotificationItem[]>>;
  setFilter: (filter: NotificationFilter) => void;
  addNewNotificationId: (id: string) => void;
  dismissNewNotificationId: (id: string) => void;
  resetNewNotificationIds: () => void;
}

const DataContext = createContext<DataContextValue | null>(null);

const fakeNotificationIds: string[] = [
]

/**
 * Reads the saved filters from the `filter` key of `localStorage`.
 *
 * @returns the saved filters, without the values that are not valid
 */
export const readFilter = (): SavedFilter => {
  try {
    const stored = JSON.parse(localStorage.getItem('filter') ?? '{}');
    return {
      isPost: typeof stored?.isPost === 'boolean' ? stored.isPost : undefined,
      recentChannels: getValidChannelIds(stored?.recentChannels),
    };
  } catch {
    return { recentChannels: [] };
  }
};

/**
 * Saves some filters in the `filter` key of `localStorage`, the others stay.
 *
 * @param partial - the filters to change
 */
export const saveFilter = (partial: Partial<SavedFilter>): void => {
  localStorage.setItem('filter', JSON.stringify({ ...readFilter(), ...partial }));
};

export function DataProvider({ children }: { children: ReactNode }) {
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [channels, setChannels] = useState<NotificationChannel[]>([]);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [newNotificationIds, setNewNotificationIds] = useState<Set<string>>(new Set(fakeNotificationIds));
  const [filter, setFilterState] = useState<NotificationFilter>({ ownerId: null, channelId: null, isPost: readFilter().isPost });

  const setFilter = useCallback((value: NotificationFilter) => {
    setFilterState(value);
    saveFilter({ isPost: value.isPost });
  }, []);

  const addNewNotificationId = useCallback((id: string) => {
    setNewNotificationIds((prev) => new Set(prev).add(id));
  }, []);

  const dismissNewNotificationId = useCallback((id: string) => {
    setNewNotificationIds((prev) => {
      const next = new Set(prev);
      next.delete(id);
      return next;
    });
  }, []);

  const resetNewNotificationIds = useCallback(() => {
    setNewNotificationIds(new Set());
  }, []);

  return (
    <DataContext.Provider
      value={{
        accounts,
        channels,
        notifications,
        newNotificationIds,
        filter,
        setAccounts,
        setChannels,
        setNotifications,
        setFilter,
        addNewNotificationId,
        dismissNewNotificationId,
        resetNewNotificationIds,
      }}
    >
      {children}
    </DataContext.Provider>
  );
}

export function useData() {
  const ctx = useContext(DataContext);
  if (!ctx) {
    throw new Error('useData must be used within DataProvider');
  }
  return ctx;
}
