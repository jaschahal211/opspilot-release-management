import { describe, expect, it, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { AuthProvider } from '../context/AuthContext';
import { ToastProvider } from '../context/ToastContext';
import { LoginPage } from '../pages/LoginPage';
import { RegisterPage } from '../pages/RegisterPage';
import { DashboardPage } from '../pages/DashboardPage';
import { ReadinessMeter, ReadinessSummaryBanner } from '../components/domain';
import { ProtectedRoute } from '../routes/ProtectedRoute';

vi.mock('../services', () => ({
  authService: {
    login: vi.fn(),
    register: vi.fn(),
    logout: vi.fn(),
    me: vi.fn(),
  },
  dashboardService: {
    getSummary: vi.fn(),
  },
}));

import { authService, dashboardService } from '../services';

const renderWithProviders = (ui, initialEntries = ['/']) =>
  render(
    <MemoryRouter initialEntries={initialEntries}>
      <ToastProvider>
        <AuthProvider>{ui}</AuthProvider>
      </ToastProvider>
    </MemoryRouter>
  );

beforeEach(() => {
  vi.clearAllMocks();
  localStorage.clear();
});

describe('OpsPilot Frontend', () => {
  it('validates login form inputs and submits valid credentials', async () => {
    const user = userEvent.setup();
    authService.login.mockResolvedValue({
      user: { _id: '1', fullName: 'Ananya Verma', email: 'admin@opspilot.dev', role: 'Admin' },
      token: 'jwt-token',
    });

    renderWithProviders(
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/dashboard" element={<div>Dashboard Loaded</div>} />
      </Routes>,
      ['/login']
    );

    await user.click(screen.getByRole('button', { name: /sign in/i }));
    expect(await screen.findByText(/email address is required/i)).toBeInTheDocument();
    expect(screen.getByText(/password is required/i)).toBeInTheDocument();

    await user.type(screen.getByLabelText(/email address/i), 'admin@opspilot.dev');
    await user.type(screen.getByLabelText(/^password$/i), 'OpsPilot123!');
    await user.click(screen.getByRole('button', { name: /sign in/i }));

    await waitFor(() => {
      expect(authService.login).toHaveBeenCalledWith({
        email: 'admin@opspilot.dev',
        password: 'OpsPilot123!',
      });
      expect(screen.getByText('Dashboard Loaded')).toBeInTheDocument();
    });
  });

  it('shows password mismatch validation on registration page', async () => {
    const user = userEvent.setup();
    renderWithProviders(<RegisterPage />);

    await user.type(screen.getByLabelText(/full name/i), 'Alex Rivera');
    await user.type(screen.getByLabelText(/work email/i), 'alex@example.com');
    await user.type(screen.getByLabelText(/^password$/i), 'Password123');
    await user.type(screen.getByLabelText(/confirm password/i), 'Different123');
    await user.click(screen.getByRole('button', { name: /create account/i }));

    expect(await screen.findByText(/passwords do not match/i)).toBeInTheDocument();
    expect(authService.register).not.toHaveBeenCalled();
  });

  it('redirects unauthenticated users from protected routes to /login', async () => {
    renderWithProviders(
      <Routes>
        <Route element={<ProtectedRoute />}>
          <Route path="/dashboard" element={<div>Secret Dashboard</div>} />
        </Route>
        <Route path="/login" element={<div>Login Screen</div>} />
      </Routes>,
      ['/dashboard']
    );

    expect(await screen.findByText('Login Screen')).toBeInTheDocument();
  });

  it('renders readiness meter and approval blocked banner accurately for 5/6 (83.33%)', () => {
    const readiness = {
      completedCount: 5,
      pendingCount: 1,
      totalCount: 6,
      readinessPercentage: 83.33,
      readinessStatus: 'In Progress',
      missingRequirements: ['Rollback plan documented'],
      isReadyForApproval: false,
    };

    render(
      <div>
        <ReadinessMeter readiness={readiness} showDetails />
        <ReadinessSummaryBanner readiness={readiness} />
      </div>
    );

    expect(screen.getByText('83.33%')).toBeInTheDocument();
    expect(screen.getByText(/\(5\/6 checks\)/i)).toBeInTheDocument();
    expect(screen.getByText(/Approval blocked until readiness reaches 100%/i)).toBeInTheDocument();
    expect(screen.getByText(/Rollback plan documented/i)).toBeInTheDocument();
  });

  it('renders dashboard loading state and dynamic API metrics, plus error retry state', async () => {
    localStorage.setItem('opspilot_token', 'tok');
    localStorage.setItem(
      'opspilot_user',
      JSON.stringify({ _id: '1', fullName: 'Rohan Kulkarni', role: 'Engineer' })
    );
    authService.me.mockResolvedValue({ _id: '1', fullName: 'Rohan Kulkarni', role: 'Engineer' });
    dashboardService.getSummary.mockRejectedValueOnce(new Error('API unreachable'));

    renderWithProviders(<DashboardPage />);

    expect(await screen.findByText(/API unreachable/i)).toBeInTheDocument();

    dashboardService.getSummary.mockResolvedValueOnce({
      metrics: {
        totalProjects: 6,
        totalReleases: 10,
        totalDeployments: 16,
        successfulDeployments: 12,
        failedDeployments: 2,
        activeIncidents: 4,
        deploymentSuccessRate: 85.7,
      },
      charts: {
        deploymentTrends: [],
        deploymentStatusBreakdown: [],
        incidentsBySeverity: [],
        releasesByStatus: [],
      },
      lists: {
        recentDeployments: [],
        recentIncidents: [],
        upcomingReleases: [],
        criticalAlerts: [],
        recentActivity: [],
      },
    });

    const user = userEvent.setup();
    await user.click(screen.getByRole('button', { name: /retry/i }));

    expect(await screen.findByText('85.7%')).toBeInTheDocument();
    expect(screen.getByText('6')).toBeInTheDocument();
    expect(screen.getByText('10')).toBeInTheDocument();
  });
});
