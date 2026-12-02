// Leilão Oficial — modelo do contrato de arrematação (usado no painel admin).
(function () {
  'use strict';

  // ------------------------------------------------------------------
  // DADOS DA EMPRESA E DO LEILOEIRO — preencha com os dados REAIS e registrados.
  // Campo vazio sai no contrato como linha em branco ("________") para preencher à mão.
  // logo: caminho de um arquivo da SUA empresa (ex.: 'images/logo-empresa.png'); vazio = cabeçalho só com o nome.
  // razaoSocial/CNPJ/leiloeiro/matrícula ainda em branco: sem eles o contrato não é válido para assinatura.
  // ------------------------------------------------------------------
  var EMPRESA = {
    razaoSocial: '',
    nomeFantasia: 'Leilão Oficial',
    cnpj: '',
    endereco: 'Estr. Muranaka, 199 - Jardim Novo Horizonte, Itaquaquecetuba - SP, 08597-230',
    telefone: '(11) 4863-5629',
    email: 'atendimento@leiloes-copart.com',
    site: 'https://leiloes-copart.com.br',
    logo: 'images/logo.webp',
    leiloeiro: '',                            // nome do leiloeiro oficial
    leiloeiroCpf: '',
    matricula: '12.638/2019',              // nº de matrícula na Junta Comercial
    junta: 'JUCESP — Junta Comercial do Estado de São Paulo',
    comissao: 5,            // % sobre o valor de arremate (art. 24 do Decreto 21.981/1932)
    prazoPagamentoDias: 2,  // dias úteis após o encerramento
    prazoRetiradaDias: 10,  // dias úteis após a liberação
    taxaArmazenagem: '',    // ex.: 'R$ 50,00 por dia'
    multaInadimplencia: 20, // % sobre o valor de arremate
    foro: ''                // comarca
  };

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]; });
  }
  function brl(v) { return 'R$ ' + (Number(v) || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }
  // Valor preenchido ou linha para preencher à mão.
  function f(v, size) { return v ? esc(v) : '<span class="ct-blank" style="min-width:' + (size || 12) + 'em"></span>'; }

  // Contato oficial da empresa (telefone · e-mail · site), usado no cabeçalho, na
  // qualificação das partes, nas comunicações e no rodapé dos documentos.
  function contatoEmpresa() {
    return [EMPRESA.telefone, EMPRESA.email, EMPRESA.site].filter(Boolean).join(' · ');
  }
  function companyHead(empresaNome) {
    return '<header class="ct-head">' +
      (EMPRESA.logo ? '<img src="' + esc(EMPRESA.logo) + '" alt="' + esc(empresaNome || 'Logo da empresa') + '">' : '<div><strong>' + f(empresaNome, 14) + '</strong></div>') +
      '<div class="ct-head__co"><strong>' + f(empresaNome, 14) + '</strong><br>CNPJ ' + f(EMPRESA.cnpj, 10) + '<br>' + f(EMPRESA.endereco, 18) +
      (contatoEmpresa() ? '<br>' + esc(contatoEmpresa()) : '') + '</div></header>';
  }
  function clause(n, title, paragraphs) {
    return '<section class="ct-clause"><h3>Cláusula ' + n + ' — ' + title + '</h3>' +
      paragraphs.map(function (p, i) { return '<p><strong>' + n + '.' + (i + 1) + '.</strong> ' + p + '</p>'; }).join('') + '</section>';
  }

  var CSS =
    '.ct{font-family:Georgia,"Times New Roman",serif;color:#1b1f24;font-size:11.5pt;line-height:1.55;max-width:820px;margin:0 auto;background:#fff}' +
    '.ct p{margin:0 0 .55em;text-align:justify;hyphens:auto}' +
    '.ct h2{font-size:15pt;text-align:center;text-transform:uppercase;letter-spacing:.04em;margin:.4em 0 .2em}' +
    '.ct h3{font-size:11.5pt;text-transform:uppercase;margin:1.1em 0 .4em;break-after:avoid}' +
    '.ct-clause{break-inside:auto}' +
    '.ct-head{display:flex;align-items:center;justify-content:space-between;gap:1.5em;border-bottom:2px solid #1b1f24;padding-bottom:.7em;margin-bottom:1em}' +
    '.ct-head img{max-height:64px;max-width:220px;object-fit:contain}' +
    '.ct-head__co{font-size:9.5pt;line-height:1.35;text-align:right;color:#333}' +
    '.ct-head__co strong{font-size:11pt}' +
    '.ct-sub{text-align:center;font-size:10pt;color:#444;margin:0 0 1.2em}' +
    '.ct-blank{display:inline-block;border-bottom:1px solid #333;height:1em;vertical-align:baseline}' +
    '.ct-box{border:1px solid #333;padding:.7em .9em;margin:.8em 0 1em}' +
    '.ct-box p{margin:.2em 0}' +
    '.ct table{width:100%;border-collapse:collapse;margin:.6em 0 1em;font-size:10.5pt}' +
    '.ct td,.ct th{border:1px solid #333;padding:.4em .6em;text-align:left;vertical-align:top}' +
    '.ct th{background:#f1f1f1;width:38%}' +
    '.ct-alert{border:2px solid #1b1f24;padding:.7em .9em;margin:.6em 0 1em;background:#fafafa}' +
    '.ct-sign{display:grid;grid-template-columns:1fr 1fr;gap:2.2em 2.5em;margin-top:2.4em;break-inside:avoid}' +
    '.ct-sign div{border-top:1px solid #1b1f24;padding-top:.35em;text-align:center;font-size:10pt}' +
    '.ct-annex{break-before:page}' +
    '.ct-foot{font-size:9pt;color:#555;text-align:center;margin-top:1.6em}' +
    '@media print{.ct{max-width:none}.no-print{display:none!important}}';

  // ------------------------------------------------------------------
  // TERMO DE ARREMAÇÃO — documento em várias páginas, para IMPRIMIR / PDF.
  // ------------------------------------------------------------------
  var TERMO_CSS = CSS +
    '.ct-ttitle{font-size:17pt;text-align:center;text-transform:uppercase;letter-spacing:.06em;margin:.3em 0 .2em}' +
    '.ct-page{padding-top:.2em}' +
    '.ct-decl li{margin:0 0 .5em;text-align:justify}' +
    '.ct-receipt{border:2px solid #1b1f24;padding:.8em 1em;margin-top:2.4em;page-break-inside:avoid}' +
    '.ct-wm-layer{position:fixed;top:0;left:0;width:100%;height:100%;pointer-events:none;z-index:0;overflow:hidden}' +
    '.ct-wm-grid{display:grid;grid-template-columns:repeat(3,1fr);grid-template-rows:repeat(4,1fr);gap:0;width:100%;height:100%;transform:rotate(-30deg) scale(1.4);transform-origin:center center}' +
    '.ct-wm-grid img{width:100%;max-width:160px;margin:auto;opacity:.055;display:block}' +
    '@media print{.ct-wm-layer{position:fixed;top:0;left:0;width:100%;height:100%}.ct-wm-grid img{opacity:.055;-webkit-print-color-adjust:exact;print-color-adjust:exact}}' +
    '';

  window.NLTermoHTML = function (d) {
    var E = EMPRESA;
    var valor = Number(d.valor) || 0;
    var comissao = valor * (Number(E.comissao) || 0) / 100;
    var hoje = new Date().toLocaleDateString('pt-BR', { day: '2-digit', month: 'long', year: 'numeric' });
    var empresaNome = E.razaoSocial || E.nomeFantasia;

    var head = companyHead(empresaNome);

    // PÁGINA 1 — identificação do termo, das partes e do bem arrematado
    var p1 = head +
      '<h2 class="ct-ttitle">Termo de arrematação</h2>' +
      '<p class="ct-sub">Termo nº ' + f(d.numero, 8) + ' · Leilão eletrônico · Emitido em ' + esc(hoje) + '</p>' +
      '<p>Pelo presente TERMO DE ARREMAÇÃO, fica formalizada a arrematação do bem descrito no quadro abaixo, realizada em leilão eletrônico conduzido pela plataforma ' + esc(empresaNome) + ', observadas as regras publicadas no edital do leilão e na página do lote, documentos que integram este termo.</p>' +
      '<table>' +
      '<tr><th>Termo nº</th><td>' + f(d.numero, 8) + '</td></tr>' +
      '<tr><th>Modalidade</th><td>Leilão eletrônico (exclusivamente online)</td></tr>' +
      '<tr><th>Lote / bem arrematado</th><td><strong>' + esc(d.lote || '—') + '</strong></td></tr>' +
      '<tr><th>Encerramento do pregão do lote</th><td>' + esc(d.data || '—') + '</td></tr>' +
      '<tr><th>Comitente (vendedor)</th><td>' + f(d.comitente, 16) + '</td></tr>' +
      '<tr><th>Arrematante (comprador)</th><td>' + f(d.nome, 14) + ' — CPF/CNPJ ' + f(d.cpf, 9) + '</td></tr>' +
      '<tr><th>Preço de arrematação</th><td><strong>' + brl(valor) + '</strong></td></tr>' +
      '<tr><th>Comissão (' + esc(E.comissao) + '%)</th><td>' + brl(comissao) + '</td></tr>' +
      '<tr><th>Total devido (preço + comissão)</th><td><strong>' + brl(valor + comissao) + '</strong>, além das despesas previstas no edital</td></tr>' +
      '</table>' +
      '<h3>Qualificação das partes</h3>' +
      '<div class="ct-box">' +
      '<p><strong>EMPRESA ORGANIZADORA:</strong> ' + f(empresaNome, 16) + ', inscrita no CNPJ sob o nº ' + f(E.cnpj, 10) + ', com sede em ' + f(E.endereco, 22) + ', telefone ' + f(E.telefone, 9) + ', e-mail ' + f(E.email, 12) + (E.site ? ', site ' + esc(E.site) : '') + '.</p>' +
      '<p><strong>COMITENTE (VENDEDOR):</strong> ' + f(d.comitente, 20) + ', proprietário(a) ou detentor(a) da posse do bem.</p>' +
      '<p><strong>ARREMATANTE (COMPRADOR):</strong> ' + f(d.nome, 16) + ', inscrito(a) no CPF/CNPJ sob o nº ' + f(d.cpf, 10) + ', residente e domiciliado(a) em ' + f(d.endereco, 22) + ', e-mail ' + f(d.email, 12) + ', telefone ' + f(d.tel, 9) + '.</p>' +
      '</div>';

    // PÁGINA 2 — pagamento, despesas, declarações e inadimplência
    var p2 =
      '<h3>1. Do pagamento</h3>' +
      '<div class="ct-box">' +
      '<p><strong>Forma de pagamento (TED/TFF)</strong> na conta indicada pela empresa organizadora, para quitação dos débitos do lote junto à instituição financeira responsável.</p>' +
      '<p>Banco ' + f('', 6) + ' · Agência ' + f('', 4) + ' · Conta ' + f('', 7) + ' · Titular ' + f('', 14) + ' (dados informados pela equipe oficial após o encerramento).</p>' +
      '</div>' +
      '<p><strong>1.1.</strong> O pagamento do preço de arrematação e da comissão deverá ser realizado integralmente em até <strong>' + esc(E.prazoPagamentoDias) + ' (' + esc(E.prazoPagamentoDias) + ') dia(s) útil(eis)</strong> após o encerramento do lote, por TED/TFF na conta indicada acima.</p>' +
      '<p><strong>1.2.</strong> Pagamentos feitos a conta diversa da informada pela equipe oficial não quitam a obrigação, não configurando pagamento válido perante a EMPRESA e o COMITENTE.</p>' +
      '<h3>2. Das despesas e encargos</h3>' +
      '<p><strong>2.1.</strong> Correm por conta do ARREMATANTE, quando previstos no edital: taxas administrativas, despesas de remoção, transporte, vistorias, emissão de documentos, transferência de propriedade, tributos de transmissão e emolumentos cartorários.</p>' +
      '<p><strong>2.2.</strong> Débitos anteriores à data do leilão (IPVA, licenciamento, multas, taxas condominiais) seguem a regra do edital de cada lote. Na falta de previsão, os débitos até a data da arrematação são de responsabilidade do COMITENTE.</p>' +
      '<h3>3. Das declarações do arrematante</h3>' +
      '<ol class="ct-decl">' +
      '<li><strong>3.1.</strong> Declaro ter lido e aceitado integralmente o edital do leilão, as condições gerais de venda e a página do lote arrematado, documentos que integram este termo.</li>' +
      '<li><strong>3.2.</strong> Declaro ter sido facultada a visitação/vistoria prévia do bem, mediante agendamento prévio com a equipe para designação do pátio indicado, e que a não realização não me dá direito a reclamação posterior sobre o estado do bem.</li>' +
      '<li><strong>3.3.</strong> Declaro que o bem é vendido <em>ad corpus</em>, no estado em que se encontra, usado, sem garantia de funcionamento ou de integralidade de acessórios, peças e documentação.</li>' +
      '<li><strong>3.4.</strong> Declaro que meu lance é irrevogável e irretratável e que as informações por mim cadastradas são verdadeiras e de minha responsabilidade.</li>' +
      '<li><strong>3.5.</strong> Declaro estar habilitado(a) a participar do leilão e que os recursos utilizados no pagamento têm origem lícita.</li>' +
      '</ol>' +
      '<h3>4. Da inadimplência</h3>' +
      '<p><strong>4.1.</strong> O não pagamento no prazo indicado caracteriza inadimplência e sujeita o ARREMATANTE ao desfazimento da arrematação, à multa de <strong>' + esc(E.multaInadimplencia) + '%</strong> sobre o preço de arrematação, além da comissão, e à suspensão do cadastro na plataforma.</p>' +
      '<p><strong>4.2.</strong> O atraso, quando admitido pela EMPRESA, sujeitará o valor devido a juros de mora de 1% ao mês e correção monetária pelo IPCA, calculados pro rata die.</p>';

    // PÁGINA 3 — retirada, transferência, riscos e garantias
    var p3 =
      '<h3>5. Da retirada do bem</h3>' +
      '<p><strong>5.1.</strong> A retirada será feita mediante agendamento prévio com a nossa equipe, que designará o pátio indicado, em até <strong>' + esc(E.prazoRetiradaDias) + ' (' + esc(E.prazoRetiradaDias) + ') dia(s) útil(eis)</strong> após a confirmação do pagamento integral e a liberação do bem.</p>' +
      '<p><strong>5.2.</strong> No ato da retirada, o ARREMATANTE apresentará documento oficial com foto e assinará o termo de recebimento abaixo. O transporte, o guincho e as despesas de remoção correm por conta e risco do ARREMATANTE.</p>' +
      '<p><strong>5.3.</strong> Esgotado o prazo de retirada sem a remoção do bem, poderá incidir taxa de armazenagem ' + f(E.taxaArmazenagem, 10) + ' por dia, conforme o edital. Não retirado em 30 (trinta) dias após o prazo, o bem poderá ser considerado abandonado, nos limites da lei.</p>' +
      '<h3>6. Da documentação e da transferência</h3>' +
      '<p><strong>6.1.</strong> Confirmado o pagamento, a EMPRESA emitirá a nota de venda em leilão e entregará os documentos necessários à transferência, nos prazos do edital.</p>' +
      '<p><strong>6.2.</strong> Em se tratando de veículo, o ARREMATANTE deverá providenciar a transferência no órgão de trânsito no prazo de 30 (trinta) dias, nos termos do art. 123, § 1º, do Código de Trânsito Brasileiro. Veículos com restrição, remarcação de chassi ou recuperáveis de sinistro terão essa condição informada na página do lote.</p>' +
      '<p><strong>6.3.</strong> Em se tratando de imóvel, a transferência dar-se-á por escritura pública ou instrumento equivalente, cabendo ao ARREMATANTE o registro na matrícula.</p>' +
      '<h3>7. Dos riscos e garantias</h3>' +
      '<p><strong>7.1.</strong> Os riscos de perecimento, deterioração, furto ou dano do bem transferem-se ao ARREMATANTE a partir da assinatura do termo de recebimento ou do fim do prazo de retirada, o que ocorrer primeiro.</p>' +
      '<p><strong>7.2.</strong> Salvo previsão expressa, o bem não possui garantia contratual de funcionamento, motor, câmbio, estrutura ou quaisquer componentes. Permanecem os direitos legais quanto a vícios ocultos, observados os prazos legais.</p>' +
      '<h3>8. Dos débitos, ônus e restrições</h3>' +
      '<p><strong>8.1.</strong> Os ônus, gravames, ações judiciais e restrições conhecidos foram informados no edital e na página do lote. Restrições não informadas que impeçam a transferência autorizam o desfazimento com devolução integral dos valores pagos, corrigidos pelo IPCA, em até 15 (quinze) dias úteis.</p>' +
      '<h3>9. Do cancelamento</h3>' +
      '<p><strong>9.1.</strong> A EMPRESA pode suspender ou cancelar o leilão ou lotes específicos antes do encerramento, sem ônus para os participantes. Se a venda for desfeita por causa não imputável ao ARREMATANTE, serão devolvidos o preço, a comissão e as despesas pagas, corrigidos pelo IPCA.</p>';

    // PÁGINA 4 — proteção de dados, disposições gerais, foro, assinaturas e recebimento
    var p4 =
      '<h3>10. Da proteção de dados pessoais</h3>' +
      '<p><strong>10.1.</strong> Os dados pessoais do ARREMATANTE serão tratados para a execução deste termo, o cumprimento de obrigações legais e regulatórias e o exercício regular de direitos, nos termos da Lei nº 13.709/2018 (LGPD).</p>' +
      '<p><strong>10.2.</strong> Os dados poderão ser compartilhados com o COMITENTE, órgãos de trânsito, cartórios, instituições financeiras e autoridades, na medida necessária, e serão mantidos pelo prazo legal. O ARREMATANTE pode exercer seus direitos pelo e-mail ' + f(E.email, 12) + '.</p>' +
      '<h3>11. Das disposições gerais</h3>' +
      '<p><strong>11.1.</strong> Este termo rege-se pelo Decreto nº 21.981/1932, pelo Código Civil (Lei nº 10.406/2002), pelo Código de Trânsito Brasileiro (quando veículo), pela LGPD e, nas relações de consumo, pelo Código de Defesa do Consumidor.</p>' +
      '<p><strong>11.2.</strong> A tolerância de qualquer das partes quanto ao descumprimento de obrigação não importa novação, renúncia ou alteração do pactuado. A nulidade de qualquer cláusula não prejudica as demais.</p>' +
      '<p><strong>11.3.</strong> As partes admitem a assinatura deste termo por meio eletrônico, nos termos da MP nº 2.200-2/2001 e da Lei nº 14.063/2020, ou por assinatura física com firma reconhecida.</p>' +
      '<h3>12. Do foro</h3>' +
      '<p><strong>12.1.</strong> Fica eleito o foro da comarca de ' + f(E.foro, 12) + ' para dirimir quaisquer controvérsias oriundas deste termo, ressalvado ao ARREMATANTE consumidor o direito de propor a ação no foro de seu domicílio (art. 101, I, CDC).</p>' +
      '<p style="margin-top:1.2em">' + f('', 14) + ', ' + esc(hoje) + '.</p>' +
      '<div class="ct-sign">' +
      '<div>' + (d.nome ? esc(d.nome) : '&nbsp;') + '<br>ARREMATANTE<br>CPF/CNPJ ' + f(d.cpf, 9) + '</div>' +
      '<div>' + esc(empresaNome) + '<br>EMPRESA ORGANIZADORA<br>CNPJ ' + f(E.cnpj, 10) + '</div>' +
      '<div>Testemunha 1<br>Nome: ' + f('', 12) + '<br>CPF: ' + f('', 9) + '</div>' +
      '<div>Testemunha 2<br>Nome: ' + f('', 12) + '<br>CPF: ' + f('', 9) + '</div>' +
      '</div>' +
      '<div class="ct-receipt"><p><strong>TERMO DE RECEBIMENTO DO BEM</strong></p>' +
      '<p>Recebi de forma satisfatória o bem arrematado e descrito neste termo (lote <strong>' + esc(d.lote || '—') + '</strong>), no estado em que se encontra, nada tendo a reclamar, retirando-o por minha conta e risco.</p>' +
      '<p style="margin-top:1.2em">' + f('', 24) + ', ' + f('', 10) + '.</p>' +
      '<div class="ct-sign"><div>' + (d.nome ? esc(d.nome) : '&nbsp;') + '<br>ARREMATANTE — assinatura do recebimento</div><div>' + esc(empresaNome) + '<br>EMPRESA ORGANIZADORA — liberação</div></div></div>' +
      '<p class="ct-foot">Documento gerado pela plataforma ' + esc(empresaNome) + ' em ' + esc(hoje) + ' — válido com as assinaturas do arrematante e da empresa organizadora.<br>Central de atendimento: ' + esc(contatoEmpresa()) + '</p>';

    var wmImg = EMPRESA.logo ? '<img src="' + esc(EMPRESA.logo) + '" alt="">' : '';
    var watermark = wmImg
      ? '<div class="ct-wm-layer"><div class="ct-wm-grid">' + new Array(13).join(wmImg) + '</div></div>'
      : '';

    return '<style>' + TERMO_CSS + '</style>' + watermark + '<article class="ct">' + p1 +
      '<div class="ct-page">' + p2 + '</div>' +
      '<div class="ct-page">' + p3 + '</div>' +
      '<div class="ct-page">' + p4 + '</div>' +
      '</article>';
  };

  // Abre o termo numa janela própria (A4, numeração de páginas) para salvar como PDF.
  window.NLTermoPrint = function (d) {
    var w = window.open('', '_blank');
    if (!w) { alert('Permita pop-ups para gerar o termo.'); return; }
    var base = location.href.replace(/[^/]*$/, '');
    w.document.write('<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>Termo de Arrematação — ' + esc(d.nome || '') + '</title>' +
      '<base href="' + esc(base) + '">' +
      '<style>@page{size:A4;margin:20mm 18mm 22mm;@bottom-right{content:"Página " counter(page) " de " counter(pages);font:9pt Georgia,serif;color:#555}}' +
      'html,body{background:#fff;margin:0}body{padding:24px}@media print{body{padding:0}}</style></head><body>' +
      window.NLTermoHTML(d) + '<script>window.onload=function(){setTimeout(function(){window.print()},400)}<\/script></body></html>');
    w.document.close();
  };

  // Baixa o termo como .doc (abre no Word/LibreOffice/Google Docs em várias páginas A4).
  window.NLTermoDownload = function (d) {
    var base = location.href.replace(/[^/]*$/, '');
    return Promise.resolve()
      .then(function () {
        if (!EMPRESA.logo) return null;
        return fetch(base + EMPRESA.logo).then(function (r) { return r.ok ? r.blob() : null; }).catch(function () { return null; })
          .then(function (blob) {
            if (!blob) return null;
            return new Promise(function (res) {
              var fr = new FileReader();
              fr.onload = function () { res(fr.result); };
              fr.onerror = function () { res(null); };
              fr.readAsDataURL(blob);
            });
          });
      })
      .then(function (logoData) {
        var html = window.NLTermoHTML(d);
        if (logoData && EMPRESA.logo) html = html.split('src="' + esc(EMPRESA.logo) + '"').join('src="' + logoData + '"');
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
