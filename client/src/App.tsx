import { AppShell, Container, MantineProvider, Progress } from '@mantine/core';
import { notifications, Notifications } from '@mantine/notifications';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  fetchAccounts,
  fetchNotifications,
  fetchSessionStatus,
  type NotificationItem,
} from './api';
import AppFooter from './components/AppFooter';
import AppHeader, { type DrawerName } from './components/AppHeader';
import NotificationList from './components/NotificationList';
import { readConfig, useConfig } from './context/ConfigContext';
import { readFilter, useData } from './context/DataContext';
import { HotkeyProvider, type HotkeyActions } from './context/HotkeyContext';
import { useLoading } from './context/LoadingContext';
import { usePermission } from './context/PermissionContext';
import { setErrorHandler } from './error';
import { calcLastPageOffset } from './utils/paging.util';
import { theme } from './theme';

const DEFAULT_LIMIT = 10;

function readUrl(): { channelId: string | null; isPost?: boolean; limit: number; offset: number } {
  const params = new URLSearchParams(location.search);
  const storedLimit = readConfig().limit;
  const isPost = params.get('is_post');
  return {
    channelId: params.get('channel_id') || null,
    isPost: isPost === '1' || isPost === '0' ? isPost === '1' : undefined,
    limit: Number(params.get('limit')) || storedLimit || DEFAULT_LIMIT,
    offset: Number(params.get('offset')) || 0,
  };
}

function writeUrl(channelId: string | null, isPost: boolean | undefined, limit: number, offset: number) {
  const params = new URLSearchParams();
  if (channelId) params.set('channel_id', channelId);
  if (isPost !== undefined) {
    params.set('is_post', isPost ? '1' : '0');
  }
  if (limit !== DEFAULT_LIMIT) params.set('limit', String(limit));
  if (offset !== 0) params.set('offset', String(offset));
  const qs = params.toString();
  history.pushState(null, '', qs ? `/?${qs}` : '/');
}

