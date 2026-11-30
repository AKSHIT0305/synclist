import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { describe, expect, it, vi } from 'vitest';

import { ListsHomePage } from '@/features/lists/ListsHomePage';

const me = { name: 'Akshit Goel', avatarUrl: null };

describe('ListsHomePage', () => {
  it('shows the empty state with the create button disabled until Phase 2', () => {
    render(
      <MemoryRouter>
        <ListsHomePage lists={[]} me={me} />
      </MemoryRouter>,
    );
    expect(screen.getByRole('heading', { name: 'No lists yet' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'New list' })).toBeDisabled();
    expect(screen.getByRole('link', { name: 'Settings' })).toHaveAttribute('href', '/settings');
  });

  it('enables the create button when a handler is given', async () => {
    const onCreateList = vi.fn();
    render(
      <MemoryRouter>
        <ListsHomePage lists={[]} me={me} onCreateList={onCreateList} />
      </MemoryRouter>,
    );
    await userEvent.click(screen.getByRole('button', { name: 'New list' }));
    expect(onCreateList).toHaveBeenCalledOnce();
  });
});
