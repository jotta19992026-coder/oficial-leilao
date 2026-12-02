// Leilão Oficial — termo de arrematação (modelo baseado em referência oficial).
(function () {
  'use strict';

  var EMPRESA = {
    razaoSocial: '',
    nomeFantasia: 'Leilão Oficial',
    cnpj: '',
    endereco: 'Estr. Muranaka, 199 - Jardim Novo Horizonte, Itaquaquecetuba - SP, 08597-230',
    telefone: '(11) 4863-5629',
    email: 'atendimento@leiloes-copart.com',
    site: 'https://leiloes-copart.com.br',
    logo: 'images/logo.webp',
    leiloeiro: 'David de Moura Monteiro Braz',
    leiloeiroCpf: '410.531.948-54',
    matricula: '12.638/2019',
    junta: 'JUCESP — Junta Comercial do Estado de São Paulo',
    comissao: 5,
    prazoPagamentoDias: 'no ato do arremate',
    prazoRetiradaDias: 10,
    taxaPatio: 980,
    multaInadimplencia: 20,
    foro: '',
    banco: 'Next (Bradesco NEXT-237)',
    agencia: '7615',
    conta: '365682-9',
    bancoTitular: 'David de Moura Monteiro Braz',
    bancoCpf: '410.531.948-54',
    pix: ''
  };

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]; });
  }
  function brl(v) { return 'R$ ' + (Number(v) || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }
  function f(v, size) { return v ? esc(v) : '<span class="ct-blank" style="min-width:' + (size || 12) + 'em"></span>'; }
  function hl(s) { return '<span class="ct-hl">' + s + '</span>'; }
  var IMG_ASSINATURA = 'images/assinatura-leiloeiro.png';

  function contatoEmpresa() {
    return [EMPRESA.telefone, EMPRESA.email, EMPRESA.site].filter(Boolean).join(' · ');
  }

  var B = '#1e4f8f';


  var CSS =
    '.ct{font-family:"Inter","Segoe UI",system-ui,sans-serif;color:#1b1f24;font-size:12pt;line-height:1.55;max-width:820px;margin:0 auto;background:#fff;position:relative;z-index:1}' +
    '.ct p{margin:0 0 .5em;text-align:justify}' +
    '.ct-hl{background:#d0e2f7;padding:.05em .25em;border-radius:2px;-webkit-print-color-adjust:exact;print-color-adjust:exact}' +
    '.ct-header{border-top:6px solid ' + B + ';display:grid;grid-template-columns:1fr 1fr;gap:1.2em;padding:1em 0 .8em;margin-bottom:.8em}' +
    '.ct-header__left{display:flex;flex-direction:column;gap:.5em}' +
    '.ct-header__title{font-size:24pt;font-weight:800;color:#1b1f24;line-height:1.1;text-transform:uppercase;letter-spacing:.01em}' +
    '.ct-header__logo{max-height:50px;max-width:190px;object-fit:contain}' +
    '.ct-header__co{font-size:10pt;color:#444;line-height:1.4}' +
    '.ct-header__right{background:#f0f4f8;border:1px solid #d0d8e4;padding:.7em .9em;font-size:10pt;line-height:1.5;color:#333;display:flex;flex-direction:column;gap:.3em}' +
    '.ct-header__badge{font-size:11pt;font-weight:700;color:' + B + '}' +
    '.ct-sec{margin:0 0 .7em;page-break-inside:avoid}' +
    '.ct-sec__head{background:' + B + ';color:#fff;font-size:11pt;font-weight:700;padding:.45em .7em;text-transform:uppercase;letter-spacing:.02em}' +
    '.ct-tbl{width:100%;border-collapse:collapse;margin:0;font-size:11pt}' +
    '.ct-tbl td,.ct-tbl th{border:1px solid #ccc;padding:.35em .6em;text-align:left;vertical-align:top}' +
    '.ct-tbl th{background:#f3f5f8;font-weight:600;color:#333;font-size:10pt;text-transform:uppercase;letter-spacing:.01em}' +
    '.ct-total td{font-weight:700;font-size:12.5pt;background:#f3f5f8}' +
    '.ct-total td:first-child{text-align:left}' +
    '.ct-total td:last-child{text-align:right}' +
    '.ct-alert{border:2px solid ' + B + ';padding:.55em .7em;margin:.5em 0 .7em;background:#fafbfd;font-size:10pt}' +
    '.ct-alert strong{color:' + B + '}' +
    '.ct-inst{padding:.55em .7em;border:1px solid #dde1e8;margin:0 0 .7em;font-size:11pt}' +
    '.ct-inst p{margin:.4em 0}' +
    '.ct-imp{color:#c0392b;font-weight:700;font-size:10.5pt}' +
    '.ct-sign{display:flex;justify-content:center;gap:3em;margin-top:2em;break-inside:avoid}' +
    '.ct-sign__box{flex:1;max-width:300px;display:flex;flex-direction:column;justify-content:flex-end;text-align:center;font-size:10.5pt;line-height:1.4}' +
    '.ct-sign__label{font-size:9.5pt;color:#666;margin-top:.15em}' +
    '.ct-notice{border:2px solid #888;padding:.6em .8em;margin:1.5em 0 .4em;background:#fafafa;font-size:10pt;page-break-inside:avoid}' +
    '.ct-notice strong{display:block;margin-bottom:.2em;font-size:11pt}' +
    '.ct-foot{font-size:9.5pt;color:#777;text-align:center;margin-top:1em;border-top:1px solid #ddd;padding-top:.4em}' +
    '.ct-page-break{page-break-before:always;padding-top:.3em}' +
    '.ct-cont{text-align:center;margin:0 0 .2em;font-size:17pt;font-weight:700;text-transform:uppercase;color:#1b1f24}' +
    '.ct-cont-sub{text-align:center;font-size:10pt;color:#666;margin:0 0 1em}' +
    '.ct-blank{display:inline-block;border-bottom:1px solid #333;height:1em;vertical-align:baseline}' +
    '@media print{.ct{max-width:none}.no-print{display:none!important}}';

  var TERMO_CSS = CSS +
    '.ct-page{position:relative;min-height:100vh}' +
    '.ct-wm-layer{position:absolute;top:-20%;left:-20%;width:140%;height:140%;pointer-events:none;z-index:0}' +
    '.ct-wm-grid{display:grid;grid-template-columns:repeat(4,1fr);grid-template-rows:repeat(7,1fr);gap:0;width:100%;height:100%;transform:rotate(-30deg);transform-origin:center center}' +
    '.ct-wm-cell{display:flex;align-items:center;justify-content:center}' +
    '.ct-wm-cell img{max-width:140px;width:100%;opacity:.12;display:block}' +
    '.ct-page-content{position:relative;z-index:1}' +
    '@media print{.ct-page{min-height:100vh;page-break-after:always}.ct-page:last-child{page-break-after:auto}.ct-wm-cell img{opacity:.12;-webkit-print-color-adjust:exact;print-color-adjust:exact}}';

  window.NLTermoHTML = function (d) {
    var E = EMPRESA;
    var valor = Number(d.valor) || 0;
    var comissao = valor * (Number(E.comissao) || 0) / 100;
    var taxaPatio = Number(E.taxaPatio) || 0;
    var hoje = new Date().toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric' });
    var empresaNome = E.razaoSocial || E.nomeFantasia;

    // ---- CABEÇALHO ----
    var header =
      '<div class="ct-header">' +
        '<div class="ct-header__left">' +
          '<div class="ct-header__title">Termo de Arrematação</div>' +
          (E.logo ? '<img class="ct-header__logo" src="' + esc(E.logo) + '" alt="' + esc(empresaNome) + '">' : '') +
          '<div class="ct-header__co">' +
            '<strong>' + esc(empresaNome) + '</strong><br>' +
            esc(E.endereco) +
            (E.telefone ? '<br>Telefone/WhatsApp: ' + esc(E.telefone) : '') +
          '</div>' +
        '</div>' +
        '<div class="ct-header__right">' +
          '<span class="ct-header__badge">Leilão Eletrônico</span>' +
          'Data de emissão: ' + hl(esc(hoje)) + '<br>' +
          'Nº do termo: ' + hl(f(d.numero, 8)) +
          '<br><br>' +
          '<span class="ct-header__badge">Identificação do documento</span>' +
          'Termo de arrematação gerado pela plataforma ' + esc(empresaNome) + '. ' +
          'Conferir todas as informações com o leiloeiro responsável antes de qualquer pagamento ou retirada.' +
        '</div>' +
      '</div>';

    // ---- 01 — IDENTIFICAÇÃO DO ARREMATANTE ----
    var sec01 =
      '<div class="ct-sec">' +
        '<div class="ct-sec__head">01 — Identificação do Arrematante</div>' +
        '<table class="ct-tbl">' +
          '<tr><th>Nome</th><th>CPF/CNPJ</th><th>Telefone</th></tr>' +
          '<tr><td>' + hl(f(d.nome, 14)) + '</td><td>' + hl(f(d.cpf, 10)) + '</td><td>' + hl(f(d.tel, 10)) + '</td></tr>' +
          '<tr><th>E-mail</th><th colspan="2">Endereço</th></tr>' +
          '<tr><td>' + hl(f(d.email, 12)) + '</td><td colspan="2">' + hl(f(d.endereco, 20)) + '</td></tr>' +
        '</table>' +
      '</div>';

    // ---- 02 — IDENTIFICAÇÃO DO LOTE E VALORES ----
    var sec02 =
      '<div class="ct-sec">' +
        '<div class="ct-sec__head">02 — Identificação do Lote e Valores</div>' +
        '<table class="ct-tbl">' +
          '<tr><th style="width:70%">Descrição do lote</th><th>Data do leilão</th></tr>' +
          '<tr><td><strong>' + hl(esc(d.lote || '—')) + '</strong></td><td>' + hl(esc(d.data || '—')) + '</td></tr>' +
          '<tr><th>Comitente (vendedor)</th><th>Modalidade</th></tr>' +
          '<tr><td>' + f(d.comitente, 16) + '</td><td>Leilão eletrônico</td></tr>' +
        '</table>' +
        '<table class="ct-tbl" style="margin-top:-1px">' +
          '<tr><th>Valor do lance</th><th>Comissão (' + esc(E.comissao) + '%)</th><th>Taxa de pátio</th><th>Frete</th></tr>' +
          '<tr><td>' + hl(brl(valor)) + '</td><td>' + hl(brl(comissao)) + '</td><td>' + hl(brl(taxaPatio)) + '</td><td>R$ 0,00</td></tr>' +
          '<tr class="ct-total"><td colspan="2">VALOR TOTAL DA ARREMATAÇÃO</td><td colspan="2" style="text-align:right">' + hl(brl(valor + comissao + taxaPatio)) + '</td></tr>' +
        '</table>' +
      '</div>';

    // ---- 03 — DADOS BANCÁRIOS ----
    var sec03 =
      '<div class="ct-sec">' +
        '<div class="ct-sec__head">03 — Dados Bancários para Pagamento</div>' +
        '<table class="ct-tbl">' +
          '<tr><th style="width:28%">Favorecido</th><td>' + f(E.bancoTitular || empresaNome, 16) + '</td></tr>' +
          '<tr><th>Banco</th><td>' + f(E.banco, 10) + '</td></tr>' +
          '<tr><th>Agência</th><td>' + f(E.agencia, 6) + '</td></tr>' +
          '<tr><th>Conta corrente</th><td>' + f(E.conta, 8) + '</td></tr>' +
          '<tr><th>CPF/CNPJ do titular</th><td>' + f(E.bancoCpf || E.cnpj, 10) + '</td></tr>' +
        '</table>' +
        '<p style="font-size:10pt;margin:.3em 0 .2em">Limite de pagamento indicado: <strong>' + esc(E.prazoPagamentoDias) + '</strong>. Pagamento via TED na conta indicada acima.</p>' +
        '<div class="ct-alert"><strong>ATENÇÃO:</strong> confirme os dados bancários diretamente com a equipe oficial da plataforma por canal independente antes de transferir qualquer valor. Pagamentos feitos a conta diversa da informada pela equipe oficial não quitam a obrigação, não configurando pagamento válido.</div>' +
      '</div>';

    // ---- 04 — INSTRUÇÕES DE PAGAMENTO ----
    var sec04 =
      '<div class="ct-sec">' +
        '<div class="ct-sec__head">04 — Instruções de Pagamento</div>' +
        '<div class="ct-inst">' +
          '<p>O pagamento do preço de arrematação e da comissão do leiloeiro deverá ser efetuado <strong>' + esc(E.prazoPagamentoDias) + '</strong>, por transferência bancária TED para a conta indicada pelo representante financeiro do leiloeiro.</p>' +
          '<p>A confirmação do depósito será feita mediante apresentação de comprovante com autenticação bancária, dentro do prazo estabelecido.</p>' +
          '<p>O não pagamento no prazo indicado caracteriza inadimplência e sujeita o arrematante a possível perda de <strong>' + esc(E.multaInadimplencia) + '%</strong> do valor da arrematação em favor do comitente vendedor, além da comissão do leiloeiro, com referência ao art. 418 do Código Civil. A aplicação dessa condição deve ser conferida no edital e nas regras efetivamente aplicáveis ao leilão.</p>' +
        '</div>' +
      '</div>';

    // ---- 05 — INSTRUÇÕES PARA RETIRADA OU ENTREGA ----
    var sec05 =
      '<div class="ct-sec">' +
        '<div class="ct-sec__head">05 — Instruções para Retirada ou Entrega</div>' +
        '<div class="ct-inst">' +
          '<p><strong>Entrega do bem.</strong> Conforme as condições do leilão, o bem arrematado será entregue somente após a integralização dos pagamentos.</p>' +
          '<p><strong>Prazo de entrega.</strong> O prazo máximo informado para entrega do lote é de 48 (quarenta e oito) horas após a confirmação do arremate, mediante agendamento.</p>' +
          '<p><strong>Retirada do bem.</strong> A retirada será realizada mediante apresentação de documento oficial com foto e de cópia impressa deste termo, assinada pelo arrematante no ato da entrega, a partir da data agendada.</p>' +
          '<p><strong>Local de retirada.</strong> O arrematante deverá dirigir-se ao pátio indicado pelo leiloeiro para retirada do veículo ou equipamento. O endereço operacional específico para retirada deverá ser confirmado previamente com o responsável pelo leilão.</p>' +
          '<p><strong>Prazo para retirada.</strong> O prazo máximo informado é de <strong>' + esc(E.prazoRetiradaDias) + ' (' + esc(E.prazoRetiradaDias) + ') dia(s) útil(eis)</strong>, contados da data de confirmação do pagamento.</p>' +
          '<p class="ct-imp">Importante: a apresentação deste termo é necessária para a retirada do bem e não será impresso no local.</p>' +
        '</div>' +
      '</div>';

    // ---- 06 — DECLARAÇÃO DE ACEITAÇÃO E RESPONSABILIDADE ----
    var sec06 =
      '<div class="ct-sec">' +
        '<div class="ct-sec__head">06 — Declaração de Aceitação e Responsabilidade</div>' +
        '<div class="ct-inst">' +
          '<p>O(a) arrematante declara, para os devidos fins, que apresentou o lance referente ao lote identificado neste instrumento e que reconhece os valores nele discriminados. Declara, ainda, estar ciente de que a arrematação e a retirada do bem ficam sujeitas às condições do edital, do catálogo do leilão e das regras formalmente disponibilizadas pelo leiloeiro e pelo comitente vendedor.</p>' +
          '<p>A assinatura deste termo, por si só, não constitui confirmação de pagamento, transferência de propriedade, autorização de retirada ou emissão de nota de venda. Tais efeitos dependem da validação e dos documentos emitidos pelos responsáveis legítimos pelo leilão.</p>' +
        '</div>' +
      '</div>';

    // ---- ASSINATURAS ----
    var imgStyle = 'max-width:200px;height:auto;display:block;margin:0 auto;filter:brightness(0);-webkit-print-color-adjust:exact;print-color-adjust:exact';
    var imgAss = '<img src="' + esc(IMG_ASSINATURA) + '" alt="Assinatura" style="' + imgStyle + '">';

    var signLine = 'border-top:1px solid #1b1f24;padding-top:.4em;text-align:center';

    var signatures =
      '<div class="ct-sign">' +
        '<div class="ct-sign__box">' +
          '<div style="flex:1"></div>' +
          '<div style="' + signLine + '">' +
            (d.nome ? esc(d.nome) : '&nbsp;') + '<br>' +
            '<span style="font-size:9.5pt;color:#555">CPF: ' + f(d.cpf, 9) + '</span>' +
          '</div>' +
          '<div class="ct-sign__label">Arrematante</div>' +
        '</div>' +
        '<div class="ct-sign__box">' +
          imgAss +
          '<div style="' + signLine + '">' +
            esc(E.leiloeiro) + '<br>' +
            '<span style="font-size:9.5pt;color:#555">CPF: ' + esc(E.leiloeiroCpf) + '</span>' +
          '</div>' +
          '<div class="ct-sign__label">Leiloeiro — Responsável autorizado</div>' +
        '</div>' +
      '</div>';

    // ---- RUBRICA DO LEILOEIRO (rodapé de cada página) ----
    var rubrica =
      '<div style="display:flex;justify-content:flex-end;align-items:flex-end;margin-top:1.5em;border-top:1px dashed #aaa;padding-top:.4em">' +
        '<div style="text-align:center">' +
          '<img src="' + esc(IMG_ASSINATURA) + '" alt="Rubrica" style="max-width:120px;height:auto;display:block;margin:0 auto;filter:brightness(0);-webkit-print-color-adjust:exact;print-color-adjust:exact">' +
          '<div style="border-top:1px solid #333;margin-top:2px;padding-top:.2em;width:180px">' +
            '<span style="font-size:8.5pt;color:#555">' + esc(E.leiloeiro) + ' — Rubrica</span>' +
          '</div>' +
        '</div>' +
      '</div>';

    // ---- AVISO DE AUTENTICIDADE ----
    var notice =
      '<div class="ct-notice">' +
        '<strong>AVISO DE AUTENTICIDADE</strong>' +
        '<p>Este documento foi gerado pela plataforma ' + esc(empresaNome) + '. ' +
        'Não reproduz logotipos, selos, códigos de validação ou assinaturas oficiais de terceiros. ' +
        'Para uso em transação real, confirme as informações diretamente com o leiloeiro responsável.</p>' +
        (contatoEmpresa() ? '<p style="margin-top:.4em">Atendimento: ' + esc(contatoEmpresa()) + '</p>' : '') +
      '</div>';

    var footer = '<p class="ct-foot">Documento gerado pela plataforma ' + esc(empresaNome) + ' em ' + esc(hoje) + '.</p>';

    // PÁGINA 1
    var p1 = header + sec01 + sec02 + sec03 + sec04 + rubrica;

    // PÁGINA 2
    var p2 =
      '<h2 class="ct-cont">Termo de Arrematação</h2>' +
      '<p class="ct-cont-sub">Continuação — condições de entrega, retirada e declaração</p>' +
      sec05 + sec06 + signatures + rubrica + notice + footer;

    // ---- MARCAS D'ÁGUA (logo repetida em grid — uma por página) ----
    var wmImg = E.logo ? '<img src="' + esc(E.logo) + '" alt="">' : '';
    var wmCell = wmImg ? '<div class="ct-wm-cell">' + wmImg + '</div>' : '';
    var wmBlock = wmCell
      ? '<div class="ct-wm-layer"><div class="ct-wm-grid">' + new Array(29).join(wmCell) + '</div></div>'
      : '';

    return '<style>' + TERMO_CSS + '</style>' +
      '<article class="ct">' +
        '<div class="ct-page">' + wmBlock + '<div class="ct-page-content">' + p1 + '</div></div>' +
        '<div class="ct-page">' + wmBlock + '<div class="ct-page-content">' + p2 + '</div></div>' +
      '</article>';
  };

  window.NLTermoPrint = function (d) {
    var w = window.open('', '_blank');
    if (!w) { alert('Permita pop-ups para gerar o termo.'); return; }
    var base = location.href.replace(/[^/]*$/, '');
    w.document.write('<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>Termo de Arrematação — ' + esc(d.nome || '') + '</title>' +
      '<base href="' + esc(base) + '">' +
      '<style>@page{size:A4;margin:18mm 16mm 20mm;@bottom-right{content:"Página " counter(page) " de " counter(pages);font:8pt "Inter",sans-serif;color:#777}}' +
      'html,body{background:#fff;margin:0}body{padding:20px}@media print{body{padding:0}}</style></head><body>' +
      window.NLTermoHTML(d) + '<script>window.onload=function(){setTimeout(function(){window.print()},400)}<\/script></body></html>');
    w.document.close();
  };

  function fetchAsBase64(url) {
    return fetch(url).then(function (r) { return r.ok ? r.blob() : null; }).catch(function () { return null; })
      .then(function (blob) {
        if (!blob) return null;
        return new Promise(function (res) {
          var fr = new FileReader();
          fr.onload = function () { res(fr.result); };
          fr.onerror = function () { res(null); };
          fr.readAsDataURL(blob);
        });
      });
  }

  window.NLTermoDownload = function (d) {
    var base = location.href.replace(/[^/]*$/, '');
    return Promise.all([
      EMPRESA.logo ? fetchAsBase64(base + EMPRESA.logo) : Promise.resolve(null),
      IMG_ASSINATURA ? fetchAsBase64(base + IMG_ASSINATURA) : Promise.resolve(null)
    ])
      .then(function (results) {
        var logoData = results[0];
        var assData = results[1];
        var html = window.NLTermoHTML(d);
        if (logoData && EMPRESA.logo) html = html.split('src="' + esc(EMPRESA.logo) + '"').join('src="' + logoData + '"');
        if (assData && IMG_ASSINATURA) html = html.split('src="' + esc(IMG_ASSINATURA) + '"').join('src="' + assData + '"');
        var slug = String(d.nome || d.numero || 'termo').normalize('NFD').replace(/[̀-ͯ]/g, '')
          .replace(/[^a-zA-Z0-9]+/g, '-').replace(/^-+|-+$/g, '').toLowerCase();
        var nome = 'termo-arrematacao-' + (slug || 'cliente') + '.doc';
        var blob = new Blob(['﻿<!doctype html><html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word"><head><meta charset="utf-8"><title>Termo de Arrematação — ' + esc(d.nome || '') + '</title></head><body>' + html + '</body></html>'], { type: 'application/msword' });
        var url = URL.createObjectURL(blob);
        var a = document.createElement('a');
        a.href = url; a.download = nome;
        document.body.appendChild(a); a.click(); a.remove();
        setTimeout(function () { URL.revokeObjectURL(url); }, 5000);
        return nome;
      });
  };
})();
