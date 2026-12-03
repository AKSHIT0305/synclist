import 'fake-indexeddb/auto';

import type { Session } from '@supabase/supabase-js';
import { act, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Routes } from 'react-router';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

import { useAuthStore } from '@/features/auth/authStore';
import { homeRoutes } from '@/features/tasks/ui/routes';
import { MotionProvider } from '@/ui/motion';
import { useToasts } from '@/ui/toast';

vi.mock('@/features/profile/useMyProfile', () => ({
  useMyProfile: () => ({ data: { display_name: 'Krishna Sharma', avatar_url: null } }),
}));

beforeAll(() => {
  // jsdom has no matchMedia. Report "reduce motion" so completing skips its animation delay.
  window.matchMedia = ((query: string) => ({
    matches: query.includes('reduce'),
    media: query,
    onchange: null,
    addEventListener: () => {},
    removeEventListener: () => {},
    addListener: () => {},
    removeListener: () => {},
    dispatchEvent: () => false,
  })) as typeof window.matchMedia;
});

let user = 0;
beforeEach(() => {
  user++;
  useToasts.setState({ toasts: [] });
  useAuthStore.setState({
    status: 'signedIn',
    session: { user: { id: `user-${user}` } } as Session,
  });
});

function renderHome(path = '/today') {
  return render(
    <MotionProvider>
      <MemoryRouter initialEntries={[path]}>
        <Routes>{homeRoutes()}</Routes>
      </MemoryRouter>
    </MotionProvider>,
  );
}

const quickAdd = () => screen.findByRole('textbox', { name: 'Add a task' });

describe('home', () => {
  it('adds a task from quick add and shows it on Today', async () => {
    renderHome();
    await userEvent.type(await quickAdd(), 'Call Sam !1{Enter}');
    expect(await screen.findByRole('button', { name: /Call Sam/ })).toBeInTheDocument();
    expect(await quickAdd()).toHaveValue('');
  });

  it('previews what quick add understood, and says where an off-screen task went', async () => {
    renderHome();
    await userEvent.type(await quickAdd(), 'Pay rent tomorrow weekly');
    const chips = screen.getByRole('list', { name: 'Understood' });
    expect(within(chips).getByText('Tomorrow')).toBeInTheDocument();
    expect(within(chips).getByText('Every week')).toBeInTheDocument();
    await userEvent.keyboard('{Enter}');
    expect(await screen.findByRole('status')).toHaveTextContent('Added to Inbox · Tomorrow');
  });

  it('completes a task with Undo', async () => {
    renderHome('/inbox');
    await userEvent.type(await quickAdd(), 'Water plants{Enter}');
    await userEvent.click(await screen.findByRole('checkbox', { name: 'Complete “Water plants”' }));

    const toast = await screen.findByRole('status');
    expect(await screen.findByRole('button', { name: /Done · 1/ })).toBeInTheDocument();
    await userEvent.click(within(toast).getByRole('button', { name: 'Undo' }));
    expect(
      await screen.findByRole('checkbox', { name: 'Complete “Water plants”' }),
    ).toBeInTheDocument();
  });

  it('opens a task in the drawer and adds a step', async () => {
    renderHome('/inbox');
    await userEvent.type(await quickAdd(), 'Pack for trip{Enter}');
    await userEvent.click(await screen.findByRole('button', { name: /Pack for trip/ }));

    const drawer = await screen.findByRole('dialog');
    // The drawer's parts load from the local database, so wait for each.
    expect(await within(drawer).findByRole('textbox', { name: 'Title' })).toHaveValue(
      'Pack for trip',
    );
    await userEvent.type(
      await within(drawer).findByRole('textbox', { name: 'Add a step' }),
      'Charger{Enter}',
    );
    expect(await within(drawer).findByRole('textbox', { name: 'Step' })).toHaveValue('Charger');
    expect(within(drawer).getByText('0/1')).toBeInTheDocument();
  });

  it('creates a list and opens it', async () => {
    renderHome();
    await userEvent.click(await screen.findByRole('button', { name: 'New list' }));
    const dialog = await screen.findByRole('dialog');
    await userEvent.type(
      within(dialog).getByRole('textbox', { name: 'New list name' }),
      'Groceries',
    );
    await userEvent.click(within(dialog).getByRole('button', { name: 'Create list' }));

    expect(await screen.findByRole('textbox', { name: 'List name' })).toHaveValue('Groceries');
    expect(await screen.findByRole('link', { name: /Groceries/ })).toBeInTheDocument();
  });

  it('shows the empty state for a view with nothing in it', async () => {
    renderHome('/upcoming');
    expect(await screen.findByRole('heading', { name: 'Nothing planned' })).toBeInTheDocument();
    await act(async () => {});
  });
});
