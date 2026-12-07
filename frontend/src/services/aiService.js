import apiClient from './api';

/**
 * StockPilot AI Service
 * Integrates conversational orchestration (/api/v1/ai/chat), private downloadable reports,
 * 72h Executive Welcome Briefing, safe toolkit actions, observability metrics,
 * and legacy /api/v1/agents endpoints.
 */
function notifyLocalUsageUpdated(detail = {}) {
  try {
    window.dispatchEvent(new CustomEvent('stockpilot:ai-usage-updated', { detail }));
  } catch {
    // Ignore in non-DOM test contexts
  }
}

export const aiService = {
  async getStatus() {
    return await apiClient.get('/agents/status');
  },

  async listAgents() {
    const items = await apiClient.get('/agents');
    return Array.isArray(items) ? items : [];
  },

  async listRuns(agentCode = null) {
    const items = await apiClient.get('/agents/runs', agentCode ? { agentCode } : undefined);
    return Array.isArray(items) ? items : [];
  },

  async runAgent(code, prompt) {
    const res = await apiClient.post(`/agents/${encodeURIComponent(code)}/run`, {
      prompt: prompt?.trim() || undefined
    });
    notifyLocalUsageUpdated({ source: 'agent_run', agentCode: code });
    return res;
  },

  async chat({ message, conversationId = null, agentCode = null, format = null }) {
    const res = await apiClient.post(
      '/ai/chat',
      {
        message: String(message || '').trim(),
        ...(conversationId ? { conversationId } : {}),
        ...(agentCode ? { agentCode } : {}),
        ...(format ? { format } : {})
      },
      30000
    );
    notifyLocalUsageUpdated({ source: 'chat', conversationId: res?.conversationId || conversationId });
    return res;
  },

  async listConversations(limit = 20) {
    const items = await apiClient.get('/ai/conversations', { limit });
    return Array.isArray(items) ? items : [];
  },

  async getConversation(id) {
    return await apiClient.get(`/ai/conversations/${encodeURIComponent(id)}`);
  },

  async archiveConversation(id) {
    return await apiClient.delete(`/ai/conversations/${encodeURIComponent(id)}`);
  },

  async getToolkit() {
    const items = await apiClient.get('/ai/toolkit');
    return Array.isArray(items) ? items : [];
  },

  async confirmAction(actionId) {
    return await apiClient.post(`/ai/actions/${encodeURIComponent(actionId)}/confirm`, {});
  },

  async getReportCatalog() {
    const items = await apiClient.get('/ai/reports/catalog');
    return Array.isArray(items) ? items : [];
  },

  async getReportHistory(limit = 25) {
    const items = await apiClient.get('/ai/reports/history', { limit });
    return Array.isArray(items) ? items : [];
  },

  async generateReport({ reportType, format = null, period = '30d', filters = {}, conversationId = null }) {
    return await apiClient.post(
      '/ai/reports',
      {
        reportType,
        ...(format ? { format } : {}),
        period,
        filters,
        ...(conversationId ? { conversationId } : {})
      },
      30000
    );
  },

  async downloadReport(reportId, fallbackFileName = null) {
    const { blob, filename } = await apiClient.downloadBlob(
      `/ai/reports/${encodeURIComponent(reportId)}/download`
    );
    const resolvedName = filename || fallbackFileName || `stockpilot-reporte-${reportId}`;
    const objectUrl = window.URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = objectUrl;
    anchor.download = resolvedName;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    setTimeout(() => window.URL.revokeObjectURL(objectUrl), 1500);
    return resolvedName;
  },

  async getWelcomeBriefing(sessionKey = null) {
    return await apiClient.get('/ai/briefing', sessionKey ? { sessionKey } : undefined, 25000);
  },

  async refreshWelcomeBriefing(sessionKey = null) {
    const res = await apiClient.post('/ai/briefing/refresh', sessionKey ? { sessionKey } : {}, 25000);
    notifyLocalUsageUpdated({ source: 'briefing_refresh' });
    return res;
  },

  async getBriefingHistory(limit = 15) {
    const items = await apiClient.get('/ai/briefing/history', { limit });
    return Array.isArray(items) ? items : [];
  },

  async getMetrics() {
    return await apiClient.get('/ai/metrics');
  },

  async getUsageSummary(params = {}) {
    return await apiClient.get('/ai/usage/summary', params);
  },

  async getUsageHistory(params = {}) {
    return await apiClient.get('/ai/usage/history', params);
  },

  async getUsageDetail(id) {
    return await apiClient.get(`/ai/usage/${encodeURIComponent(id)}`);
  },

  async getUsageByFeature(params = {}) {
    return await apiClient.get('/ai/usage/by-feature', params);
  },

  async getUsageByAgent(params = {}) {
    return await apiClient.get('/ai/usage/by-agent', params);
  },

  async getUsageByModel(params = {}) {
    return await apiClient.get('/ai/usage/by-model', params);
  },

  async getUsageTimeline(params = {}) {
    return await apiClient.get('/ai/usage/timeline', params);
  },

  async getSessionUsage(requestId) {
    if (!requestId) return null;
    return await apiClient.get(`/ai/usage/session/${encodeURIComponent(requestId)}`);
  },

  async exportUsage(params = {}, format = 'csv') {
    const query = new URLSearchParams({
      ...Object.fromEntries(Object.entries(params || {}).filter(([, v]) => v !== '' && v !== undefined && v !== null)),
      format
    }).toString();
    const { blob, filename } = await apiClient.downloadBlob(`/ai/usage/export?${query}`);
    const resolvedName = filename || `stockpilot-consumo-ia.${format}`;
    const objectUrl = window.URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = objectUrl;
    anchor.download = resolvedName;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    setTimeout(() => window.URL.revokeObjectURL(objectUrl), 1500);
    return resolvedName;
  },

  async listPricing() {
    const items = await apiClient.get('/ai/pricing');
    return Array.isArray(items) ? items : [];
  },

  async createPricing(payload) {
    return await apiClient.post('/ai/pricing', payload);
  },

  async updatePricing(id, payload) {
    return await apiClient.patch(`/ai/pricing/${encodeURIComponent(id)}`, payload);
  },

  async listBudgets() {
    const items = await apiClient.get('/ai/budgets');
    return Array.isArray(items) ? items : [];
  },

  async createBudget(payload) {
    const res = await apiClient.post('/ai/budgets', payload);
    notifyLocalUsageUpdated({ source: 'budget_create' });
    return res;
  },

  async updateBudget(id, payload) {
    const res = await apiClient.patch(`/ai/budgets/${encodeURIComponent(id)}`, payload);
    notifyLocalUsageUpdated({ source: 'budget_update' });
    return res;
  },

  async getUsersBudgets() {
    return await apiClient.get('/ai/budgets/users');
  },

  async getRolesBudgets() {
    const items = await apiClient.get('/ai/budgets/roles');
    return Array.isArray(items) ? items : [];
  },

  async getMyBudget() {
    return await apiClient.get('/ai/budgets/me');
  },

  async getBudgetHistory(id) {
    const items = await apiClient.get(`/ai/budgets/${encodeURIComponent(id)}/history`);
    return Array.isArray(items) ? items : [];
  },

  async listAiAlerts(params = {}) {
    const items = await apiClient.get('/ai/alerts', params);
    return Array.isArray(items) ? items : [];
  },

  async markAiAlertRead(id) {
    const res = await apiClient.patch(`/ai/alerts/${encodeURIComponent(id)}/read`, {});
    notifyLocalUsageUpdated({ source: 'alert_read' });
    return res;
  },

  async createBudgetRequest(payload) {
    const res = await apiClient.post('/ai/budget-requests', payload);
    notifyLocalUsageUpdated({ source: 'budget_request_create' });
    return res;
  },

  async listBudgetRequests(params = {}) {
    const items = await apiClient.get('/ai/budget-requests', params);
    return Array.isArray(items) ? items : [];
  },

  async approveBudgetRequest(id, payload = {}) {
    const res = await apiClient.post(`/ai/budget-requests/${encodeURIComponent(id)}/approve`, payload);
    notifyLocalUsageUpdated({ source: 'budget_request_approve' });
    return res;
  },

  async rejectBudgetRequest(id, payload = {}) {
    const res = await apiClient.post(`/ai/budget-requests/${encodeURIComponent(id)}/reject`, payload);
    notifyLocalUsageUpdated({ source: 'budget_request_reject' });
    return res;
  },

  async askAssistant(prompt, context = {}) {
    try {
      const result = await this.chat({
        message: prompt,
        conversationId: context.conversationId || null,
        agentCode: context.agentCode || null,
        format: context.format || null
      });
      const responseText = result?.response || 'Consulta procesada.';
      return {
        conversationId: result?.conversationId || null,
        messageId: result?.messageId || null,
        agentCode: result?.agentCode || 'AG-01',
        agentName: result?.agentName || 'Asistente de inventario',
        collaborators: result?.collaborators || [],
        origin: result?.origin || 'rules_engine',
        source: result?.origin === 'provider' ? (result?.provider || 'provider') : 'rules_engine',
        provider: result?.provider || 'rules_engine_demo',
        model: result?.model || 'deterministic-rules-engine',
        tokensUsed: result?.tokensUsed ?? null,
        latencyMs: result?.latencyMs ?? null,
        providerErrorCode: result?.providerErrorCode ?? null,
        aiEnabled: Boolean(result?.aiEnabled),
        generativeConfigured: Boolean(result?.generativeConfigured),
        limitation: result?.limitation || '',
        budgetWarnings: result?.budgetWarnings || [],
        response: responseText,
        executionSteps: result?.executionSteps || [],
        toolsUsed: result?.toolsUsed || [],
        cards: result?.cards || [],
        report: result?.report || null,
        pendingAction: result?.pendingAction || null,
        dataSources: result?.dataSources || ['MySQL StockPilot'],
        structuredOutput: result,
        timestamp: result?.createdAt || new Date().toISOString()
      };
    } catch (err) {
      if (err?.code === 'AI_BUDGET_EXCEEDED' || err?.code === 'AI_BUDGET_APPROVAL_REQUIRED') {
        notifyLocalUsageUpdated({ source: 'budget_blocked' });
        return {
          origin: 'budget_guard',
          source: 'budget_guard',
          aiEnabled: true,
          generativeConfigured: true,
          budgetBlocked: true,
          providerErrorCode: err.code,
          response: err.message,
          executionSteps: [],
          cards: [],
          budgetDetails: err.data?.details || null,
          timestamp: new Date().toISOString()
        };
      }
      return {
        origin: 'demo',
        source: 'local_engine',
        aiEnabled: false,
        generativeConfigured: false,
        response: this.generateLocalIntelligence(prompt, context),
        executionSteps: [],
        cards: [],
        timestamp: new Date().toISOString(),
        fallbackNote: 'Backend en espera o sesión no iniciada. Ejecutando resumen local de respaldo.'
      };
    }
  },

  generateLocalIntelligence(prompt, { products = [], alerts = [] }) {
    const outOfStock = products.filter(p => Number(p.stock) <= 0);
    const lowStock = products.filter(p => Number(p.stock) > 0 && Number(p.stock) <= Number(p.minimumStock));
    const totalValue = products.reduce(
      (acc, p) => acc + Number(p.stock || 0) * Number(p.cost ?? p.purchasePrice ?? 0),
      0
    );
    const activeAlerts = alerts.filter(a => a.status !== 'resolved');

    return `Por ahora no pude conectar con el servidor principal, así que preparé un resumen local con los datos cargados en tu pantalla${prompt ? ` sobre "${prompt.slice(0, 60)}"` : ''}: tienes ${products.length} productos activos valorados en aproximadamente $${totalValue.toLocaleString('en-US', { minimumFractionDigits: 2 })} USD, con ${outOfStock.length} agotados, ${lowStock.length} en stock bajo y ${activeAlerts.length} alertas activas.`;
  }
};

export default aiService;
