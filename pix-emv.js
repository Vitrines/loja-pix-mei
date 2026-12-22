'use strict';

/**
 * Gerador e validador de PIX Copia-e-Cola no padrão EMVCo / BR Code
 * conforme o Manual de Padrões para Iniciação do Pix do Banco Central do Brasil.
 */

const PIX_DEFAULTS = {
  chave: 'brandon-rei@hotmail.com',
  nomeRecebedor: 'BRANDON CASTILHO',
  cidade: 'SAO PAULO',
  gui: 'br.gov.bcb.pix',
  mcc: '0000',
  moeda: '986',
  pais: 'BR',
};

/**
 * Remove acentos, caracteres fora do ASCII imprimível e aplica limite de tamanho.
 * @param {string} texto
 * @param {number} maxLen
 * @returns {string}
 */
function sanitizarAscii(texto, maxLen) {
  return String(texto || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^\x20-\x7E]/g, '')
    .trim()
    .toUpperCase()
    .slice(0, maxLen);
}

/**
 * Sanitiza o TXID (Reference Label - subcampo 05 do campo 62).
 * Padrão BCB: alfanumérico [A-Za-z0-9] de 1 a 25 caracteres, ou '***' se ausente.
 * @param {string} txid
 * @returns {string}
 */
function sanitizarTxid(txid) {
  const limpo = String(txid || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^A-Za-z0-9]/g, '')
    .slice(0, 25);

  return limpo.length > 0 ? limpo : '***';
}

/**
 * Monta um campo EMV no formato TLV (Tag + Length 2 dígitos + Value).
 * Usa tamanho em bytes UTF-8 conforme especificação EMVCo.
 * @param {string} id - Tag de 2 dígitos (ex: '00', '26', '54')
 * @param {string} valor
 * @returns {string}
 */
function tlv(id, valor) {
  const str = String(valor);
  const tamanhoBytes = Buffer.byteLength(str, 'utf8');
  if (tamanhoBytes > 99) {
    throw new Error(`Campo EMV ${id} excede o tamanho máximo de 99 bytes (${tamanhoBytes}).`);
  }
  const len = String(tamanhoBytes).padStart(2, '0');
  return `${id}${len}${str}`;
}

/**
 * Calcula CRC16-CCITT (CRC-16/CCITT-FALSE):
 * Polinômio: 0x1021 | Valor inicial: 0xFFFF | Sem reflexão | XorOut: 0x0000.
 * Retorna 4 caracteres hexadecimais em maiúsculo.
 * @param {string} payload
 * @returns {string}
 */
function calcularCRC16(payload) {
  const bytes = Buffer.from(payload, 'utf8');
  let crc = 0xFFFF;

  for (let i = 0; i < bytes.length; i++) {
    crc ^= bytes[i] << 8;
    for (let bit = 0; bit < 8; bit++) {
      if ((crc & 0x8000) !== 0) {
        crc = ((crc << 1) ^ 0x1021) & 0xFFFF;
      } else {
        crc = (crc << 1) & 0xFFFF;
      }
    }
  }

  return crc.toString(16).toUpperCase().padStart(4, '0');
}

/**
 * Gera o código PIX Copia-e-Cola (BR Code / EMVCo) pronto para leitura por bancos.
 * @param {object} params
 * @param {number|string} params.valor - Valor da transação em BRL (ex: 29.90 ou 44.80)
 * @param {string} [params.txid] - Identificador alfanumérico da transação (até 25 chars)
 * @param {string} [params.chave] - Chave PIX do recebedor
 * @param {string} [params.nomeRecebedor] - Nome do recebedor (até 25 chars ASCII)
 * @param {string} [params.cidade] - Cidade do recebedor (até 15 chars ASCII)
 * @returns {string}
 */
