import '@mantine/core/styles.css';
import '@mantine/carousel/styles.css';
import '@mantine/notifications/styles.css';
import './index.scss';

import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';

import { ConfigProvider } from './context/ConfigContext';
import { DataProvider } from './context/DataContext';
import { LoadingProvider } from './context/LoadingContext';
import { PermissionProvider } from './context/PermissionContext';
import { i18nReady } from './i18n';

import App from './App';
import NotificationPage from './components/NotificationPage';
import PostPage from './components/PostPage';

const root = document.getElementById('app');
const postId = location.pathname.match(/^\/post\/([\w-]+)\/?$/)?.[1];
const notificationId = location.pathname.match(/^\/notification\/([\w-]+)\/?$/)?.[1];

/**
 * Selects the page from the path.
 *
 * @returns the page of a post or notification, or the full app
 */
const getPage = () => {
  if (postId) {
    return <PostPage id={postId} />;
  }
  if (notificationId) {
    return <NotificationPage id={notificationId} />;
  }
  return <App />;
};

if (root) {
  i18nReady.finally(() => {
    createRoot(root).render(
      <StrictMode>
        <LoadingProvider>
          <PermissionProvider>
            <ConfigProvider>
              <DataProvider>
                {getPage()}
              </DataProvider>
            </ConfigProvider>
          </PermissionProvider>
        </LoadingProvider>
      </StrictMode>,
    );
  });
}
