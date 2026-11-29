import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import apiClient from '../services/api';

export const SettingsContext = createContext(null);

const DEFAULT_SETTINGS = {
  company: {
    companyName: 'StockPilot Demo S.A.',
    commercialName: 'StockPilot Demo S.A.',
    taxId: '3-101-000000',
    businessType: 'Distribución Multirubro',
    currency: 'USD',
    currencySymbol: '$',
    timezone: 'America/Costa_Rica',
    address: 'San José, Costa Rica',
    phone: '+506 2200-9000',
    email: 'admin@stockpilot.com'
  },
  inventory: {
    defaultMinimumStock: 5,
    allowNegativeStock: false,
    autoGenerateAlerts: true,
    skuPrefix: 'SP-',
    barcodeFormat: 'EAN-13'
  },
  notifications: {
    emailAlerts: true,
    criticalStockNotification: true,
    movementDigest: true,
    systemUpdates: true
  },
  security: {
    requireStrongPassword: true,
    sessionTimeoutMinutes: 120,
    jwtEnabled: true
  },
  appearance: {
    theme: 'light',
    fontSize: 'normal',
    compactTables: false
  }
};

function mapBackendToSettings(remote) {
  if (!remote) return DEFAULT_SETTINGS;
  const extra = remote.settingsJson || {};
  return {
    ...DEFAULT_SETTINGS,
    ...extra,
    company: {
      ...DEFAULT_SETTINGS.company,
      ...(extra.company || {}),
      companyName: remote.name || extra.company?.companyName || DEFAULT_SETTINGS.company.companyName,
      commercialName: remote.legalName || remote.name || DEFAULT_SETTINGS.company.commercialName,
      businessType: remote.industry || DEFAULT_SETTINGS.company.businessType,
      currency: remote.currency || DEFAULT_SETTINGS.company.currency,
      currencySymbol: remote.currency === 'CRC' ? '₡' : remote.currency === 'EUR' ? '€' : '$',
      timezone: remote.timezone || DEFAULT_SETTINGS.company.timezone
    }
  };
}

export function SettingsProvider({ children }) {
  const [settings, setSettings] = useState(DEFAULT_SETTINGS);
  const [loading, setLoading] = useState(false);

  const reloadSettings = useCallback(async () => {
    const rawSession = localStorage.getItem('stockpilot_session');
    if (!rawSession) return;
    setLoading(true);
    try {
      const remote = await apiClient.get('/settings');
      if (remote) {
        setSettings(mapBackendToSettings(remote));
      }
    } catch {
      // Keep default state on network/auth error
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    reloadSettings();
  }, [reloadSettings]);

  const updateSection = async (section, data) => {
    const updated = {
      ...settings,
      [section]: {
        ...settings[section],
        ...data
      }
    };
    setSettings(updated);

    const payload = {
      name: updated.company.companyName,
      legalName: updated.company.commercialName,
      industry: updated.company.businessType,
      currency: ['CRC', 'USD', 'EUR'].includes(updated.company.currency) ? updated.company.currency : 'USD',
      timezone: updated.company.timezone || 'America/Costa_Rica',
      settingsJson: {
        inventory: updated.inventory,
        notifications: updated.notifications,
        security: updated.security,
        appearance: updated.appearance,
        company: {
          taxId: updated.company.taxId,
          address: updated.company.address,
          phone: updated.company.phone,
          email: updated.company.email
        }
      }
    };

    const remote = await apiClient.put('/settings', payload);
    const synced = mapBackendToSettings(remote);
    setSettings(synced);
    return synced;
  };

  return (
    <SettingsContext.Provider value={{ settings, updateSection, reloadSettings, loading }}>
      {children}
    </SettingsContext.Provider>
  );
}

export function useSettings() {
  const context = useContext(SettingsContext);
  if (!context) {
    throw new Error('useSettings must be used within a SettingsProvider');
  }
  return context;
}

export default SettingsContext;
