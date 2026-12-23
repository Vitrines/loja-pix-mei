'use strict';

const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { URL } = require('url');
const QRCode = require('qrcode');
const { gerarPixCopiaECola, PIX_DEFAULTS } = require('./pix-emv');
const {
  gerarSegredoBase32,
  validarCodigoTotp,
  gerarUriOtpAuth,
  compararSeguro,
  criarSessaoAdmin,
  validarSessaoAdmin,
  gerarSenhaForte,
  criarRateLimiter,
  aplicarHeadersSeguranca,
} = require('./security');

const PORT = Number(process.env.PORT) || 3000;
const ADMIN_KEY = process.env.ADMIN_KEY || 'chefe2026';
const ADMIN_TOTP_SECRET = (process.env.ADMIN_TOTP_SECRET || '').trim();
const SESSION_SECRET =
  (process.env.ADMIN_SESSION_SECRET || '').trim() ||
  crypto
    .createHash('sha256')
    .update(`${ADMIN_KEY}|${ADMIN_TOTP_SECRET}|cantinho-criativo-session-v2`)
    .digest('hex');
const ADMIN_SESSION_TTL_MS = 4 * 60 * 60 * 1000; // 4 horas

// Rate Limiters anti-força bruta e anti-spam (por IP)
const adminLoginLimiter = criarRateLimiter({
  maxTentativas: 5,
  janelaMs: 15 * 60 * 1000, // 15 minutos
  bloqueioMs: 15 * 60 * 1000, // 15 minutos
});
const checkoutLimiter = criarRateLimiter({
  maxTentativas: 25,
  janelaMs: 60 * 60 * 1000, // 1 hora
  bloqueioMs: 60 * 60 * 1000, // 1 hora
});

const CHAVE_PIX = PIX_DEFAULTS.chave;
const PRECO_CANTINHO_PDF = 12.90;
const PRECO_FAZENDINHA_PDF = 9.90;
const PRECO_BUMP_GUARDIOES = 9.90;
const PRECO_CANTINHO_COM_BUMP = 22.80;
const PRECO_GUARDIOES_SERIE = 14.90;
const PRECO_COMBO_PINTURA = 24.90;
const MAX_BODY_BYTES = 2 * 1024 * 1024; // 2 MB

const ROOT_DIR = __dirname;
const PUBLIC_DIR = path.resolve(ROOT_DIR, 'public');
const ASSETS_DIR = path.resolve(ROOT_DIR, 'assets');
const DATA_DIR = path.resolve(ROOT_DIR, 'data');
const DB_PATH = path.resolve(DATA_DIR, 'db.json');

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.ico': 'image/x-icon',
  '.pdf': 'application/pdf',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
  '.txt': 'text/plain; charset=utf-8',
  '.xml': 'application/xml; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
};

const ARQUIVOS_ENTREGA = {
  'cantinho-fofo.pdf': {
    caminho: 'Cantinho-Fofo-35-Paginas-KDP.pdf',
    nomeDownload: 'Cantinho-Fofo-35-Paginas-KDP.pdf',
    titulo: 'Cantinho Fofo — 35 Cenas Cozy & Cute (PDF)',
    tipo: 'pdf',
    permitidoPara: (produto) => produto === 'cantinho_pdf' || produto === 'combo_pintura',
  },
  'cantinho-fofo-imprimir.html': {
    caminho: 'cantinho-fofo-imprimir.html',
    nomeDownload: 'Cantinho-Fofo-Modo-Anti-Mancha-Imprimir.html',
    titulo: 'Cantinho Fofo — Modo Anti-Mancha para Imprimir (HTML)',
    tipo: 'html',
    permitidoPara: (produto) => produto === 'cantinho_pdf' || produto === 'combo_pintura',
  },
  'fazendinha.pdf': {
    caminho: 'Fazendinha-Fofa-Colorir.pdf',
    nomeDownload: 'Fazendinha-Fofa-Colorir.pdf',
    titulo: 'Fazendinha Fofa — Desenhos Cozy & Cute para Colorir (PDF)',
    tipo: 'pdf',
    permitidoPara: (produto) => produto === 'fazendinha_pdf' || produto === 'combo_pintura',
  },
  'guardioes-vol1.pdf': {
    caminho: 'Guardioes-Vol1-Rio-de-Plastico.pdf',
    nomeDownload: 'Guardioes-Vol1-Rio-de-Plastico.pdf',
    titulo: 'Os Guardiões Vol. 1 — O Rio de Plástico (PDF)',
    tipo: 'pdf',
    permitidoPara: (produto, orderBump) =>
      produto === 'guardioes_serie' || produto === 'combo_pintura' || Boolean(orderBump),
  },
  'guardioes-vol2.pdf': {
    caminho: 'Guardioes-Vol2-Floresta-que-Sorriu.pdf',
    nomeDownload: 'Guardioes-Vol2-Floresta-que-Sorriu.pdf',
    titulo: 'Os Guardiões Vol. 2 — A Floresta que Sorriu (PDF)',
    tipo: 'pdf',
    permitidoPara: (produto, orderBump) =>
      produto === 'guardioes_serie' || produto === 'combo_pintura' || Boolean(orderBump),
  },
  'guardioes-vol3.pdf': {
    caminho: 'Guardioes-Vol3-Robo-de-Papelao.pdf',
    nomeDownload: 'Guardioes-Vol3-Robo-de-Papelao.pdf',
    titulo: 'Os Guardiões Vol. 3 — O Robô de Papelão (PDF)',
    tipo: 'pdf',
    permitidoPara: (produto, orderBump) =>
      produto === 'guardioes_serie' || produto === 'combo_pintura' || Boolean(orderBump),
  },
  'guardioes-vol4.pdf': {
    caminho: 'Guardioes-Vol4-Energia-do-Sol.pdf',
    nomeDownload: 'Guardioes-Vol4-Energia-do-Sol.pdf',
    titulo: 'Os Guardiões Vol. 4 — O Segredo da Energia do Sol (PDF)',
    tipo: 'pdf',
    permitidoPara: (produto, orderBump) =>
      produto === 'guardioes_serie' || produto === 'combo_pintura' || Boolean(orderBump),
  },
};

const CAPAS_PUBLICAS = {
  '/capas/cantinho-fofo.jpg': 'capa-cantinho-fofo-kdp.jpg',
  '/capas/fazendinha.jpg': 'capa-fazendinha.jpg',
  '/capas/guardioes.jpg': 'capa-guardioes-planeta-verde.jpg',
  '/capas/guardioes-vol4.jpg': 'capa-guardioes-vol4.jpg',
};

// =============================
// Persistência em ./data/db.json
// =============================

