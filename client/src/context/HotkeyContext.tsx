import { useHotkeys } from '@mantine/hooks';
import { type ReactNode } from 'react';

export interface HotkeyActions {
  reload: () => void;
  prevPage: () => void;
  nextPage: () => void;
  firstPage: () => void;
  lastPage: () => void;
  toggleSettings: () => void;
  toggleFilter: () => void;
}

export function HotkeyProvider({ actions, children }: {
  actions: HotkeyActions;
  children: ReactNode;
}) {
  const { reload, prevPage, nextPage, firstPage, lastPage, toggleSettings, toggleFilter } = actions;

  useHotkeys([
    ['R', reload],
    ['A', prevPage],
    ['D', nextPage],
    ['Q', firstPage],
    ['E', lastPage],
  ]);

  // No ignored tags: the keys must also close a drawer when one of its inputs has the focus
  useHotkeys([
    ['mod+,', toggleSettings],
    ['mod+/', toggleFilter],
  ], []);

  return <>{children}</>;
}
