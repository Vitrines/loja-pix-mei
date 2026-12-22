/* ==========================================================================
   LucroFácil MEI — Lógica da Página de Vendas & Checkout PIX Transparente
   ========================================================================== */

(function () {
  'use strict';

  const PRECO_BASE = 29.90;
  const PRECO_BUMP = 14.90;
  const CHAVE_PIX_PADRAO = 'brandon-rei@hotmail.com';

  let pedidoAtual = null;
  let pollingTimer = null;

  // Helpers
  const $ = (sel) => document.querySelector(sel);
  const $$ = (sel) => Array.from(document.querySelectorAll(sel));

  function formatBRL(valor) {
    return Number(valor || 0).toLocaleString('pt-BR', {
      style: 'currency',
      currency: 'BRL'
    });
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
    }, 3400);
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

  // Fallback gerador de payload EMV PIX (CRC16-CCITT) caso o backend não retorne o código
  function crc16CCITT(str) {
    let crc = 0xFFFF;
    for (let i = 0; i < str.length; i++) {
      crc ^= str.charCodeAt(i) << 8;
      for (let j = 0; j < 8; j++) {
        crc = (crc & 0x8000) ? ((crc << 1) ^ 0x1021) : (crc << 1);
      }
    }
    return (crc & 0xFFFF).toString(16).toUpperCase().padStart(4, '0');
  }

  function emvField(id, val) {
    const len = String(val.length).padStart(2, '0');
    return `${id}${len}${val}`;
  }

  function gerarPayloadPixFallback(chave, valor, txid) {
    const gui = emvField('00', 'br.gov.bcb.pix');
    const key = emvField('01', chave);
    const merchantAcc = emvField('26', gui + key);
    const amount = Number(valor).toFixed(2);
    const safeTxid = String(txid || 'LUCROFACIL').replace(/[^a-zA-Z0-9]/g, '').slice(0, 25) || 'LUCROFACIL';

    const payloadSemCrc =
      emvField('00', '01') +
      merchantAcc +
      emvField('52', '0000') +
      emvField('53', '986') +
      emvField('54', amount) +
      emvField('58', 'BR') +
      emvField('59', 'BRANDON CASTILHO') +
      emvField('60', 'SAO PAULO') +
      emvField('62', emvField('05', safeTxid)) +
      '6304';

    return payloadSemCrc + crc16CCITT(payloadSemCrc);
  }

  // FAQ Accordion
  function initFAQ() {
    $$('.faq-question').forEach((btn) => {
      btn.addEventListener('click', () => {
        const item = btn.closest('.faq-item');
        const answer = item.querySelector('.faq-answer');
        const isOpen = item.classList.contains('open');

        $$('.faq-item.open').forEach((openItem) => {
          openItem.classList.remove('open');
          openItem.querySelector('.faq-answer').style.maxHeight = null;
        });

        if (!isOpen) {
          item.classList.add('open');
          answer.style.maxHeight = answer.scrollHeight + 'px';
        }
      });
    });
  }

  // Máscara de WhatsApp
  function initPhoneMask() {
    const input = $('#cliente-whatsapp');
    if (!input) return;
    input.addEventListener('input', (e) => {
      let v = e.target.value.replace(/\D/g, '').slice(0, 11);
      if (v.length > 6) {
        v = `(${v.slice(0, 2)}) ${v.slice(2, 7)}-${v.slice(7)}`;
      } else if (v.length > 2) {
        v = `(${v.slice(0, 2)}) ${v.slice(2)}`;
      } else if (v.length > 0) {
        v = `(${v}`;
      }
      e.target.value = v;
    });
  }

  // Modal Controls
  function openModal() {
    const modal = $('#checkout-modal');
    if (!modal) return;
    modal.classList.add('active');
    document.body.style.overflow = 'hidden';
  }

  function closeModal() {
    const modal = $('#checkout-modal');
    if (!modal) return;
    modal.classList.remove('active');
    document.body.style.overflow = '';
    if (pollingTimer) {
      clearInterval(pollingTimer);
      pollingTimer = null;
    }
  }

  function updateCheckoutTotal() {
    const bumpChecked = $('#order-bump')?.checked;
    const total = bumpChecked ? PRECO_BASE + PRECO_BUMP : PRECO_BASE;
    const totalEl = $('#checkout-total');
    const labelEl = $('#checkout-summary-label');
    if (totalEl) totalEl.textContent = formatBRL(total);
    if (labelEl) {
      labelEl.textContent = bumpChecked
        ? 'LucroFácil MEI + Kit Blindagem & Contratos MEI'
        : 'LucroFácil MEI Vitalício';
    }
  }

  function exibirTelaPix(dados) {
    const id = dados.id || dados.pedidoId || dados.pedido?.id || 'PIX';
    const valor = Number(dados.valor || dados.total || dados.pedido?.valor || PRECO_BASE);
    const chave = dados.chavePix || dados.chave_pix || dados.pixKey || CHAVE_PIX_PADRAO;
    const copiaECola =
      dados.pixCopiaECola ||
      dados.pix_copia_e_cola ||
      dados.brcode ||
      dados.codigoPix ||
      dados.payloadPix ||
      dados.pix?.copiaECola ||
      gerarPayloadPixFallback(chave, valor, id);

    pedidoAtual = { id, valor, chave, copiaECola };

    $('#pix-valor-exato').textContent = formatBRL(valor);
    $('#pix-pedido-id').textContent = `#${id}`;
    $('#pix-chave-texto').textContent = chave;
    $('#pix-copia-cola').textContent = copiaECola;
    $('#pix-status-msg').textContent = 'Assim que realizar o pagamento, clique no botão acima para liberar seu acesso.';

    const qrImg = $('#pix-qr-img');
    const qrFallback = $('#pix-qr-fallback');
    qrFallback.classList.add('hidden');
    qrImg.classList.remove('hidden');

    const qrUrl = `/api/qr?data=${encodeURIComponent(copiaECola)}`;
    qrImg.onerror = () => {
      qrImg.classList.add('hidden');
      qrFallback.classList.remove('hidden');
    };
    qrImg.src = qrUrl;

    $('#checkout-step-form').classList.add('hidden');
    $('#checkout-step-pix').classList.remove('hidden');
  }

  async function verificarLiberacao(silencioso = false) {
    if (!pedidoAtual || !pedidoAtual.id) return;
    const btn = $('#btn-verificar-pix');
    const statusEl = $('#pix-status-msg');

    if (!silencioso && btn) {
      btn.disabled = true;
      btn.textContent = '⏳ Verificando pagamento...';
    }

    try {
      const res = await fetch(`/api/pedidos/${encodeURIComponent(pedidoAtual.id)}`);
      if (!res.ok) {
        throw new Error(`Erro HTTP ${res.status} ao consultar pedido.`);
      }
      const data = await res.json();

      const pedido = data.pedido || data;
      const status = String(pedido.status || '').toLowerCase();
      const token = pedido.tokenAcesso || pedido.token || pedido.accessToken || pedido.access_token || data.tokenAcesso || data.token;
      const pago =
        status === 'pago' ||
        status === 'confirmado' ||
        status === 'aprovado' ||
        status === 'paid' ||
        status === 'confirmed' ||
        pedido.pago === true;

      if (pago && token) {
        if (pollingTimer) {
          clearInterval(pollingTimer);
          pollingTimer = null;
        }
        statusEl.innerHTML = '<strong class="text-emerald">🎉 PIX Confirmado! Redirecionando para o seu LucroFácil MEI...</strong>';
        showToast('Pagamento confirmado! Abrindo seu painel...', 'success');
        setTimeout(() => {
          window.location.href = `/app?token=${encodeURIComponent(token)}`;
        }, 1200);
        return;
      }

      if (!silencioso) {
        statusEl.innerHTML =
          '<span class="text-gold">⏳ Pagamento ainda aguardando confirmação.</span> Assim que o PIX for validado, o acesso libera automaticamente (ou clique novamente em alguns instantes).';
        showToast('Aguardando confirmação do PIX...', 'gold');

        // Ativa verificação automática a cada 6s
        if (!pollingTimer) {
          pollingTimer = setInterval(() => verificarLiberacao(true), 6000);
        }
      }
    } catch (err) {
      if (!silencioso) {
        statusEl.innerHTML = '<span class="text-danger">Não foi possível consultar agora. Tente novamente em instantes.</span>';
        showToast('Erro de conexão ao verificar pedido.', 'error');
      }
    } finally {
      if (!silencioso && btn) {
        btn.disabled = false;
        btn.textContent = '✅ Já fiz o PIX — verificar liberação';
      }
    }
  }

  function initCheckout() {
    $$('[data-open-checkout]').forEach((btn) => {
      btn.addEventListener('click', openModal);
    });

    $('#close-checkout')?.addEventListener('click', closeModal);
    $('#checkout-modal')?.addEventListener('click', (e) => {
      if (e.target.id === 'checkout-modal') closeModal();
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') closeModal();
    });

    $('#order-bump')?.addEventListener('change', updateCheckoutTotal);
    updateCheckoutTotal();

    $('#btn-voltar-form')?.addEventListener('click', () => {
      if (pollingTimer) {
        clearInterval(pollingTimer);
        pollingTimer = null;
      }
      $('#checkout-step-pix').classList.add('hidden');
      $('#checkout-step-form').classList.remove('hidden');
    });

    $('#btn-copiar-pix')?.addEventListener('click', async () => {
      if (!pedidoAtual) return;
      const btn = $('#btn-copiar-pix');
      try {
        await copiarTexto(pedidoAtual.copiaECola);
        btn.textContent = '✅ Código PIX Copiado!';
        showToast('Código PIX Copia-e-Cola copiado!', 'success');
        setTimeout(() => {
          btn.textContent = '📋 Copiar Código PIX';
        }, 2600);
      } catch {
        showToast('Selecione e copie o código manualmente.', 'error');
      }
    });

    $('#btn-copiar-chave')?.addEventListener('click', async () => {
      const chave = $('#pix-chave-texto')?.textContent || CHAVE_PIX_PADRAO;
      try {
        await copiarTexto(chave);
        showToast('Chave PIX copiada!', 'success');
      } catch {
        showToast('Não foi possível copiar a chave.', 'error');
      }
    });

    $('#btn-verificar-pix')?.addEventListener('click', () => verificarLiberacao(false));

    $('#checkout-form')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const nome = $('#cliente-nome').value.trim();
      const email = $('#cliente-email').value.trim();
      const whatsapp = $('#cliente-whatsapp').value.trim();
      const orderBump = Boolean($('#order-bump').checked);

      if (!nome || !email || whatsapp.replace(/\D/g, '').length < 10) {
        showToast('Preencha nome, e-mail e WhatsApp válido.', 'error');
        return;
      }

      const btn = $('#btn-gerar-pix');
      btn.disabled = true;
      btn.textContent = '⏳ Gerando QR Code PIX...';

      try {
        const res = await fetch('/api/checkout', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ nome, email, whatsapp, orderBump })
        });

        const data = await res.json();
        if (!res.ok) {
          throw new Error(data.erro || data.error || 'Erro ao gerar checkout PIX.');
        }

        exibirTelaPix(data);
        showToast('QR Code PIX gerado com sucesso!', 'success');
      } catch (err) {
        showToast(err.message || 'Erro ao conectar com o servidor.', 'error');
      } finally {
        btn.disabled = false;
        btn.textContent = 'Gerar QR Code PIX Agora →';
      }
    });
  }

  document.addEventListener('DOMContentLoaded', () => {
    initFAQ();
    initPhoneMask();
    initCheckout();
  });
})();
