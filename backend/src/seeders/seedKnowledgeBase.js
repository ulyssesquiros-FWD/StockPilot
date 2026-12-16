const fs = require('fs');
const path = require('path');
const models = require('../models');
const ragKnowledgeService = require('../services/rag/ragKnowledgeService');
const logger = require('../utils/logger');

const AUTHORIZED_DOCUMENTS = [
  {
    title: 'Procedimientos de Validación e Integridad de Inventario',
    sourceRef: 'docs/qa/INVENTORY_VALIDATION.md',
    category: 'inventory_operations'
  },
  {
    title: 'Arquitectura de Concurrencia, Traslados, Reservas y Recepción de Órdenes',
    sourceRef: 'docs/architecture/INVENTORY_CONCURRENCY_AND_TRANSFERS.md',
    category: 'inventory_operations'
  },
  {
    title: 'Bodega Inteligente: Simulación Realista, Pesaje, Cámaras y Vigilancia',
    sourceRef: 'docs/iot/SMART_WAREHOUSE_SIMULATION.md',
    category: 'smart_warehouse'
  },
  {
    title: 'Historias de Usuario y Criterios de Recepción, Escaneo e Inventario',
    sourceRef: 'docs/requirements/HISTORIAS_DE_USUARIO.md',
    category: 'operations'
  },
  {
    title: 'Control de Acceso Basado en Roles (RBAC) y Permisos',
    sourceRef: 'docs/security/RBAC_AND_PERMISSIONS.md',
    category: 'security'
  },
  {
    title: 'Política de Privacidad y Cumplimiento Ley 8968',
    sourceRef: 'docs/governance/PRIVACY_POLICY.md',
    category: 'governance'
  },
  {
    title: 'Automatizaciones n8n y Flujos WF-01, WF-02 y WF-03',
    sourceRef: 'docs/n8n/WORKFLOWS.md',
    category: 'integrations'
  },
  {
    title: 'Despliegue y Operación en Railway + MySQL 8.4',
    sourceRef: 'docs/deployment/RAILWAY_MYSQL_DEPLOYMENT.md',
    category: 'infrastructure'
  }
];

function resolveRepoDocPath(sourceRef) {
  const candidates = [
    path.resolve(__dirname, '../../../', sourceRef),
    path.resolve(__dirname, '../../..', sourceRef),
    path.resolve(process.cwd(), sourceRef),
    path.resolve(process.cwd(), '..', sourceRef)
  ];
  return candidates.find((p) => fs.existsSync(p)) || null;
}

async function seedKnowledgeBaseForBusiness(businessId, userId = null) {
  const results = [];
  for (const spec of AUTHORIZED_DOCUMENTS) {
    const filePath = resolveRepoDocPath(spec.sourceRef);
    if (!filePath) {
      results.push({ sourceRef: spec.sourceRef, status: 'missing_file' });
      continue;
    }
    const content = fs.readFileSync(filePath, 'utf8');
    const indexed = await ragKnowledgeService.ingestDocument({
      businessId,
      userId,
      title: spec.title,
      sourceRef: spec.sourceRef,
      sourceType: 'markdown',
      category: spec.category,
      content
    });
    results.push({ ...indexed, status: 'indexed' });
  }
  return results;
}

async function runCli() {
  try {
    const business = await models.Business.findOne({
      where: { name: 'StockPilot Demo S.A.' },
      order: [['id', 'ASC']]
    }) || await models.Business.findOne({ order: [['id', 'ASC']] });

    if (!business) {
      throw new Error('No se encontró una empresa activa para indexar documentos RAG.');
    }

    const adminUser = await models.User.findOne({
      where: { email: 'admin@stockpilot.com' }
    });

    const summary = await seedKnowledgeBaseForBusiness(business.id, adminUser ? adminUser.id : null);
    const docsCount = await models.KnowledgeDocument.count({ where: { business_id: business.id } });
    const chunksCount = await models.KnowledgeChunk.count({ where: { business_id: business.id } });

    console.log(JSON.stringify({
      ok: true,
      businessId: business.id,
      businessName: business.name,
      embeddingModel: ragKnowledgeService.EMBEDDING_MODEL,
      totalDocuments: docsCount,
      totalChunks: chunksCount,
      documents: summary
    }, null, 2));
  } catch (err) {
    logger.error('Error seeding RAG knowledge base', { error: err.message });
    console.error(err);
    process.exitCode = 1;
  } finally {
    await models.sequelize.close();
  }
}

if (require.main === module) {
  runCli();
}

module.exports = {
  AUTHORIZED_DOCUMENTS,
  seedKnowledgeBaseForBusiness
};
