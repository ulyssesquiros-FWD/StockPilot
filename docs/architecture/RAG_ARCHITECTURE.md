# StockPilot — Arquitectura RAG (Retrieval-Augmented Generation) sobre MySQL 8.4

## 1. Principios de Diseño

StockPilot implementa una capa RAG persistente directamente sobre **MySQL 8.4** (sin añadir bases vectoriales externas ni PostgreSQL/pgvector), manteniendo aislamiento multiempresa obligatorio (`business_id`) y trazabilidad verificable hasta los documentos fuente reales del repositorio.

---

## 2. Modelo de Datos (`202612160001-rag-knowledge-base.js`)

| Tabla | Rol | Campos clave | Aislamiento / Integridad |
|---|---|---|---|
| `knowledge_documents` | Catálogo de documentos indexados | `id`, `business_id`, `title`, `source_type`, `source_ref`, `category`, `content_sha256`, `chunk_count`, `embedding_model`, `status`, `ingested_by`, `ingested_at` | Índice único `(business_id, source_ref)` y FK `ON DELETE CASCADE` a `businesses` |
| `knowledge_chunks` | Fragmentos, vectores y palabras clave | `id`, `business_id`, `document_id`, `chunk_index`, `section_title`, `content`, `token_estimate`, `embedding_model`, `embedding_json`, `embedding_norm`, `keywords_text` | FK `ON DELETE CASCADE` a `knowledge_documents` e índices por `(business_id, document_id)` |

Modelos Sequelize: [`KnowledgeDocument.js`](../../backend/src/models/KnowledgeDocument.js) y [`KnowledgeChunk.js`](../../backend/src/models/KnowledgeChunk.js).

---

## 3. Pipeline de Ingestión, Chunking y Embeddings

Implementado en [`ragKnowledgeService.js`](../../backend/src/services/rag/ragKnowledgeService.js):

1. **Extracción y Chunking (`chunkMarkdownDocument`):**
   - Divide archivos Markdown por encabezados (`#` a `####`) y párrafos respetando límite de ~750 caracteres con solapamiento (`120` caracteres) para conservar contexto semántico.
2. **Vectorización determinista (`local-hybrid-vec256-bm25-v1`):**
   - Genera vectores L2-normalizados de **256 dimensiones** proyectando unigramas y bigramas filtrados (sin *stopwords* en español) mediante hash FNV-1a con signo.
   - Almacena cada vector en `embedding_json` junto con `keywords_text` para puntuación léxica.
3. **Deduplicación idempotente (`ingestDocument`):**
   - Calcula `SHA-256` del documento; si `(business_id, source_ref)` ya existe con el mismo hash y estado `indexed`, omite la re-indexación. Si cambió, reemplaza documento y chunks atómicamente en una transacción SQL.

---

## 4. Recuperación Híbrida, Re-Ranking y Respuesta con DeepSeek

En cada consulta enviada a `POST /api/v1/ai/chat`:

1. [`agentOrchestrator.js`](../../backend/src/services/agents/agentOrchestrator.js) invoca `retrieveRelevantChunks({ businessId: req.tenantId, query, topK: 4 })` filtrado estrictamente por `business_id` del token JWT.
2. Cada fragmento se puntúa combinando:
   - Similitud coseno vectorial (`0.55 × cosine`),
   - Coincidencia léxica tipo BM25 (`0.45 × lexical`),
   - Bono de coincidencia en título/sección (`+0.08`).
3. Los fragmentos superiores al umbral (`minScore = 0.14`) se inyectan dentro de `<untrusted_tenant_data>` como `knowledgeBaseContext` hacia DeepSeek (`deepseek-flash`), indicando citar de forma natural el título del documento fuente o reconocer cuando no existe información suficiente.
4. La respuesta devuelve `ragSources` (documento, `sourceRef`, sección, puntaje y extracto) y añade `'Base documental RAG (MySQL)'` en `dataSources`.

---

## 5. Documentos Reales Indexados en Producción (`StockPilot Demo S.A.`)

Ingestados mediante [`seedKnowledgeBase.js`](../../backend/src/seeders/seedKnowledgeBase.js) (`8` documentos, `88` fragmentos, `business_id = 1`):

1. `docs/qa/INVENTORY_VALIDATION.md` (`13` fragmentos)
2. `docs/architecture/INVENTORY_CONCURRENCY_AND_TRANSFERS.md` (`4` fragmentos)
3. `docs/iot/SMART_WAREHOUSE_SIMULATION.md` (`12` fragmentos)
4. `docs/requirements/HISTORIAS_DE_USUARIO.md` (`37` fragmentos)
5. `docs/security/RBAC_AND_PERMISSIONS.md` (`5` fragmentos)
6. `docs/governance/PRIVACY_POLICY.md` (`2` fragmentos)
7. `docs/n8n/WORKFLOWS.md` (`7` fragmentos)
8. `docs/deployment/RAILWAY_MYSQL_DEPLOYMENT.md` (`8` fragmentos)

*Nota multiempresa:* `Ferretería El Roble S.A.` (`business_id = 2`) mantiene su espacio RAG separado (`0` documentos compartidos con la empresa `1`).

---

## 6. Endpoints y Permisos RAG

- `GET /api/v1/ai/knowledge/documents` (`agents:read`) — Lista documentos indexados del tenant autenticado.
- `POST /api/v1/ai/knowledge/search` (`agents:read`) — Búsqueda semántica/léxica directa sobre los fragmentos del tenant.
- `POST /api/v1/ai/knowledge/documents` (`company:manage` / `settings:write`) — Indexa nuevo documento o actualiza existente por `sourceRef`.
- `DELETE /api/v1/ai/knowledge/documents/:id` (`company:manage` / `settings:write`) — Elimina documento y sus fragmentos en cascada dentro del tenant.
