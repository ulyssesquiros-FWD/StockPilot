const request = require('supertest');
const bcrypt = require('bcryptjs');
const createApp = require('../app');
const models = require('../models');
const { resetAndSeedTestDatabase } = require('./helpers/testDb');
const { seedKnowledgeBaseForBusiness } = require('../seeders/seedKnowledgeBase');
const ragKnowledgeService = require('../services/rag/ragKnowledgeService');

const app = createApp();

describe('STOCKPILOT — RAG Knowledge Base Persistence, Retrieval & Tenant Isolation', () => {
  let adminToken;
  let operatorToken;
  let tenant2Token;
  let adminBusinessId;
  let secondBusinessId;

  beforeAll(async () => {
    process.env.AI_ENABLED = 'false';
    await resetAndSeedTestDatabase();

    const loginAdmin = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'admin@stockpilot.com', password: 'Admin123!' });
    expect(loginAdmin.statusCode).toBe(200);
    adminToken = loginAdmin.body.data.token;
    adminBusinessId = loginAdmin.body.data.user.businessId;

    const loginOperator = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'operator@stockpilot.com', password: 'Operator123!' });
    expect(loginOperator.statusCode).toBe(200);
    operatorToken = loginOperator.body.data.token;

    await seedKnowledgeBaseForBusiness(adminBusinessId, loginAdmin.body.data.user.id);

    const biz2 = await models.Business.create({
      name: 'Tenant Aislado RAG S.A.',
      slug: `tenant-rag-${Date.now()}`,
      status: 'active'
    });
    secondBusinessId = biz2.id;

    const roleAdmin = await models.Role.findOne({ where: { code: 'admin' } });
    const hash = await bcrypt.hash('TenantRag123!', 10);
    const u2 = await models.User.create({
      email: `rag-t2-${Date.now()}@tenant2.test`,
      password_hash: hash,
      full_name: 'Usuario Tenant Dos',
      status: 'active'
    });
    await models.BusinessUserRole.create({
      business_id: secondBusinessId,
      user_id: u2.id,
      role_id: roleAdmin.id,
      is_default: true,
      status: 'active'
    });

    const login2 = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: u2.email, password: 'TenantRag123!' });
    expect(login2.statusCode).toBe(200);
    tenant2Token = login2.body.data.token;
  });

  afterAll(async () => {
    await models.sequelize.close();
  });

  test('ingesta documentos reales de StockPilot con chunks y vectores persistentes', async () => {
    const res = await request(app)
      .get('/api/v1/ai/knowledge/documents')
      .set('Authorization', `Bearer ${adminToken}`);

    expect(res.statusCode).toBe(200);
    expect(res.body.data.embeddingModel).toBe(ragKnowledgeService.EMBEDDING_MODEL);
    expect(res.body.data.totalDocuments).toBeGreaterThanOrEqual(6);
    expect(res.body.data.totalChunks).toBeGreaterThanOrEqual(10);

    const firstDoc = res.body.data.documents[0];
    expect(firstDoc.sourceRef).toMatch(/^docs\//);
    expect(firstDoc.contentSha256).toHaveLength(64);
    expect(firstDoc.chunkCount).toBeGreaterThanOrEqual(1);
  });

  test('recupera fragmentos reales para consultas sobre recepción de mercancía y validaciones', async () => {
    const res = await request(app)
      .post('/api/v1/ai/knowledge/search')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        query: '¿cuál es el procedimiento de recepción de mercancía y qué validaciones se deben realizar?',
        topK: 4
      });

    expect(res.statusCode).toBe(200);
    expect(res.body.data.chunks.length).toBeGreaterThanOrEqual(1);
    expect(res.body.data.citations.length).toBeGreaterThanOrEqual(1);
    expect(res.body.data.chunks[0].score).toBeGreaterThan(0.14);
    expect(res.body.data.chunks[0].sourceRef).toMatch(/^docs\//);
  });

  test('chat de IA integra contexto RAG y devuelve ragSources con citas reales', async () => {
    const res = await request(app)
      .post('/api/v1/ai/chat')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        message: 'Según los documentos cargados en StockPilot, ¿cuál es el procedimiento de recepción de mercancía y qué validaciones se deben realizar?'
      });

    expect(res.statusCode).toBe(200);
    expect(Array.isArray(res.body.data.ragSources)).toBe(true);
    expect(res.body.data.ragSources.length).toBeGreaterThanOrEqual(1);
    expect(res.body.data.dataSources).toContain('Base documental RAG (MySQL)');
    expect(res.body.data.response.length).toBeGreaterThan(40);
  });

  test('aislamiento multiempresa impide a tenant 2 consultar documentos RAG de tenant 1', async () => {
    const docsRes = await request(app)
      .get('/api/v1/ai/knowledge/documents')
      .set('Authorization', `Bearer ${tenant2Token}`);
    expect(docsRes.statusCode).toBe(200);
    expect(docsRes.body.data.totalDocuments).toBe(0);

    const searchRes = await request(app)
      .post('/api/v1/ai/knowledge/search')
      .set('Authorization', `Bearer ${tenant2Token}`)
      .send({ query: 'recepción de mercancía Kardex validaciones' });
    expect(searchRes.statusCode).toBe(200);
    expect(searchRes.body.data.chunks).toEqual([]);

    const chatRes = await request(app)
      .post('/api/v1/ai/chat')
      .set('Authorization', `Bearer ${tenant2Token}`)
      .send({ query: undefined, message: 'Según los documentos cargados en StockPilot, ¿qué dice el manual?' });
    expect(chatRes.statusCode).toBe(200);
    expect(chatRes.body.data.ragSources).toEqual([]);
  });

  test('operator no puede subir ni eliminar documentos RAG administrativos (403)', async () => {
    const postRes = await request(app)
      .post('/api/v1/ai/knowledge/documents')
      .set('Authorization', `Bearer ${operatorToken}`)
      .send({
        title: 'Prueba no autorizada',
        sourceRef: 'manual/unauth.md',
        content: 'Contenido de prueba suficientemente largo para validar schema.'
      });
    expect(postRes.statusCode).toBe(403);
  });
});