function criarEstadoInicialEmpresa() {
  const agora = new Date().toISOString();
  return {
    agentes: [
      {
        id: 'diretor-produto',
        nome: 'Diretor de Produto Final',
        cargo: 'Curadoria Editorial & Livros PDF',
        nivel: 2,
        superior: 'Chefe (Brandon)',
        status: 'OPERANDO 🟢',
        tarefaAtual: 'Supervisão do catálogo Cantinho Fofo, Guardiões do Planeta Verde e Super Combo.',
        progresso: 95,
        pontos: 135,
        advertencias: 0,
        premios: 2,
      },
      {
        id: 'gerente-agentes',
        nome: 'Gerente de Agentes',
        cargo: 'Orquestração & Sprints Editoriais',
        nivel: 2,
        superior: 'Chefe (Brandon)',
        status: 'ACELERANDO ⚡',
        tarefaAtual: 'Coordenando entregas de arte, revisão KDP, tráfego TikTok e checkout PIX.',
        progresso: 92,
        pontos: 128,
        advertencias: 0,
        premios: 2,
      },
      {
        id: 'cobrador-implacavel',
        nome: 'Cobrador Implacável 24/7',
        cargo: 'Cobrança Contínua & Pressão por Vendas PIX',
        nivel: 2,
        superior: 'gerente-agentes',
        status: 'ACELERANDO ⚡',
        tarefaAtual: 'Cobrando todos os agentes sem descanso até bater a meta diária de PDFs no PIX!',
        progresso: 100,
        pontos: 132,
        advertencias: 0,
        premios: 2,
      },
      {
        id: 'agente-seguranca',
        nome: 'Agente de Segurança (CISO)',
        cargo: '2FA TOTP, Proteção de PDFs & Anti-BruteForce',
        nivel: 3,
        superior: 'gerente-agentes',
        status: 'DESTAQUE 🏆',
        tarefaAtual: 'Protegendo downloads /api/download com token PAGO e bloqueando modo DEMO (403).',
        progresso: 100,
        pontos: 140,
        advertencias: 0,
        premios: 3,
      },
      {
        id: 'corregedor-qa',
        nome: 'Corregedor QA',
        cargo: 'Auditoria Técnica, Rotas & Qualidade',
        nivel: 3,
        superior: 'diretor-produto',
        status: 'AUDITANDO 🔍',
        tarefaAtual: 'Validando integridade dos PDFs, checkout PIX e entrega instantânea por token.',
        progresso: 94,
        pontos: 122,
        advertencias: 0,
        premios: 1,
      },
      {
        id: 'comite-merito',
        nome: 'Comitê de Mérito & RH',
        cargo: 'Ranking, Pontuação & Bonificações',
        nivel: 3,
        superior: 'gerente-agentes',
        status: 'OPERANDO 🟢',
        tarefaAtual: 'Avaliando desempenho editorial, tráfego ColoringTok e taxa de conversão.',
        progresso: 88,
        pontos: 115,
        advertencias: 0,
        premios: 1,
      },
      {
        id: 'fiscal-financeiro',
        nome: 'Fiscal Financeiro',
        cargo: 'Auditoria PIX, Margens & Webhook Hotmart',
        nivel: 3,
        superior: 'diretor-produto',
        status: 'AUDITANDO 🔍',
        tarefaAtual: 'Conferindo BR Code EMV/CRC16 (brandon-rei@hotmail.com) nos 3 produtos do catálogo.',
        progresso: 97,
        pontos: 130,
        advertencias: 0,
        premios: 2,
      },
      {
        id: 'diretor-arte-ia',
        nome: 'Diretor de Arte IA',
        cargo: 'Ilustração Cozy & Cute + Traço Grosso',
        nivel: 4,
        superior: 'diretor-produto',
        status: 'DESTAQUE 🏆',
        tarefaAtual: 'Refinando cenas Cozy & Cute (35 páginas) e ilustrações ecológicas dos Guardiões.',
        progresso: 96,
        pontos: 142,
        advertencias: 0,
        premios: 3,
      },
      {
        id: 'auditor-editorial-kdp',
        nome: 'Auditor Editorial KDP',
        cargo: 'Diagramação 300 DPI, Margens & Modo Anti-Mancha',
        nivel: 4,
        superior: 'diretor-produto',
        status: 'OPERANDO 🟢',
        tarefaAtual: 'Garantindo qualidade de impressão A4/Carta e folha anti-mancha para canetinhas Touch/Posca.',
        progresso: 93,
        pontos: 126,
        advertencias: 0,
        premios: 2,
      },
      {
        id: 'agente-expurgo',
        nome: 'Agente de Expurgo',
        cargo: 'Limpeza de Legado & Foco 100% Editorial',
        nivel: 4,
        superior: 'corregedor-qa',
        status: 'OPERANDO 🟢',
        tarefaAtual: 'Eliminando qualquer resquício fora do nicho de livros de colorir e histórias infantis.',
        progresso: 100,
        pontos: 130,
        advertencias: 0,
        premios: 2,
      },
      {
        id: 'agente-reengenharia',
        nome: 'Agente de Reengenharia',
        cargo: 'Arquiteto de Pivô & Entrega Digital',
        nivel: 4,
        superior: 'gerente-agentes',
        status: 'DESTAQUE 🏆',
        tarefaAtual: 'Reestruturando server.js, /loja, /entrega e checkout PIX para Editora Cantinho Criativo.',
        progresso: 98,
        pontos: 145,
        advertencias: 0,
        premios: 3,
      },
      {
        id: 'mkt-amazon-ads',
        nome: 'Especialista Amazon Ads & KDP',
        cargo: 'Versão Física Amazon & Palavras-Chave',
        nivel: 4,
        superior: 'gerente-agentes',
        status: 'OPERANDO 🟢',
        tarefaAtual: 'Conectando vitrine /loja aos livros físicos na Amazon e otimizando SEO KDP.',
        progresso: 89,
        pontos: 118,
        advertencias: 0,
        premios: 1,
      },
      {
        id: 'mkt-tiktok-coloring',
        nome: 'Estrategista TikTok ColoringTok',
        cargo: 'Vídeos Virais Bobbie Goods / Cozy & Cute',
        nivel: 4,
        superior: 'gerente-agentes',
        status: 'ACELERANDO ⚡',
        tarefaAtual: 'Produzindo roteiros ASMR de pintura com canetinha Touch/Posca para tráfego orgânico.',
        progresso: 91,
        pontos: 124,
        advertencias: 0,
        premios: 2,
      },
      {
        id: 'dev-backend',
        nome: 'Engenheiro Back-end',
        cargo: 'API Node.js, PIX EMV & Download por Token',
        nivel: 4,
        superior: 'agente-reengenharia',
        status: 'OPERANDO 🟢',
        tarefaAtual: 'Operando endpoints /api/checkout, /api/app/validar e /api/download/:arquivo.',
        progresso: 95,
        pontos: 132,
        advertencias: 0,
        premios: 2,
      },
      {
        id: 'dev-frontend',
        nome: 'Engenheiro Front-end',
        cargo: 'Vitrine Editorial, Checkout & Portal /entrega',
        nivel: 4,
        superior: 'agente-reengenharia',
        status: 'ACELERANDO ⚡',
        tarefaAtual: 'Entregando páginas / (Cantinho Fofo), /loja (Vitrine) e /entrega (Download Instantâneo).',
        progresso: 94,
        pontos: 134,
        advertencias: 0,
        premios: 2,
      },
      {
        id: 'setor-financeiro',
        nome: 'Setor Financeiro',
        cargo: 'Precificação Low-Ticket & Fluxo PIX',
        nivel: 4,
        superior: 'fiscal-financeiro',
        status: 'OPERANDO 🟢',
        tarefaAtual: 'Monitorando ticket R$ 12,90 / R$ 14,90 / R$ 24,90 e Order Bump +R$ 9,90.',
        progresso: 90,
        pontos: 120,
        advertencias: 0,
        premios: 1,
      },
    ],
    atividadeRecente: [
      {
        id: 'LOG-INIT-1',
        tipo: 'sistema',
        autor: 'Agente de Reengenharia',
        agenteId: 'agente-reengenharia',
        mensagem: 'Pivô 100% concluído: Editora Cantinho Criativo (PDFs & Livros de Colorir e Histórias Infantis) operacional.',
        criadoEm: agora,
      },
      {
        id: 'LOG-INIT-2',
        tipo: 'auditoria',
        autor: 'Fiscal Financeiro',
        agenteId: 'fiscal-financeiro',
        mensagem: 'Chave PIX brandon-rei@hotmail.com validada para Cantinho Fofo (R$ 12,90), Guardiões (R$ 14,90) e Super Combo (R$ 24,90).',
        criadoEm: agora,
      },
    ],
    atualizadoEm: agora,
  };
}

