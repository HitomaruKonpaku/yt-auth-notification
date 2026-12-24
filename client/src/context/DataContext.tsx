import { createContext, useCallback, useContext, useState, type Dispatch, type ReactNode, type SetStateAction } from 'react';
import type { Account, NotificationItem } from '../api';

/** Filters that stay after the page closes. The author filter is only in the URL. */
interface SavedFilter {
  /** `true`: only posts, `false`: no posts, `undefined`: all */
  isPost?: boolean;
}

interface DataContextValue extends SavedFilter {
  accounts: Account[];
  notifications: NotificationItem[];
  newNotificationIds: Set<string>;
  selectedChannelId: string | null;
  setAccounts: Dispatch<SetStateAction<Account[]>>;
  setNotifications: Dispatch<SetStateAction<NotificationItem[]>>;
  setSelectedChannelId: Dispatch<SetStateAction<string | null>>;
  setIsPost: (isPost?: boolean) => void;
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
 * @returns the saved filters, empty if there are none or if they are not valid
 */
export const readFilter = (): SavedFilter => {
  try {
    const stored = JSON.parse(localStorage.getItem('filter') ?? '{}');
    return { isPost: typeof stored.isPost === 'boolean' ? stored.isPost : undefined };
  } catch {
    return {};
  }
};

export function DataProvider({ children }: { children: ReactNode }) {
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [newNotificationIds, setNewNotificationIds] = useState<Set<string>>(new Set(fakeNotificationIds));
  const [selectedChannelId, setSelectedChannelId] = useState<string | null>(null);
  const [isPost, setIsPostState] = useState(readFilter().isPost);

  const setIsPost = useCallback((value?: boolean) => {
    setIsPostState(value);
    localStorage.setItem('filter', JSON.stringify({ isPost: value }));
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
        notifications,
        newNotificationIds,
        selectedChannelId,
        isPost,
        setAccounts,
        setNotifications,
        setSelectedChannelId,
        setIsPost,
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