export default function App() {
  const { loading, setLoading } = useLoading();
  const { notificationPermission, setNotificationPermission } = usePermission();
  const { limit, setLimit, useSound } = useConfig();
  const [offset, setOffset] = useState(0);
  const [total, setTotal] = useState(0);
  const {
    selectedChannelId, setSelectedChannelId,
    isPost, setIsPost,
    setAccounts, setNotifications,
    addNewNotificationId,
  } = useData();
  const [openDrawer, setOpenDrawer] = useState<DrawerName>();
  // Refs for SSE handler — avoids stale closure in the mount-time EventSource callback
  const channelRef = useRef<string | null>(null);
  const isPostRef = useRef<boolean>(undefined);
  const notificationPermissionRef = useRef<NotificationPermission>('default');
  const offsetRef = useRef(0);
  const sessionExpiredNotifRef = useRef<string | null>(null);
  const prevLimitRef = useRef<number | null>(null);

  // Sync refs each render so SSE handler always sees latest values
  channelRef.current = selectedChannelId;
  isPostRef.current = isPost;
  notificationPermissionRef.current = notificationPermission;
  offsetRef.current = offset;

  // Wire error notification bus — mount once
  useEffect(() => {
    const seen = new Map<string, string>();
    setErrorHandler((key, title, message) => {
      const existing = seen.get(key);
      if (existing) {
        notifications.hide(existing);
      }
      const id = notifications.show({
        title,
        message,
        color: 'red',
        autoClose: 5000,
        position: 'top-right',
      });
      seen.set(key, id);
    });
    return () => setErrorHandler(() => { });
  }, []);

  const loadNotifications = useCallback(async (chanId: string | null, post: boolean | undefined, lim: number, off: number) => {
    setLoading(true);
    try {
      const data = await fetchNotifications({ limit: lim, offset: off, channelId: chanId, isPost: post });
      setNotifications(data.items);
      setTotal(data.total);
    } catch (err) {
      console.error('fetchNotifications failed:', err);
    }
    setLoading(false);
  }, [setLoading, setNotifications]);

  const loadAccounts = useCallback(async () => {
    try {
      const data = await fetchAccounts();
      setAccounts(data.items);
    } catch (err) {
      console.error('fetchAccounts failed:', err);
    }
  }, [setAccounts]);

  // Init: read URL, fetch data, start SSE
  useEffect(() => {
    // Put the saved post filter in the URL, so that the back button returns to the same list
    const savedIsPost = readFilter().isPost;
    if (readUrl().isPost === undefined && savedIsPost !== undefined) {
      const url = new URL(location.href);
      url.searchParams.set('is_post', savedIsPost ? '1' : '0');
      history.replaceState(null, '', url);
    }

    const { channelId, isPost: urlIsPost, limit: urlLimit, offset: urlOffset } = readUrl();
    setSelectedChannelId(channelId);
    setIsPost(urlIsPost);
    setLimit(urlLimit);
    setOffset(urlOffset);

    if ('Notification' in window && Notification.permission === 'granted') {
      setNotificationPermission('granted');
    }

    const showSessionExpired = () => {
      if (!sessionExpiredNotifRef.current) {
        sessionExpiredNotifRef.current = notifications.show({
          title: 'Session Expired',
          message: 'Cookie has expired — please update cookies.txt',
          color: 'red',
          autoClose: false,
          position: 'top-right',
        });
      }
    };

    fetchSessionStatus().then((status) => {
      if (status.expired) {
        showSessionExpired();
      }
    });

    loadAccounts();
    loadNotifications(channelId, urlIsPost, urlLimit, urlOffset);

    const handleAccountList = (data: any) => {
      if (data?.items) {
        setAccounts(data.items);
      }
    };

    const handleNotificationNew = (data: any) => {
      if (!data?.item) return;
      const item = data.item as NotificationItem;

      if (channelRef.current && item.owner_id !== channelRef.current) return;
      if (isPostRef.current !== undefined && Boolean(item.post_id) !== isPostRef.current) {
        return;
      }

      addNewNotificationId(item.id);

      if (useSound) {
        const audio = new Audio('/se_chat_announce.ogg');
        audio.onerror = () => console.error('Audio failed to load or decode');
        audio.play().catch((err) => {
          console.error('Audio playback failed:', err);
        });
      }

      if (notificationPermissionRef.current === 'granted') {
        const notif = new Notification(item.message, {
          icon: item.thumbnail_url || undefined,
          body: item.message,
        });
        notif.onclick = () => {
          window.focus();
          notif.close();
          setOffset(0);
          writeUrl(channelRef.current, isPostRef.current, limit, 0);
          loadNotifications(channelRef.current, isPostRef.current, limit, 0);
        };
      }

      if (offsetRef.current === 0) {
        setNotifications((prev) => [item, ...prev]);
      }

      setTotal((prev) => prev + 1);
    };

    const handleSessionExpired = () => { showSessionExpired(); };

    const handlers: Record<string, (data: any) => void> = {
      'account.list': handleAccountList,
      'notification.new': handleNotificationNew,
      'session.expired': handleSessionExpired,
    };

    const es = new EventSource('/sse');
    es.onmessage = (event) => {
      if (event.data === 'ping') return;
      try {
        const msg = JSON.parse(event.data);
        handlers[msg?.type]?.(msg.data);
      } catch {
        // ignore malformed events
      }
    };

    const onPopState = () => {
      const { channelId: ch, isPost: post, limit: l, offset: o } = readUrl();
      setSelectedChannelId(ch);
      setIsPost(post);
      setLimit(l);
      setOffset(o);
      loadNotifications(ch, post, l, o);
    };
    window.addEventListener('popstate', onPopState);

    return () => {
      es.close();
      window.removeEventListener('popstate', onPopState);
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // React to limit changes from SettingsContent (skip initial mount + init-time setLimit)
  useEffect(() => {
    if (prevLimitRef.current === null) {
      prevLimitRef.current = limit;
      return;
    }
    if (prevLimitRef.current === limit) return;
    prevLimitRef.current = limit;
    setOffset(0);
    writeUrl(selectedChannelId, isPost, limit, 0);
    loadNotifications(selectedChannelId, isPost, limit, 0);
  }, [limit]); // eslint-disable-line react-hooks/exhaustive-deps

  const changeFilter = useCallback((channelId: string | null, post: boolean | undefined) => {
    setSelectedChannelId(channelId);
    setIsPost(post);
    setOffset(0);
    writeUrl(channelId, post, limit, 0);
    loadNotifications(channelId, post, limit, 0);
  }, [limit, loadNotifications]);

  const goTo = useCallback((newOffset: number) => {
    setOffset(newOffset);
    writeUrl(selectedChannelId, isPost, limit, newOffset);
    loadNotifications(selectedChannelId, isPost, limit, newOffset);
  }, [selectedChannelId, isPost, limit, loadNotifications]);

  const reload = useCallback(() => {
    loadNotifications(selectedChannelId, isPost, limit, offset);
  }, [selectedChannelId, isPost, limit, offset, loadNotifications]);

  const hotkeyActions: HotkeyActions = {
    reload,
    prevPage: () => goTo(Math.max(offset - limit, 0)),
    nextPage: () => goTo(Math.min(offset + limit, calcLastPageOffset(total ?? 0, limit))),
    firstPage: () => goTo(0),
    lastPage: () => goTo(calcLastPageOffset(total, limit)),
    toggleSettings: () => setOpenDrawer((prev) => (prev === 'settings' ? undefined : 'settings')),
    toggleFilter: () => setOpenDrawer((prev) => (prev === 'filter' ? undefined : 'filter')),
  };


  return (
    <MantineProvider defaultColorScheme="dark" theme={theme}>
      <Notifications position="top-right" />
      <HotkeyProvider actions={hotkeyActions}>
        <AppShell
          header={{ height: 50 }}
          footer={{ height: 50 }}
        >
          <AppShell.Header>
            <Container maw={800} h="100%" px={{ base: 0, sm: 'md' }}>
              <AppHeader
                openDrawer={openDrawer}
                onDrawerChange={setOpenDrawer}
                onFilterChange={changeFilter}
                onReload={reload}
              />
            </Container>
          </AppShell.Header>

          {loading && (
            <Progress
              value={100}
              animated
              size="xs"
              style={{ position: 'fixed', top: 50, left: 0, right: 0, zIndex: 200 }}
            />
          )}

          <AppShell.Main>
            <Container maw={800} px={{ base: 0, sm: 'md' }}>
              <NotificationList />
            </Container>
          </AppShell.Main>

          <AppShell.Footer>
            <Container maw={800} h="100%" px={{ base: 0, sm: 'md' }}>
              <AppFooter
                offset={offset}
                limit={limit}
                total={total}
                onGoTo={goTo}
              />
            </Container>
          </AppShell.Footer>
        </AppShell>
      </HotkeyProvider>
    </MantineProvider>
  );
}