function garantirEstruturaDb() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(DB_PATH)) {
    const inicial = {
      pedidos: [],
      empresa: criarEstadoInicialEmpresa(),
    };
    fs.writeFileSync(DB_PATH, JSON.stringify(inicial, null, 2), 'utf8');
  }
}

function lerDb() {
  garantirEstruturaDb();
  try {
    const raw = fs.readFileSync(DB_PATH, 'utf8');
    const parsed = JSON.parse(raw);
    const padraoInicial = criarEstadoInicialEmpresa();

    const agentesAtuais =
      parsed.empresa && Array.isArray(parsed.empresa.agentes)
        ? parsed.empresa.agentes
        : [];

    // Verifica se o db.json já está no novo modelo editorial (contém agente-reengenharia e diretor-arte-ia)
    const idsAtuais = new Set(agentesAtuais.map((a) => a && a.id));
    const ehModeloEditorial =
      agentesAtuais.length >= 16 &&
      idsAtuais.has('agente-reengenharia') &&
      idsAtuais.has('diretor-arte-ia') &&
      idsAtuais.has('mkt-tiktok-coloring');

    let empresa;
    if (ehModeloEditorial) {
      empresa = {
        agentes: agentesAtuais,
        atividadeRecente: Array.isArray(parsed.empresa.atividadeRecente)
          ? parsed.empresa.atividadeRecente
          : [],
        atualizadoEm: parsed.empresa.atualizadoEm || new Date().toISOString(),
      };
    } else {
      empresa = padraoInicial;
    }

    return {
      pedidos: Array.isArray(parsed.pedidos) ? parsed.pedidos : [],
      empresa,
    };
  } catch (err) {
    console.error('[DB] Erro ao ler db.json, reinicializando estrutura:', err.message);
    return {
      pedidos: [],
      empresa: criarEstadoInicialEmpresa(),
    };
  }
}

function salvarDb(db) {
  garantirEstruturaDb();
  const content = JSON.stringify(db, null, 2);
  const tempPath = `${DB_PATH}.${process.pid}.${Date.now()}.tmp`;
  fs.writeFileSync(tempPath, content, 'utf8');
  try {
    fs.renameSync(tempPath, DB_PATH);
  } catch (err) {
    if (err && (err.code === 'EPERM' || err.code === 'EBUSY')) {
      fs.writeFileSync(DB_PATH, content, 'utf8');
      try {
        fs.unlinkSync(tempPath);
      } catch {
        // Ignora erro na remoção do temporário
      }
      return;
    }
    try {
      fs.unlinkSync(tempPath);
    } catch {
      // Ignora erro na remoção do temporário
    }
    throw err;
  }
}

// =============================
// Utilitários de negócio
// =============================

function arredondar2(num) {
  return Math.round((Number(num) + Number.EPSILON) * 100) / 100;
}

function calcularResumoVendas(pedidos) {
  let pagos = 0;
  let pendentes = 0;
  let revogados = 0;
  let receitaConfirmada = 0;
  let receitaPendente = 0;

  for (const p of pedidos) {
    const val = Number(p.valor) || 0;
    if (p.status === 'PAGO') {
      pagos += 1;
      receitaConfirmada += val;
    } else if (p.status === 'REVOGADO') {
      revogados += 1;
    } else {
      pendentes += 1;
      receitaPendente += val;
    }
  }

  return {
    totalPedidos: pedidos.length,
    pagos,
    pendentes,
    revogados,
    receitaConfirmada: arredondar2(receitaConfirmada),
    receitaPendente: arredondar2(receitaPendente),
    chavePix: CHAVE_PIX,
  };
}

function gerarPedidoId() {
  const parteTempo = Date.now().toString(36).toUpperCase();
  const parteRand = crypto.randomBytes(3).toString('hex').toUpperCase();
  return `PED-${parteTempo}-${parteRand}`;
}

function gerarTxid() {
  // Alfanumérico [A-Z0-9], até 25 caracteres conforme padrão BCB
  const parteTempo = Date.now().toString(36).toUpperCase();
  const parteRand = crypto.randomBytes(5).toString('hex').toUpperCase();
  return `CC${parteTempo}${parteRand}`.slice(0, 25);
}

function gerarTokenAcesso(db) {
  const existentes = new Set(db.pedidos.map((p) => p.tokenAcesso).filter(Boolean));
  let token;
  do {
    const b1 = crypto.randomBytes(3).toString('hex').toUpperCase();
    const b2 = crypto.randomBytes(3).toString('hex').toUpperCase();
    token = `CC-${b1}-${b2}`;
  } while (existentes.has(token));
  return token;
}

function validarAdmin(req) {
  const sessionToken = req.headers['x-admin-session'];
  if (typeof sessionToken === 'string' && sessionToken.trim()) {
    const sessao = validarSessaoAdmin(sessionToken.trim(), SESSION_SECRET);
    if (sessao) return true;
  }

  // Modo legado x-admin-key permitido SOMENTE quando 2FA (ADMIN_TOTP_SECRET) não estiver ativo
  if (!ADMIN_TOTP_SECRET) {
    const chaveRecebida = req.headers['x-admin-key'];
    if (typeof chaveRecebida === 'string' && compararSeguro(chaveRecebida, ADMIN_KEY)) {
      return true;
    }
  }

  return false;
}

