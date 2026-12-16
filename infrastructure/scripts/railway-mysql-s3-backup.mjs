#!/usr/bin/env node
import crypto from 'node:crypto';
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
import zlib from 'node:zlib';

const MAGIC_HEADER = Buffer.from('SPBKP1\0\0', 'utf8'); // 8 bytes magic + version
const IV_LEN = 12;
const TAG_LEN = 16;

function sha256Hex(buf) {
  return crypto.createHash('sha256').update(buf).digest('hex');
}

function hmacSha256(key, data) {
  return crypto.createHmac('sha256', key).update(data).digest();
}

function deriveAesKey(rawSecret) {
  const clean = String(rawSecret || '').trim();
  if (!clean || clean.length < 16) {
    throw new Error('BACKUP_ENCRYPTION_KEY debe tener al menos 16 caracteres.');
  }
  return crypto.createHash('sha256').update(clean, 'utf8').digest();
}

function encryptAesGcm(plainBuf, keyBuf) {
  const iv = crypto.randomBytes(IV_LEN);
  const cipher = crypto.createCipheriv('aes-256-gcm', keyBuf, iv);
  const encrypted = Buffer.concat([cipher.update(plainBuf), cipher.final()]);
  const tag = cipher.getAuthTag();
  return Buffer.concat([MAGIC_HEADER, iv, tag, encrypted]);
}

function decryptAesGcm(payloadBuf, keyBuf) {
  const minLen = MAGIC_HEADER.length + IV_LEN + TAG_LEN + 1;
  if (!Buffer.isBuffer(payloadBuf) || payloadBuf.length < minLen) {
    throw new Error('Payload de respaldo cifrado inválido o truncado.');
  }
  const magic = payloadBuf.subarray(0, MAGIC_HEADER.length);
  if (!magic.equals(MAGIC_HEADER)) {
    throw new Error('Cabecera mágica de respaldo inválida.');
  }
  const ivStart = MAGIC_HEADER.length;
  const tagStart = ivStart + IV_LEN;
  const dataStart = tagStart + TAG_LEN;
  const iv = payloadBuf.subarray(ivStart, tagStart);
  const tag = payloadBuf.subarray(tagStart, dataStart);
  const ciphertext = payloadBuf.subarray(dataStart);

  const decipher = crypto.createDecipheriv('aes-256-gcm', keyBuf, iv);
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(ciphertext), decipher.final()]);
}

function encodeS3Path(key) {
  return String(key)
    .split('/')
    .map((seg) => encodeURIComponent(seg))
    .join('/');
}

