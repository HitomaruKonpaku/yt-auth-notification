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

import App from './App';
import PostPage from './components/PostPage';

const root = document.getElementById('app');
const postId = location.pathname.match(/^\/post\/([\w-]+)\/?$/)?.[1];
if (root) {
  createRoot(root).render(
    <StrictMode>
      <LoadingProvider>
        <PermissionProvider>
          <ConfigProvider>
            <DataProvider>
              {postId ? <PostPage id={postId} /> : <App />}
            </DataProvider>
          </ConfigProvider>
        </PermissionProvider>
      </LoadingProvider>
    </StrictMode>,
  );
}
