/* ==========================================================================
   vendas.js - Registro de vendas e histórico
   Atende RF05 (venda com um ou mais produtos), RF06 (baixa automática no
   estoque), RF07 (total calculado), RF10 (consulta do histórico) e RNF06
   (bloqueio de venda acima do estoque disponível).

   O preço e o total exibidos na tela são sempre os que vieram da API: quem
   fecha a conta é o servidor, não o navegador.
   ========================================================================== */

(function () {
  'use strict';

  var carrinho = [];        /* { idProduto, quantidade } */
  var produtos = [];        /* cópia dos produtos carregados da API */
  var termo = '';

  var areaDisponiveis = document.getElementById('disponiveis');
  var areaItens = document.getElementById('itens');
  var areaHistorico = document.getElementById('historico');
  var campoBusca = document.getElementById('busca');
  var campoPagamento = document.getElementById('pagamento');
  var rotuloTotal = document.getElementById('total');
  var resumoItens = document.getElementById('resumo-itens');
  var resumoHistorico = document.getElementById('resumo-historico');
  var botaoFinalizar = document.getElementById('btn-finalizar');
  var caixaErro = document.getElementById('erro');
  var caixaSucesso = document.getElementById('sucesso');

  var painelNova = document.getElementById('painel-nova');
  var painelHistorico = document.getElementById('painel-historico');
  var chipNova = document.getElementById('chip-nova');
  var chipHistorico = document.getElementById('chip-historico');

  /* ----------------------------- utilitários ----------------------------- */

  function produtoPorId(id) {
    return produtos.find(function (p) { return p.id === id; }) || null;
  }

  function noCarrinho(idProduto) {
    return carrinho.find(function (i) { return i.idProduto === idProduto; }) || null;
  }

  function totalCarrinho() {
    return carrinho.reduce(function (soma, item) {
      var p = produtoPorId(item.idProduto);
      return soma + (p ? p.preco * item.quantidade : 0);
    }, 0);
  }

  function mostrarErro(mensagem) {
    caixaErro.textContent = mensagem;
    caixaErro.classList.remove('oculto');
    caixaSucesso.classList.add('oculto');
  }

  function limparMensagens() {
    caixaErro.classList.add('oculto');
    caixaSucesso.classList.add('oculto');
  }

  /* ------------------------------ cabeçalho ------------------------------ */
  async function atualizarSubtitulo(sessao) {
    var alvo = document.getElementById('subtitulo');
    try {
      var numero = await Banco.proximoNumeroVenda();
      alvo.textContent = 'Venda #' + numero + ' · operador(a) ' + sessao.nome;
    } catch (e) {
      alvo.textContent = 'operador(a) ' + sessao.nome;
    }
  }

  /* -------------------- formas de pagamento (RF05) ----------------------- */
  campoPagamento.innerHTML =
    '<option value="">Selecione…</option>' +
    Banco.FORMAS_PAGAMENTO.map(function (f) {
      return '<option value="' + f + '">' + f + '</option>';
    }).join('');

  campoPagamento.addEventListener('change', function () {
    limparMensagens();
    atualizarBotao();
  });

  /* ----------------------- produtos disponíveis -------------------------- */
  async function carregarProdutos() {
    App.carregando(areaDisponiveis, 'Carregando os produtos…');
    try {
      produtos = await Banco.listarProdutos({ termo: termo });
    } catch (e) {
      App.erro(areaDisponiveis, e);
      produtos = [];
      return false;
    }
    return true;
  }

  function montarDisponiveis() {
    if (!produtos.length) {
      areaDisponiveis.innerHTML = '<p class="vazio">Nenhum produto encontrado.</p>';
      return;
    }

    areaDisponiveis.innerHTML = produtos.map(function (p) {
      var item = noCarrinho(p.id);
      var restante = p.estoque - (item ? item.quantidade : 0);
      var semEstoque = restante <= 0;

      return '<div class="item">' +
               '<div class="txt">' +
                 '<div class="nome">' + App.escapar(p.nome) + '</div>' +
                 '<div class="est' + (restante <= p.estoqueMinimo ? ' baixo' : '') + '">' +
                   'Estoque: <b>' + restante + '</b> un.</div>' +
               '</div>' +
               '<div class="preco">' + App.moeda(p.preco) + '</div>' +
               '<button class="mais" data-adicionar="' + p.id + '"' +
                 (semEstoque ? ' disabled' : '') +
                 ' title="Adicionar à venda" aria-label="Adicionar ' + App.escapar(p.nome) + '">' +
                 App.icone('mais', 'ic-sm') + '</button>' +
             '</div>';
    }).join('');

    areaDisponiveis.querySelectorAll('[data-adicionar]').forEach(function (botao) {
      botao.addEventListener('click', function () {
        adicionar(Number(botao.getAttribute('data-adicionar')));
      });
    });
  }

  /* --------------------------- itens da venda ---------------------------- */
  function montarItens() {
    if (!carrinho.length) {
      areaItens.innerHTML = '<p class="vazio">Nenhum item adicionado.<br>' +
                            'Toque no + para incluir um produto na venda.</p>';
      resumoItens.textContent = 'nenhum item';
      return;
    }

    areaItens.innerHTML = carrinho.map(function (item) {
      var p = produtoPorId(item.idProduto);
      if (!p) { return ''; }

      return '<div class="linha-reg">' +
               '<div style="flex:1;min-width:0">' +
                 '<div class="n">' + App.escapar(p.nome) + '</div>' +
                 '<div class="sub">' + App.moeda(p.preco) + ' × ' + item.quantidade + '</div>' +
               '</div>' +
               '<div class="qtd">' +
                 '<button data-menos="' + p.id + '" aria-label="Diminuir quantidade">−</button>' +
                 '<button data-mais="' + p.id + '" aria-label="Aumentar quantidade">+</button>' +
               '</div>' +
               '<div class="q neutro">' + App.moeda(p.preco * item.quantidade) + '</div>' +
             '</div>';
    }).join('');

    var unidades = carrinho.reduce(function (s, i) { return s + i.quantidade; }, 0);
    resumoItens.textContent = carrinho.length + (carrinho.length === 1 ? ' item · ' : ' itens · ') +
                              unidades + (unidades === 1 ? ' unidade' : ' unidades');

    areaItens.querySelectorAll('[data-mais]').forEach(function (botao) {
      botao.addEventListener('click', function () {
        adicionar(Number(botao.getAttribute('data-mais')));
      });
    });

    areaItens.querySelectorAll('[data-menos]').forEach(function (botao) {
      botao.addEventListener('click', function () {
        remover(Number(botao.getAttribute('data-menos')));
      });
    });
  }

  /* ------------------------ total e botão (RF07) ------------------------- */
  function atualizarTotal() {
    rotuloTotal.textContent = App.moeda(totalCarrinho());
  }

  function atualizarBotao() {
    botaoFinalizar.disabled = !carrinho.length || !campoPagamento.value;
  }

  function redesenhar() {
    montarDisponiveis();
    montarItens();
    atualizarTotal();
    atualizarBotao();
  }

  /* ------------------------ carrinho: incluir/retirar -------------------- */
  function adicionar(idProduto) {
    limparMensagens();

    var produto = produtoPorId(idProduto);
    if (!produto) { return; }

    var item = noCarrinho(idProduto);
    var quantidade = item ? item.quantidade + 1 : 1;

    /* RNF06 - a tela já impede passar do estoque; a API confere de novo. */
    if (quantidade > produto.estoque) {
      mostrarErro('Estoque insuficiente para ' + produto.nome + ': restam ' +
                  produto.estoque + ' unidade(s).');
      return;
    }

    if (item) { item.quantidade = quantidade; }
    else { carrinho.push({ idProduto: idProduto, quantidade: 1 }); }
    redesenhar();
  }

  function remover(idProduto) {
    limparMensagens();
    var item = noCarrinho(idProduto);
    if (!item) { return; }

    item.quantidade -= 1;
    if (item.quantidade <= 0) {
      carrinho = carrinho.filter(function (i) { return i.idProduto !== idProduto; });
    }
    redesenhar();
  }

  /* ----------------------- finalizar a venda (RF05) ---------------------- */
  botaoFinalizar.addEventListener('click', async function () {
    limparMensagens();
    botaoFinalizar.disabled = true;

    var venda;
    try {
      venda = await Banco.registrarVenda(carrinho, campoPagamento.value);
    } catch (e) {
      mostrarErro(e.message);
      await carregarProdutos();
      redesenhar();
      return;
    }

    carrinho = [];
    campoPagamento.value = '';

    caixaSucesso.textContent = 'Venda #' + venda.numero + ' registrada no valor de ' +
                               App.moeda(venda.total) + '. O estoque foi atualizado.';
    caixaSucesso.classList.remove('oculto');

    /* Recarrega da API para que a tela mostre o estoque já atualizado. */
    await carregarProdutos();
    redesenhar();
    await montarHistorico();
    await atualizarSubtitulo(Banco.sessaoAtual());
  });

  /* ------------------------- histórico (RF10) ---------------------------- */
  async function montarHistorico() {
    App.carregando(areaHistorico, 'Carregando o histórico…');

    var vendas;
    try {
      vendas = await Banco.listarVendas(30);
    } catch (e) {
      App.erro(areaHistorico, e);
      resumoHistorico.textContent = '';
      return;
    }

    resumoHistorico.textContent = vendas.length +
      (vendas.length === 1 ? ' venda registrada' : ' vendas registradas');

    if (!vendas.length) {
      areaHistorico.innerHTML = '<p class="vazio">Nenhuma venda registrada até o momento.</p>';
      return;
    }

    areaHistorico.innerHTML = vendas.map(function (v) {
      var itens = v.itens.map(function (i) {
        return '<div class="linha-reg">' +
                 '<div><div class="n">' + App.escapar(i.nome) + '</div>' +
                 '<div class="sub">' + App.moeda(i.precoUnitario) + ' × ' + i.quantidade + '</div></div>' +
                 '<div class="q neutro">' + App.moeda(i.subtotal) + '</div>' +
               '</div>';
      }).join('');

      return '<article class="card" style="padding:12px 15px">' +
               '<div class="linha-reg" style="padding-top:0">' +
                 '<div>' +
                   '<div class="n">Venda #' + v.numero + '</div>' +
                   '<div class="sub">' + App.data(v.data) + ' às ' + App.hora(v.data) +
                     ' · ' + App.escapar(v.formaPagamento) + '</div>' +
                   '<div class="sub">Operador(a): ' + App.escapar(v.operador) + '</div>' +
                 '</div>' +
                 '<div class="q valor">' + App.moeda(v.total) + '</div>' +
               '</div>' +
               '<div class="compacta">' + itens + '</div>' +
             '</article>';
    }).join('');
  }

  /* ----------------------------- alternância ----------------------------- */
  chipNova.addEventListener('click', function () {
    chipNova.classList.add('on');
    chipHistorico.classList.remove('on');
    painelNova.classList.remove('oculto');
    painelHistorico.classList.add('oculto');
  });

  chipHistorico.addEventListener('click', async function () {
    chipHistorico.classList.add('on');
    chipNova.classList.remove('on');
    painelHistorico.classList.remove('oculto');
    painelNova.classList.add('oculto');
    await montarHistorico();
  });

  var esperaBusca = null;
  campoBusca.addEventListener('input', function () {
    termo = campoBusca.value;
    clearTimeout(esperaBusca);
    esperaBusca = setTimeout(async function () {
      await carregarProdutos();
      montarDisponiveis();
    }, 300);
  });

  /* ------------------------------- início -------------------------------- */
  (async function () {
    var sessao = await App.iniciar('vendas');
    if (!sessao) { return; }

    await atualizarSubtitulo(sessao);
    await carregarProdutos();
    redesenhar();
    await montarHistorico();
  })();
})();