function gerarPixCopiaECola({
  valor,
  txid,
  chave = PIX_DEFAULTS.chave,
  nomeRecebedor = PIX_DEFAULTS.nomeRecebedor,
  cidade = PIX_DEFAULTS.cidade,
} = {}) {
  const chaveLimpa = String(chave || PIX_DEFAULTS.chave).trim();
  if (!chaveLimpa) {
    throw new Error('Chave PIX obrigatória.');
  }

  const nomeSanitizado = sanitizarAscii(nomeRecebedor || PIX_DEFAULTS.nomeRecebedor, 25);
  const cidadeSanitizada = sanitizarAscii(cidade || PIX_DEFAULTS.cidade, 15);
  const txidSanitizado = sanitizarTxid(txid);

  // 00: Payload Format Indicator
  const campo00 = tlv('00', '01');

  // 26: Merchant Account Information (Pix)
  const subGui = tlv('00', PIX_DEFAULTS.gui);
  const subChave = tlv('01', chaveLimpa);
  const campo26 = tlv('26', `${subGui}${subChave}`);

  // 52: Merchant Category Code
  const campo52 = tlv('52', PIX_DEFAULTS.mcc);

  // 53: Transaction Currency (986 = BRL)
  const campo53 = tlv('53', PIX_DEFAULTS.moeda);

  // 54: Transaction Amount (opcional no padrão, obrigatório quando valor > 0)
  let campo54 = '';
  if (valor !== undefined && valor !== null && valor !== '') {
    const valorNum = Number(valor);
    if (!Number.isFinite(valorNum) || valorNum < 0) {
      throw new Error(`Valor PIX inválido: ${valor}`);
    }
    if (valorNum > 0) {
      campo54 = tlv('54', valorNum.toFixed(2));
    }
  }

  // 58: Country Code
  const campo58 = tlv('58', PIX_DEFAULTS.pais);

  // 59: Merchant Name
  const campo59 = tlv('59', nomeSanitizado);

  // 60: Merchant City
  const campo60 = tlv('60', cidadeSanitizada);

  // 62: Additional Data Field Template (05 = Reference Label / TXID)
  const campo62 = tlv('62', tlv('05', txidSanitizado));

  // 63: CRC16 (inclui tag '63' + tamanho '04' antes de calcular)
  const payloadSemCrc = `${campo00}${campo26}${campo52}${campo53}${campo54}${campo58}${campo59}${campo60}${campo62}6304`;
  const crc = calcularCRC16(payloadSemCrc);

  return `${payloadSemCrc}${crc}`;
}

/**
 * Faz o parse dos campos TLV de um payload EMV.
 * @param {string} str
 * @returns {Record<string, string>}
 */
function parseTlv(str) {
  const campos = {};
  let pos = 0;

  while (pos < str.length) {
    if (pos + 4 > str.length) {
      throw new Error(`TLV truncado na posição ${pos}.`);
    }
    const tag = str.slice(pos, pos + 2);
    const lenStr = str.slice(pos + 2, pos + 4);
    const len = Number(lenStr);
    if (!/^\d{2}$/.test(lenStr) || pos + 4 + len > str.length) {
      throw new Error(`Tamanho inválido no campo ${tag} na posição ${pos}.`);
    }
    campos[tag] = str.slice(pos + 4, pos + 4 + len);
    pos += 4 + len;
  }

  return campos;
}

/**
 * Valida estrutura EMV e integridade do CRC16 de um BR Code PIX.
 * @param {string} brCode
 * @returns {{ valido: boolean, crcInformado?: string, crcCalculado?: string, campos?: object, erro?: string }}
 */
function validarPixCopiaECola(brCode) {
  try {
    if (typeof brCode !== 'string' || brCode.length < 12) {
      return { valido: false, erro: 'BR Code vazio ou muito curto.' };
    }

    const semCrc = brCode.slice(0, -4);
    const crcInformado = brCode.slice(-4);
    if (!semCrc.endsWith('6304')) {
      return { valido: false, erro: 'Tag de CRC16 (6304) ausente no final do payload.' };
    }

    const crcCalculado = calcularCRC16(semCrc);
    if (crcInformado !== crcCalculado) {
      return {
        valido: false,
        crcInformado,
        crcCalculado,
        erro: `CRC16 divergente: informado ${crcInformado}, esperado ${crcCalculado}.`,
      };
    }

    const campos = parseTlv(brCode);
    const merchantInfo = campos['26'] ? parseTlv(campos['26']) : {};
    const additionalData = campos['62'] ? parseTlv(campos['62']) : {};

    const estruturaOk =
      campos['00'] === '01' &&
      merchantInfo['00'] === 'br.gov.bcb.pix' &&
      Boolean(merchantInfo['01']) &&
      campos['52'] === '0000' &&
      campos['53'] === '986' &&
      campos['58'] === 'BR' &&
      Boolean(campos['59']) &&
      Boolean(campos['60']) &&
      Boolean(additionalData['05']);

    if (!estruturaOk) {
      return { valido: false, erro: 'Campos obrigatórios do padrão BCB/EMV ausentes ou inválidos.' };
    }

    return {
      valido: true,
      crcInformado,
      crcCalculado,
      campos: {
        ...campos,
        merchantInfo,
        additionalData,
      },
    };
  } catch (err) {
    return { valido: false, erro: err.message };
  }
}

module.exports = {
  PIX_DEFAULTS,
  tlv,
  calcularCRC16,
  gerarPixCopiaECola,
  validarPixCopiaECola,
  sanitizarAscii,
  sanitizarTxid,
};