function encodeQuery(params) {
  return Object.entries(params)
    .filter(([, v]) => v !== undefined && v !== null && v !== '')
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(String(v))}`)
    .join('&');
}

async function s3Request({
  method,
  endpoint,
  region,
  bucket,
  accessKeyId,
  secretAccessKey,
  objectKey = '',
  query = {},
  body = Buffer.alloc(0),
  contentType = null
}) {
  const ep = new URL(endpoint);
  const cleanKey = String(objectKey || '').replace(/^\/+/, '');
  const basePath = ep.pathname.replace(/\/+$/, '');
  const canonicalUri = `${basePath}/${encodeURIComponent(bucket)}${cleanKey ? `/${encodeS3Path(cleanKey)}` : ''}`;
  const canonicalQuery = encodeQuery(query);
  const url = `${ep.origin}${canonicalUri}${canonicalQuery ? `?${canonicalQuery}` : ''}`;

  const now = new Date();
  const amzDate = now.toISOString().replace(/[:-]|\.\d{3}/g, '');
  const dateStamp = amzDate.slice(0, 8);
  const bodyBuf = Buffer.isBuffer(body) ? body : Buffer.from(body || '', 'utf8');
  const payloadHash = sha256Hex(bodyBuf);

  const headersToSign = {
    host: ep.host,
    'x-amz-content-sha256': payloadHash,
    'x-amz-date': amzDate
  };
  if (contentType) {
    headersToSign['content-type'] = contentType;
  }

  const sortedKeys = Object.keys(headersToSign).sort();
  const canonicalHeaders = sortedKeys.map((k) => `${k}:${headersToSign[k]}\n`).join('');
  const signedHeaders = sortedKeys.join(';');

  const canonicalRequest = [
    method,
    canonicalUri,
    canonicalQuery,
    canonicalHeaders,
    signedHeaders,
    payloadHash
  ].join('\n');

  const scope = `${dateStamp}/${region}/s3/aws4_request`;
  const stringToSign = [
    'AWS4-HMAC-SHA256',
    amzDate,
    scope,
    sha256Hex(Buffer.from(canonicalRequest, 'utf8'))
  ].join('\n');

  const kDate = hmacSha256(`AWS4${secretAccessKey}`, dateStamp);
  const kRegion = hmacSha256(kDate, region);
  const kService = hmacSha256(kRegion, 's3');
  const kSigning = hmacSha256(kService, 'aws4_request');
  const signature = crypto.createHmac('sha256', kSigning).update(stringToSign).digest('hex');

  const authorization = `AWS4-HMAC-SHA256 Credential=${accessKeyId}/${scope}, SignedHeaders=${signedHeaders}, Signature=${signature}`;

  const res = await fetch(url, {
    method,
    headers: {
      ...headersToSign,
      Authorization: authorization
    },
    body: method === 'GET' || method === 'HEAD' || method === 'DELETE' ? undefined : bodyBuf
  });

  const arrBuf = Buffer.from(await res.arrayBuffer());
  if (!res.ok) {
    throw new Error(`S3 ${method} ${objectKey || bucket} failed (${res.status}): ${arrBuf.toString('utf8').slice(0, 500)}`);
  }
  return { status: res.status, headers: res.headers, body: arrBuf };
}

function parseListObjectsXml(xmlText) {
  const items = [];
  const blockRegex = /<Contents>([\s\S]*?)<\/Contents>/g;
  for (const match of xmlText.matchAll(blockRegex)) {
    const block = match[1];
    const key = (block.match(/<Key>([^<]+)<\/Key>/) || [])[1];
    const lastMod = (block.match(/<LastModified>([^<]+)<\/LastModified>/) || [])[1];
    const size = Number((block.match(/<Size>([^<]+)<\/Size>/) || [])[1] || 0);
    if (key) {
      items.push({ key, lastModified: lastMod ? new Date(lastMod) : null, size });
    }
  }
  return items;
}

function getS3Config() {
  const endpoint = process.env.S3_ENDPOINT || process.env.RAILWAY_BUCKET_ENDPOINT || 'https://storage.railway.app';
  const region = process.env.S3_REGION || process.env.AWS_REGION || 'auto';
  const bucket = process.env.S3_BUCKET || process.env.RAILWAY_BUCKET_NAME;
  const accessKeyId = process.env.S3_ACCESS_KEY_ID || process.env.AWS_ACCESS_KEY_ID;
  const secretAccessKey = process.env.S3_SECRET_ACCESS_KEY || process.env.AWS_SECRET_ACCESS_KEY;

  if (!bucket || !accessKeyId || !secretAccessKey) {
    throw new Error('Faltan credenciales S3/Bucket (S3_BUCKET, S3_ACCESS_KEY_ID, S3_SECRET_ACCESS_KEY).');
  }
  return { endpoint, region, bucket, accessKeyId, secretAccessKey };
}

function getMysqlArgs() {
  const host = process.env.MYSQL_HOST || process.env.MYSQLHOST || process.env.DB_HOST;
  const port = String(process.env.MYSQL_PORT || process.env.MYSQLPORT || process.env.DB_PORT || '3306');
  const database = process.env.MYSQL_DATABASE || process.env.MYSQLDATABASE || process.env.DB_NAME || 'stockpilot_db';
  const user = process.env.MYSQL_USER || process.env.MYSQLUSER || process.env.DB_USER;
  const password = process.env.MYSQL_PASSWORD || process.env.MYSQLPASSWORD || process.env.DB_PASSWORD;
  if (!host || !user || !password) {
    throw new Error('Faltan variables MySQL (MYSQL_HOST, MYSQL_USER, MYSQL_PASSWORD).');
  }
  return { host, port, database, user, password };
}

async function notifyFailure(err) {
  const webhookUrl = process.env.BACKUP_ALERT_WEBHOOK_URL;
  if (!webhookUrl) return;
  try {
    await fetch(webhookUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        event: 'mysql_backup_failed',
        database: process.env.MYSQL_DATABASE || 'stockpilot_db',
        error: err.message,
        timestamp: new Date().toISOString()
      })
    });
  } catch {
    // No re-throw alert errors
  }
}

async function runBackup() {
  const s3 = getS3Config();
  const mysql = getMysqlArgs();
  const encKey = deriveAesKey(process.env.BACKUP_ENCRYPTION_KEY);
  const retentionDays = Math.max(1, Number(process.env.BACKUP_RETENTION_DAYS || 7));
  const prefix = String(process.env.BACKUP_PREFIX || 'backups/mysql').replace(/^\/+|\/+$/g, '');

  const versionOut = execFileSync('mysqldump', ['--version'], { encoding: 'utf8' });
  const isMariaDbDump = /MariaDB|mariadb/i.test(versionOut);
  const dumpArgs = [
    '--no-tablespaces',
    `--host=${mysql.host}`,
    `--port=${mysql.port}`,
    `--user=${mysql.user}`,
    '--single-transaction',
    '--routines',
    '--triggers',
    ...(isMariaDbDump ? ['--skip-ssl-verify-server-cert'] : ['--set-gtid-purged=OFF']),
    mysql.database
  ];

  const dumpSql = execFileSync('mysqldump', dumpArgs, {
    env: { ...process.env, MYSQL_PWD: mysql.password },
    maxBuffer: 128 * 1024 * 1024
  });

  const gzipped = zlib.gzipSync(dumpSql, { level: 9 });
  const gzipSha256 = sha256Hex(gzipped);
  const encryptedPayload = encryptAesGcm(gzipped, encKey);
  const encryptedSha256 = sha256Hex(encryptedPayload);

  const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\..+/, '').replace('T', '_');
  const baseName = `${mysql.database}_${stamp}`;
  const dataKey = `${prefix}/${baseName}.sql.gz.enc`;
  const metaKey = `${prefix}/${baseName}.meta.json`;

  const metadata = {
    service: 'stockpilot-mysql-backup',
    database: mysql.database,
    createdAt: new Date().toISOString(),
    compression: 'gzip-9',
    encryption: 'aes-256-gcm',
    sqlBytes: dumpSql.length,
    gzipBytes: gzipped.length,
    encryptedBytes: encryptedPayload.length,
    gzipSha256,
    encryptedSha256,
    retentionDays,
    dataKey
  };

  await s3Request({
    method: 'PUT',
    ...s3,
    objectKey: dataKey,
    body: encryptedPayload,
    contentType: 'application/octet-stream'
  });

  await s3Request({
    method: 'PUT',
    ...s3,
    objectKey: metaKey,
    body: Buffer.from(JSON.stringify(metadata, null, 2), 'utf8'),
    contentType: 'application/json'
  });

  const listRes = await s3Request({
    method: 'GET',
    ...s3,
    query: { 'list-type': '2', prefix: `${prefix}/` }
  });
  const objects = parseListObjectsXml(listRes.body.toString('utf8'));
  const cutoffMs = Date.now() - retentionDays * 24 * 60 * 60 * 1000;
  let prunedCount = 0;

  for (const obj of objects) {
    if (obj.lastModified && obj.lastModified.getTime() < cutoffMs) {
      await s3Request({ method: 'DELETE', ...s3, objectKey: obj.key });
      prunedCount += 1;
    }
  }

  console.log(JSON.stringify({
    ok: true,
    action: 'backup',
    bucket: s3.bucket,
    dataKey,
    metaKey,
    sqlBytes: dumpSql.length,
    gzipBytes: gzipped.length,
    encryptedBytes: encryptedPayload.length,
    gzipSha256,
    encryptedSha256,
    totalObjectsInPrefix: objects.length,
    prunedCount
  }, null, 2));
}

async function runRestoreVerify(targetDbArg = null) {
  const s3 = getS3Config();
  const encKey = deriveAesKey(process.env.BACKUP_ENCRYPTION_KEY);
  const prefix = String(process.env.BACKUP_PREFIX || 'backups/mysql').replace(/^\/+|\/+$/g, '');

  const listRes = await s3Request({
    method: 'GET',
    ...s3,
    query: { 'list-type': '2', prefix: `${prefix}/` }
  });
  const objects = parseListObjectsXml(listRes.body.toString('utf8'))
    .filter((o) => o.key.endsWith('.meta.json'))
    .sort((a, b) => a.key.localeCompare(b.key));

  if (objects.length === 0) {
    throw new Error(`No existen respaldos en s3://${s3.bucket}/${prefix}/`);
  }

  const latestMetaKey = objects[objects.length - 1].key;
  const metaRes = await s3Request({ method: 'GET', ...s3, objectKey: latestMetaKey });
  const meta = JSON.parse(metaRes.body.toString('utf8'));

  const dataRes = await s3Request({ method: 'GET', ...s3, objectKey: meta.dataKey });
  const actualEncSha = sha256Hex(dataRes.body);
  if (actualEncSha !== meta.encryptedSha256) {
    throw new Error(`SHA-256 cifrado no coincide: esperado ${meta.encryptedSha256}, actual ${actualEncSha}`);
  }

  const decryptedGzip = decryptAesGcm(dataRes.body, encKey);
  const actualGzipSha = sha256Hex(decryptedGzip);
  if (actualGzipSha !== meta.gzipSha256) {
    throw new Error(`SHA-256 gzip no coincide: esperado ${meta.gzipSha256}, actual ${actualGzipSha}`);
  }

  const plainSql = zlib.gunzipSync(decryptedGzip);
  const sqlHeader = plainSql.subarray(0, 400).toString('utf8');
  if (!sqlHeader.includes('MySQL dump') && !sqlHeader.includes('CREATE TABLE')) {
    throw new Error('SQL descifrado no contiene cabecera MySQL dump válida.');
  }

  let restoredTableCount = null;
  if (targetDbArg) {
    if (targetDbArg === 'stockpilot_db') {
      throw new Error('Seguridad: --restore-verify rechaza restaurar sobre stockpilot_db de producción.');
    }
    const mysql = getMysqlArgs();
    const adminUser = process.env.MYSQL_ROOT_USER || 'root';
    const adminPass = process.env.MYSQL_ROOT_PASSWORD || mysql.password;
    const clientVer = execFileSync('mysql', ['--version'], { encoding: 'utf8' });
    const isMariaDbClient = /MariaDB|mariadb/i.test(clientVer);
    const baseFlags = [
      `--host=${mysql.host}`,
      `--port=${mysql.port}`,
      `--user=${adminUser}`,
      ...(isMariaDbClient ? ['--skip-ssl-verify-server-cert'] : [])
    ];

    execFileSync(
      'mysql',
      [...baseFlags, '-e', `DROP DATABASE IF EXISTS \`${targetDbArg}\`; CREATE DATABASE \`${targetDbArg}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;`],
      { env: { ...process.env, MYSQL_PWD: adminPass } }
    );

    try {
      execFileSync(
        'mysql',
        [...baseFlags, targetDbArg],
        {
          env: { ...process.env, MYSQL_PWD: adminPass },
          input: plainSql,
          maxBuffer: 128 * 1024 * 1024
        }
      );

      const countOut = execFileSync(
        'mysql',
        [...baseFlags, '-N', '-B', '-e', `SELECT COUNT(*) FROM information_schema.tables WHERE table_schema='${targetDbArg}';`],
        { env: { ...process.env, MYSQL_PWD: adminPass } }
      ).toString('utf8').trim();
      restoredTableCount = Number(countOut);
    } finally {
      execFileSync(
        'mysql',
        [...baseFlags, '-e', `DROP DATABASE IF EXISTS \`${targetDbArg}\`;`],
        { env: { ...process.env, MYSQL_PWD: adminPass } }
      );
    }
  }

  console.log(JSON.stringify({
    ok: true,
    action: 'restore_verify',
    bucket: s3.bucket,
    metaKey: latestMetaKey,
    dataKey: meta.dataKey,
    encryptedSha256Verified: true,
    gzipSha256Verified: true,
    decryptedSqlBytes: plainSql.length,
    isolatedTargetDbTested: targetDbArg || null,
    restoredTableCount,
    isolatedDbDropped: Boolean(targetDbArg)
  }, null, 2));
}

async function main() {
  const args = process.argv.slice(2);
  const isVerify = args.includes('--restore-verify');
  const targetIdx = args.indexOf('--target-db');
  const targetDb = targetIdx >= 0 ? args[targetIdx + 1] : null;

  if (isVerify) {
    await runRestoreVerify(targetDb);
  } else {
    await runBackup();
  }
}

main().catch(async (err) => {
  console.error(JSON.stringify({ ok: false, error: err.message }));
  await notifyFailure(err);
  process.exit(1);
});
