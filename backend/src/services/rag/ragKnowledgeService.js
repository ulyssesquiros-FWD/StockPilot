const crypto = require('crypto');
const models = require('../../models');
const AppError = require('../../utils/AppError');

const EMBEDDING_MODEL = 'local-hybrid-vec256-bm25-v1';
const VECTOR_DIM = 256;

const SPANISH_STOPWORDS = new Set([
  'el', 'la', 'los', 'las', 'un', 'una', 'unos', 'unas', 'de', 'del', 'al', 'a', 'en',
  'con', 'por', 'para', 'sin', 'sobre', 'entre', 'hacia', 'desde', 'hasta', 'que', 'cual',
  'cuales', 'como', 'cuando', 'donde', 'quien', 'se', 'su', 'sus', 'mi', 'mis', 'tu', 'tus',
  'es', 'son', 'fue', 'ser', 'estar', 'esta', 'estan', 'este', 'esta', 'estos', 'estas',
  'y', 'o', 'u', 'e', 'ni', 'pero', 'mas', 'si', 'no', 'ya', 'lo', 'le', 'les', 'me',
  'hay', 'debe', 'deben', 'puede', 'pueden', 'tener', 'tiene', 'tienen', 'hacer', 'segun'
]);

function normalizeText(value) {
  return String(value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

function tokenize(value) {
  const clean = normalizeText(value).replace(/[^a-z0-9_]+/g, ' ');
  return clean
    .split(/\s+/)
    .map((t) => t.trim())
    .filter((t) => t.length >= 2 && !SPANISH_STOPWORDS.has(t));
}

function buildFeatureTokens(text) {
  const tokens = tokenize(text);
  const features = [];
  for (let i = 0; i < tokens.length; i++) {
    features.push({ term: tokens[i], weight: 1.0 });
    if (i + 1 < tokens.length) {
      features.push({ term: `${tokens[i]}_${tokens[i + 1]}`, weight: 0.75 });
    }
  }
  return features;
}

function fnv1a32(str, seed = 0x811c9dc5) {
  let hash = seed >>> 0;
  for (let i = 0; i < str.length; i++) {
    hash ^= str.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash >>> 0;
}

/**
 * Generates a deterministic 256-dimensional L2-normalized sparse-projected vector
 * over unigrams and bigrams so semantic/lexical similarity works cleanly in MySQL.
 */
function computeVectorEmbedding(text) {
  const vec = new Array(VECTOR_DIM).fill(0);
  const features = buildFeatureTokens(text);
  if (features.length === 0) {
    return vec;
  }

  for (const { term, weight } of features) {
    const idx = fnv1a32(term, 0x811c9dc5) % VECTOR_DIM;
    const sign = (fnv1a32(term, 0x9e3779b1) & 1) === 0 ? 1 : -1;
    vec[idx] += sign * weight;
  }

  let normSq = 0;
  for (let i = 0; i < VECTOR_DIM; i++) {
    normSq += vec[i] * vec[i];
  }
  const norm = Math.sqrt(normSq);
  if (norm > 0) {
    for (let i = 0; i < VECTOR_DIM; i++) {
      vec[i] = Number((vec[i] / norm).toFixed(6));
    }
  }
  return vec;
}

function cosineSimilarity(vecA, vecB) {
  if (!Array.isArray(vecA) || !Array.isArray(vecB) || vecA.length !== vecB.length) {
    return 0;
  }
  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (let i = 0; i < vecA.length; i++) {
    const a = Number(vecA[i]) || 0;
    const b = Number(vecB[i]) || 0;
    dot += a * b;
    normA += a * a;
    normB += b * b;
  }
  if (normA <= 0 || normB <= 0) return 0;
  return dot / (Math.sqrt(normA) * Math.sqrt(normB));
}

function chunkMarkdownDocument(rawText, { maxChars = 750, overlapChars = 120 } = {}) {
  const clean = String(rawText || '').replace(/\r\n/g, '\n').trim();
  if (!clean) return [];

  const lines = clean.split('\n');
  const sections = [];
  let currentHeading = 'Introducción';
  let buffer = [];

  const flushSection = () => {
    const text = buffer.join('\n').trim();
    if (text) {
      sections.push({ sectionTitle: currentHeading, text });
    }
    buffer = [];
  };

  for (const line of lines) {
    const headingMatch = line.match(/^#{1,4}\s+(.+)$/);
    if (headingMatch) {
      flushSection();
      currentHeading = headingMatch[1].replace(/`/g, '').trim().slice(0, 180);
      buffer.push(line);
    } else {
      buffer.push(line);
    }
  }
  flushSection();

  const chunks = [];
  let chunkIndex = 0;

  for (const sec of sections) {
    const paragraphs = sec.text.split(/\n{2,}/).map((p) => p.trim()).filter(Boolean);
    let current = '';

    const pushChunk = (body) => {
      const trimmed = body.trim();
      if (trimmed.length < 25) return;
      const vector = computeVectorEmbedding(`${sec.sectionTitle}\n${trimmed}`);
      const keywords = Array.from(new Set(tokenize(`${sec.sectionTitle} ${trimmed}`))).slice(0, 60).join(' ');
      chunks.push({
        chunkIndex: chunkIndex++,
        sectionTitle: sec.sectionTitle,
        content: trimmed,
        tokenEstimate: Math.max(1, Math.ceil(trimmed.length / 4)),
        embeddingModel: EMBEDDING_MODEL,
        embeddingVector: vector,
        embeddingNorm: 1.0,
        keywordsText: keywords
      });
    };

    for (const para of paragraphs) {
      if ((current.length + para.length + 2) <= maxChars) {
        current = current ? `${current}\n\n${para}` : para;
      } else {
        if (current) {
          pushChunk(current);
          const tail = current.slice(-overlapChars).trim();
          current = tail ? `${tail}\n${para}` : para;
        } else {
          current = para;
        }

        while (current.length > maxChars * 1.35) {
          pushChunk(current.slice(0, maxChars));
          current = current.slice(Math.max(1, maxChars - overlapChars)).trim();
        }
      }
    }
    if (current) {
      pushChunk(current);
    }
  }

  return chunks;
}

async function ingestDocument({
  businessId,
  userId = null,
  title,
  sourceRef,
  sourceType = 'markdown',
  category = 'operations',
  content
}) {
  const cleanContent = String(content || '').trim();
  if (!businessId || !title || !sourceRef || cleanContent.length < 20) {
    throw AppError.unprocessable('Documento inválido o vacío para indexación RAG.');
  }

  const contentSha256 = crypto.createHash('sha256').update(cleanContent, 'utf8').digest('hex');

  return await models.sequelize.transaction(async (transaction) => {
    const existing = await models.KnowledgeDocument.findOne({
      where: { business_id: businessId, source_ref: String(sourceRef).slice(0, 255) },
      transaction
    });

    if (existing && existing.content_sha256 === contentSha256 && existing.status === 'indexed' && existing.chunk_count > 0) {
      return {
        id: existing.id,
        title: existing.title,
        sourceRef: existing.source_ref,
        chunkCount: existing.chunk_count,
        embeddingModel: existing.embedding_model,
        contentSha256: existing.content_sha256,
        skippedUnchanged: true
      };
    }

    const chunks = chunkMarkdownDocument(cleanContent);
    if (chunks.length === 0) {
      throw AppError.unprocessable('No se pudieron extraer fragmentos indexables del documento.');
    }

    let docRecord = existing;
    if (docRecord) {
      await docRecord.update({
        title: String(title).slice(0, 200),
        source_type: String(sourceType).slice(0, 40),
        category: String(category).slice(0, 60),
        content_sha256: contentSha256,
        chunk_count: chunks.length,
        embedding_model: EMBEDDING_MODEL,
        status: 'indexed',
        ingested_by: userId,
        ingested_at: new Date()
      }, { transaction });

      await models.KnowledgeChunk.destroy({
        where: { business_id: businessId, document_id: docRecord.id },
        transaction
      });
    } else {
      docRecord = await models.KnowledgeDocument.create({
        business_id: businessId,
        title: String(title).slice(0, 200),
        source_type: String(sourceType).slice(0, 40),
        source_ref: String(sourceRef).slice(0, 255),
        category: String(category).slice(0, 60),
        content_sha256: contentSha256,
        chunk_count: chunks.length,
        embedding_model: EMBEDDING_MODEL,
        status: 'indexed',
        ingested_by: userId,
        ingested_at: new Date()
      }, { transaction });
    }

    await models.KnowledgeChunk.bulkCreate(
      chunks.map((c) => ({
        business_id: businessId,
        document_id: docRecord.id,
        chunk_index: c.chunkIndex,
        section_title: c.sectionTitle,
        content: c.content,
        token_estimate: c.tokenEstimate,
        embedding_model: c.embeddingModel,
        embedding_json: JSON.stringify(c.embeddingVector),
        embedding_norm: c.embeddingNorm,
        keywords_text: c.keywordsText
      })),
      { transaction }
    );

    return {
      id: docRecord.id,
      title: docRecord.title,
      sourceRef: docRecord.source_ref,
      chunkCount: chunks.length,
      embeddingModel: EMBEDDING_MODEL,
      contentSha256,
      skippedUnchanged: false
    };
  });
}

function computeBm25LikeScore(queryTokens, docKeywordsSet, rawContentNormalized) {
  if (queryTokens.length === 0) return 0;
  let hits = 0;
  for (const qt of queryTokens) {
    if (docKeywordsSet.has(qt) || rawContentNormalized.includes(qt)) {
      hits += 1;
    }
  }
  return hits / queryTokens.length;
}

async function retrieveRelevantChunks({ businessId, query, topK = 4, minScore = 0.14 }) {
  const cleanQuery = String(query || '').trim();
  const docs = await models.KnowledgeDocument.findAll({
    where: { business_id: businessId, status: 'indexed' },
    order: [['id', 'ASC']]
  });

  if (docs.length === 0 || cleanQuery.length < 2) {
    return {
      chunks: [],
      citations: [],
      totalDocuments: docs.length,
      totalChunks: 0,
      embeddingModel: EMBEDDING_MODEL
    };
  }

  const docMap = new Map(docs.map((d) => [d.id, d]));
  const allChunks = await models.KnowledgeChunk.findAll({
    where: { business_id: businessId },
    order: [['document_id', 'ASC'], ['chunk_index', 'ASC']]
  });

  const queryVec = computeVectorEmbedding(cleanQuery);
  const queryTokens = Array.from(new Set(tokenize(cleanQuery)));

  const scored = [];
  for (const chunk of allChunks) {
    const parentDoc = docMap.get(chunk.document_id);
    if (!parentDoc) continue;

    let chunkVec = [];
    try {
      chunkVec = JSON.parse(chunk.embedding_json);
    } catch {
      chunkVec = [];
    }

    const vecScore = Math.max(0, cosineSimilarity(queryVec, chunkVec));
    const keywordsSet = new Set(String(chunk.keywords_text || '').split(/\s+/).filter(Boolean));
    const normContent = normalizeText(chunk.content);
    const lexicalScore = computeBm25LikeScore(queryTokens, keywordsSet, normContent);
    const headingNorm = normalizeText(`${parentDoc.title} ${chunk.section_title || ''}`);
    const headingBoost = queryTokens.some((qt) => headingNorm.includes(qt)) ? 0.08 : 0;

    const finalScore = Number((0.55 * vecScore + 0.45 * lexicalScore + headingBoost).toFixed(4));
    if (finalScore >= minScore && (vecScore > 0 || lexicalScore > 0)) {
      scored.push({
        chunkId: chunk.id,
        documentId: parentDoc.id,
        title: parentDoc.title,
        sourceRef: parentDoc.source_ref,
        category: parentDoc.category,
        chunkIndex: chunk.chunk_index,
        sectionTitle: chunk.section_title,
        content: chunk.content,
        excerpt: chunk.content.replace(/\s+/g, ' ').slice(0, 320),
        vectorScore: Number(vecScore.toFixed(4)),
        lexicalScore: Number(lexicalScore.toFixed(4)),
        score: finalScore,
        embeddingModel: chunk.embedding_model
      });
    }
  }

  scored.sort((a, b) => b.score - a.score);
  const selected = scored.slice(0, Math.max(1, Math.min(8, Number(topK) || 4)));

  const citationsMap = new Map();
  for (const item of selected) {
    if (!citationsMap.has(item.documentId)) {
      citationsMap.set(item.documentId, {
        documentId: item.documentId,
        title: item.title,
        sourceRef: item.sourceRef,
        sectionTitle: item.sectionTitle,
        score: item.score,
        excerpt: item.excerpt
      });
    }
  }

  return {
    chunks: selected,
    citations: Array.from(citationsMap.values()),
    totalDocuments: docs.length,
    totalChunks: allChunks.length,
    embeddingModel: EMBEDDING_MODEL
  };
}

async function listDocuments(businessId) {
  const docs = await models.KnowledgeDocument.findAll({
    where: { business_id: businessId },
    order: [['id', 'ASC']]
  });
  return docs.map((d) => ({
    id: d.id,
    businessId: d.business_id,
    title: d.title,
    sourceType: d.source_type,
    sourceRef: d.source_ref,
    category: d.category,
    contentSha256: d.content_sha256,
    chunkCount: d.chunk_count,
    embeddingModel: d.embedding_model,
    status: d.status,
    ingestedAt: d.ingested_at
  }));
}

async function deleteDocument(businessId, documentId) {
  const doc = await models.KnowledgeDocument.findOne({
    where: { id: Number(documentId), business_id: businessId }
  });
  if (!doc) {
    throw AppError.notFound('Documento de conocimiento no encontrado en esta empresa.');
  }
  await models.KnowledgeChunk.destroy({
    where: { business_id: businessId, document_id: doc.id }
  });
  await doc.destroy();
  return { deleted: true, id: doc.id };
}

module.exports = {
  EMBEDDING_MODEL,
  VECTOR_DIM,
  computeVectorEmbedding,
  cosineSimilarity,
  chunkMarkdownDocument,
  ingestDocument,
  retrieveRelevantChunks,
  listDocuments,
  deleteDocument
};
