import apiClient from './api';

/**
 * StockPilot AI Service
 * Executes the 8 auditable backend AI agents (`AG-01`..`AG-08`) over `/api/v1/agents`.
 * Retains deterministic offline fallback for `AG-01` only when the backend API is unreachable.
 */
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
    return await apiClient.post(`/agents/${encodeURIComponent(code)}/run`, {
      prompt: prompt?.trim() || undefined
    });
  },

  async askAssistant(prompt, context = {}) {
    try {
      const result = await this.runAgent('AG-01', prompt);
      const output = result?.output || {};
      const responseText = result?.response || output.summary || 'Análisis completado.';
      return {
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
        response: responseText,
        structuredOutput: output,
        runId: result?.runId,
        timestamp: result?.createdAt || result?.timestamp || new Date().toISOString()
      };
    } catch {
      return {
        origin: 'demo',
        source: 'local_engine',
        aiEnabled: false,
        generativeConfigured: false,
        response: this.generateLocalIntelligence(prompt, context),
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

    return [
      `Resumen operativo StockPilot (${prompt ? `"${prompt.slice(0, 60)}"` : 'Estado general'}):`,
      `• Catálogo activo: ${products.length} productos.`,
      `• Valor patrimonial estimado: $${totalValue.toLocaleString('en-US', { minimumFractionDigits: 2 })} USD.`,
      `• Productos agotados: ${outOfStock.length}.`,
      `• Productos con stock bajo: ${lowStock.length}.`,
      `• Alertas activas: ${activeAlerts.length}.`
    ].join('\n');
  }
};

export default aiService;