function exigirAdmin(req, res) {
  const statusLimite = adminLoginLimiter.verificar(req);
  if (!statusLimite.permitido) {
    res.setHeader('Retry-After', String(statusLimite.tentarNovamenteEmSeg));
    enviarJson(res, 429, {
      erro: `Muitas tentativas inválidas. Aguarde ${statusLimite.tentarNovamenteEmSeg} segundos para tentar novamente.`,
      tentarNovamenteEmSeg: statusLimite.tentarNovamenteEmSeg,
    });
    return false;
  }

  if (!validarAdmin(req)) {
    const falha = adminLoginLimiter.consumir(req, { bloquearAoAtingir: true });
    if (!falha.permitido) {
      res.setHeader('Retry-After', String(falha.tentarNovamenteEmSeg));
      enviarJson(res, 429, {
        erro: `IP temporariamente bloqueado por excesso de tentativas. Aguarde ${falha.tentarNovamenteEmSeg} segundos.`,
        tentarNovamenteEmSeg: falha.tentarNovamenteEmSeg,
      });
      return false;
    }

    enviarJson(res, 401, {
      erro: ADMIN_TOTP_SECRET
        ? 'Sessão administrativa inválida ou expirada. Autentique-se com senha e código 2FA.'
        : 'Chave ou sessão administrativa inválida ou ausente.',
      tentativasRestantes: falha.restantes,
    });
    return false;
  }

  return true;
}

function listarArquivosDisponiveis(produto, orderBump) {
  const lista = [];
  for (const [slug, meta] of Object.entries(ARQUIVOS_ENTREGA)) {
    if (meta.permitidoPara(produto, orderBump)) {
      lista.push({
        arquivo: slug,
        titulo: meta.titulo,
        tipo: meta.tipo,
      });
    }
  }
  return lista;
}

function validarTokenApp(tokenBruto, db) {
  const token = String(tokenBruto || '').trim();
  if (!token) return null;

  if (token.toUpperCase() === 'DEMO') {
    return {
      valido: true,
      modo: 'DEMO',
      nomeCliente: 'Visitante Demonstração',
      email: 'demo@editoracantinhocriativo.com.br',
      produto: 'cantinho_pdf',
      descricaoProduto: 'Prévia Gratuita — Cantinho Fofo (PDF de Pintura)',
      orderBump: false,
      pedidoId: null,
      arquivosDisponiveis: [],
    };
  }

  const pedido = db.pedidos.find(
    (p) => p.status === 'PAGO' && p.tokenAcesso && p.tokenAcesso === token
  );

  if (!pedido) return null;

  const produto = pedido.produto || 'cantinho_pdf';
  const orderBump = Boolean(pedido.orderBump);

  return {
    valido: true,
    modo: 'PAGO',
    nomeCliente: pedido.nome,
    email: pedido.email,
    produto,
    descricaoProduto: pedido.descricaoProduto || 'Cantinho Fofo — PDF de Pintura 35 Cenas Cozy & Cute',
    orderBump,
    pedidoId: pedido.pedidoId,
    arquivosDisponiveis: listarArquivosDisponiveis(produto, orderBump),
  };
}

function sanitizarTexto(valor, maxLen = 300) {
  return String(valor ?? '')
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
    .replace(/[<>]/g, '')
    .trim()
    .slice(0, maxLen);
}

// =============================
// Helpers HTTP
// =============================

function aplicarCors(res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, PATCH, DELETE, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, x-admin-key, x-admin-session, Authorization');
}

function enviarJson(res, statusCode, payload) {
  aplicarCors(res);
  const body = JSON.stringify(payload);
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(body, 'utf8'),
    'Cache-Control': 'no-store',
  });
  res.end(body);
}

function lerCorpoJson(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let totalBytes = 0;
    let abortado = false;

    req.on('data', (chunk) => {
      if (abortado) return;
      totalBytes += chunk.length;
      if (totalBytes > MAX_BODY_BYTES) {
        abortado = true;
        reject(Object.assign(new Error('Payload excede o limite permitido de 2MB.'), { statusCode: 413 }));
        return;
      }
      chunks.push(chunk);
    });

    req.on('end', () => {
      if (abortado) return;
      const raw = Buffer.concat(chunks).toString('utf8').trim();
      if (!raw) {
        resolve({});
        return;
      }
      try {
        resolve(JSON.parse(raw));
      } catch {
        reject(Object.assign(new Error('JSON inválido no corpo da requisição.'), { statusCode: 400 }));
      }
    });

    req.on('error', (err) => {
      if (!abortado) reject(err);
    });
  });
}

function enviarArquivoSeguro(req, res, baseDir, caminhoRelativo, opts = {}) {
  const caminhoAbsoluto = path.resolve(baseDir, caminhoRelativo);

  // Proteção rigorosa contra Path Traversal
  if (
    caminhoAbsoluto !== baseDir &&
    !caminhoAbsoluto.startsWith(baseDir + path.sep)
  ) {
    res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Acesso negado.');
    return;
  }

  fs.stat(caminhoAbsoluto, (err, stats) => {
    if (err || !stats.isFile()) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Arquivo não encontrado.');
      return;
    }

    const ext = path.extname(caminhoAbsoluto).toLowerCase();
    const contentType = MIME_TYPES[ext] || 'application/octet-stream';
    const headers = {
      'Content-Type': contentType,
      'Content-Length': stats.size,
      'X-Content-Type-Options': 'nosniff',
    };

    if (opts.attachmentName) {
      headers['Content-Disposition'] = `attachment; filename="${opts.attachmentName}"`;
      headers['Cache-Control'] = 'no-store';
    } else if (opts.cacheControl) {
      headers['Cache-Control'] = opts.cacheControl;
    }

    res.writeHead(200, headers);

    if (req.method === 'HEAD') {
      res.end();
      return;
    }

    const stream = fs.createReadStream(caminhoAbsoluto);
    stream.on('error', () => {
      if (!res.headersSent) {
        res.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' });
      }
      res.end('Erro interno ao ler arquivo.');
    });
    stream.pipe(res);
  });
}

