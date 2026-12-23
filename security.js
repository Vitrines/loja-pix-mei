'use strict';

const crypto = require('crypto');

const BASE32_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';

// ============================================================================
// 1. 2FA TOTP (RFC 6238 — Compatível com Google Authenticator / Authy / 1Password)
// ============================================================================

/**
 * Gera um segredo aleatório criptograficamente seguro em Base32 (RFC 4648, sem padding).
 * @param {number} bytes Quantidade de bytes aleatórios (padrão: 20 bytes = 160 bits).
 * @returns {string}
 */
function gerarSegredoBase32(bytes = 20) {
  const tamanho = Math.max(10, Math.min(64, Number(bytes) || 20));
  const buffer = crypto.randomBytes(tamanho);
  let bits = 0;
  let valor = 0;
  let saida = '';

  for (let i = 0; i < buffer.length; i += 1) {
    valor = (valor << 8) | buffer[i];
    bits += 8;
    while (bits >= 5) {
      saida += BASE32_ALPHABET[(valor >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }

  if (bits > 0) {
    saida += BASE32_ALPHABET[(valor << (5 - bits)) & 31];
  }

  return saida;
}

/**
 * Decodifica uma string Base32 (RFC 4648) para Buffer.
 * @param {string} secretBase32
 * @returns {Buffer}
 */
function decodificarBase32(secretBase32) {
  const limpo = String(secretBase32 || '')
    .toUpperCase()
    .replace(/[\s=-]+/g, '');

  if (!limpo) {
    throw new Error('Segredo Base32 vazio ou inválido.');
  }

  let bits = 0;
  let valor = 0;
  const bytes = [];

  for (let i = 0; i < limpo.length; i += 1) {
    const idx = BASE32_ALPHABET.indexOf(limpo[i]);
    if (idx === -1) {
      throw new Error(`Caractere Base32 inválido: ${limpo[i]}`);
    }
    valor = (valor << 5) | idx;
    bits += 5;
    if (bits >= 8) {
      bytes.push((valor >>> (bits - 8)) & 0xff);
      bits -= 8;
    }
  }

  return Buffer.from(bytes);
}

/**
 * Gera código TOTP de 6 dígitos usando HMAC-SHA1 e passo de 30 segundos (RFC 6238).
 * @param {string} secretBase32
 * @param {number} [timestampMs=Date.now()]
 * @returns {string}
 */
function gerarCodigoTotp(secretBase32, timestampMs = Date.now()) {
  const chave = decodificarBase32(secretBase32);
  const passoSegundos = 30;
  const contador = Math.floor(Number(timestampMs) / 1000 / passoSegundos);

  const counterBuf = Buffer.alloc(8);
  counterBuf.writeBigUInt64BE(BigInt(Math.max(0, contador)));

  const hmac = crypto.createHmac('sha1', chave).update(counterBuf).digest();
  const offset = hmac[hmac.length - 1] & 0x0f;
  const binCode =
    ((hmac[offset] & 0x7f) << 24) |
    ((hmac[offset + 1] & 0xff) << 16) |
    ((hmac[offset + 2] & 0xff) << 8) |
    (hmac[offset + 3] & 0xff);

  return String(binCode % 1000000).padStart(6, '0');
}

/**
 * Valida código TOTP com tolerância de janela ±N passos de 30s e comparação em tempo constante.
 * @param {string} secretBase32
 * @param {string} codigo
 * @param {number} [janela=1]
 * @param {number} [timestampMs=Date.now()]
 * @returns {boolean}
 */
function validarCodigoTotp(secretBase32, codigo, janela = 1, timestampMs = Date.now()) {
  if (!secretBase32) return false;
  const codigoLimpo = String(codigo || '').replace(/\s+/g, '');
  if (!/^\d{6}$/.test(codigoLimpo)) return false;

  const passos = Math.max(0, Math.min(3, Number.isFinite(Number(janela)) ? Number(janela) : 1));
  let valido = false;

  try {
    for (let delta = -passos; delta <= passos; delta += 1) {
      const esperado = gerarCodigoTotp(secretBase32, Number(timestampMs) + delta * 30000);
      if (compararSeguro(esperado, codigoLimpo)) {
        valido = true;
      }
    }
  } catch {
    return false;
  }

  return valido;
}

/**
 * Gera URI otpauth://totp/... padrão para leitura via QR Code no Google Authenticator / Authy.
 * @param {{ secret: string, conta?: string, emissor?: string }} params
 * @returns {string}
 */
function gerarUriOtpAuth({
  secret,
  conta = 'admin@cantinhocriativo.com.br',
  emissor = 'Editora Cantinho Criativo',
} = {}) {
  const segredoLimpo = String(secret || '')
    .toUpperCase()
    .replace(/[\s=-]+/g, '');
  const labelEmissor = encodeURIComponent(String(emissor || 'Editora Cantinho Criativo').trim());
  const labelConta = encodeURIComponent(String(conta || 'admin').trim());

  return (
    `otpauth://totp/${labelEmissor}:${labelConta}` +
    `?secret=${encodeURIComponent(segredoLimpo)}` +
    `&issuer=${labelEmissor}` +
    `&algorithm=SHA1&digits=6&period=30`
  );
}

// ============================================================================
// 2. Comparação em Tempo Constante, Hash Scrypt, Senha Forte & Sessão HMAC
// ============================================================================

/**
 * Comparação em tempo constante contra timing attacks.
 * Aplica SHA-256 em ambos os valores para equalizar o tamanho antes do timingSafeEqual.
 * @param {string} a
 * @param {string} b
 * @returns {boolean}
 */
function compararSeguro(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string') return false;
  const hashA = crypto.createHash('sha256').update(a, 'utf8').digest();
  const hashB = crypto.createHash('sha256').update(b, 'utf8').digest();
  return crypto.timingSafeEqual(hashA, hashB);
}

/**
 * Gera hash de senha seguro usando scrypt (com salt aleatório de 16 bytes).
 * @param {string} senha
 * @param {string} [saltHex]
 * @returns {string} formato "scrypt$<saltHex>$<hashHex>"
 */
function hashSenhaScrypt(senha, saltHex = crypto.randomBytes(16).toString('hex')) {
  const derived = crypto.scryptSync(String(senha || ''), saltHex, 64).toString('hex');
  return `scrypt$${saltHex}$${derived}`;
}

/**
 * Verifica senha contra hash scrypt em tempo constante.
 * @param {string} senha
 * @param {string} hashArmazenado
 * @returns {boolean}
 */
function verificarSenhaScrypt(senha, hashArmazenado) {
  if (typeof senha !== 'string' || typeof hashArmazenado !== 'string') return false;
  const partes = hashArmazenado.split('$');
  if (partes.length !== 3 || partes[0] !== 'scrypt') return false;
  const [, saltHex, hashOriginal] = partes;
  if (!saltHex || !hashOriginal) return false;
  const calculado = crypto.scryptSync(senha, saltHex, 64).toString('hex');
  return compararSeguro(calculado, hashOriginal);
}

/**
 * Cria token de sessão admin assinado via HMAC-SHA256 com expiração.
 * @param {string} secretKey
 * @param {number} [ttlMs=14400000] Padrão: 4 horas
 * @returns {string}
 */
function criarSessaoAdmin(secretKey, ttlMs = 4 * 60 * 60 * 1000) {
  if (!secretKey || typeof secretKey !== 'string') {
    throw new Error('Chave secreta obrigatória para assinar sessão.');
  }
  const agora = Date.now();
  const duracao = Math.max(60 * 1000, Number(ttlMs) || 4 * 60 * 60 * 1000);
  const payload = {
    role: 'admin',
    iat: agora,
    exp: agora + duracao,
    nonce: crypto.randomBytes(12).toString('hex'),
  };

  const payloadB64 = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const assinatura = crypto
    .createHmac('sha256', secretKey)
    .update(payloadB64)
    .digest('base64url');

  return `${payloadB64}.${assinatura}`;
}

/**
 * Valida token de sessão admin verificando assinatura HMAC-SHA256 em tempo constante e expiração.
 * @param {string} token
 * @param {string} secretKey
 * @returns {{ role: string, iat: number, exp: number, nonce?: string } | null}
 */
function validarSessaoAdmin(token, secretKey) {
  if (typeof token !== 'string' || typeof secretKey !== 'string' || !secretKey) {
    return null;
  }

  const partes = token.trim().split('.');
  if (partes.length !== 2) return null;

  const [payloadB64, assinaturaRecebida] = partes;
  if (!payloadB64 || !assinaturaRecebida) return null;

  const assinaturaEsperada = crypto
    .createHmac('sha256', secretKey)
    .update(payloadB64)
    .digest('base64url');

  if (!compararSeguro(assinaturaEsperada, assinaturaRecebida)) {
    return null;
  }

  try {
    const json = Buffer.from(payloadB64, 'base64url').toString('utf8');
    const payload = JSON.parse(json);
    if (!payload || payload.role !== 'admin') return null;
    if (typeof payload.exp !== 'number' || Date.now() >= payload.exp) return null;
    return payload;
  } catch {
    return null;
  }
}

/**
 * Gera uma senha forte aleatória para configuração de ADMIN_KEY no Render.
 * @param {number} [tamanho=20]
 * @returns {string}
 */
function gerarSenhaForte(tamanho = 20) {
  const len = Math.max(12, Math.min(64, Number(tamanho) || 20));
  const maiusculas = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
  const minusculas = 'abcdefghijkmnopqrstuvwxyz';
  const digitos = '23456789';
  const simbolos = '!@#$%&*_-+=';
  const todos = maiusculas + minusculas + digitos + simbolos;

  const chars = [
    maiusculas[crypto.randomInt(0, maiusculas.length)],
    minusculas[crypto.randomInt(0, minusculas.length)],
    digitos[crypto.randomInt(0, digitos.length)],
    simbolos[crypto.randomInt(0, simbolos.length)],
  ];

  while (chars.length < len) {
    chars.push(todos[crypto.randomInt(0, todos.length)]);
  }

  // Embaralhamento criptograficamente seguro (Fisher-Yates)
  for (let i = chars.length - 1; i > 0; i -= 1) {
    const j = crypto.randomInt(0, i + 1);
    const tmp = chars[i];
    chars[i] = chars[j];
    chars[j] = tmp;
  }

  return chars.join('');
}

// ============================================================================
// 3. Rate Limiter Anti-Força Bruta e Anti-Spam (por IP)
// ============================================================================

/**
 * Extrai IP real do cliente respeitando proxies reversos (Render / Cloudflare / Nginx).
 * @param {import('http').IncomingMessage | string} reqOuIp
 * @returns {string}
 */
function extrairIp(reqOuIp) {
  if (typeof reqOuIp === 'string') {
    return reqOuIp.trim() || 'unknown';
  }
  if (!reqOuIp || typeof reqOuIp !== 'object') return 'unknown';

  const forwarded = reqOuIp.headers && reqOuIp.headers['x-forwarded-for'];
  if (typeof forwarded === 'string' && forwarded.trim()) {
    const primeiro = forwarded.split(',')[0].trim();
    if (primeiro) return primeiro;
  }

  return (
    (reqOuIp.socket && reqOuIp.socket.remoteAddress) ||
    (reqOuIp.connection && reqOuIp.connection.remoteAddress) ||
    'unknown'
  );
}

/**
 * Cria um rate limiter em memória por IP com bloqueio temporário.
 * @param {{ maxTentativas?: number, janelaMs?: number, bloqueioMs?: number }} [opts]
 */
function criarRateLimiter({
  maxTentativas = 5,
  janelaMs = 15 * 60 * 1000,
  bloqueioMs = 15 * 60 * 1000,
} = {}) {
  const registros = new Map();
  let ultimaLimpeza = Date.now();

  function limparExpirados(agora) {
    if (agora - ultimaLimpeza < 60 * 1000 && registros.size < 500) return;
    ultimaLimpeza = agora;
    for (const [ip, entry] of registros.entries()) {
      const janelaExpirou = agora - entry.inicioJanela > janelaMs;
      const bloqueioExpirou = !entry.bloqueadoAte || agora >= entry.bloqueadoAte;
      if (janelaExpirou && bloqueioExpirou) {
        registros.delete(ip);
      }
    }
  }

  function obterOuCriar(ip, agora) {
    let entry = registros.get(ip);
    if (!entry) {
      entry = { tentativas: 0, inicioJanela: agora, bloqueadoAte: 0 };
      registros.set(ip, entry);
      return entry;
    }

    if (entry.bloqueadoAte && agora >= entry.bloqueadoAte) {
      entry.tentativas = 0;
      entry.inicioJanela = agora;
      entry.bloqueadoAte = 0;
    } else if (!entry.bloqueadoAte && agora - entry.inicioJanela >= janelaMs) {
      entry.tentativas = 0;
      entry.inicioJanela = agora;
    }

    return entry;
  }

  /**
   * Verifica se o IP está permitido no momento (sem incrementar contagem).
   */
  function verificar(reqOuIp) {
    const agora = Date.now();
    limparExpirados(agora);
    const ip = extrairIp(reqOuIp);
    const entry = obterOuCriar(ip, agora);

    if (entry.bloqueadoAte && agora < entry.bloqueadoAte) {
      return {
        permitido: false,
        restantes: 0,
        tentarNovamenteEmSeg: Math.max(1, Math.ceil((entry.bloqueadoAte - agora) / 1000)),
      };
    }

    return {
      permitido: true,
      restantes: Math.max(0, maxTentativas - entry.tentativas),
      tentarNovamenteEmSeg: 0,
    };
  }

  /**
   * Consome uma tentativa do IP. Se atingir o limite, ativa o bloqueio.
   * Quando `bloquearAoAtingir` for true (ex: login falho), atingir maxTentativas já ativa o bloqueio para as próximas chamadas.
   */
  function consumir(reqOuIp, { bloquearAoAtingir = false } = {}) {
    const agora = Date.now();
    limparExpirados(agora);
    const ip = extrairIp(reqOuIp);
    const entry = obterOuCriar(ip, agora);

    if (entry.bloqueadoAte && agora < entry.bloqueadoAte) {
      return {
        permitido: false,
        restantes: 0,
        tentarNovamenteEmSeg: Math.max(1, Math.ceil((entry.bloqueadoAte - agora) / 1000)),
      };
    }

    entry.tentativas += 1;

    if (entry.tentativas > maxTentativas) {
      entry.bloqueadoAte = agora + bloqueioMs;
      return {
        permitido: false,
        restantes: 0,
        tentarNovamenteEmSeg: Math.max(1, Math.ceil(bloqueioMs / 1000)),
      };
    }

    if (bloquearAoAtingir && entry.tentativas >= maxTentativas) {
      entry.bloqueadoAte = agora + bloqueioMs;
    }

    return {
      permitido: true,
      restantes: Math.max(0, maxTentativas - entry.tentativas),
      tentarNovamenteEmSeg: entry.bloqueadoAte
        ? Math.max(1, Math.ceil((entry.bloqueadoAte - agora) / 1000))
        : 0,
    };
  }

  /**
   * Reseta as tentativas de um IP (ex: após login bem-sucedido).
   */
  function resetar(reqOuIp) {
    const ip = extrairIp(reqOuIp);
    registros.delete(ip);
  }

  return {
    verificar,
    consumir,
    resetar,
    extrairIp,
  };
}

// ============================================================================
// 4. Headers de Segurança HTTP Rigorosos
// ============================================================================

/**
 * Aplica headers de segurança de nível produção em toda resposta HTTP.
 * @param {import('http').ServerResponse} res
 */
function aplicarHeadersSeguranca(res) {
  if (!res || res.headersSent) return;
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
}

module.exports = {
  gerarSegredoBase32,
  decodificarBase32,
  gerarCodigoTotp,
  validarCodigoTotp,
  gerarUriOtpAuth,
  compararSeguro,
  hashSenhaScrypt,
  verificarSenhaScrypt,
  criarSessaoAdmin,
  validarSessaoAdmin,
  gerarSenhaForte,
  extrairIp,
  criarRateLimiter,
  aplicarHeadersSeguranca,
};
