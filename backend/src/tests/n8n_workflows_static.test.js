const fs = require('fs');
const path = require('path');

const REPO_ROOT = path.resolve(__dirname, '../../..');
const N8N_DIR = path.join(REPO_ROOT, 'n8n');
const ENV_EXAMPLE_PATH = path.join(REPO_ROOT, 'backend', '.env.example');
const N8N_README_PATH = path.join(N8N_DIR, 'README.md');

const WORKFLOW_FILES = [
  'WF-01-alerta-stock-critico.json',
  'WF-02-resumen-tipo-cambio-bccr.json',
  'WF-03-solicitud-eliminacion-cuenta.json'
];

function extractEnvExampleKeys(content) {
  const keys = new Set();
  for (const line of content.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const match = trimmed.match(/^([A-Z0-9_]+)=/);
    if (match) keys.add(match[1]);
  }
  return keys;
}

function extractDocumentedEnvKeys(markdown) {
  const keys = new Set();
  const regex = /`(?:\$env\.)?([A-Z][A-Z0-9_]{2,})`/g;
  let match;
  while ((match = regex.exec(markdown)) !== null) {
    keys.add(match[1]);
  }
  return keys;
}

describe('Validación estática de workflows n8n (WF-01, WF-02, WF-03)', () => {
  const envExampleKeys = extractEnvExampleKeys(fs.readFileSync(ENV_EXAMPLE_PATH, 'utf8'));
  const documentedN8nKeys = extractDocumentedEnvKeys(fs.readFileSync(N8N_README_PATH, 'utf8'));
  const allowedEnvKeys = new Set([...envExampleKeys, ...documentedN8nKeys]);

  test.each(WORKFLOW_FILES)(
    '%s tiene JSON válido, nodos conectados sin huérfanos, referencias válidas y $env.* documentados',
    (fileName) => {
      const raw = fs.readFileSync(path.join(N8N_DIR, fileName), 'utf8');
      const wf = JSON.parse(raw);

      // 1. Estructura mínima de workflow n8n
      expect(typeof wf.name).toBe('string');
      expect(wf.name.length).toBeGreaterThan(5);
      expect(Array.isArray(wf.nodes)).toBe(true);
      expect(wf.nodes.length).toBeGreaterThanOrEqual(5);
      expect(wf.connections).toBeDefined();
      expect(typeof wf.connections).toBe('object');
      expect(wf.settings?.executionOrder).toBe('v1');
      expect(wf.active).toBe(false);

      // 2. Nodos con id y name únicos, tipo y posición válidos
      const nodeNames = new Set();
      const nodeIds = new Set();
      for (const node of wf.nodes) {
        expect(typeof node.id).toBe('string');
        expect(node.id.length).toBeGreaterThan(0);
        expect(nodeIds.has(node.id)).toBe(false);
        nodeIds.add(node.id);

        expect(typeof node.name).toBe('string');
        expect(node.name.length).toBeGreaterThan(0);
        expect(nodeNames.has(node.name)).toBe(false);
        nodeNames.add(node.name);

        expect(typeof node.type).toBe('string');
        expect(node.type.startsWith('n8n-nodes-base.')).toBe(true);
        expect(Array.isArray(node.position)).toBe(true);
        expect(node.position).toHaveLength(2);
      }

      // 3. Todas las conexiones apuntan a nodos existentes y ningún nodo queda aislado
      const connectedNodes = new Set();
      for (const [sourceName, outputs] of Object.entries(wf.connections)) {
        expect(nodeNames.has(sourceName)).toBe(true);
        connectedNodes.add(sourceName);
        for (const branches of Object.values(outputs || {})) {
          for (const branch of branches || []) {
            for (const edge of branch || []) {
              expect(nodeNames.has(edge.node)).toBe(true);
              connectedNodes.add(edge.node);
            }
          }
        }
      }
      for (const name of nodeNames) {
        expect(connectedNodes.has(name)).toBe(true);
      }

      // 4. Todas las referencias $node['Nombre'] apuntan a un nodo existente
      const nodeRefRegex = /\$node\['([^']+)'\]/g;
      let nodeRefMatch;
      while ((nodeRefMatch = nodeRefRegex.exec(raw)) !== null) {
        expect(nodeNames.has(nodeRefMatch[1])).toBe(true);
      }

      // 5. Todas las referencias $env.VAR existen en backend/.env.example o n8n/README.md
      const envRefRegex = /\$env\.([A-Z][A-Z0-9_]+)/g;
      const foundEnvVars = new Set();
      let envMatch;
      while ((envMatch = envRefRegex.exec(raw)) !== null) {
        foundEnvVars.add(envMatch[1]);
      }
      expect(foundEnvVars.size).toBeGreaterThanOrEqual(4);
      for (const envVar of foundEnvVars) {
        expect(allowedEnvKeys.has(envVar)).toBe(true);
      }

      // 6. Sin secretos, JWTs ni credenciales quemadas en el JSON
      expect(raw).not.toMatch(/eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}/);
      expect(raw).not.toMatch(/Bearer\s+[A-Za-z0-9._-]{12,}/i);
      expect(raw).not.toMatch(/sk-[A-Za-z0-9_-]{12,}/);
      expect(raw).toContain('x-stockpilot-service-key');
      expect(raw).toContain('x-n8n-secret');
      expect(raw).toContain('/api/v1/integrations/n8n-log');
    }
  );
});
