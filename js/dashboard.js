/* ==========================================================================
   dashboard.js - Visão geral do negócio (RF08, RF09 e RF10)
   --------------------------------------------------------------------------
   Uma única chamada a /api/resumo traz os indicadores do dia, os produtos no
   limite mínimo de estoque e as últimas vendas registradas.
   ========================================================================== */

(function () {
  'use strict';

  var areaTiles = document.getElementById('tiles');
  var areaAlertas = document.getElementById('alertas');
  var areaVendas = document.getElementById('ultimas-vendas');

  function montarTiles(r) {
    var tiles = [
      { cor: 'azul', icone: 'caixa', valor: App.numero(r.produtos), rotulo: 'Produtos', menor: false },
      { cor: 'verde', icone: 'carrinho', valor: App.numero(r.vendasHoje), rotulo: 'Vendas hoje', menor: false },
      { cor: 'roxo', icone: 'subir', valor: App.moeda(r.receitaHoje), rotulo: 'Receita do dia', menor: true },
      { cor: 'laranja', icone: 'alerta', valor: App.numero(r.emAlerta), rotulo: 'Estoque baixo', menor: false }
    ];

    areaTiles.innerHTML = tiles.map(function (t) {
      return '<article class="tile ' + t.cor + '">' +
               App.icone(t.icone, 'ico') +
               '<div class="n' + (t.menor ? ' menor' : '') + '">' + t.valor + '</div>' +
               '<div class="l">' + t.rotulo + '</div>' +
             '</article>';
    }).join('');
  }

  function montarAlertas(lista) {
    if (!lista.length) {
      areaAlertas.innerHTML = '<p class="vazio">Nenhum produto abaixo do estoque mínimo.<br>' +
                              'O estoque está equilibrado.</p>';
      return;
    }

    areaAlertas.innerHTML = lista.map(function (p) {
      var critico = p.estoque < p.estoqueMinimo;
      return '<div class="linha-reg">' +
               '<div>' +
                 '<div class="n">' + App.escapar(p.nome) + '</div>' +
                 '<div class="sub">mínimo: ' + p.estoqueMinimo + ' unidades</div>' +
               '</div>' +
               '<div class="q' + (critico ? ' crit' : '') + '">' + p.estoque + ' un.</div>' +
             '</div>';
    }).join('');
  }

  function montarVendas(lista) {
    if (!lista.length) {
      areaVendas.innerHTML = '<p class="vazio">Nenhuma venda registrada até o momento.</p>';
      return;
    }

    areaVendas.innerHTML = lista.map(function (v) {
      var unidades = v.itens.reduce(function (s, i) { return s + i.quantidade; }, 0);
      return '<div class="linha-reg">' +
               '<div>' +
                 '<div class="n">Venda #' + v.numero + '</div>' +
                 '<div class="sub">' + unidades + (unidades === 1 ? ' item · ' : ' itens · ') +
                   App.data(v.data) + ' ' + App.hora(v.data) + '</div>' +
               '</div>' +
               '<div class="q valor">' + App.moeda(v.total) + '</div>' +
             '</div>';
    }).join('');
  }

  async function carregar() {
    App.carregando(areaTiles, 'Carregando os indicadores…');
    App.carregando(areaAlertas, 'Carregando…');
    App.carregando(areaVendas, 'Carregando…');

    try {
      var dados = await Banco.resumoDashboard();
      montarTiles(dados.indicadores);
      montarAlertas(dados.alertas);
      montarVendas(dados.ultimasVendas);
    } catch (e) {
      App.erro(areaTiles, e);
      areaAlertas.innerHTML = '';
      areaVendas.innerHTML = '';
    }
  }

  (async function () {
    var sessao = await App.iniciar('dashboard');
    if (!sessao) { return; }

    document.getElementById('subtitulo').textContent =
      'Olá, ' + sessao.nome.split(' ')[0] + ' · ' + App.data(new Date());

    await carregar();
  })();
})();
