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
    .update(`${ADMIN_KEY}|${ADMIN_TOTP_SECRET}|lucrofacil-mei-session-v1`)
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
const PRECO_BASE = 29.90;
const PRECO_ORDER_BUMP = 44.80;
const PRECO_UPSELL = 47.00;
const PRECO_DELIVERY = 19.90;
const PRECO_CURRICULO = 14.90;
const PRECO_COMBO_TOTAL = 69.90;
const MAX_BODY_BYTES = 2 * 1024 * 1024; // 2 MB

const ROOT_DIR = __dirname;
const PUBLIC_DIR = path.resolve(ROOT_DIR, 'public');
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
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
  '.txt': 'text/plain; charset=utf-8',
  '.xml': 'application/xml; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
};

// =============================
// Persistência em ./data/db.json
// =============================

function criarEstadoInicialEmpresa() {
  const agora = new Date().toISOString();
  return {
    agentes: [
      {
        id: 'ceo-orquestrador',
        nome: 'Diretor Geral IA',
        cargo: 'CEO / Orquestrador Central',
        nivel: 1,
        superior: 'Chefe (Brandon)',
        status: 'OPERANDO 🟢',
        tarefaAtual: 'Coordenação da Expansão Multi-Produto e metas de faturamento PIX',
        progresso: 92,
        pontos: 120,
        advertencias: 0,
        premios: 2,
      },
      {
        id: 'estrategista-negocios',
        nome: 'Estrategista de Negócios',
        cargo: 'Diretoria de Produto & Funil',
        nivel: 2,
        superior: 'ceo-orquestrador',
        status: 'OPERANDO 🟢',
        tarefaAtual: 'Estruturação do Combo Empresa Total (R$ 69,90) e escada de valor',
        progresso: 88,
        pontos: 105,
        advertencias: 0,
        premios: 1,
      },
      {
        id: 'diretor-comercial',
        nome: 'Diretor Comercial & Growth',
        cargo: 'Aquisição & Conversão',
        nivel: 2,
        superior: 'ceo-orquestrador',
        status: 'OPERANDO 🟢',
        tarefaAtual: 'Otimização da taxa de conversão da Loja Oficial e Upsell Pós-Compra',
        progresso: 85,
        pontos: 100,
        advertencias: 0,
        premios: 1,
      },
      {
        id: 'cto-arquitetura',
        nome: 'CTO / Arquiteto de Sistemas',
        cargo: 'Diretoria de Tecnologia',
        nivel: 2,
        superior: 'ceo-orquestrador',
        status: 'OPERANDO 🟢',
        tarefaAtual: 'Governança de deploy 1-clique (Render/Docker) e uptime 99.9%',
        progresso: 95,
        pontos: 115,
        advertencias: 0,
        premios: 2,
      },
      {
        id: 'corregedor-qa',
        nome: 'Corregedor QA',
        cargo: 'Qualidade, Auditoria & Punições',
        nivel: 2,
        superior: 'ceo-orquestrador',
        status: 'AUDITANDO 🔍',
        tarefaAtual: 'Inspeção contínua de segurança, sanitização e cobertura E2E',
        progresso: 94,
        pontos: 110,
        advertencias: 0,
        premios: 1,
      },
      {
        id: 'fiscal-financeiro',
        nome: 'Fiscal Financeiro',
        cargo: 'Auditoria PIX, Margens & Caixa',
        nivel: 2,
        superior: 'ceo-orquestrador',
        status: 'AUDITANDO 🔍',
        tarefaAtual: 'Conferência de BR Code EMV/CRC16 para brandon-rei@hotmail.com',
        progresso: 96,
        pontos: 115,
        advertencias: 0,
        premios: 2,
      },
      {
        id: 'comite-merito',
        nome: 'Comitê de Mérito & RH',
        cargo: 'Bonificações & Performance',
        nivel: 2,
        superior: 'ceo-orquestrador',
        status: 'OPERANDO 🟢',
        tarefaAtual: 'Avaliação de pontuação e premiação dos agentes de alta entrega',
        progresso: 82,
        pontos: 95,
        advertencias: 0,
        premios: 1,
      },
      {
        id: 'eng-backend',
        nome: 'Engenheiro Back-end',
        cargo: 'API Node.js, PIX EMV & Deploy',
        nivel: 3,
        superior: 'cto-arquitetura',
        status: 'DESTAQUE 🏆',
        tarefaAtual: 'Checkout Multi-Produto (5 ofertas) e API da Sala de Guerra',
        progresso: 98,
        pontos: 130,
        advertencias: 0,
        premios: 3,
      },
      {
        id: 'eng-frontend',
        nome: 'Engenheiro Front-end',
        cargo: 'UI/UX, Loja & Apps Web',
        nivel: 3,
        superior: 'cto-arquitetura',
        status: 'OPERANDO 🟢',
        tarefaAtual: 'Construção das interfaces /loja, /empresa, /delivery e /curriculo',
        progresso: 90,
        pontos: 110,
        advertencias: 0,
        premios: 2,
      },
      {
        id: 'copywriter-vendas',
        nome: 'Copywriter de Conversão',
        cargo: 'Páginas de Vendas, Upsell & Ofertas',
        nivel: 3,
        superior: 'diretor-comercial',
        status: 'OPERANDO 🟢',
        tarefaAtual: 'Headlines de alta conversão para Delivery Pro e Currículo ATS',
        progresso: 87,
        pontos: 100,
        advertencias: 0,
        premios: 1,
      },
      {
        id: 'gestor-trafego',
        nome: 'Gestor de Tráfego & Social',
        cargo: 'Reels, Anúncios & Orgânico',
        nivel: 3,
        superior: 'diretor-comercial',
        status: 'ACELERANDO ⚡',
        tarefaAtual: 'Roteiros virais para MEIs, donos de delivery e profissionais',
        progresso: 84,
        pontos: 95,
        advertencias: 0,
        premios: 1,
      },
      {
        id: 'designer-produto',
        nome: 'Designer de Produtos Digitais',
        cargo: 'Delivery Pro, Currículo ATS & Prompts',
        nivel: 3,
        superior: 'estrategista-negocios',
        status: 'OPERANDO 🟢',
        tarefaAtual: 'Refinamento dos templates e calculadoras dos 4 produtos digitais',
        progresso: 89,
        pontos: 105,
        advertencias: 0,
        premios: 1,
      },
      {
        id: 'suporte-sucesso',
        nome: 'Especialista em Sucesso do Cliente',
        cargo: 'Onboarding, WhatsApp & Garantia',
        nivel: 3,
        superior: 'diretor-comercial',
        status: 'OPERANDO 🟢',
        tarefaAtual: 'Atendimento imediato, liberação de tokens e garantia de 7 dias',
        progresso: 91,
        pontos: 100,
        advertencias: 0,
        premios: 1,
      },
      {
        id: 'agente-seo-trafego',
        nome: 'Agente de Tráfego Orgânico & SEO',
        cargo: 'Captação Google & SEO (Sem WhatsApp/Face)',
        nivel: 4,
        superior: 'gerente-agentes',
        status: 'TRABALHANDO',
        tarefaAtual: 'Otimizando /guias, sitemap.xml e funis orgânicos Google para /loja',
        progresso: 92,
        pontos: 115,
        advertencias: 0,
        premios: 1,
      },
      {
        id: 'agente-seguranca',
        nome: 'Agente de Segurança (CISO)',
        cargo: '2FA TOTP, Anti-BruteForce & Blindagem',
        nivel: 3,
        superior: 'gerente-agentes',
        status: 'DESTAQUE 🏆',
        tarefaAtual: 'Blindagem 2FA TOTP + Rate Limit + HSTS ativos em produção',
        progresso: 100,
        pontos: 135,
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
        tarefaAtual: 'Cobrando todos os 15 funcionários sem parar até bater a meta PIX!',
        progresso: 100,
        pontos: 130,
        advertencias: 0,
        premios: 1,
      },
    ],
    atividadeRecente: [
      {
        id: 'LOG-INIT-1',
        tipo: 'sistema',
        autor: 'Diretor Geral IA',
        agenteId: 'ceo-orquestrador',
        mensagem: 'Ciclo 3 iniciado: Loja Multi-Produto e Mapa Vivo da Empresa operacionais.',
        criadoEm: agora,
      },
      {
        id: 'LOG-INIT-2',
        tipo: 'auditoria',
        autor: 'Fiscal Financeiro',
        agenteId: 'fiscal-financeiro',
        mensagem: 'Chave PIX brandon-rei@hotmail.com validada em todos os 5 produtos do catálogo.',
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
      dadosUsuarios: {},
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
    const empresaValida =
      parsed.empresa &&
      Array.isArray(parsed.empresa.agentes) &&
      parsed.empresa.agentes.length >= 13;

    let empresa;
    if (empresaValida) {
      const agentes = [...parsed.empresa.agentes];
      const padraoInicial = criarEstadoInicialEmpresa().agentes;
      const idsObrigatorios = ['agente-seo-trafego', 'agente-seguranca', 'cobrador-implacavel'];
      for (const idObrig of idsObrigatorios) {
        if (!agentes.some((a) => a && a.id === idObrig)) {
          const padraoAgente = padraoInicial.find((a) => a.id === idObrig);
          if (padraoAgente) {
            agentes.push(padraoAgente);
          }
        }
      }
      empresa = {
        agentes,
        atividadeRecente: Array.isArray(parsed.empresa.atividadeRecente)
          ? parsed.empresa.atividadeRecente
          : [],
        atualizadoEm: parsed.empresa.atualizadoEm || new Date().toISOString(),
      };
    } else {
      empresa = criarEstadoInicialEmpresa();
    }

    return {
      pedidos: Array.isArray(parsed.pedidos) ? parsed.pedidos : [],
      dadosUsuarios:
        parsed.dadosUsuarios && typeof parsed.dadosUsuarios === 'object'
          ? parsed.dadosUsuarios
          : {},
      empresa,
    };
  } catch (err) {
    console.error('[DB] Erro ao ler db.json, reinicializando estrutura:', err.message);
    return {
      pedidos: [],
      dadosUsuarios: {},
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
  return `LM${parteTempo}${parteRand}`.slice(0, 25);
}

function gerarTokenAcesso(db) {
  const existentes = new Set(db.pedidos.map((p) => p.tokenAcesso).filter(Boolean));
  let token;
  do {
    const b1 = crypto.randomBytes(3).toString('hex').toUpperCase();
    const b2 = crypto.randomBytes(3).toString('hex').toUpperCase();
    token = `LM-${b1}-${b2}`;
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

function validarTokenApp(tokenBruto, db) {
  const token = String(tokenBruto || '').trim();
  if (!token) return null;

  if (token.toUpperCase() === 'DEMO') {
    return {
      valido: true,
      modo: 'DEMO',
      chaveDados: 'DEMO',
      nome: 'Visitante Demonstração',
      email: 'demo@lucrofacilmei.com.br',
      orderBump: false,
      produto: 'principal',
      pedidoId: null,
    };
  }

  const pedido = db.pedidos.find(
    (p) => p.status === 'PAGO' && p.tokenAcesso && p.tokenAcesso === token
  );

  if (!pedido) return null;

  return {
    valido: true,
    modo: 'PRO',
    chaveDados: pedido.tokenAcesso,
    nome: pedido.nome,
    email: pedido.email,
    orderBump: Boolean(pedido.orderBump),
    produto: pedido.produto || 'principal',
    pedidoId: pedido.pedidoId,
  };
}

function sanitizarTexto(valor, maxLen = 300) {
  return String(valor ?? '')
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
    .replace(/[<>]/g, '')
    .trim()
    .slice(0, maxLen);
}

function sanitizarLancamentos(lista) {
  return lista.map((item, idx) => {
    const obj = item && typeof item === 'object' ? item : {};
    const tipo = String(obj.tipo || 'entrada').toLowerCase() === 'saida' ? 'saida' : 'entrada';
    const categoria = obj.categoria === 'Retirada Pessoal' ? 'Retirada Pessoal' : 'Negócio';
    const valorNum = Number(obj.valor);
    return {
      id: sanitizarTexto(obj.id || `mov_${idx}_${Date.now()}`, 64),
      tipo,
      categoria,
      descricao: sanitizarTexto(obj.descricao || 'Movimentação', 200),
      valor: Number.isFinite(valorNum) && valorNum >= 0 ? arredondar2(valorNum) : 0,
      data: sanitizarTexto(obj.data || new Date().toISOString().slice(0, 10), 20),
    };
  });
}

function sanitizarOrcamentos(lista) {
  return lista.map((item, idx) => {
    const obj = item && typeof item === 'object' ? item : {};
    const valorNum = Number(obj.valor ?? obj.valorTotal);
    const validadeNum = parseInt(obj.validade, 10);
    const stRaw = String(obj.status || 'Enviado').toLowerCase();
    const status =
      stRaw === 'aprovado' ? 'Aprovado' : stRaw === 'recusado' ? 'Recusado' : 'Enviado';

    return {
      id: sanitizarTexto(obj.id || `orc_${idx}_${Date.now()}`, 64),
      cliente: sanitizarTexto(obj.cliente || 'Cliente', 120),
      telefone: sanitizarTexto(obj.telefone || obj.whatsapp || '', 40),
      itens: sanitizarTexto(
        typeof obj.itens === 'string' ? obj.itens : obj.servico || '',
        2000
      ),
      valor: Number.isFinite(valorNum) && valorNum >= 0 ? arredondar2(valorNum) : 0,
      validade: Number.isFinite(validadeNum) && validadeNum > 0 ? Math.min(validadeNum, 365) : 7,
      empresa: sanitizarTexto(obj.empresa || '', 120),
      pix: sanitizarTexto(obj.pix || '', 120),
      status,
      criadoEm: sanitizarTexto(obj.criadoEm || new Date().toISOString().slice(0, 10), 30),
    };
  });
}

function sanitizarDas(lista, anoPadrao) {
  return lista.slice(0, 24).map((item, idx) => {
    const obj = item && typeof item === 'object' ? item : {};
    const mesNum = String((idx % 12) + 1).padStart(2, '0');
    return {
      competencia: sanitizarTexto(obj.competencia || `${mesNum}/${anoPadrao}`, 20),
      key: sanitizarTexto(obj.key || `${anoPadrao}-${idx % 12}`, 20),
      pago: Boolean(obj.pago),
    };
  });
}

function sanitizarPerfil(perfilInput, atual) {
  const base = atual && typeof atual === 'object' ? atual : {};
  const src = perfilInput && typeof perfilInput === 'object' ? perfilInput : {};
  const resultado = { ...base };
  const camposTexto = [
    'nomeNegocio',
    'responsavel',
    'cnpj',
    'categoriaMei',
    'telefone',
    'email',
    'cidade',
    'chavePix',
  ];
  for (const campo of camposTexto) {
    if (src[campo] !== undefined) {
      resultado[campo] = sanitizarTexto(src[campo], 150);
    }
  }
  if (src.limiteAnual !== undefined) {
    const lim = Number(src.limiteAnual);
    if (Number.isFinite(lim) && lim > 0) {
      resultado.limiteAnual = arredondar2(lim);
    }
  }
  return resultado;
}

function criarDas12Meses(ano, mesesPagos = []) {
  const pagosSet = new Set(mesesPagos);
  return Array.from({ length: 12 }, (_, idx) => {
    const mesNum = String(idx + 1).padStart(2, '0');
    return {
      competencia: `${mesNum}/${ano}`,
      key: `${ano}-${idx}`,
      pago: pagosSet.has(idx),
    };
  });
}

function criarDadosIniciais(sessao) {
  const hoje = new Date();
  const ano = hoje.getFullYear();
  const mes = String(hoje.getMonth() + 1).padStart(2, '0');
  const dia = String(hoje.getDate()).padStart(2, '0');
  const hojeIso = `${ano}-${mes}-${dia}`;

  if (sessao.modo === 'PRO') {
    return {
      perfil: {
        nomeNegocio: `MEI de ${sessao.nome || 'Empreendedor'}`,
        responsavel: sessao.nome || 'Empreendedor MEI',
        cnpj: '',
        categoriaMei: 'Comércio e Serviços',
        telefone: '',
        email: sessao.email || '',
        cidade: '',
        chavePix: '',
        limiteAnual: 81000,
      },
      lancamentos: [],
      orcamentos: [],
      das: criarDas12Meses(ano, []),
    };
  }

  // Modo DEMO: dados realistas alinhados ao front-end
  const mesAtualIdx = hoje.getMonth();
  const mesesPagosDemo = [];
  for (let i = 0; i < Math.min(mesAtualIdx, 3); i += 1) {
    mesesPagosDemo.push(i);
  }
  if (mesesPagosDemo.length === 0) {
    mesesPagosDemo.push(0);
  }

  return {
    perfil: {
      nomeNegocio: 'Studio & Serviços Exemplo MEI',
      responsavel: 'Visitante Demonstração',
      cnpj: '48.219.654/0001-12',
      categoriaMei: 'Comércio e Serviços',
      telefone: '(11) 99876-5432',
      email: 'demo@lucrofacilmei.com.br',
      cidade: 'São Paulo - SP',
      chavePix: 'meu-pix@email.com',
      limiteAnual: 81000,
    },
    lancamentos: [
      {
        id: 'LANC-001',
        tipo: 'entrada',
        categoria: 'Negócio',
        descricao: 'Projeto Cliente Ana Paula',
        valor: 1850.0,
        data: `${ano}-${mes}-04`,
      },
      {
        id: 'LANC-002',
        tipo: 'entrada',
        categoria: 'Negócio',
        descricao: 'Consultoria Mensal Loja Central',
        valor: 2400.0,
        data: `${ano}-${mes}-09`,
      },
      {
        id: 'LANC-003',
        tipo: 'saida',
        categoria: 'Negócio',
        descricao: 'Compra de insumos e materiais',
        valor: 620.0,
        data: `${ano}-${mes}-10`,
      },
      {
        id: 'LANC-004',
        tipo: 'saida',
        categoria: 'Retirada Pessoal',
        descricao: 'Pró-labore / Retirada semanal',
        valor: 900.0,
        data: `${ano}-${mes}-12`,
      },
      {
        id: 'LANC-005',
        tipo: 'entrada',
        categoria: 'Negócio',
        descricao: 'Manutenção Expressa #102',
        valor: 1450.0,
        data: hojeIso,
      },
    ],
    orcamentos: [
      {
        id: 'ORC-101',
        cliente: 'Marcos Vinícius',
        telefone: '(11) 98888-7766',
        itens: 'Pacote completo de manutenção + revisão preventiva com garantia de 90 dias.',
        valor: 890.0,
        validade: 7,
        empresa: 'Studio & Serviços Exemplo MEI',
        pix: 'meu-pix@email.com',
        status: 'Enviado',
        criadoEm: hojeIso,
      },
      {
        id: 'ORC-102',
        cliente: 'Ana Paula Costa',
        telefone: '(11) 97777-5544',
        itens: 'Implementação completa conforme briefing aprovado + suporte pós-entrega.',
        valor: 1850.0,
        validade: 7,
        empresa: 'Studio & Serviços Exemplo MEI',
        pix: 'meu-pix@email.com',
        status: 'Aprovado',
        criadoEm: `${ano}-${mes}-04`,
      },
    ],
    das: criarDas12Meses(ano, mesesPagosDemo),
  };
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

function servirArquivoEstatico(req, res, pathname) {
  // Mapeamento de rotas amigáveis
  let caminhoRelativo;
  if (pathname === '/' || pathname === '/index.html') {
    caminhoRelativo = 'index.html';
  } else if (pathname === '/app' || pathname === '/app/') {
    caminhoRelativo = 'app.html';
  } else if (pathname === '/admin' || pathname === '/admin/') {
    caminhoRelativo = 'admin.html';
  } else if (pathname === '/upsell' || pathname === '/upsell/') {
    caminhoRelativo = 'upsell.html';
  } else if (pathname === '/prompts' || pathname === '/prompts/') {
    caminhoRelativo = 'prompts.html';
  } else if (pathname === '/empresa' || pathname === '/empresa/') {
    caminhoRelativo = 'empresa.html';
  } else if (pathname === '/loja' || pathname === '/loja/') {
    caminhoRelativo = 'loja.html';
  } else if (pathname === '/delivery' || pathname === '/delivery/') {
    caminhoRelativo = 'delivery.html';
  } else if (pathname === '/curriculo' || pathname === '/curriculo/') {
    caminhoRelativo = 'curriculo.html';
  } else if (pathname === '/guias' || pathname === '/guias/') {
    caminhoRelativo = 'guias.html';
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

  const caminhoAbsoluto = path.resolve(PUBLIC_DIR, caminhoRelativo);

  // Proteção rigorosa contra Path Traversal
  if (
    caminhoAbsoluto !== PUBLIC_DIR &&
    !caminhoAbsoluto.startsWith(PUBLIC_DIR + path.sep)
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

    res.writeHead(200, {
      'Content-Type': contentType,
      'Content-Length': stats.size,
      'X-Content-Type-Options': 'nosniff',
    });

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
      servico: 'LucroFácil MEI',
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
    const nome = String(body.nome || '').trim();
    const email = String(body.email || '').trim().toLowerCase();
    const whatsapp = String(body.whatsapp || '').trim();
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

    const produtoInput = String(body.produto || 'principal').trim().toLowerCase();
    let produto = 'principal';
    let orderBumpEfetivo = false;
    let descricaoProduto = 'LucroFácil MEI';
    let valor = PRECO_BASE;

    if (produtoInput === 'upsell') {
      produto = 'upsell';
      descricaoProduto = 'Pack Turbo IA MEI';
      valor = PRECO_UPSELL;
    } else if (produtoInput === 'delivery') {
      produto = 'delivery';
      descricaoProduto = 'Cardápio & Preço Delivery Pro';
      valor = PRECO_DELIVERY;
    } else if (produtoInput === 'curriculo') {
      produto = 'curriculo';
      descricaoProduto = 'Currículo Blindado ATS';
      valor = PRECO_CURRICULO;
    } else if (produtoInput === 'combo_total') {
      produto = 'combo_total';
      orderBumpEfetivo = true;
      descricaoProduto = 'Combo Empresa Total — Todos os 4 Produtos';
      valor = PRECO_COMBO_TOTAL;
    } else {
      produto = 'principal';
      orderBumpEfetivo = orderBump;
      descricaoProduto = orderBumpEfetivo
        ? 'LucroFácil MEI + Order Bump'
        : 'LucroFácil MEI';
      valor = orderBumpEfetivo ? PRECO_ORDER_BUMP : PRECO_BASE;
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
      produto: pedido.produto || 'principal',
      descricaoProduto: pedido.descricaoProduto || 'LucroFácil MEI',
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
      conta: 'brandon@lucrofacilmei.com.br',
      emissor: 'LucroFacil MEI Admin',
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

    let pagos = 0;
    let pendentes = 0;
    let revogados = 0;
    let receitaConfirmada = 0;
    let receitaPendente = 0;

    for (const p of pedidosOrdenados) {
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

    enviarJson(res, 200, {
      pedidos: pedidosOrdenados,
      resumo: {
        totalPedidos: pedidosOrdenados.length,
        pagos,
        pendentes,
        revogados,
        receitaConfirmada: arredondar2(receitaConfirmada),
        receitaPendente: arredondar2(receitaPendente),
      },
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
      nome: sessao.nome,
      email: sessao.email,
      orderBump: sessao.orderBump,
      produto: sessao.produto || 'principal',
      pedidoId: sessao.pedidoId,
    });
    return;
  }

  // GET /api/app/dados?token=...
  if (method === 'GET' && pathname === '/api/app/dados') {
    const token = searchParams.get('token');
    const db = lerDb();
    const sessao = validarTokenApp(token, db);

    if (!sessao) {
      enviarJson(res, 401, { erro: 'Token inválido ou não autorizado.' });
      return;
    }

    if (sessao.modo === 'DEMO') {
      enviarJson(res, 200, criarDadosIniciais(sessao));
      return;
    }

    const salvo = db.dadosUsuarios[sessao.chaveDados];
    if (salvo) {
      enviarJson(res, 200, salvo);
      return;
    }

    const iniciais = criarDadosIniciais(sessao);
    enviarJson(res, 200, iniciais);
    return;
  }

  // POST /api/app/dados?token=...
  if (method === 'POST' && pathname === '/api/app/dados') {
    const token = searchParams.get('token');
    const db = lerDb();
    const sessao = validarTokenApp(token, db);

    if (!sessao) {
      enviarJson(res, 401, { erro: 'Token inválido ou não autorizado.' });
      return;
    }

    if (sessao.modo === 'DEMO') {
      enviarJson(res, 200, { ok: true, modo: 'DEMO', persistido: false });
      return;
    }

    const body = await lerCorpoJson(req);

    if (body.lancamentos !== undefined) {
      if (!Array.isArray(body.lancamentos)) {
        enviarJson(res, 400, { erro: 'Campo lancamentos deve ser um array.' });
        return;
      }
      if (body.lancamentos.length > 500) {
        enviarJson(res, 400, { erro: 'Limite máximo de 500 lançamentos excedido.' });
        return;
      }
    }

    if (body.orcamentos !== undefined) {
      if (!Array.isArray(body.orcamentos)) {
        enviarJson(res, 400, { erro: 'Campo orcamentos deve ser um array.' });
        return;
      }
      if (body.orcamentos.length > 500) {
        enviarJson(res, 400, { erro: 'Limite máximo de 500 orçamentos excedido.' });
        return;
      }
    }

    const atual = db.dadosUsuarios[sessao.chaveDados] || criarDadosIniciais(sessao);
    const anoAtual = new Date().getFullYear();

    const novoEstado = {
      lancamentos:
        body.lancamentos !== undefined
          ? sanitizarLancamentos(body.lancamentos)
          : atual.lancamentos,
      orcamentos:
        body.orcamentos !== undefined
          ? sanitizarOrcamentos(body.orcamentos)
          : atual.orcamentos,
      das: Array.isArray(body.das) ? sanitizarDas(body.das, anoAtual) : atual.das,
      perfil:
        body.perfil && typeof body.perfil === 'object'
          ? sanitizarPerfil(body.perfil, atual.perfil)
          : atual.perfil,
      atualizadoEm: new Date().toISOString(),
    };

    db.dadosUsuarios[sessao.chaveDados] = novoEstado;
    salvarDb(db);

    enviarJson(res, 200, { ok: true });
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
          `ORDEM GERAL DO CHEFE: Todos os ${db.empresa.agentes.length} agentes em ritmo máximo de execução e vendas!`,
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
    console.log(`  LucroFácil MEI — Servidor rodando!`);
    console.log(`  URL: http://localhost:${PORT}`);
    console.log(`  Chave PIX: ${CHAVE_PIX}`);
    console.log(`  Banco local: ${DB_PATH}`);
    console.log(`==============================================`);
  });
}

module.exports = { server, lerDb, salvarDb };
