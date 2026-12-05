import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter, Routes, Route, useLocation } from 'react-router-dom';
import MobileNavigation from '../components/layout/MobileNavigation';
import { AuthContext } from '../context/AuthContext';

function LocationDisplay() {
  const location = useLocation();
  return <div data-testid="current-path">{location.pathname}</div>;
}

function renderMobileNav(role) {
  return render(
    <AuthContext.Provider
      value={{
        user: { id: 1, name: `Test ${role}`, role, status: 'active' },
        isAuthenticated: true,
        loading: false,
        role
      }}
    >
      <MemoryRouter initialEntries={['/dashboard']}>
        <LocationDisplay />
        <MobileNavigation alertCount={3} />
        <Routes>
          <Route path="*" element={null} />
        </Routes>
      </MemoryRouter>
    </AuthContext.Provider>
  );
}

describe('MobileNavigation — menú "Más" y permisos por rol', () => {
  test('admin visualiza todos los accesos agregados en el menú "Más" y puede navegar', () => {
    renderMobileNav('admin');
    expect(screen.getByText('Escanear')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Más/i }));

    const expectedLabels = [
      'Categorías',
      'Proveedores',
      'Usuarios y roles',
      'Configuración',
      'Asistente IA (AG-01)',
      'Eliminar cuenta',
      'Política de privacidad',
      'Términos y condiciones'
    ];
    for (const label of expectedLabels) {
      expect(screen.getByRole('button', { name: label })).toBeInTheDocument();
    }

    fireEvent.click(screen.getByRole('button', { name: 'Categorías' }));
    expect(screen.getByTestId('current-path')).toHaveTextContent('/categorias');
    // El cajón debe cerrarse tras navegar
    expect(screen.queryByText('Módulos StockPilot')).not.toBeInTheDocument();
  });

  test('manager ve Categorías y Proveedores, pero NO Usuarios y roles', () => {
    renderMobileNav('manager');
    fireEvent.click(screen.getByRole('button', { name: /Más/i }));

    expect(screen.getByRole('button', { name: 'Categorías' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Proveedores' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Configuración' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Asistente IA (AG-01)' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Eliminar cuenta' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Política de privacidad' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Términos y condiciones' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Usuarios y roles' })).not.toBeInTheDocument();
  });

  test('operator NO ve Categorías, Proveedores ni Usuarios y roles, pero sí gobernanza y Asistente IA', () => {
    renderMobileNav('operator');
    expect(screen.getByText('Escanear')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Más/i }));

    expect(screen.queryByRole('button', { name: 'Categorías' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Proveedores' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Usuarios y roles' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Configuración' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Asistente IA (AG-01)' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Eliminar cuenta' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Política de privacidad' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Términos y condiciones' })).toBeInTheDocument();
  });

  test('purchasing ve Proveedores pero NO Categorías, Usuarios ni pestaña Escanear', () => {
    renderMobileNav('purchasing');
    expect(screen.queryByText('Escanear')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Más/i }));

    expect(screen.getByRole('button', { name: 'Proveedores' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Categorías' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Usuarios y roles' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Asistente IA (AG-01)' })).toBeInTheDocument();
  });

  test('auditor NO ve Categorías, Proveedores, Usuarios ni Escanear, pero sí Asistente IA y gobernanza', () => {
    renderMobileNav('auditor');
    expect(screen.queryByText('Escanear')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Más/i }));

    expect(screen.queryByRole('button', { name: 'Categorías' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Proveedores' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Usuarios y roles' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Configuración' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Asistente IA (AG-01)' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Política de privacidad' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Términos y condiciones' })).toBeInTheDocument();
  });
});
