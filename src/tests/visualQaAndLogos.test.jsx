import React from 'react';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import AuthLayout from '../layouts/AuthLayout';
import NotFoundPage from '../pages/NotFoundPage';
import LoadingState from '../components/ui/LoadingState';
import LogoFull from '../assets/brand/LogoFull';
import LogoIsotype from '../assets/brand/LogoIsotype';

describe('QA Visual v1.1 — Logos Originales Restaurados y Accesibilidad Base', () => {
  test('LogoFull and LogoIsotype render original SVG brand marks in light and dark variants', () => {
    const { container, rerender } = render(<LogoFull variant="light" size={36} showTagline={true} />);
    expect(container.querySelector('svg')).toBeTruthy();
    expect(container.querySelector('.sp-brand-mark')).toBeNull();
    expect(screen.getByLabelText(/StockPilot · Tu inventario, en control/i)).toBeTruthy();
    expect(screen.getByLabelText(/Isotipo StockPilot/i)).toBeTruthy();

    rerender(<LogoFull variant="dark" size={36} showTagline={true} />);
    expect(container.querySelector('svg')).toBeTruthy();

    rerender(<LogoIsotype size={44} />);
    expect(container.querySelector('svg')).toBeTruthy();
  });

  test('AuthLayout preserves restored original LogoFull without temporary sp-brand-mark', () => {
    const { container } = render(
      <MemoryRouter initialEntries={['/login']}>
        <AuthLayout />
      </MemoryRouter>
    );
    expect(container.querySelectorAll('svg').length).toBeGreaterThanOrEqual(2);
    expect(container.querySelector('.sp-brand-mark')).toBeNull();
    expect(screen.getAllByText(/Tu inventario, en control/i).length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByLabelText(/Isotipo StockPilot/i).length).toBeGreaterThanOrEqual(2);
    expect(screen.getByRole('link', { name: /Privacidad/i })).toBeTruthy();
    expect(screen.getByRole('link', { name: /Términos/i })).toBeTruthy();
  });

  test('LoadingState exposes accessible status role and preserves LogoIsotype', () => {
    const { container } = render(<LoadingState message="Cargando inventario..." />);
    const status = screen.getByRole('status');
    expect(status).toBeTruthy();
    expect(screen.getByText('Cargando inventario...')).toBeTruthy();
    expect(container.querySelector('svg')).toBeTruthy();
  });

  test('NotFoundPage renders restored LogoFull and navigation actions', () => {
    const { container } = render(
      <MemoryRouter>
        <NotFoundPage />
      </MemoryRouter>
    );
    expect(container.querySelector('svg')).toBeTruthy();
    expect(screen.getByText('404')).toBeTruthy();
    expect(screen.getByRole('button', { name: /Volver al Dashboard/i })).toBeTruthy();
  });
});