function servirArquivoEstatico(req, res, pathname) {
  // Capas oficiais servidas diretamente de ./assets
  if (CAPAS_PUBLICAS[pathname]) {
    enviarArquivoSeguro(req, res, ASSETS_DIR, CAPAS_PUBLICAS[pathname], {
      cacheControl: 'public, max-age=86400',
    });
    return;
  }

  // Mapeamento de rotas amigáveis
  let caminhoRelativo;
  if (pathname === '/' || pathname === '/index.html') {
    caminhoRelativo = 'index.html';
  } else if (pathname === '/loja' || pathname === '/loja/') {
    caminhoRelativo = 'loja.html';
  } else if (pathname === '/entrega' || pathname === '/entrega/') {
    caminhoRelativo = 'entrega.html';
  } else if (pathname === '/admin' || pathname === '/admin/') {
    caminhoRelativo = 'admin.html';
  } else if (pathname === '/empresa' || pathname === '/empresa/') {
    caminhoRelativo = 'empresa.html';
  } else if (pathname === '/robots.txt') {
    caminhoRelativo = 'robots.txt';
  } else if (pathname === '/sitemap.xml') {
    caminhoRelativo = 'sitemap.xml';
  } else {
    let decodificado;
    try {
      decodificado = decodeURIComponent(pathname);
    } catch {
      res.writeHead(400, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Requisição malformada.');
      return;
    }

    if (decodificado.includes('\0')) {
      res.writeHead(400, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Caminho inválido.');
      return;
    }

    caminhoRelativo = decodificado.replace(/^\/+/, '');
  }

  enviarArquivoSeguro(req, res, PUBLIC_DIR, caminhoRelativo);
}

// =============================
// Roteador da API
// =============================

async function tratarApi(req, res, urlObj) {
  const { pathname, searchParams } = urlObj;
  const method = req.method.toUpperCase();

  // Pré-voo CORS
  if (method === 'OPTIONS') {
    aplicarCors(res);
    res.writeHead(204);
    res.end();
    return;
  }

  // Healthcheck
  if (method === 'GET' && pathname === '/api/health') {
    enviarJson(res, 200, {
      ok: true,
      servico: 'Editora Cantinho Criativo — PDFs & Livros de Colorir',
      chavePix: CHAVE_PIX,
      timestamp: new Date().toISOString(),
    });
    return;
  }

  // Gerador local de QR Code PIX em SVG (zero dependência externa)
  if (method === 'GET' && pathname === '/api/qr') {
    const data = String(searchParams.get('data') || '').trim();
    if (!data || data.length > 1000) {
      enviarJson(res, 400, { erro: 'Parâmetro data inválido.' });
      return;
    }
    try {
      const svg = await QRCode.toString(data, {
        type: 'svg',
        margin: 2,
        width: 240,
        color: { dark: '#0B1120', light: '#FFFFFF' },
      });
      aplicarCors(res);
      res.writeHead(200, {
        'Content-Type': 'image/svg+xml; charset=utf-8',
        'Cache-Control': 'public, max-age=3600',
      });
      res.end(svg);
    } catch {
      enviarJson(res, 500, { erro: 'Falha ao gerar QR Code.' });
    }
    return;
  }

  // POST /api/checkout
  if (method === 'POST' && pathname === '/api/checkout') {
    const limiteCheckout = checkoutLimiter.consumir(req);
    if (!limiteCheckout.permitido) {
      res.setHeader('Retry-After', String(limiteCheckout.tentarNovamenteEmSeg));
      enviarJson(res, 429, {
        erro: `Limite de pedidos por hora excedido para este IP. Tente novamente em ${limiteCheckout.tentarNovamenteEmSeg} segundos.`,
        tentarNovamenteEmSeg: limiteCheckout.tentarNovamenteEmSeg,
      });
      return;
    }

    const body = await lerCorpoJson(req);
    const nome = sanitizarTexto(body.nome || '', 120);
    const email = sanitizarTexto(body.email || '', 150).toLowerCase();
    const whatsapp = sanitizarTexto(body.whatsapp || '', 40);
    const orderBump = Boolean(body.orderBump);

    if (!nome || nome.length < 2) {
      enviarJson(res, 400, { erro: 'Informe seu nome completo.' });
      return;
    }
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      enviarJson(res, 400, { erro: 'Informe um e-mail válido.' });
      return;
    }
    const whatsappDigitos = whatsapp.replace(/\D/g, '');
    if (whatsappDigitos.length < 10) {
      enviarJson(res, 400, { erro: 'Informe um WhatsApp válido com DDD (mínimo 10 dígitos).' });
      return;
    }

    const produtoInput = String(body.produto || 'cantinho_pdf').trim().toLowerCase();
    let produto = 'cantinho_pdf';
    let orderBumpEfetivo = false;
    let descricaoProduto = 'Cantinho Fofo — PDF de Pintura 35 Cenas Cozy & Cute';
    let valor = PRECO_CANTINHO_PDF;

    if (produtoInput === 'fazendinha_pdf') {
      produto = 'fazendinha_pdf';
      orderBumpEfetivo = false;
      descricaoProduto = 'Fazendinha Fofa — PDF de Colorir Cozy & Cute';
      valor = PRECO_FAZENDINHA_PDF;
    } else if (produtoInput === 'guardioes_serie') {
      produto = 'guardioes_serie';
      orderBumpEfetivo = false;
      descricaoProduto = 'Coleção Os Guardiões do Planeta Verde — Vols. 1, 2, 3 e 4 em PDF';
      valor = PRECO_GUARDIOES_SERIE;
    } else if (produtoInput === 'combo_pintura') {
      produto = 'combo_pintura';
      orderBumpEfetivo = true;
      descricaoProduto = 'Super Combo Editora: Todos os 5 Livros/PDFs (Cantinho Fofo + Fazendinha Fofa + Guardiões Vols. 1 a 4)';
      valor = PRECO_COMBO_PINTURA;
    } else {
      produto = 'cantinho_pdf';
      orderBumpEfetivo = orderBump;
      descricaoProduto = orderBumpEfetivo
        ? 'Cantinho Fofo — PDF de Pintura 35 Cenas Cozy & Cute + Coleção Os Guardiões (3 Volumes PDF)'
        : 'Cantinho Fofo — PDF de Pintura 35 Cenas Cozy & Cute';
      valor = orderBumpEfetivo ? PRECO_CANTINHO_COM_BUMP : PRECO_CANTINHO_PDF;
    }

    const pedidoId = gerarPedidoId();
    const txid = gerarTxid();
    const criadoEm = new Date().toISOString();

    const pixCopiaECola = gerarPixCopiaECola({
      valor,
      txid,
      chave: CHAVE_PIX,
      nomeRecebedor: PIX_DEFAULTS.nomeRecebedor,
      cidade: PIX_DEFAULTS.cidade,
    });

    const pedido = {
      pedidoId,
      txid,
      nome,
      email,
      whatsapp,
      produto,
      descricaoProduto,
      orderBump: orderBumpEfetivo,
      valor,
      chavePix: CHAVE_PIX,
      pixCopiaECola,
      status: 'PENDENTE',
      tokenAcesso: null,
      criadoEm,
      pagoEm: null,
    };

    const db = lerDb();
    db.pedidos.push(pedido);
    salvarDb(db);

    enviarJson(res, 201, {
      pedidoId: pedido.pedidoId,
      txid: pedido.txid,
      produto: pedido.produto,
      descricaoProduto: pedido.descricaoProduto,
      orderBump: pedido.orderBump,
      valor: pedido.valor,
      pixCopiaECola: pedido.pixCopiaECola,
      chavePix: CHAVE_PIX,
      status: pedido.status,
      criadoEm: pedido.criadoEm,
    });
    return;
  }

  // GET /api/pedidos/:id
  const matchPedido = pathname.match(/^\/api\/pedidos\/([^/]+)$/);
  if (method === 'GET' && matchPedido) {
    const pedidoId = decodeURIComponent(matchPedido[1]);
    const db = lerDb();
    const pedido = db.pedidos.find((p) => p.pedidoId === pedidoId);

    if (!pedido) {
      enviarJson(res, 404, { erro: 'Pedido não encontrado.' });
      return;
    }

    const resposta = {
      pedidoId: pedido.pedidoId,
      txid: pedido.txid,
      nome: pedido.nome,
      produto: pedido.produto || 'cantinho_pdf',
      descricaoProduto: pedido.descricaoProduto || 'Cantinho Fofo — PDF de Pintura 35 Cenas Cozy & Cute',
      valor: pedido.valor,
      orderBump: Boolean(pedido.orderBump),
      chavePix: pedido.chavePix || CHAVE_PIX,
      pixCopiaECola: pedido.pixCopiaECola,
      status: pedido.status,
      criadoEm: pedido.criadoEm,
    };

    if (pedido.status === 'PAGO') {
      resposta.tokenAcesso = pedido.tokenAcesso;
      resposta.pagoEm = pedido.pagoEm;
    }

    enviarJson(res, 200, resposta);
    return;
  }

  // GET /api/admin/auth-info
  if (method === 'GET' && pathname === '/api/admin/auth-info') {
    enviarJson(res, 200, {
      twoFactorAtivo: Boolean(ADMIN_TOTP_SECRET),
      senhaPadraoEmUso: !process.env.ADMIN_KEY,
    });
    return;
  }

  // POST /api/admin/login
  if (method === 'POST' && pathname === '/api/admin/login') {
    const statusLimite = adminLoginLimiter.verificar(req);
    if (!statusLimite.permitido) {
      res.setHeader('Retry-After', String(statusLimite.tentarNovamenteEmSeg));
      enviarJson(res, 429, {
        erro: `Muitas tentativas falhas. Aguarde ${statusLimite.tentarNovamenteEmSeg} segundos para tentar novamente.`,
        tentarNovamenteEmSeg: statusLimite.tentarNovamenteEmSeg,
      });
      return;
    }

    const body = await lerCorpoJson(req);
    const senha = typeof body.senha === 'string' ? body.senha : '';
    const totp = typeof body.totp === 'string' ? body.totp.trim() : String(body.totp || '').trim();

    if (!senha || !compararSeguro(senha, ADMIN_KEY)) {
      const falha = adminLoginLimiter.consumir(req, { bloquearAoAtingir: true });
      enviarJson(res, 401, {
        erro: 'Senha de administrador inválida.',
        tentativasRestantes: falha.restantes,
      });
      return;
    }

    if (ADMIN_TOTP_SECRET) {
      if (!totp || !validarCodigoTotp(ADMIN_TOTP_SECRET, totp, 1)) {
        const falha = adminLoginLimiter.consumir(req, { bloquearAoAtingir: true });
        enviarJson(res, 401, {
          erro: 'Código 2FA (6 dígitos do Authenticator) inválido ou ausente.',
          requer2fa: true,
          tentativasRestantes: falha.restantes,
        });
        return;
      }
    }

    adminLoginLimiter.resetar(req);
    const sessionToken = criarSessaoAdmin(SESSION_SECRET, ADMIN_SESSION_TTL_MS);
    const expiraEm = new Date(Date.now() + ADMIN_SESSION_TTL_MS).toISOString();

    enviarJson(res, 200, {
      ok: true,
      sessionToken,
      expiraEm,
      twoFactorAtivo: Boolean(ADMIN_TOTP_SECRET),
    });
    return;
  }

  // GET /api/admin/seguranca/setup-2fa
  if (method === 'GET' && pathname === '/api/admin/seguranca/setup-2fa') {
    if (!exigirAdmin(req, res)) return;

    const secretBase32 = gerarSegredoBase32(20);
    const otpauthUri = gerarUriOtpAuth({
      secret: secretBase32,
      conta: 'brandon@editoracantinhocriativo.com.br',
      emissor: 'Editora Cantinho Criativo Admin',
    });
    const qrUrl = `/api/qr?data=${encodeURIComponent(otpauthUri)}`;
    const senhaForteSugerida = gerarSenhaForte(20);

    enviarJson(res, 200, {
      ok: true,
      secretBase32,
      otpauthUri,
      qrUrl,
      senhaForteSugerida,
      twoFactorAtivo: Boolean(ADMIN_TOTP_SECRET),
      senhaPadraoEmUso: !process.env.ADMIN_KEY,
    });
    return;
  }

  // POST /api/admin/seguranca/testar-2fa
  if (method === 'POST' && pathname === '/api/admin/seguranca/testar-2fa') {
    if (!exigirAdmin(req, res)) return;

    const body = await lerCorpoJson(req);
    const secret = String(body.secret || '').trim();
    const codigo = String(body.codigo || '').trim();
    const valido = validarCodigoTotp(secret, codigo, 1);

    enviarJson(res, 200, { valido });
    return;
  }

  // GET /api/admin/pedidos
  if (method === 'GET' && pathname === '/api/admin/pedidos') {
    if (!exigirAdmin(req, res)) return;

    const db = lerDb();
    const pedidosOrdenados = [...db.pedidos].sort(
      (a, b) => new Date(b.criadoEm).getTime() - new Date(a.criadoEm).getTime()
    );

    enviarJson(res, 200, {
      pedidos: pedidosOrdenados,
      resumo: calcularResumoVendas(pedidosOrdenados),
    });
    return;
  }

  // POST /api/admin/pedidos/:id/confirmar
  const matchConfirmar = pathname.match(/^\/api\/admin\/pedidos\/([^/]+)\/confirmar$/);
  if (method === 'POST' && matchConfirmar) {
    if (!exigirAdmin(req, res)) return;

    const pedidoId = decodeURIComponent(matchConfirmar[1]);
    const db = lerDb();
    const pedido = db.pedidos.find((p) => p.pedidoId === pedidoId);

    if (!pedido) {
      enviarJson(res, 404, { erro: 'Pedido não encontrado.' });
      return;
    }

    if (pedido.status !== 'PAGO') {
      pedido.status = 'PAGO';
      pedido.tokenAcesso = gerarTokenAcesso(db);
      pedido.pagoEm = new Date().toISOString();
      salvarDb(db);
    }

    enviarJson(res, 200, { ok: true, pedido });
    return;
  }

  // POST /api/admin/pedidos/:id/revogar
  const matchRevogar = pathname.match(/^\/api\/admin\/pedidos\/([^/]+)\/revogar$/);
  if (method === 'POST' && matchRevogar) {
    if (!exigirAdmin(req, res)) return;

    const pedidoId = decodeURIComponent(matchRevogar[1]);
    const db = lerDb();
    const pedido = db.pedidos.find((p) => p.pedidoId === pedidoId);

    if (!pedido) {
      enviarJson(res, 404, { erro: 'Pedido não encontrado.' });
      return;
    }

    pedido.status = 'REVOGADO';
    pedido.tokenAcesso = null;
    pedido.revogadoEm = new Date().toISOString();
    salvarDb(db);

    enviarJson(res, 200, { ok: true, pedido });
    return;
  }

  // GET /api/app/validar?token=...
  if (method === 'GET' && pathname === '/api/app/validar') {
    const token = searchParams.get('token');
    const db = lerDb();
    const sessao = validarTokenApp(token, db);

    if (!sessao) {
      enviarJson(res, 401, {
        valido: false,
        erro: 'Token inválido ou pagamento ainda não confirmado.',
      });
      return;
    }

    enviarJson(res, 200, {
      valido: true,
      modo: sessao.modo,
      nomeCliente: sessao.nomeCliente,
      email: sessao.email,
      produto: sessao.produto,
      descricaoProduto: sessao.descricaoProduto,
      orderBump: sessao.orderBump,
      pedidoId: sessao.pedidoId,
      arquivosDisponiveis: sessao.arquivosDisponiveis,
    });
    return;
  }

  // GET /api/download/:arquivo?token=...
  const matchDownload = pathname.match(/^\/api\/download\/([^/]+)$/);
  if (method === 'GET' && matchDownload) {
    const arquivoSlug = decodeURIComponent(matchDownload[1]);
    const token = searchParams.get('token');
    const db = lerDb();
    const sessao = validarTokenApp(token, db);

    if (!sessao) {
      enviarJson(res, 401, {
        erro: 'Token inválido ou pagamento ainda não confirmado.',
      });
      return;
    }

    if (sessao.modo === 'DEMO') {
      enviarJson(res, 403, {
        erro: 'Download bloqueado no modo DEMO. Conclua o pagamento via PIX para liberar os PDFs originais.',
      });
      return;
    }

    const metaArquivo = ARQUIVOS_ENTREGA[arquivoSlug];
    if (!metaArquivo) {
      enviarJson(res, 404, { erro: 'Arquivo solicitado não encontrado no catálogo.' });
      return;
    }

    if (!metaArquivo.permitidoPara(sessao.produto, sessao.orderBump)) {
      enviarJson(res, 403, {
        erro: 'Este arquivo não faz parte do pacote adquirido neste pedido.',
      });
      return;
    }

    enviarArquivoSeguro(req, res, ASSETS_DIR, metaArquivo.caminho, {
      attachmentName: metaArquivo.nomeDownload,
    });
    return;
  }

  // GET /api/empresa/status
  if (method === 'GET' && pathname === '/api/empresa/status') {
    const db = lerDb();
    const resumo = calcularResumoVendas(db.pedidos);
    enviarJson(res, 200, {
      agentes: db.empresa.agentes,
      atividadeRecente: db.empresa.atividadeRecente,
      resumo,
      atualizadoEm: db.empresa.atualizadoEm,
    });
    return;
  }

  // POST /api/empresa/acao
  if (method === 'POST' && pathname === '/api/empresa/acao') {
    const body = await lerCorpoJson(req);
    const acao = String(body.acao || '').trim().toLowerCase();
    const agenteId = String(body.agenteId || '').trim();
    const mensagemCustom = sanitizarTexto(body.mensagem || '', 280);

    const acoesValidas = new Set(['cobrar', 'punir', 'premiar', 'ordem_geral']);
    if (!acoesValidas.has(acao)) {
      enviarJson(res, 400, {
        erro: "Ação inválida. Use 'cobrar', 'punir', 'premiar' ou 'ordem_geral'.",
      });
      return;
    }

    const db = lerDb();
    const agora = new Date().toISOString();
    let agenteAlvo = null;
    let logEntry = null;

    if (acao === 'ordem_geral') {
      for (const ag of db.empresa.agentes) {
        ag.status = 'ACELERANDO ⚡';
        ag.progresso = Math.min(100, (Number(ag.progresso) || 0) + 5);
      }
      logEntry = {
        id: `LOG-${Date.now()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`,
        tipo: 'ordem_geral',
        autor: 'Chefe (Brandon)',
        agenteId: 'TODOS',
        mensagem:
          mensagemCustom ||
          `ORDEM GERAL DO CHEFE: Todos os ${db.empresa.agentes.length} agentes em ritmo máximo de vendas de PDFs & Livros Infantis!`,
        criadoEm: agora,
      };
    } else {
      const normId = (s) =>
        String(s || '')
          .toLowerCase()
          .normalize('NFD')
          .replace(/[\u0300-\u036f]/g, '')
          .replace(/^agente[-_]?/, '')
          .replace(/^dev[-_]?/, '')
          .replace(/[^a-z0-9]/g, '');
      const alvoNorm = normId(agenteId);
      agenteAlvo =
        db.empresa.agentes.find((a) => a.id === agenteId) ||
        db.empresa.agentes.find((a) => normId(a.id) === alvoNorm) ||
        db.empresa.agentes.find(
          (a) => normId(a.id).includes(alvoNorm) || alvoNorm.includes(normId(a.id))
        );
      if (!agenteAlvo) {
        enviarJson(res, 404, { erro: 'Agente não encontrado.' });
        return;
      }

      if (acao === 'cobrar') {
        agenteAlvo.status = 'ACELERANDO ⚡';
        agenteAlvo.progresso = Math.min(100, (Number(agenteAlvo.progresso) || 0) + 5);
        logEntry = {
          id: `LOG-${Date.now()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`,
          tipo: 'cobrar',
          autor: 'Chefe (Brandon)',
          agenteId: agenteAlvo.id,
          mensagem:
            mensagemCustom ||
            `Chefe cobrou velocidade de ${agenteAlvo.nome} (+5% progresso).`,
          criadoEm: agora,
        };
      } else if (acao === 'punir') {
        agenteAlvo.pontos = (Number(agenteAlvo.pontos) || 0) - 10;
        agenteAlvo.advertencias = (Number(agenteAlvo.advertencias) || 0) + 1;
        agenteAlvo.status = 'EM RETRABALHO ⚠️';
        logEntry = {
          id: `LOG-${Date.now()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`,
          tipo: 'punir',
          autor: 'Corregedor QA',
          agenteId: agenteAlvo.id,
          mensagem:
            mensagemCustom ||
            `Corregedor QA aplicou punição (-10 pts, advertência #${agenteAlvo.advertencias}) em ${agenteAlvo.nome}.`,
          criadoEm: agora,
        };
      } else if (acao === 'premiar') {
        agenteAlvo.pontos = (Number(agenteAlvo.pontos) || 0) + 15;
        agenteAlvo.premios = (Number(agenteAlvo.premios) || 0) + 1;
        agenteAlvo.status = 'DESTAQUE 🏆';
        logEntry = {
          id: `LOG-${Date.now()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`,
          tipo: 'premiar',
          autor: 'Comitê de Mérito & RH',
          agenteId: agenteAlvo.id,
          mensagem:
            mensagemCustom ||
            `Comitê de Mérito premiou ${agenteAlvo.nome} (+15 pts, prêmio #${agenteAlvo.premios}).`,
          criadoEm: agora,
        };
      }
    }

    db.empresa.atividadeRecente.unshift(logEntry);
    if (db.empresa.atividadeRecente.length > 50) {
      db.empresa.atividadeRecente = db.empresa.atividadeRecente.slice(0, 50);
    }
    db.empresa.atualizadoEm = agora;
    salvarDb(db);

    enviarJson(res, 200, {
      ok: true,
      acao,
      agente: agenteAlvo,
      agentes: db.empresa.agentes,
      atividadeRecente: db.empresa.atividadeRecente,
      resumo: calcularResumoVendas(db.pedidos),
      atualizadoEm: agora,
    });
    return;
  }

  // POST /api/webhook/hotmart
  if (method === 'POST' && pathname === '/api/webhook/hotmart') {
    const hottokConfigurado = String(process.env.HOTMART_HOTTOK || '').trim();
    const hottokRecebido = String(req.headers['x-hotmart-hottok'] || '').trim();

    if (hottokConfigurado) {
      if (!hottokRecebido || !compararSeguro(hottokRecebido, hottokConfigurado)) {
        enviarJson(res, 401, { erro: 'x-hotmart-hottok inválido ou ausente.' });
        return;
      }
    } else {
      console.warn(
        '[HOTMART] Aviso: HOTMART_HOTTOK não configurado. Webhook aceito em modo de teste inicial.'
      );
    }

    const body = await lerCorpoJson(req);
    const evento = String(body.event || '').trim().toUpperCase();
    const data = body.data && typeof body.data === 'object' ? body.data : body;
    const buyer = data.buyer && typeof data.buyer === 'object' ? data.buyer : {};
    const purchase = data.purchase && typeof data.purchase === 'object' ? data.purchase : {};
    const product = data.product && typeof data.product === 'object' ? data.product : {};

    const transaction = sanitizarTexto(purchase.transaction || '', 80);
    const agora = new Date().toISOString();

    if (evento === 'PURCHASE_APPROVED' || evento === 'PURCHASE_COMPLETE') {
      const db = lerDb();

      // Idempotência: se já existe pedido PAGO com a mesma transação Hotmart
      const existente = transaction
        ? db.pedidos.find((p) => p.txid === transaction && p.origem === 'HOTMART')
        : null;

      if (existente && existente.status === 'PAGO' && existente.tokenAcesso) {
        enviarJson(res, 200, {
          ok: true,
          evento,
          pedidoId: existente.pedidoId,
          tokenAcesso: existente.tokenAcesso,
        });
        return;
      }

      const nome = sanitizarTexto(buyer.name || 'Cliente Hotmart', 120);
      const email = sanitizarTexto(buyer.email || '', 150).toLowerCase();
      const whatsapp = sanitizarTexto(buyer.checkout_phone || buyer.phone || '', 40);
      const nomeProduto = sanitizarTexto(
        product.name || 'Cantinho Fofo — PDF de Pintura 35 Cenas Cozy & Cute',
        160
      );
      const precoRaw =
        purchase.price && purchase.price.value !== undefined
          ? purchase.price.value
          : purchase.full_price && purchase.full_price.value !== undefined
            ? purchase.full_price.value
            : PRECO_CANTINHO_PDF;
      const valorNum = Number(precoRaw);
      const valor = Number.isFinite(valorNum) && valorNum >= 0 ? arredondar2(valorNum) : PRECO_CANTINHO_PDF;

      const prodLower = nomeProduto.toLowerCase();
      let produto = 'cantinho_pdf';
      let orderBump = false;
      if (prodLower.includes('combo')) {
        produto = 'combo_pintura';
        orderBump = true;
      } else if (prodLower.includes('guardi') || prodLower.includes('planeta')) {
        produto = 'guardioes_serie';
      }

      const pedidoId = existente ? existente.pedidoId : gerarPedidoId();
      const txid = transaction || gerarTxid();
      const tokenAcesso = gerarTokenAcesso(db);

      if (existente) {
        existente.status = 'PAGO';
        existente.tokenAcesso = tokenAcesso;
        existente.pagoEm = agora;
        existente.valor = valor;
      } else {
        db.pedidos.push({
          pedidoId,
          txid,
          nome,
          email,
          whatsapp,
          produto,
          descricaoProduto: nomeProduto,
          orderBump,
          valor,
          origem: 'HOTMART',
          chavePix: CHAVE_PIX,
          pixCopiaECola: null,
          status: 'PAGO',
          tokenAcesso,
          criadoEm: agora,
          pagoEm: agora,
        });
      }

      db.empresa.atividadeRecente.unshift({
        id: `LOG-${Date.now()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`,
        tipo: 'venda_hotmart',
        autor: 'Hotmart Webhook',
        agenteId: 'fiscal-financeiro',
        mensagem: `💰 VENDA HOTMART APROVADA! ${nome} comprou "${nomeProduto}" (R$ ${valor.toFixed(2)}) — Token ${tokenAcesso} liberado.`,
        criadoEm: agora,
      });
      if (db.empresa.atividadeRecente.length > 50) {
        db.empresa.atividadeRecente = db.empresa.atividadeRecente.slice(0, 50);
      }
      db.empresa.atualizadoEm = agora;
      salvarDb(db);

      enviarJson(res, 200, {
        ok: true,
        evento,
        pedidoId,
        tokenAcesso,
      });
      return;
    }

    if (evento === 'PURCHASE_REFUNDED' || evento === 'PURCHASE_CHARGEBACK') {
      const db = lerDb();
      const pedido = transaction ? db.pedidos.find((p) => p.txid === transaction) : null;

      if (pedido) {
        pedido.status = 'REVOGADO';
        pedido.tokenAcesso = null;
        pedido.revogadoEm = agora;

        db.empresa.atividadeRecente.unshift({
          id: `LOG-${Date.now()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`,
          tipo: 'revogacao_hotmart',
          autor: 'Hotmart Webhook',
          agenteId: 'fiscal-financeiro',
          mensagem: `⚠️ ${evento} Hotmart: pedido ${pedido.pedidoId} (tx ${transaction}) revogado automaticamente.`,
          criadoEm: agora,
        });
        if (db.empresa.atividadeRecente.length > 50) {
          db.empresa.atividadeRecente = db.empresa.atividadeRecente.slice(0, 50);
        }
        db.empresa.atualizadoEm = agora;
        salvarDb(db);
      }

      enviarJson(res, 200, {
        ok: true,
        evento,
        pedidoId: pedido ? pedido.pedidoId : null,
        tokenAcesso: null,
      });
      return;
    }

    enviarJson(res, 200, {
      ok: true,
      evento: evento || 'DESCONHECIDO',
      pedidoId: null,
      tokenAcesso: null,
    });
    return;
  }

  enviarJson(res, 404, { erro: 'Endpoint da API não encontrado.' });
}

// =============================
// Servidor HTTP
// =============================

const server = http.createServer(async (req, res) => {
  aplicarHeadersSeguranca(res);
  try {
    const host = req.headers.host || `localhost:${PORT}`;
    const urlObj = new URL(req.url || '/', `http://${host}`);

    if (urlObj.pathname.startsWith('/api/')) {
      await tratarApi(req, res, urlObj);
      return;
    }

    if (req.method !== 'GET' && req.method !== 'HEAD') {
      res.writeHead(405, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Método não permitido.');
      return;
    }

    servirArquivoEstatico(req, res, urlObj.pathname);
  } catch (err) {
    const status = err.statusCode || 500;
    console.error('[HTTP] Erro:', err);
    if (!res.headersSent) {
      enviarJson(res, status, {
        erro: status >= 500 ? 'Erro interno no servidor.' : err.message,
      });
    }
  }
});

if (require.main === module) {
  garantirEstruturaDb();
  server.listen(PORT, () => {
    console.log(`==============================================`);
    console.log(`  Editora Cantinho Criativo — Servidor rodando!`);
    console.log(`  URL: http://localhost:${PORT}`);
    console.log(`  Chave PIX: ${CHAVE_PIX}`);
    console.log(`  Banco local: ${DB_PATH}`);
    console.log(`==============================================`);
  });
}

module.exports = { server, lerDb, salvarDb };
