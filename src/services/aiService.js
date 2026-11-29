import apiClient from './api';

/**
 * StockPilot AI Service
 * Executes the 8 auditable backend AI agents (`AG-01`..`AG-08`) over `/api/v1/agents`.
 * Retains deterministic offline fallback for `AG-01` only when the backend API is unreachable.
 */
export const aiService = {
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
      const lines = [output.summary || 'Análisis completado.'];
      if (Array.isArray(output.recommendations) && output.recommendations.length > 0) {
        lines.push('', 'Recomendaciones:');
        output.recommendations.forEach((rec) => {
          lines.push(`• ${rec}`);
        });
      }
      return {
        source: result?.source || 'deterministic_sql_fallback',
        response: lines.join('\n'),
        structuredOutput: output,
        runId: result?.runId,
        timestamp: result?.timestamp || new Date().toISOString()
      };
    } catch {
      return {
        source: 'local_engine',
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
