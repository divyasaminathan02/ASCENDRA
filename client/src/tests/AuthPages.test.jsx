import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { api } from '@/api/client';
import { AuthProvider } from '@/context/AuthContext';
import { ThemeProvider } from '@/context/ThemeContext';
import { ToastProvider } from '@/components/ui';
import { LoginPage } from '@/pages/auth/LoginPage';
import { RegisterPage } from '@/pages/auth/RegisterPage';

function renderWithProviders(ui, initialRoute = '/register') {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: { retry: false },
    },
  });

  return render(
    <QueryClientProvider client={queryClient}>
      <ThemeProvider>
        <ToastProvider>
          <AuthProvider>
            <MemoryRouter initialEntries={[initialRoute]}>{ui}</MemoryRouter>
          </AuthProvider>
        </ToastProvider>
      </ThemeProvider>
    </QueryClientProvider>
  );
}

describe('ASCENDRA Auth Pages (3-Category Ecosystem)', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('supports Current Student registration via searchable college selector', async () => {
    const getSpy = vi.spyOn(api, 'get').mockImplementation(async (url) => {
      if (url === '/auth/colleges') {
        return {
          data: {
            success: true,
            data: [
              { id: 'col-1', name: 'IIT Bombay', code: 'IITB', city: 'Mumbai', state: 'Maharashtra' },
              { id: 'col-2', name: 'NIT Trichy', code: 'NITT', city: 'Tiruchirappalli', state: 'Tamil Nadu' },
            ],
          },
        };
      }
      return { data: { success: true, data: null } };
    });

    const postSpy = vi.spyOn(api, 'post').mockImplementation(async (url, payload) => {
      if (url === '/auth/refresh') throw new Error('No session');
      if (url === '/auth/register') {
        return {
          data: {
            success: true,
            data: {
              accessToken: 'test-token',
              user: { id: 'u1', name: payload.name, email: payload.email, role: 'student' },
            },
          },
        };
      }
      return { data: { success: true } };
    });

    renderWithProviders(<RegisterPage />, '/register');

    await waitFor(() => {
      expect(
        screen.getByRole('button', { name: /Search your university or college/i })
      ).toBeInTheDocument();
    });

    fireEvent.click(
      screen.getByRole('button', { name: /Search your university or college/i })
    );

    await waitFor(() => {
      expect(screen.getByText('IIT Bombay')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByText('IIT Bombay'));

    fireEvent.change(screen.getByPlaceholderText('Aarav Sharma'), {
      target: { value: 'Divya Student' },
    });
    fireEvent.change(screen.getByPlaceholderText('you@college.edu'), {
      target: { value: 'divya@example.edu' },
    });
    fireEvent.change(screen.getByPlaceholderText('At least 8 characters'), {
      target: { value: 'StrongPass123!' },
    });

    fireEvent.click(screen.getByRole('button', { name: /Create ASCENDRA Account/i }));

    await waitFor(() => {
      expect(postSpy).toHaveBeenCalledWith(
        '/auth/register',
        expect.objectContaining({
          name: 'Divya Student',
          email: 'divya@example.edu',
          collegeId: 'col-1',
          role: 'student',
        })
      );
    });
    expect(getSpy).toHaveBeenCalledWith('/auth/colleges', expect.any(Object));
  });

  it('supports Incoming Student registration without requiring enrolled college', async () => {
    vi.spyOn(api, 'get').mockResolvedValue({
      data: {
        success: true,
        data: [{ id: 'col-1', name: 'IIT Madras', code: 'IITM', city: 'Chennai', state: 'Tamil Nadu' }],
      },
    });

    const postSpy = vi.spyOn(api, 'post').mockImplementation(async (url, payload) => {
      if (url === '/auth/refresh') throw new Error('No session');
      if (url === '/auth/register') {
        return {
          data: {
            success: true,
            data: {
              accessToken: 'inc-token',
              user: { id: 'u-inc', name: payload.name, email: payload.email, role: 'incoming_student' },
            },
          },
        };
      }
      return { data: { success: true } };
    });

    renderWithProviders(<RegisterPage />, '/register');

    fireEvent.click(screen.getByRole('button', { name: /Incoming Student/i }));

    fireEvent.change(screen.getByPlaceholderText('Aarav Sharma'), {
      target: { value: 'Rohan Aspirant' },
    });
    fireEvent.change(screen.getByPlaceholderText('you@college.edu'), {
      target: { value: 'rohan@example.com' },
    });
    fireEvent.change(screen.getByPlaceholderText('At least 8 characters'), {
      target: { value: 'StrongPass123!' },
    });

    fireEvent.click(screen.getByRole('button', { name: /Create ASCENDRA Account/i }));

    await waitFor(() => {
      expect(postSpy).toHaveBeenCalledWith(
        '/auth/register',
        expect.objectContaining({
          name: 'Rohan Aspirant',
          role: 'incoming_student',
          collegeId: '',
        })
      );
    });
  });

  it('shows retry UI when colleges fail to load and recovers on retry', async () => {
    let attempts = 0;
    vi.spyOn(api, 'get').mockImplementation(async (url) => {
      if (url === '/auth/colleges') {
        attempts += 1;
        if (attempts <= 4) throw new Error('Network Error');
        return {
          data: {
            success: true,
            data: [{ id: 'col-1', name: 'IIT Madras', code: 'IITM', city: 'Chennai', state: 'Tamil Nadu' }],
          },
        };
      }
      return { data: { success: true, data: null } };
    });

    vi.spyOn(api, 'post').mockRejectedValue(new Error('No session'));

    renderWithProviders(<RegisterPage />, '/register');

    await waitFor(
      () => {
        expect(screen.getByText(/Could not load approved colleges/i)).toBeInTheDocument();
      },
      { timeout: 6000 }
    );

    fireEvent.click(screen.getByRole('button', { name: /Retry/i }));
    fireEvent.click(screen.getByRole('button', { name: /Search your university or college/i }));

    await waitFor(() => {
      expect(screen.getByText('IIT Madras')).toBeInTheDocument();
    });
  }, 10000);

  it('submits credentials on LoginPage cleanly', async () => {
    const postSpy = vi.spyOn(api, 'post').mockImplementation(async (url, payload) => {
      if (url === '/auth/refresh') throw new Error('No session');
      if (url === '/auth/login') {
        return {
          data: {
            success: true,
            data: {
              accessToken: 'login-token',
              user: { id: 'u2', name: 'Aarav', email: payload.email, role: 'student' },
            },
          },
        };
      }
      return { data: { success: true } };
    });

    renderWithProviders(<LoginPage />, '/login');

    await waitFor(() => {
      expect(screen.getByPlaceholderText('you@college.edu')).toBeInTheDocument();
    });

    fireEvent.change(screen.getByPlaceholderText('you@college.edu'), {
      target: { value: 'aarav@horizon.sample.edu' },
    });
    fireEvent.change(screen.getByPlaceholderText('Enter your password'), {
      target: { value: 'AscendraDemo2026!' },
    });

    fireEvent.click(screen.getByRole('button', { name: /Sign in/i }));

    await waitFor(() => {
      expect(postSpy).toHaveBeenCalledWith('/auth/login', {
        email: 'aarav@horizon.sample.edu',
        password: 'AscendraDemo2026!',
      });
    });
  });
});
