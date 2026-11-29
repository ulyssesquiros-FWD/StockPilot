import { useState, useEffect, useCallback } from 'react';
import alertService from '../services/alertService';
import { useNotification } from '../context/NotificationContext';

export default function useAlerts() {
  const [alerts, setAlerts] = useState([]);
  const [summary, setSummary] = useState({
    activeTotal: 0,
    criticalCount: 0,
    lowStockCount: 0,
    iotPendingCount: 0
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const { notifySuccess, notifyError } = useNotification();

  const fetchAlerts = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const overview = await alertService.getOverview();
      setAlerts(overview.items || []);
      setSummary(overview.summary || {});
    } catch (err) {
      setError(err.message || 'Error al obtener alertas');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchAlerts();
  }, [fetchAlerts]);

  const resolveAlert = async (id) => {
    try {
      await alertService.resolveAlert(id);
      await fetchAlerts();
      notifySuccess('Alerta marcada como resuelta.');
    } catch (err) {
      notifyError(err.message || 'Error al resolver alerta.');
    }
  };

  return {
    alerts,
    summary,
    loading,
    error,
    reload: fetchAlerts,
    resolveAlert
  };
}
