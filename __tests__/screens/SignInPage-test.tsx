import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { useAuthStore } from '@/features/auth/authStore';
import { SignInPage } from '@/features/auth/SignInPage';

const startGoogleSignIn = vi.fn<() => Promise<string | null>>();
vi.mock('@/features/auth/googleSignIn', () => ({
  startGoogleSignIn: () => startGoogleSignIn(),
}));
vi.mock('@/lib/supabase', () => ({ getSupabase: vi.fn() }));

describe('SignInPage', () => {
  beforeEach(() => {
    startGoogleSignIn.mockReset();
    useAuthStore.setState({ signInError: null });
  });

  it('starts Google sign-in and tells desktop users to finish in the browser', async () => {
    startGoogleSignIn.mockResolvedValue(null);
    render(<SignInPage enablePhoneOtp={false} />);

    await userEvent.click(screen.getByRole('button', { name: 'Continue with Google' }));

    expect(startGoogleSignIn).toHaveBeenCalledOnce();
    expect(await screen.findByRole('status')).toHaveTextContent(/finish signing in/i);
  });

  it('shows the error when sign-in cannot start', async () => {
    startGoogleSignIn.mockResolvedValue('Provider is not enabled');
    render(<SignInPage enablePhoneOtp={false} />);

    await userEvent.click(screen.getByRole('button', { name: 'Continue with Google' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Provider is not enabled');
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });

  it('hides phone sign-in unless the flag is on', () => {
    const { unmount } = render(<SignInPage enablePhoneOtp={false} />);
    expect(screen.queryByLabelText('Phone number')).not.toBeInTheDocument();
    unmount();

    render(<SignInPage enablePhoneOtp />);
    expect(screen.getByLabelText('Phone number')).toBeInTheDocument();
  });

  it('validates the phone number before sending a code', async () => {
    render(<SignInPage enablePhoneOtp />);
    await userEvent.type(screen.getByLabelText('Phone number'), '98765 43210');
    await userEvent.click(screen.getByRole('button', { name: 'Text me a code' }));
    expect(screen.getByText(/country code/)).toBeInTheDocument();
  });
});
