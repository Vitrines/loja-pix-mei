/* ==========================================================================
   LucroFácil MEI — Aplicação Web Completa (5 Módulos Integrados)
   ========================================================================== */

(function () {
  'use strict';

  const TETO_MEI_ANUAL = 81000;
  const MESES = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];
  const ANO_ATUAL = new Date().getFullYear();

  const DASN_ITENS = [
    { id: 'dasn_1', titulo: '1. Somar Receita Bruta Anual de Serviços', desc: 'Some todas as entradas de prestação de serviços do ano anterior (com ou sem nota fiscal).' },
    { id: 'dasn_2', titulo: '2. Somar Receita Bruta Anual de Comércio/Indústria', desc: 'Separe o total faturado com venda de produtos/mercadorias (se aplicável ao seu CNAE).' },
    { id: 'dasn_3', titulo: '3. Conferir o Teto Anual de R$ 81.000,00', desc: 'Verifique se o faturamento total ficou dentro do limite (ou proporcional aos meses de abertura do CNPJ).' },
    { id: 'dasn_4', titulo: '4. Conferir Notas Fiscais Emitidas (NFS-e / NF-e)', desc: 'Garanta que o valor declarado seja igual ou superior à soma de todas as notas emitidas no ano.' },
    { id: 'dasn_5', titulo: '5. Informar se possuiu Empregado Registrado', desc: 'Marque corretamente Sim ou Não para funcionário contratado durante o ano-calendário.' },
    { id: 'dasn_6', titulo: '6. Acessar o Portal oficial do Simples Nacional (DASN-SIMEI)', desc: 'Entre em gov.br / Simples Nacional usando seu CNPJ e selecione o ano-calendário correto.' },
    { id: 'dasn_7', titulo: '7. Transmitir até 31 de Maio e Baixar o Recibo em PDF', desc: 'Evite a multa mínima de R$ 50,00 por atraso enviando antes do prazo final.' },
    { id: 'dasn_8', titulo: '8. Guardar Recibo DASN + Relatórios Mensais por 5 Anos', desc: 'Arquive na nuvem e em pasta local o recibo da declaração e o CSV do seu Caixa MEI.' }
  ];

  const SCRIPTS_WHATSAPP = [
    {
      id: 1,
      categoria: 'Orçamento',
      titulo: 'Envio de Orçamento Profissional',
      texto: 'Olá, [CLIENTE]! Tudo bem? 😊\n\nConforme conversamos, preparei seu orçamento completo com todo carinho. Ele tem validade de 7 dias e já inclui tudo o que você precisa para ter o melhor resultado.\n\nQualquer dúvida, estou à disposição por aqui!\nAbraço, [SEU NOME].'
    },
    {
      id: 2,
      categoria: 'Orçamento',
      titulo: 'Orçamento com Condição Especial no PIX',
      texto: 'Oi, [CLIENTE]! Passando para te enviar a proposta certinha.\n\nPara facilitar, consegui liberar uma condição especial para pagamento à vista no PIX (já com desconto aplicado). Se preferir no cartão, também consigo parcelar!\n\nMe avisa qual opção fica melhor para você para já reservarmos sua vaga. — [SEU NOME]'
    },
    {
      id: 3,
      categoria: 'Follow-up',
      titulo: 'Follow-up Leve (24h após orçamento)',
      texto: 'Olá, [CLIENTE], tudo certo? 😊\n\nPassando rapidinho só para confirmar se você recebeu o orçamento certinho e se ficou alguma dúvida sobre os detalhes ou prazo.\n\nEstou com a agenda da semana quase fechando e queria garantir prioridade para você! — [SEU NOME]'
    },
    {
      id: 4,
      categoria: 'Follow-up',
      titulo: 'Follow-up de Agenda (3 dias depois)',
      texto: 'Oi, [CLIENTE]! Tudo bem?\n\nEstou organizando minha agenda dos próximos dias e lembrei do seu projeto. Você ainda pretende seguir com ele esta semana ou prefere deixar para o próximo mês?\n\nMe dá um retorno rapidinho só para eu me programar por aqui. Obrigado! — [SEU NOME]'
    },
    {
      id: 5,
      categoria: 'Follow-up',
      titulo: 'Reativação de Cliente Sumido',
      texto: 'Olá, [CLIENTE]! Quanto tempo! Tudo bem por aí?\n\nVi aqui que faz um tempinho desde o nosso último atendimento e passei para saber se você está precisando de algo novo por agora.\n\nPara clientes antigos eu sempre separo uma condição especial. Se precisar, é só me chamar! — [SEU NOME]'
    },
    {
      id: 6,
      categoria: 'Quebra de Objeção',
      titulo: 'Quando o cliente diz "Está caro"',
      texto: 'Entendo perfeitamente, [CLIENTE]! Olhar o preço faz total sentido.\n\nO que faz diferença no nosso trabalho é que você não tem dor de cabeça depois: usamos material/processo de primeira, cumprimos o prazo combinado e você tem garantia direta comigo.\n\nSe quiser, podemos ajustar o escopo ou facilitar a forma de pagamento para caber certinho no seu bolso. O que acha? — [SEU NOME]'
    },
    {
      id: 7,
      categoria: 'Quebra de Objeção',
      titulo: 'Quando o cliente diz "Vou pensar"',
      texto: 'Claro, [CLIENTE], fique super à vontade para avaliar com calma! 😊\n\nSó para eu conseguir te ajudar melhor: ficou alguma dúvida sobre o prazo, forma de pagamento ou sobre o que está incluso?\n\nSe puder me dizer, já esclareço agora para facilitar sua decisão. — [SEU NOME]'
    },
    {
      id: 8,
      categoria: 'Quebra de Objeção',
      titulo: 'Quando pede desconto além do limite',
      texto: 'Oi, [CLIENTE]! Eu gostaria muito de conseguir baixar mais, mas esse valor já está bem enxuto para manter a qualidade e a garantia que você merece.\n\nO que eu consigo fazer por você é manter esse preço especial no PIX ou facilitar em 2x (entrada + entrega). Assim fica bom para os dois lados! Fechamos? — [SEU NOME]'
    },
    {
      id: 9,
      categoria: 'Cobrança',
      titulo: 'Lembrete Educado no Dia do Vencimento',
      texto: 'Olá, [CLIENTE]! Tudo bem?\n\nPassando apenas para lembrar com carinho que o pagamento referente ao nosso serviço/pedido vence hoje. 😊\n\nSe precisar que eu reenvie a chave PIX ou o comprovante, é só me avisar por aqui. Muito obrigado pela confiança! — [SEU NOME]'
    },
    {
      id: 10,
      categoria: 'Cobrança',
      titulo: 'Cobrança Profissional (Após Atraso)',
      texto: 'Olá, [CLIENTE], espero que esteja tudo bem.\n\nNotei aqui no meu controle que o pagamento combinado ainda ficou em aberto. Sei que na correria do dia a dia acaba passando despercebido!\n\nConsegue me confirmar para quando podemos agendar o acerto no PIX? Fico no aguardo, obrigado. — [SEU NOME]'
    },
    {
      id: 11,
      categoria: 'Pós-venda',
      titulo: 'Confirmação de Satisfação + Pedido de Indicação',
      texto: 'Oi, [CLIENTE]! Tudo certinho?\n\nPassando para saber se ficou tudo 100% do jeito que você esperava com o nosso trabalho. Sua opinião é muito importante para mim!\n\nSe você gostou e lembrar de algum amigo ou familiar que precise, vou ficar muito feliz com a sua indicação. Muito obrigado! — [SEU NOME]'
    },
    {
      id: 12,
      categoria: 'Pós-venda',
      titulo: 'Pedido de Avaliação / Depoimento',
      texto: 'Olá, [CLIENTE]! Foi um prazer atender você! 🙌\n\nComo trabalho de forma independente (MEI), cada depoimento ajuda muito meu negócio a crescer. Você poderia me mandar em 1 frase o que achou do atendimento?\n\nDesde já agradeço demais pela força! — [SEU NOME]'
    }
  ];

  // Estado Global
  const params = new URLSearchParams(window.location.search);
  const TOKEN = (params.get('token') || 'DEMO').trim() || 'DEMO';
  const STORAGE_KEY = `lucrofacil_mei_dados_${TOKEN}`;

  let modoDemo = TOKEN.toUpperCase() === 'DEMO';
  let hasOrderBump = false;
  let saveTimeout = null;
  let categoriaScriptAtual = 'Todos';
  let tipoPrecificacao = 'servico';
  let ultimoCalculo = null;

  let state = {
    config: {
      empresa: 'Meu Negócio MEI',
      chavePix: '',
      cnpj: '',
      cidade: 'São Paulo - SP',
      dasnChecklist: {}
    },
    movimentacoes: [],
    orcamentos: [],
    dasPagos: {}
  };

  // Helpers
  const $ = (sel) => document.querySelector(sel);
  const $$ = (sel) => Array.from(document.querySelectorAll(sel));

  function formatBRL(val) {
    return Number(val || 0).toLocaleString('pt-BR', {
      style: 'currency',
      currency: 'BRL'
    });
  }

  function escapeHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function formatDateBR(iso) {
    if (!iso) return '-';
    const parts = String(iso).slice(0, 10).split('-');
    if (parts.length !== 3) return iso;
    return `${parts[2]}/${parts[1]}/${parts[0]}`;
  }

  function todayISO() {
    const d = new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }

  function showToast(msg, type = 'success') {
    const container = $('#toast-container');
    if (!container) return;
    const el = document.createElement('div');
    el.className = `toast ${type === 'error' ? 'toast-error' : type === 'gold' ? 'toast-gold' : ''}`;
    el.textContent = msg;
    container.appendChild(el);
    setTimeout(() => {
      el.style.opacity = '0';
      el.style.transform = 'translateY(10px)';
      el.style.transition = 'all 0.25s ease';
      setTimeout(() => el.remove(), 260);
    }, 3200);
  }

  async function copiarTexto(texto) {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(texto);
      return true;
    }
    const ta = document.createElement('textarea');
    ta.value = texto;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.focus();
    ta.select();
    const ok = document.execCommand('copy');
    ta.remove();
    return ok;
  }

  function setSyncStatus(text, isLocal = false) {
    const side = $('#sync-status');
    const pill = $('#mobile-sync-pill');
    if (side) side.textContent = text;
    if (pill) {
      pill.textContent = text;
      pill.className = `badge ${isLocal ? 'badge-gold' : 'badge-emerald'}`;
    }
  }

  // Dados iniciais realistas para DEMO
  function criarDadosDemo() {
    const hoje = todayISO();
    const mesPrefix = hoje.slice(0, 7);
    return {
      config: {
        empresa: 'Studio & Serviços MEI',
        chavePix: 'meu-pix@email.com'
      },
      movimentacoes: [
        { id: 'm1', tipo: 'entrada', categoria: 'Negócio', descricao: 'Projeto Cliente Ana Paula', valor: 1850.00, data: `${mesPrefix}-04` },
        { id: 'm2', tipo: 'entrada', categoria: 'Negócio', descricao: 'Consultoria Mensal Loja Central', valor: 2400.00, data: `${mesPrefix}-09` },
        { id: 'm3', tipo: 'saida', categoria: 'Negócio', descricao: 'Compra de insumos e materiais', valor: 620.00, data: `${mesPrefix}-10` },
        { id: 'm4', tipo: 'saida', categoria: 'Retirada Pessoal', descricao: 'Pró-labore / Retirada semanal', valor: 900.00, data: `${mesPrefix}-12` },
        { id: 'm5', tipo: 'entrada', categoria: 'Negócio', descricao: 'Manutenção Expressa #102', valor: 1450.00, data: hoje }
      ],
      orcamentos: [
        {
          id: 'o1',
          cliente: 'Marcos Vinícius',
          telefone: '(11) 98888-7766',
          itens: 'Pacote completo de manutenção + revisão preventiva com garantia de 90 dias.',
          valor: 890.00,
          validade: 7,
          pix: 'meu-pix@email.com',
          empresa: 'Studio & Serviços MEI',
          status: 'Enviado',
          criadoEm: hoje
        },
        {
          id: 'o2',
          cliente: 'Ana Paula Costa',
          telefone: '(11) 97777-5544',
          itens: 'Implementação completa conforme briefing aprovado.',
          valor: 1850.00,
          validade: 7,
          pix: 'meu-pix@email.com',
          empresa: 'Studio & Serviços MEI',
          status: 'Aprovado',
          criadoEm: `${mesPrefix}-04`
        }
      ],
      dasPagos: {
        [`${ANO_ATUAL}-0`]: true,
        [`${ANO_ATUAL}-1`]: true,
        [`${ANO_ATUAL}-2`]: true
      }
    };
  }

  // Conversão bidirecional entre estado do front-end e contrato do server.js
  function serializarParaApi() {
    const dasArray = MESES.map((_, idx) => {
      const mesNum = String(idx + 1).padStart(2, '0');
      const key = `${ANO_ATUAL}-${idx}`;
      return {
        competencia: `${mesNum}/${ANO_ATUAL}`,
        key,
        pago: Boolean(state.dasPagos[key])
      };
    });

    return {
      perfil: {
        nomeNegocio: state.config.empresa || 'Meu Negócio MEI',
        chavePix: state.config.chavePix || '',
        cnpj: state.config.cnpj || '',
        cidade: state.config.cidade || 'São Paulo - SP',
        dasnChecklist: state.config.dasnChecklist || {}
      },
      lancamentos: state.movimentacoes,
      orcamentos: state.orcamentos,
      das: dasArray
    };
  }

  function normalizarDaApi(d) {
    const perfil = d.perfil || d.config || {};
    const rawMovs = Array.isArray(d.lancamentos)
      ? d.lancamentos
      : Array.isArray(d.movimentacoes)
        ? d.movimentacoes
        : [];

    const movimentacoes = rawMovs.map((m, idx) => ({
      id: m.id || `mov_${idx}_${Date.now()}`,
      tipo: String(m.tipo || 'entrada').toLowerCase() === 'saida' ? 'saida' : 'entrada',
      categoria: m.categoria === 'Retirada Pessoal' ? 'Retirada Pessoal' : 'Negócio',
      descricao: m.descricao || 'Movimentação',
      valor: Number(m.valor || 0),
      data: m.data || todayISO()
    }));

    const rawOrcs = Array.isArray(d.orcamentos) ? d.orcamentos : [];
    const orcamentos = rawOrcs.map((o, idx) => {
      let itensTexto = '';
      if (typeof o.itens === 'string') {
        itensTexto = o.itens;
      } else if (Array.isArray(o.itens)) {
        const linhas = o.itens.map((it) => `• ${it.descricao} (${it.qtd}x ${formatBRL(it.valorUnit)})`);
        itensTexto = (o.servico ? `${o.servico}\n` : '') + linhas.join('\n');
      } else {
        itensTexto = o.servico || '';
      }
      const stRaw = String(o.status || 'Enviado').toLowerCase();
      const status = stRaw === 'aprovado' ? 'Aprovado' : stRaw === 'recusado' ? 'Recusado' : 'Enviado';
      const valNum = typeof o.validade === 'number' ? o.validade : 7;

      return {
        id: o.id || `orc_${idx}_${Date.now()}`,
        cliente: o.cliente || 'Cliente',
        telefone: o.telefone || o.whatsapp || '',
        itens: itensTexto,
        valor: Number(o.valor ?? o.valorTotal ?? 0),
        validade: valNum,
        empresa: o.empresa || perfil.nomeNegocio || perfil.empresa || 'Meu Negócio MEI',
        pix: o.pix || perfil.chavePix || '',
        status,
        criadoEm: o.criadoEm || todayISO()
      };
    });

    const dasPagos = {};
    if (Array.isArray(d.das)) {
      d.das.forEach((item) => {
        if (!item || !item.pago) return;
        if (item.key) {
          dasPagos[item.key] = true;
        } else if (item.competencia && String(item.competencia).includes('/')) {
          const [mm, yyyy] = String(item.competencia).split('/');
          const mIdx = parseInt(mm, 10) - 1;
          if (!isNaN(mIdx) && mIdx >= 0 && mIdx <= 11) {
            dasPagos[`${yyyy}-${mIdx}`] = true;
          }
        }
      });
    } else if (d.dasPagos && typeof d.dasPagos === 'object') {
      Object.assign(dasPagos, d.dasPagos);
    }

    return {
      config: {
        empresa: perfil.nomeNegocio || perfil.empresa || 'Meu Negócio MEI',
        chavePix: perfil.chavePix || '',
        cnpj: perfil.cnpj || '',
        cidade: perfil.cidade || 'São Paulo - SP',
        dasnChecklist: perfil.dasnChecklist && typeof perfil.dasnChecklist === 'object' ? perfil.dasnChecklist : {}
      },
      movimentacoes,
      orcamentos,
      dasPagos
    };
  }

  // Persistência (API + fallback localStorage; DEMO nunca envia POST ao servidor)
  function salvarLocal() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // ignora quota excedida
    }
  }

  function agendarSalvamento() {
    salvarLocal();
    if (modoDemo) {
      setSyncStatus('💾 Salvo localmente (Demo)', true);
      return;
    }

    setSyncStatus('⏳ Salvando...', false);
    if (saveTimeout) clearTimeout(saveTimeout);
    saveTimeout = setTimeout(async () => {
      try {
        const res = await fetch(`/api/app/dados?token=${encodeURIComponent(TOKEN)}`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(serializarParaApi())
        });
        if (res.ok) {
          setSyncStatus('☁️ Salvo na nuvem', false);
        } else {
          setSyncStatus('💾 Salvo localmente', true);
        }
      } catch {
        setSyncStatus('💾 Salvo offline', true);
      }
    }, 500);
  }

  async function inicializarSessaoECarregarDados() {
    // 1. Validar token na API
    try {
      const resVal = await fetch(`/api/app/validar?token=${encodeURIComponent(TOKEN)}`);
      if (resVal.ok) {
        const info = await resVal.json();
        const isDemoResp = Boolean(
          info.demo ||
          info.modoDemo ||
          String(info.modo || '').toUpperCase() === 'DEMO' ||
          TOKEN.toUpperCase() === 'DEMO'
        );
        modoDemo = isDemoResp;
        hasOrderBump = Boolean(info.orderBump || info.order_bump || info.cliente?.orderBump);

        const nomeUsuario = info.nome || info.cliente?.nome || (modoDemo ? 'Visitante (Demo)' : 'Cliente LucroFácil');
        $('#sidebar-user-name').textContent = nomeUsuario;

        if (hasOrderBump) {
          $('#order-bump-badge')?.classList.remove('hidden');
        }

        if (info.valido === false || info.valid === false) {
          showToast('Token inválido ou ainda não liberado. Entrando em modo demonstração.', 'gold');
          modoDemo = true;
          hasOrderBump = true;
        }
      } else if (resVal.status === 401) {
        showToast('Token inválido ou pagamento pendente. Exibindo modo demonstração.', 'gold');
        modoDemo = true;
        hasOrderBump = true;
      }
    } catch {
      // Offline -> segue com modo local
      if (modoDemo) hasOrderBump = true;
    }

    if (modoDemo) {
      $('#demo-banner')?.classList.remove('hidden');
    }

    // 2. Carregar dados (em DEMO prioriza localStorage para manter edições locais; em PRO prioriza API)
    let carregado = null;
    if (modoDemo) {
      try {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (raw) carregado = normalizarDaApi(JSON.parse(raw));
      } catch {
        // Ignora JSON corrompido
      }
    }

    if (!carregado) {
      try {
        const resDados = await fetch(`/api/app/dados?token=${encodeURIComponent(TOKEN)}`);
        if (resDados.ok) {
          const payload = await resDados.json();
          const d = payload.dados || payload.data || payload;
          if (d && (Array.isArray(d.lancamentos) || Array.isArray(d.movimentacoes) || Array.isArray(d.orcamentos))) {
            carregado = normalizarDaApi(d);
          }
        }
      } catch {
        // Offline
      }
    }

    if (!carregado && !modoDemo) {
      try {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (raw) carregado = normalizarDaApi(JSON.parse(raw));
      } catch {
        // Ignora JSON corrompido
      }
    }

    if (carregado) {
      state = carregado;
    } else if (modoDemo) {
      state = criarDadosDemo();
      salvarLocal();
    }

    // Preenche campos persistentes de configuração
    $('#orc-empresa').value = state.config.empresa || '';
    $('#orc-pix').value = state.config.chavePix || '';
    $('#script-meu-nome').value = state.config.empresa || '';
    $('#script-pix').value = state.config.chavePix || '';
    $('#kit-empresa').value = state.config.empresa || '';
    $('#kit-cnpj').value = state.config.cnpj || '';
    $('#kit-cidade').value = state.config.cidade || 'São Paulo - SP';
    $('#cx-data').value = todayISO();
    $('#ano-atual-label').textContent = String(ANO_ATUAL);
    $('#das-ano-label').textContent = String(ANO_ATUAL);

    setSyncStatus(modoDemo ? '💾 Modo Demo (Local)' : '☁️ Sincronizado', modoDemo);
    renderTudo();
  }

  // Navegação por Abas
  const TAB_META = {
    dashboard: { title: 'Dashboard & Teto MEI', sub: 'Visão geral da saúde financeira do seu negócio' },
    precificacao: { title: 'Calculadora de Precificação Real', sub: 'Descubra o preço exato no PIX e no Cartão sem perder margem' },
    orcamentos: { title: 'Orçamentos + PIX no WhatsApp', sub: 'Crie propostas profissionais, salve PDF e lance no caixa em 1 clique' },
    caixa: { title: 'Controle de Caixa & DAS MEI', sub: 'Separe finanças do negócio e pessoais + checklist anual do DAS' },
    scripts: { title: 'Scripts de WhatsApp (Bônus)', sub: '12 mensagens prontas para vender, negociar e cobrar profissionalmente' },
    contratos: { title: 'Contratos & DASN — Kit Blindagem MEI', sub: '5 entregáveis editáveis, copiáveis e imprimíveis para blindar seu negócio' }
  };

  function trocarAba(tabId) {
    $$('.tab-panel').forEach((p) => p.classList.add('hidden'));
    const target = $(`#tab-${tabId}`);
    if (target) target.classList.remove('hidden');

    $$('.nav-tab, .mobile-nav-btn').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.tab === tabId);
    });

    if (TAB_META[tabId]) {
      $('#topbar-title').textContent = TAB_META[tabId].title;
      $('#topbar-subtitle').textContent = TAB_META[tabId].sub;
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  // =========================================================================
  // ABA 1: DASHBOARD + TERMÔMETRO TETO MEI
  // =========================================================================
  function renderDashboard() {
    const mesAtual = todayISO().slice(0, 7);
    const anoStr = String(ANO_ATUAL);

    let entradasMes = 0;
    let saidasMes = 0;
    let faturamentoAnualMEI = 0;

    state.movimentacoes.forEach((m) => {
      const val = Number(m.valor || 0);
      const dataStr = String(m.data || '');
      if (dataStr.startsWith(mesAtual)) {
        if (m.tipo === 'entrada') entradasMes += val;
        else saidasMes += val;
      }
      if (dataStr.startsWith(anoStr) && m.tipo === 'entrada' && m.categoria !== 'Retirada Pessoal') {
        faturamentoAnualMEI += val;
      }
    });

    const lucroMes = entradasMes - saidasMes;
    const margemMes = entradasMes > 0 ? (lucroMes / entradasMes) * 100 : 0;

    $('#kpi-entradas').textContent = formatBRL(entradasMes);
    $('#kpi-saidas').textContent = formatBRL(saidasMes);
    $('#kpi-lucro').textContent = formatBRL(lucroMes);
    $('#kpi-lucro').className = `kpi-value mono ${lucroMes >= 0 ? 'text-gold' : 'text-danger'}`;
    $('#kpi-margem').textContent = `${margemMes.toFixed(1)}%`;

    // Termômetro MEI
    const pct = (faturamentoAnualMEI / TETO_MEI_ANUAL) * 100;
    const pctBarra = Math.min(pct, 100);
    const restante = Math.max(TETO_MEI_ANUAL - faturamentoAnualMEI, 0);

    $('#teto-percentual').textContent = `${pct.toFixed(1)}%`;
    $('#teto-faturado').textContent = formatBRL(faturamentoAnualMEI);
    $('#teto-restante').textContent = formatBRL(restante);

    const barra = $('#teto-barra');
    const badge = $('#teto-status-badge');
    const alerta = $('#teto-alerta');
    const pctEl = $('#teto-percentual');

    barra.style.width = `${pctBarra}%`;

    if (pct >= 85) {
      barra.className = 'progress-fill progress-red';
      badge.className = 'badge badge-danger';
      badge.textContent = '🔴 Alerta Crítico (>85%)';
      pctEl.className = 'mono text-danger';
      alerta.style.background = 'var(--danger-soft)';
      alerta.style.borderColor = 'rgba(239,68,68,0.4)';
      alerta.innerHTML = '⚠️ <strong>Atenção máxima!</strong> Você ultrapassou 85% do teto anual do MEI (R$ 81.000). Planeje com um contador para evitar desenquadramento retroativo e multas.';
    } else if (pct >= 70) {
      barra.className = 'progress-fill progress-yellow';
      badge.className = 'badge badge-gold';
      badge.textContent = '🟡 Atenção (70% a 85%)';
      pctEl.className = 'mono text-gold';
      alerta.style.background = 'var(--gold-soft)';
      alerta.style.borderColor = 'rgba(245,158,11,0.4)';
      alerta.innerHTML = '⚡ <strong>Fique de olho:</strong> Você já utilizou mais de 70% do limite anual do MEI. Acompanhe suas entradas mensais de perto.';
    } else {
      barra.className = 'progress-fill progress-green';
      badge.className = 'badge badge-emerald';
      badge.textContent = '🟢 Zona Segura (<70%)';
      pctEl.className = 'mono text-emerald';
      alerta.style.background = 'rgba(16,185,129,0.08)';
      alerta.style.borderColor = 'rgba(16,185,129,0.25)';
      alerta.innerHTML = '✅ <strong>Tudo sob controle!</strong> Seu faturamento anual está dentro da faixa segura do MEI.';
    }

    // Últimas movimentações
    const ultimas = [...state.movimentacoes]
      .sort((a, b) => String(b.data).localeCompare(String(a.data)))
      .slice(0, 5);

    const movContainer = $('#dash-ultimas-movs');
    if (ultimas.length === 0) {
      movContainer.innerHTML = '<p class="text-muted" style="font-size:0.88rem;">Nenhuma movimentação registrada ainda.</p>';
    } else {
      movContainer.innerHTML = ultimas
        .map((m) => `
          <div style="display:flex; justify-content:space-between; align-items:center; padding:10px 0; border-bottom:1px solid var(--border-subtle); gap:10px;">
            <div>
              <div style="font-weight:600; font-size:0.9rem;">${escapeHtml(m.descricao)}</div>
              <div style="font-size:0.76rem; color:var(--text-muted);">${formatDateBR(m.data)} • ${escapeHtml(m.categoria)}</div>
            </div>
            <strong class="mono ${m.tipo === 'entrada' ? 'text-emerald' : 'text-danger'}" style="white-space:nowrap;">
              ${m.tipo === 'entrada' ? '+' : '-'} ${formatBRL(m.valor)}
            </strong>
          </div>
        `)
        .join('');
    }

    // Resumo Operacional
    const orcEnviados = state.orcamentos.filter((o) => o.status === 'Enviado').length;
    const orcAprovados = state.orcamentos.filter((o) => o.status === 'Aprovado').length;
    const dasCount = MESES.filter((_, idx) => Boolean(state.dasPagos[`${ANO_ATUAL}-${idx}`])).length;

    $('#dash-resumo-op').innerHTML = `
      <div style="display:flex; justify-content:space-between; padding:12px; background:var(--bg-input); border-radius:10px; border:1px solid var(--border-subtle);">
        <span class="text-muted">Orçamentos aguardando resposta</span>
        <strong class="mono text-gold">${orcEnviados}</strong>
      </div>
      <div style="display:flex; justify-content:space-between; padding:12px; background:var(--bg-input); border-radius:10px; border:1px solid var(--border-subtle);">
        <span class="text-muted">Orçamentos aprovados</span>
        <strong class="mono text-emerald">${orcAprovados}</strong>
      </div>
      <div style="display:flex; justify-content:space-between; padding:12px; background:var(--bg-input); border-radius:10px; border:1px solid var(--border-subtle);">
        <span class="text-muted">Guias DAS MEI pagas (${ANO_ATUAL})</span>
        <strong class="mono">${dasCount} / 12</strong>
      </div>
    `;
  }

  // =========================================================================
  // ABA 2: CALCULADORA DE PRECIFICAÇÃO REAL
  // =========================================================================
  function calcularPrecificacao() {
    const nome = $('#calc-nome').value.trim() || (tipoPrecificacao === 'servico' ? 'Serviço Personalizado' : 'Produto');
    const custo = Math.max(0, parseFloat($('#calc-custo').value) || 0);
    const fixoMensal = Math.max(0, parseFloat($('#calc-fixo-mensal').value) || 0);
    const despesasPct = Math.max(0, parseFloat($('#calc-despesas-pct').value) || 0);
    const taxaCartao = Math.max(0, parseFloat($('#calc-taxa-cartao').value) || 0);
    const margem = Math.max(0, parseFloat($('#calc-margem').value) || 0);

    const aviso = $('#calc-aviso');
    const btnOrc = $('#btn-usar-no-orcamento');
    const somaPix = despesasPct + margem;
    const somaCartao = despesasPct + margem + taxaCartao;

    if (despesasPct >= 95 || somaPix >= 95 || somaCartao >= 98) {
      aviso.textContent = '⚠️ A soma de Despesas Fixas + Taxa Cartão + Margem de Lucro não pode atingir 100%. Reduza algum percentual.';
      aviso.classList.remove('hidden');
      ultimoCalculo = null;
      if (btnOrc) btnOrc.disabled = true;
      $('#res-preco-pix').textContent = formatBRL(0);
      $('#res-preco-cartao').textContent = formatBRL(0);
      $('#res-lucro-real').textContent = formatBRL(0);
      $('#res-custo-total').textContent = formatBRL(0);
      $('#res-preco-minimo').textContent = formatBRL(0);
      $('#res-markup').textContent = '0,00x';
      $('#res-equilibrio').textContent = `0 ${tipoPrecificacao === 'servico' ? 'serviços/mês' : 'unidades/mês'}`;
      return;
    }

    aviso.classList.add('hidden');
    if (btnOrc) btnOrc.disabled = false;

    const precoPix = custo / (1 - somaPix / 100);
    const precoCartao = custo / (1 - somaCartao / 100);
    const precoMinimo = custo / (1 - despesasPct / 100);
    const lucroReal = precoPix * (margem / 100);
    const custoTotalVenda = precoPix - lucroReal;
    const markup = custo > 0 ? precoPix / custo : 0;
    const margemContribuicao = precoPix - custo;
    const pontoEquilibrio = margemContribuicao > 0 ? Math.ceil(fixoMensal / margemContribuicao) : 0;

    ultimoCalculo = { nome, precoPix, precoCartao, precoMinimo };

    $('#res-preco-pix').textContent = formatBRL(precoPix);
    $('#res-preco-cartao').textContent = formatBRL(precoCartao);
    $('#res-lucro-real').textContent = formatBRL(lucroReal);
    $('#res-custo-total').textContent = formatBRL(custoTotalVenda);
    $('#res-preco-minimo').textContent = formatBRL(precoMinimo);
    $('#res-markup').textContent = `${markup.toFixed(2)}x`;
    $('#res-equilibrio').textContent = `${pontoEquilibrio} ${tipoPrecificacao === 'servico' ? 'serviços/mês' : 'unidades/mês'}`;
  }

  // =========================================================================
  // ABA 3: ORÇAMENTOS + WHATSAPP + PDF
  // =========================================================================
  function renderOrcamentos() {
    const lista = $('#lista-orcamentos');
    const enviados = state.orcamentos.filter((o) => o.status === 'Enviado').length;
    const aprovadosList = state.orcamentos.filter((o) => o.status === 'Aprovado');
    const valorAprovado = aprovadosList.reduce((acc, o) => acc + Number(o.valor || 0), 0);

    $('#orc-stat-enviados').textContent = String(enviados);
    $('#orc-stat-aprovados').textContent = String(aprovadosList.length);
    $('#orc-stat-valor').textContent = formatBRL(valorAprovado);

    if (state.orcamentos.length === 0) {
      lista.innerHTML = '<p class="text-muted">Nenhum orçamento criado ainda. Preencha o formulário acima para gerar o primeiro!</p>';
      return;
    }

    lista.innerHTML = state.orcamentos
      .map((o) => {
        const badgeClass =
          o.status === 'Aprovado' ? 'badge-emerald' : o.status === 'Recusado' ? 'badge-danger' : 'badge-gold';
        const safeId = escapeHtml(o.id);
        const safeValidade = escapeHtml(o.validade || 7);
        return `
          <div style="background:var(--bg-input); border:1px solid var(--border-subtle); border-radius:14px; padding:18px;">
            <div style="display:flex; justify-content:space-between; align-items:flex-start; flex-wrap:wrap; gap:10px; margin-bottom:10px;">
              <div>
                <div style="display:flex; align-items:center; gap:10px; flex-wrap:wrap;">
                  <strong style="font-size:1.04rem;">${escapeHtml(o.cliente)}</strong>
                  <span class="badge ${badgeClass}" style="font-size:0.74rem; padding:3px 10px;">${escapeHtml(o.status)}</span>
                </div>
                <div style="font-size:0.8rem; color:var(--text-muted); margin-top:3px;">
                  Criado em ${escapeHtml(formatDateBR(o.criadoEm))} • Validade: ${safeValidade} dias ${o.telefone ? `• ${escapeHtml(o.telefone)}` : ''}
                </div>
              </div>
              <strong class="mono text-emerald" style="font-size:1.3rem;">${formatBRL(o.valor)}</strong>
            </div>

            <p style="font-size:0.88rem; color:var(--text-secondary); margin-bottom:14px; white-space:pre-wrap;">${escapeHtml(o.itens)}</p>

            <div style="display:flex; flex-wrap:wrap; gap:8px;">
              <button type="button" class="btn btn-primary btn-sm" data-orc-wpp="${safeId}">💬 Enviar no WhatsApp</button>
              <button type="button" class="btn btn-secondary btn-sm" data-orc-pdf="${safeId}">🖨️ Imprimir / PDF</button>
              ${
                o.status !== 'Aprovado'
                  ? `<button type="button" class="btn btn-gold btn-sm" data-orc-aprovar="${safeId}">✅ Aprovar e Lançar no Caixa</button>`
                  : ''
              }
              ${
                o.status === 'Enviado'
                  ? `<button type="button" class="btn btn-secondary btn-sm" data-orc-recusar="${safeId}">✖ Recusar</button>`
                  : ''
              }
              <button type="button" class="btn btn-danger btn-sm" data-orc-del="${safeId}" style="margin-left:auto;">🗑️ Excluir</button>
            </div>
          </div>
        `;
      })
      .join('');
  }

  function enviarOrcamentoWhatsApp(id) {
    const o = state.orcamentos.find((x) => x.id === id);
    if (!o) return;
    const fone = String(o.telefone || '').replace(/\D/g, '');
    const numero = fone.length >= 10 ? (fone.startsWith('55') ? fone : `55${fone}`) : '';

    const msg =
      `Olá, *${o.cliente}*! Tudo bem? 😊\n\n` +
      `Segue o seu orçamento preparado por *${o.empresa || state.config.empresa || 'Meu Negócio MEI'}*:\n\n` +
      `📋 *Descrição:*\n${o.itens}\n\n` +
      `💰 *Valor Total:* ${formatBRL(o.valor)}\n` +
      `⏳ *Validade:* ${o.validade || 7} dias\n` +
      (o.pix ? `🔑 *Chave PIX para aprovação:* ${o.pix}\n` : '') +
      `\nQualquer dúvida estou à disposição! Assim que aprovar, já iniciamos.`;

    const url = `https://wa.me/${numero}?text=${encodeURIComponent(msg)}`;
    window.open(url, '_blank', 'noopener');
  }

  function imprimirOrcamentoPDF(id) {
    const o = state.orcamentos.find((x) => x.id === id);
    if (!o) return;
    const area = $('#print-quote-area');
    area.innerHTML = `
      <div class="print-box">
        <div class="print-header">
          <div>
            <h1 style="font-size:1.5rem; margin-bottom:4px;">${escapeHtml(o.empresa || state.config.empresa || 'Orçamento Comercial')}</h1>
            <p style="font-size:0.9rem; color:#475569;">Proposta Comercial / Orçamento</p>
          </div>
          <div style="text-align:right; font-size:0.9rem;">
            <div><strong>Data:</strong> ${escapeHtml(formatDateBR(o.criadoEm))}</div>
            <div><strong>Validade:</strong> ${escapeHtml(o.validade || 7)} dias</div>
            <div><strong>Status:</strong> ${escapeHtml(o.status)}</div>
          </div>
        </div>

        <div style="margin-bottom:20px;">
          <div style="font-size:0.85rem; color:#64748B; text-transform:uppercase; font-weight:700;">Cliente</div>
          <div style="font-size:1.1rem; font-weight:700;">${escapeHtml(o.cliente)}</div>
          ${o.telefone ? `<div style="font-size:0.9rem; color:#475569;">WhatsApp: ${escapeHtml(o.telefone)}</div>` : ''}
        </div>

        <div style="margin-bottom:20px;">
          <div style="font-size:0.85rem; color:#64748B; text-transform:uppercase; font-weight:700; margin-bottom:6px;">Descrição dos Serviços / Produtos</div>
          <div style="padding:14px; background:#F8FAFC; border:1px solid #E2E8F0; border-radius:8px; white-space:pre-wrap; line-height:1.6;">${escapeHtml(o.itens)}</div>
        </div>

        <div class="print-total">
          <div>
            <div style="font-size:0.85rem; color:#065F46; font-weight:700;">VALOR TOTAL DO ORÇAMENTO</div>
            ${o.pix ? `<div style="font-size:0.88rem; color:#047857; margin-top:4px;">Chave PIX: <strong>${escapeHtml(o.pix)}</strong></div>` : ''}
          </div>
          <div style="font-size:1.7rem; font-weight:800; color:#065F46;">${formatBRL(o.valor)}</div>
        </div>

        <p style="margin-top:26px; font-size:0.8rem; color:#64748B; text-align:center;">
          Documento gerado via LucroFácil MEI
        </p>
      </div>
    `;
    window.print();
  }

  // =========================================================================
  // ABA 4: CAIXA & DAS MEI
  // =========================================================================
  function renderDAS() {
    const grid = $('#das-grid');
    let pagos = 0;

    grid.innerHTML = MESES.map((mes, idx) => {
      const key = `${ANO_ATUAL}-${idx}`;
      const isPaid = Boolean(state.dasPagos[key]);
      if (isPaid) pagos++;
      return `
        <button type="button" class="das-month ${isPaid ? 'paid' : ''}" data-das-key="${escapeHtml(key)}">
          <div>${escapeHtml(mes)}/${escapeHtml(String(ANO_ATUAL).slice(2))}</div>
          <div style="font-size:0.74rem; margin-top:4px;">${isPaid ? '✅ Pago' : '⏳ Pendente'}</div>
        </button>
      `;
    }).join('');

    $('#das-progresso').textContent = `${pagos}/12 pagos`;
  }

  function renderCaixa() {
    const filtroTipo = $('#filtro-cx-tipo').value;
    const filtroCat = $('#filtro-cx-cat').value;
    const tbody = $('#tabela-caixa');

    const filtradas = [...state.movimentacoes]
      .filter((m) => (filtroTipo === 'todos' ? true : m.tipo === filtroTipo))
      .filter((m) => (filtroCat === 'todas' ? true : m.categoria === filtroCat))
      .sort((a, b) => String(b.data).localeCompare(String(a.data)));

    if (filtradas.length === 0) {
      tbody.innerHTML = '<tr><td colspan="5" style="text-align:center; color:var(--text-muted); padding:24px;">Nenhuma movimentação encontrada para este filtro.</td></tr>';
      return;
    }

    tbody.innerHTML = filtradas
      .map((m) => `
        <tr>
          <td class="mono" style="white-space:nowrap;">${formatDateBR(m.data)}</td>
          <td><strong>${escapeHtml(m.descricao)}</strong></td>
          <td>
            <span class="badge ${m.categoria === 'Negócio' ? 'badge-emerald' : 'badge-neutral'}" style="font-size:0.74rem; padding:3px 9px;">
              ${escapeHtml(m.categoria)}
            </span>
          </td>
          <td class="mono ${m.tipo === 'entrada' ? 'text-emerald' : 'text-danger'}" style="font-weight:700; white-space:nowrap;">
            ${m.tipo === 'entrada' ? '+' : '-'} ${formatBRL(m.valor)}
          </td>
          <td style="text-align:right;">
            <button type="button" class="btn btn-danger btn-sm" data-cx-del="${escapeHtml(m.id)}">Excluir</button>
          </td>
        </tr>
      `)
      .join('');
  }

  function exportarCSV() {
    if (state.movimentacoes.length === 0) {
      showToast('Não há lançamentos para exportar.', 'gold');
      return;
    }
    const header = ['Data', 'Tipo', 'Classificacao', 'Descricao', 'Valor (R$)'];
    const rows = state.movimentacoes.map((m) => [
      formatDateBR(m.data),
      m.tipo === 'entrada' ? 'Entrada' : 'Saida',
      m.categoria,
      `"${String(m.descricao || '').replace(/"/g, '""')}"`,
      Number(m.valor || 0).toFixed(2).replace('.', ',')
    ]);

    const csvContent = '\uFEFF' + [header.join(';'), ...rows.map((r) => r.join(';'))].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `lucrofacil-mei-caixa-${todayISO()}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    showToast('Arquivo CSV exportado com sucesso!', 'success');
  }

  // =========================================================================
  // ABA 5: SCRIPTS WHATSAPP (12 SCRIPTS)
  // =========================================================================
  function montarTextoScript(s) {
    const cliente = $('#script-cliente-nome').value.trim() || '[CLIENTE]';
    const meuNome = $('#script-meu-nome').value.trim() || state.config.empresa || '[SEU NOME]';
    const valorNum = parseFloat($('#script-valor').value);
    const pixVal = $('#script-pix').value.trim();

    let texto = s.texto
      .replace(/\[CLIENTE\]/g, cliente)
      .replace(/\[SEU NOME\]/g, meuNome);

    const extras = [];
    if (!isNaN(valorNum) && valorNum > 0) {
      extras.push(`💰 Valor: ${formatBRL(valorNum)}`);
    }
    if (pixVal) {
      extras.push(`🔑 Chave PIX: ${pixVal}`);
    }
    if (extras.length > 0 && ['Orçamento', 'Cobrança', 'Quebra de Objeção'].includes(s.categoria)) {
      texto += `\n\n${extras.join('\n')}`;
    }
    return texto;
  }

  function renderScripts() {
    const grid = $('#scripts-grid');

    const filtrados =
      categoriaScriptAtual === 'Todos'
        ? SCRIPTS_WHATSAPP
        : SCRIPTS_WHATSAPP.filter((s) => s.categoria === categoriaScriptAtual);

    grid.innerHTML = filtrados
      .map((s) => {
        const textoPersonalizado = montarTextoScript(s);
        const safeId = escapeHtml(s.id);

        return `
          <article class="card">
            <div style="display:flex; justify-content:space-between; align-items:center; gap:8px;">
              <span class="badge badge-gold" style="font-size:0.72rem; padding:3px 9px;">${escapeHtml(s.categoria)}</span>
              <span class="text-muted mono" style="font-size:0.76rem;">#${String(s.id).padStart(2, '0')}</span>
            </div>
            <h3 style="font-size:1.02rem; margin-top:10px;">${escapeHtml(s.titulo)}</h3>
            <div class="script-body">${escapeHtml(textoPersonalizado)}</div>
            <div style="display:flex; gap:8px; flex-wrap:wrap;">
              <button type="button" class="btn btn-primary btn-sm" style="flex:1;" data-copy-script="${safeId}">
                📋 Copiar Script
              </button>
              <button type="button" class="btn btn-secondary btn-sm" style="flex:1;" data-wpp-script="${safeId}">
                💬 Enviar no WhatsApp
              </button>
            </div>
          </article>
        `;
      })
      .join('');
  }

  // =========================================================================
  // ABA 6: CONTRATOS & DASN (KIT BLINDAGEM & CONTRATOS MEI)
  // =========================================================================
  function gerarModelosKit() {
    const empresa = $('#kit-empresa')?.value.trim() || state.config.empresa || '[NOME DA SUA EMPRESA MEI]';
    const cnpj = $('#kit-cnpj')?.value.trim() || '[SEU CNPJ MEI]';
    const cliente = $('#kit-cliente')?.value.trim() || '[NOME DO CLIENTE]';
    const clienteDoc = $('#kit-cliente-doc')?.value.trim() || '[CPF/CNPJ DO CLIENTE]';
    const servico = $('#kit-servico')?.value.trim() || '[DESCRIÇÃO DO SERVIÇO/PRODUTO]';
    const valorNum = parseFloat($('#kit-valor')?.value) || 0;
    const valorStr = valorNum > 0 ? formatBRL(valorNum) : 'R$ [VALOR]';
    const sinalStr = valorNum > 0 ? formatBRL(valorNum * 0.5) : 'R$ [50% DO VALOR]';
    const garantia = parseInt($('#kit-garantia')?.value, 10) || 90;
    const cidade = $('#kit-cidade')?.value.trim() || state.config.cidade || 'São Paulo - SP';
    const dataHoje = formatDateBR(todayISO());

    return [
      {
        id: 'doc_contrato',
        badge: 'ENTREGÁVEL #1',
        titulo: 'Contrato de Prestação de Serviços MEI',
        texto:
          `CONTRATO DE PRESTAÇÃO DE SERVIÇOS — MEI\n\n` +
          `CONTRATADA: ${empresa}, inscrita no CNPJ nº ${cnpj}, sediada em ${cidade}.\n` +
          `CONTRATANTE: ${cliente}, inscrito(a) no CPF/CNPJ nº ${clienteDoc}.\n\n` +
          `1. OBJETO: A CONTRATADA compromete-se a executar o serviço/entrega: ${servico}.\n` +
          `2. VALOR E PAGAMENTO: Pelo serviço, o CONTRATANTE pagará o valor total de ${valorStr}, sendo 50% (${sinalStr}) na aprovação para reserva de agenda e 50% na entrega.\n` +
          `3. GARANTIA: O serviço conta com garantia de ${garantia} dias contra falhas de execução.\n` +
          `4. FORO: Fica eleito o foro de ${cidade} para dirimir eventuais dúvidas.\n\n` +
          `${cidade}, ${dataHoje}.\n\n` +
          `_________________________________________\n${empresa} (CONTRATADA)\n\n` +
          `_________________________________________\n${cliente} (CONTRATANTE)`
      },
      {
        id: 'doc_recibo',
        badge: 'ENTREGÁVEL #2',
        titulo: 'Recibo de Pagamento Profissional',
        texto:
          `RECIBO DE PAGAMENTO\n\n` +
          `Valor: ${valorStr}\n\n` +
          `Recebi de ${cliente} (CPF/CNPJ: ${clienteDoc}) a importância de ${valorStr}, referente ao pagamento de: ${servico}.\n\n` +
          `Para maior clareza, firmo o presente recibo dando plena e geral quitação do valor recebido.\n\n` +
          `${cidade}, ${dataHoje}.\n\n` +
          `_________________________________________\n${empresa}\nCNPJ: ${cnpj}`
      },
      {
        id: 'doc_garantia',
        badge: 'ENTREGÁVEL #3',
        titulo: 'Termo de Garantia & Entrega',
        texto:
          `TERMO DE ENTREGA E GARANTIA\n\n` +
          `EMPRESA: ${empresa} (CNPJ: ${cnpj})\n` +
          `CLIENTE: ${cliente} (CPF/CNPJ: ${clienteDoc})\n` +
          `SERVIÇO/PRODUTO: ${servico}\n` +
          `DATA DA ENTREGA: ${dataHoje}\n\n` +
          `1. ACEITE: O cliente declara ter recebido e conferido o serviço/produto acima descrito em perfeitas condições.\n` +
          `2. GARANTIA: Este serviço possui garantia de ${garantia} dias a partir de ${dataHoje}, cobrindo exclusivamente defeitos de execução/material fornecido.\n` +
          `3. EXCLUSÕES: A garantia não cobre mau uso, alterações feitas por terceiros ou desgaste natural.\n\n` +
          `Assinatura do Cliente: ___________________________________`
      },
      {
        id: 'doc_sinal',
        badge: 'ENTREGÁVEL #4',
        titulo: 'Cláusula de Sinal 50% e Cancelamento',
        texto:
          `POLÍTICA DE RESERVA, SINAL E CANCELAMENTO — ${empresa}\n\n` +
          `• RESERVA DE AGENDA: O agendamento do serviço (${servico}) no valor de ${valorStr} é confirmado mediante pagamento do sinal de 50% (${sinalStr}) via PIX.\n` +
          `• REAGENDAMENTO: Permitido sem custo com aviso mínimo de 24 horas de antecedência.\n` +
          `• CANCELAMENTO: Em caso de desistência pelo cliente após o início da compra de materiais ou com menos de 24h de antecedência, o sinal de ${sinalStr} cobre custos operacionais e reserva de agenda.\n` +
          `• SALDO FINAL: Os 50% restantes (${sinalStr}) devem ser quitados no ato da entrega.`
      }
    ];
  }

  function renderContratosKit() {
    const locked = $('#contratos-locked');
    const unlocked = $('#contratos-unlocked');
    if (!locked || !unlocked) return;

    if (!hasOrderBump) {
      locked.classList.remove('hidden');
      unlocked.classList.add('hidden');
      return;
    }

    locked.classList.add('hidden');
    unlocked.classList.remove('hidden');

    const docs = gerarModelosKit();
    $('#kit-docs-grid').innerHTML = docs
      .map((doc) => {
        const safeId = escapeHtml(doc.id);
        return `
          <article class="card">
            <span class="badge badge-gold" style="font-size:0.72rem; padding:3px 9px;">${escapeHtml(doc.badge)}</span>
            <h3 style="font-size:1.05rem; margin:10px 0 12px;">${escapeHtml(doc.titulo)}</h3>
            <textarea class="form-textarea mono" id="textarea-${safeId}" style="min-height:210px; font-size:0.8rem; line-height:1.5; margin-bottom:12px;">${escapeHtml(doc.texto)}</textarea>
            <div style="display:flex; gap:8px; flex-wrap:wrap;">
              <button type="button" class="btn btn-primary btn-sm" style="flex:1;" data-kit-copy="${safeId}">📋 Copiar Texto</button>
              <button type="button" class="btn btn-secondary btn-sm" style="flex:1;" data-kit-print="${safeId}" data-kit-title="${escapeHtml(doc.titulo)}">🖨️ Imprimir / PDF</button>
            </div>
          </article>
        `;
      })
      .join('');

    renderDasnChecklist();
  }

  function renderDasnChecklist() {
    const container = $('#dasn-checklist');
    if (!container) return;
    const checks = state.config.dasnChecklist || {};
    let feitos = 0;

    container.innerHTML = DASN_ITENS.map((item) => {
      const done = Boolean(checks[item.id]);
      if (done) feitos++;
      const safeId = escapeHtml(item.id);
      return `
        <label style="display:flex; align-items:flex-start; gap:12px; padding:12px 14px; background:var(--bg-input); border:1px solid ${done ? 'rgba(16,185,129,0.4)' : 'var(--border-subtle)'}; border-radius:10px; cursor:pointer;">
          <input type="checkbox" data-dasn-id="${safeId}" ${done ? 'checked' : ''} style="width:18px; height:18px; margin-top:2px; accent-color:var(--emerald); cursor:pointer;" />
          <div>
            <strong style="display:block; font-size:0.92rem; ${done ? 'text-decoration:line-through; color:var(--emerald);' : ''}">${escapeHtml(item.titulo)}</strong>
            <span style="font-size:0.82rem; color:var(--text-secondary);">${escapeHtml(item.desc)}</span>
          </div>
        </label>
      `;
    }).join('');

    $('#dasn-progresso').textContent = `${feitos}/${DASN_ITENS.length} concluídos`;
  }

  function imprimirDocumentoKit(titulo, conteudo) {
    const area = $('#print-quote-area');
    area.innerHTML = `
      <div class="print-box">
        <div class="print-header">
          <div>
            <h1 style="font-size:1.4rem; margin-bottom:4px;">${escapeHtml(titulo)}</h1>
            <p style="font-size:0.88rem; color:#475569;">Kit Blindagem &amp; Contratos MEI — LucroFácil MEI</p>
          </div>
          <div style="text-align:right; font-size:0.88rem;">
            <div><strong>Emitido em:</strong> ${escapeHtml(formatDateBR(todayISO()))}</div>
          </div>
        </div>
        <div style="white-space:pre-wrap; line-height:1.7; font-size:0.95rem;">${escapeHtml(conteudo)}</div>
      </div>
    `;
    window.print();
  }

  function renderTudo() {
    renderDashboard();
    calcularPrecificacao();
    renderOrcamentos();
    renderDAS();
    renderCaixa();
    renderScripts();
    renderContratosKit();
  }

  // =========================================================================
  // EVENT LISTENERS
  // =========================================================================
  function bindEvents() {
    // Navegação
    $$('[data-tab]').forEach((btn) => {
      btn.addEventListener('click', () => trocarAba(btn.dataset.tab));
    });
    $$('[data-goto-tab]').forEach((btn) => {
      btn.addEventListener('click', () => trocarAba(btn.dataset.gotoTab));
    });

    // Precificação
    $('#tipo-servico-btn').addEventListener('click', () => {
      tipoPrecificacao = 'servico';
      $('#tipo-servico-btn').classList.add('active');
      $('#tipo-produto-btn').classList.remove('active');
      calcularPrecificacao();
    });
    $('#tipo-produto-btn').addEventListener('click', () => {
      tipoPrecificacao = 'produto';
      $('#tipo-produto-btn').classList.add('active');
      $('#tipo-servico-btn').classList.remove('active');
      calcularPrecificacao();
    });

    ['#calc-nome', '#calc-custo', '#calc-fixo-mensal', '#calc-despesas-pct', '#calc-taxa-cartao', '#calc-margem'].forEach(
      (sel) => {
        $(sel).addEventListener('input', calcularPrecificacao);
      }
    );

    $('#btn-usar-no-orcamento').addEventListener('click', () => {
      if (!ultimoCalculo) {
        showToast('Corrija os percentuais da calculadora antes de criar o orçamento.', 'error');
        return;
      }
      $('#orc-itens').value = `${ultimoCalculo.nome}\n• Preço no PIX: ${formatBRL(ultimoCalculo.precoPix)}\n• Preço no Cartão: ${formatBRL(ultimoCalculo.precoCartao)}`;
      $('#orc-valor').value = ultimoCalculo.precoPix.toFixed(2);
      trocarAba('orcamentos');
      showToast('Preço transferido para o novo orçamento!', 'success');
    });

    // Novo Orçamento
    $('#form-orcamento').addEventListener('submit', (e) => {
      e.preventDefault();
      const cliente = $('#orc-cliente').value.trim();
      const telefone = $('#orc-telefone').value.trim();
      const itens = $('#orc-itens').value.trim();
      const valor = parseFloat($('#orc-valor').value);
      const validade = parseInt($('#orc-validade').value, 10) || 7;
      const empresa = $('#orc-empresa').value.trim();
      const pix = $('#orc-pix').value.trim();

      if (!cliente || !itens || isNaN(valor) || valor <= 0) {
        showToast('Preencha cliente, descrição e um valor válido.', 'error');
        return;
      }

      if (empresa) state.config.empresa = empresa;
      if (pix) state.config.chavePix = pix;

      state.orcamentos.unshift({
        id: 'orc_' + Date.now(),
        cliente,
        telefone,
        itens,
        valor,
        validade,
        empresa: state.config.empresa,
        pix: state.config.chavePix,
        status: 'Enviado',
        criadoEm: todayISO()
      });

      $('#orc-cliente').value = '';
      $('#orc-telefone').value = '';
      $('#orc-itens').value = '';
      $('#orc-valor').value = '';

      renderOrcamentos();
      renderDashboard();
      agendarSalvamento();
      showToast('Orçamento salvo! Pronto para enviar no WhatsApp.', 'success');
    });

    // Ações da lista de Orçamentos (Delegation)
    $('#lista-orcamentos').addEventListener('click', (e) => {
      const btnWpp = e.target.closest('[data-orc-wpp]');
      const btnPdf = e.target.closest('[data-orc-pdf]');
      const btnAprovar = e.target.closest('[data-orc-aprovar]');
      const btnRecusar = e.target.closest('[data-orc-recusar]');
      const btnDel = e.target.closest('[data-orc-del]');

      if (btnWpp) return enviarOrcamentoWhatsApp(btnWpp.dataset.orcWpp);
      if (btnPdf) return imprimirOrcamentoPDF(btnPdf.dataset.orcPdf);

      if (btnAprovar) {
        const o = state.orcamentos.find((x) => x.id === btnAprovar.dataset.orcAprovar);
        if (!o) return;
        o.status = 'Aprovado';
        state.movimentacoes.unshift({
          id: 'mov_' + Date.now(),
          tipo: 'entrada',
          categoria: 'Negócio',
          descricao: `Orçamento aprovado: ${o.cliente}`,
          valor: Number(o.valor),
          data: todayISO()
        });
        renderTudo();
        agendarSalvamento();
        showToast(`Orçamento de ${o.cliente} aprovado e lançado no Caixa!`, 'success');
        return;
      }

      if (btnRecusar) {
        const o = state.orcamentos.find((x) => x.id === btnRecusar.dataset.orcRecusar);
        if (!o) return;
        o.status = 'Recusado';
        renderOrcamentos();
        renderDashboard();
        agendarSalvamento();
        showToast('Orçamento marcado como recusado.', 'gold');
        return;
      }

      if (btnDel) {
        state.orcamentos = state.orcamentos.filter((x) => x.id !== btnDel.dataset.orcDel);
        renderOrcamentos();
        renderDashboard();
        agendarSalvamento();
        showToast('Orçamento excluído.', 'success');
      }
    });

    // DAS Checklist
    $('#das-grid').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-das-key]');
      if (!btn) return;
      const key = btn.dataset.dasKey;
      state.dasPagos[key] = !state.dasPagos[key];
      renderDAS();
      renderDashboard();
      agendarSalvamento();
    });

    // Novo Lançamento no Caixa
    $('#form-caixa').addEventListener('submit', (e) => {
      e.preventDefault();
      const tipo = $('#cx-tipo').value;
      const categoria = $('#cx-categoria').value;
      const valor = parseFloat($('#cx-valor').value);
      const data = $('#cx-data').value || todayISO();
      const descricao = $('#cx-descricao').value.trim();

      if (!descricao || isNaN(valor) || valor <= 0) {
        showToast('Informe uma descrição e um valor válido.', 'error');
        return;
      }

      state.movimentacoes.unshift({
        id: 'mov_' + Date.now(),
        tipo,
        categoria,
        descricao,
        valor,
        data
      });

      $('#cx-valor').value = '';
      $('#cx-descricao').value = '';

      renderCaixa();
      renderDashboard();
      agendarSalvamento();
      showToast('Movimentação registrada no caixa!', 'success');
    });

    $('#filtro-cx-tipo').addEventListener('change', renderCaixa);
    $('#filtro-cx-cat').addEventListener('change', renderCaixa);
    $('#btn-exportar-csv').addEventListener('click', exportarCSV);

    $('#tabela-caixa').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-cx-del]');
      if (!btn) return;
      state.movimentacoes = state.movimentacoes.filter((m) => m.id !== btn.dataset.cxDel);
      renderCaixa();
      renderDashboard();
      agendarSalvamento();
      showToast('Lançamento removido.', 'success');
    });

    // Scripts WhatsApp
    ['#script-cliente-nome', '#script-meu-nome', '#script-valor', '#script-pix'].forEach((sel) => {
      $(sel)?.addEventListener('input', renderScripts);
    });

    $('#script-filtros').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-cat]');
      if (!btn) return;
      categoriaScriptAtual = btn.dataset.cat;
      $$('#script-filtros .pill-btn').forEach((b) => b.classList.toggle('active', b === btn));
      renderScripts();
    });

    $('#scripts-grid').addEventListener('click', async (e) => {
      const btnCopy = e.target.closest('[data-copy-script]');
      const btnWpp = e.target.closest('[data-wpp-script]');

      if (btnCopy) {
        const id = Number(btnCopy.dataset.copyScript);
        const script = SCRIPTS_WHATSAPP.find((s) => s.id === id);
        if (!script) return;
        const texto = montarTextoScript(script);

        try {
          await copiarTexto(texto);
          const orig = btnCopy.textContent;
          btnCopy.textContent = '✅ Copiado!';
          showToast('Script copiado! Cole direto no WhatsApp.', 'success');
          setTimeout(() => {
            btnCopy.textContent = orig;
          }, 2000);
        } catch {
          showToast('Não foi possível copiar automaticamente.', 'error');
        }
        return;
      }

      if (btnWpp) {
        const id = Number(btnWpp.dataset.wppScript);
        const script = SCRIPTS_WHATSAPP.find((s) => s.id === id);
        if (!script) return;
        const texto = montarTextoScript(script);
        window.open(`https://wa.me/?text=${encodeURIComponent(texto)}`, '_blank', 'noopener,noreferrer');
      }
    });

    // Aba 6: Kit Blindagem & Contratos MEI
    ['#kit-empresa', '#kit-cnpj', '#kit-cliente', '#kit-cliente-doc', '#kit-servico', '#kit-valor', '#kit-garantia', '#kit-cidade'].forEach(
      (sel) => {
        $(sel)?.addEventListener('input', () => {
          state.config.empresa = $('#kit-empresa').value.trim() || state.config.empresa;
          state.config.cnpj = $('#kit-cnpj').value.trim();
          state.config.cidade = $('#kit-cidade').value.trim();
          renderContratosKit();
          agendarSalvamento();
        });
      }
    );

    $('#kit-docs-grid')?.addEventListener('click', async (e) => {
      const btnCopy = e.target.closest('[data-kit-copy]');
      const btnPrint = e.target.closest('[data-kit-print]');

      if (btnCopy) {
        const ta = $(`#textarea-${btnCopy.dataset.kitCopy}`);
        if (!ta) return;
        try {
          await copiarTexto(ta.value);
          showToast('Documento copiado com sucesso!', 'success');
        } catch {
          showToast('Não foi possível copiar o documento.', 'error');
        }
        return;
      }

      if (btnPrint) {
        const ta = $(`#textarea-${btnPrint.dataset.kitPrint}`);
        if (!ta) return;
        imprimirDocumentoKit(btnPrint.dataset.kitTitle || 'Documento MEI', ta.value);
      }
    });

    $('#dasn-checklist')?.addEventListener('change', (e) => {
      const cb = e.target.closest('[data-dasn-id]');
      if (!cb) return;
      if (!state.config.dasnChecklist) state.config.dasnChecklist = {};
      state.config.dasnChecklist[cb.dataset.dasnId] = cb.checked;
      renderDasnChecklist();
      agendarSalvamento();
    });

    $('#btn-imprimir-dasn')?.addEventListener('click', () => {
      const checks = state.config.dasnChecklist || {};
      const texto = DASN_ITENS.map(
        (it) => `${checks[it.id] ? '[X]' : '[ ]'} ${it.titulo}\n    ${it.desc}`
      ).join('\n\n');
      imprimirDocumentoKit(`Checklist Declaração Anual DASN-SIMEI (${ANO_ATUAL})`, texto);
    });
  }

  document.addEventListener('DOMContentLoaded', () => {
    bindEvents();
    inicializarSessaoECarregarDados();
  });
})();
