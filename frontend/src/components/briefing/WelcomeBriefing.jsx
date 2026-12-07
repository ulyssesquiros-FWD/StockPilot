import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { Sparkles, ChevronDown, ChevronUp, Clock } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useNotification } from '../../context/NotificationContext';
import { hasPermission } from '../../utils/permissions';
import aiService from '../../services/aiService';
import BriefingSummary from './BriefingSummary';
import BriefingHighlights from './BriefingHighlights';
import BriefingPriorityCard from './BriefingPriorityCard';
import BriefingActivityTimeline from './BriefingActivityTimeline';
import BriefingActions from './BriefingActions';
import WelcomeUsageIndicator from './WelcomeUsageIndicator';

const SESSION_BRIEFING_PREFIX = 'stockpilot_welcome_briefing_v1';

export default function WelcomeBriefing() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { notifySuccess, notifyError } = useNotification();

  const [briefing, setBriefing] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [generatingReport, setGeneratingReport] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [showTimeline, setShowTimeline] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const sessionKey = user?.id && user?.businessId
    ? `${SESSION_BRIEFING_PREFIX}_${user.businessId}_${user.id}`
    : null;

  const canReadReport = hasPermission(user, 'reports:read') || user?.role === 'admin';
  const canUseAssistant = hasPermission(user, 'agents:run') || user?.role === 'admin';

  const loadBriefing = useCallback(async (force = false) => {
    if (!user?.id || !user?.businessId) return;

    if (!force && sessionKey) {
      try {
        const cached = sessionStorage.getItem(sessionKey);
        if (cached) {
          const parsed = JSON.parse(cached);
          if (parsed && parsed.narrative && Date.now() - parsed.cachedAt < 10 * 60 * 1000) {
            setBriefing(parsed.data);
            setLoading(false);
            return;
          }
        }
      } catch {
        // Ignore sessionStorage error
      }
    }

    if (force) setRefreshing(true);
    else setLoading(true);
    setErrorMsg('');

    try {
      const data = force
        ? await aiService.refreshWelcomeBriefing(sessionKey)
        : await aiService.getWelcomeBriefing(sessionKey);
      setBriefing(data);
      if (sessionKey && data && data.status !== 'unavailable') {
        try {
          sessionStorage.setItem(sessionKey, JSON.stringify({ cachedAt: Date.now(), data }));
        } catch {
          // Ignore quota error
        }
      }
    } catch (err) {
      setErrorMsg(err.message || 'El resumen ejecutivo de las últimas 72 horas no se encuentra disponible en este momento.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [user?.id, user?.businessId, sessionKey]);

  useEffect(() => {
    loadBriefing(false);
  }, [loadBriefing]);

  const handleGenerateExecutiveReport = async () => {
    setGeneratingReport(true);
    try {
      const rep = await aiService.generateReport({
        reportType: 'executive_summary',
        format: 'pdf',
        period: '72h'
      });
      await aiService.downloadReport(rep.id, rep.fileName);
      notifySuccess(`Informe ejecutivo ${rep.fileName} generado y descargado.`);
    } catch (err) {
      notifyError(err.message || 'No se pudo generar el informe ejecutivo.');
    } finally {
      setGeneratingReport(false);
    }
  };

  if (loading && !briefing) {
    return (
      <div
        className="sp-card"
        style={{
          marginBottom: '20px',
          background: 'linear-gradient(135deg, rgba(11, 31, 58, 0.04) 0%, rgba(16, 185, 129, 0.06) 100%)',
          borderColor: 'rgba(37, 99, 235, 0.2)'
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '13.5px', color: 'var(--text-secondary)' }}>
          <Sparkles size={16} color="#10B981" />
          <span>Preparando tu resumen inteligente de las últimas 72 horas...</span>
        </div>
      </div>
    );
  }

  if (errorMsg && !briefing) {
    return (
      <div
        className="sp-card"
        role="note"
        style={{
          marginBottom: '20px',
          borderColor: 'rgba(245, 158, 11, 0.35)',
          backgroundColor: 'rgba(245, 158, 11, 0.06)'
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
          <span style={{ fontSize: '13px', color: '#92400E' }}>{errorMsg}</span>
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => loadBriefing(true)}>
            Reintentar
          </button>
        </div>
      </div>
    );
  }

  if (!briefing) return null;

  return (
    <section
      aria-label="Bienvenida inteligente de últimas 72 horas"
      className="sp-card"
      style={{
        marginBottom: '20px',
        background: 'linear-gradient(135deg, rgba(11, 31, 58, 0.03) 0%, rgba(16, 185, 129, 0.05) 100%)',
        borderColor: 'rgba(37, 99, 235, 0.22)'
      }}
    >
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: '10px',
          marginBottom: collapsed ? 0 : '12px',
          flexWrap: 'wrap'
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <div
            style={{
              width: '30px',
              height: '30px',
              borderRadius: '8px',
              backgroundColor: '#0B1F3A',
              color: '#34D399',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center'
            }}
          >
            <Sparkles size={16} />
          </div>
          <div>
            <div style={{ fontSize: '13px', fontWeight: 700, color: '#0B1F3A' }}>
              Resumen Ejecutivo · Últimas 72 horas
            </div>
            <div style={{ fontSize: '11px', color: 'var(--text-secondary)', display: 'flex', alignItems: 'center', gap: '4px' }}>
              <Clock size={11} />
              <span>
                {briefing.periodStartLabel} — {briefing.periodEndLabel} ({briefing.timezone})
              </span>
            </div>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          {Array.isArray(briefing.timeline) && briefing.timeline.length > 0 && !collapsed && (
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => setShowTimeline((prev) => !prev)}
            >
              {showTimeline ? 'Ocultar cronología' : `Ver cronología (${briefing.timeline.length})`}
            </button>
          )}
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={() => setCollapsed((prev) => !prev)}
            aria-label={collapsed ? 'Expandir bienvenida inteligente' : 'Contraer bienvenida inteligente'}
          >
            {collapsed ? <ChevronDown size={16} /> : <ChevronUp size={16} />}
          </button>
        </div>
      </div>

      {!collapsed && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
          <BriefingSummary
            greeting={briefing.greeting}
            narrative={briefing.narrative}
            status={briefing.status}
            origin={briefing.origin}
            model={briefing.model}
          />

          <BriefingHighlights highlights={briefing.highlights} />

          <BriefingPriorityCard
            priorities={briefing.priorities}
            onNavigate={(route) => navigate(route)}
          />

          <WelcomeUsageIndicator onOpenUsageCenter={() => navigate('/agentes-ia/consumo')} />

          {showTimeline && <BriefingActivityTimeline timeline={briefing.timeline} />}

          <BriefingActions
            canGenerateReport={canReadReport}
            canUseAssistant={canUseAssistant}
            generatingReport={generatingReport}
            refreshing={refreshing}
            onGenerateExecutiveReport={handleGenerateExecutiveReport}
            onOpenAssistant={() => navigate('/asistente-ia')}
            onRefresh={() => loadBriefing(true)}
          />
        </div>
      )}
    </section>
  );
}
