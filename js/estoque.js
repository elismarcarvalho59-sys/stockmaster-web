/* ==========================================================================
   estoque.js - Consulta, edição e exclusão de produtos
   Atende RF03 (editar e excluir), RF04 (buscar e filtrar), RF08 (alerta de
   estoque baixo), RF11 (cadastro de categorias) e RNF05 (exclusão restrita
   ao administrador). Todos os dados vêm da API.
   ========================================================================== */

(function () {
  'use strict';

  var filtro = { termo: '', idCategoria: null };
  var categorias = [];

  var campoBusca = document.getElementById('busca');
  var areaFiltros = document.getElementById('filtros');
  var areaLista = document.getElementById('lista');
  var areaAviso = document.getElementById('aviso');
  var subtitulo = document.getElementById('subtitulo');

  var modal = document.getElementById('modal-categorias');
  var formCategoria = document.getElementById('form-categoria');
  var campoCategoria = document.getElementById('nova-categoria');
  var erroCategoria = document.getElementById('erro-categoria');
  var listaCategorias = document.getElementById('lista-categorias');

  /* ------------------------------- avisos -------------------------------- */
  var temporizador = null;
  function avisar(texto) {
    areaAviso.textContent = texto;
    areaAviso.classList.remove('oculto');
    clearTimeout(temporizador);
    temporizador = setTimeout(function () { areaAviso.classList.add('oculto'); }, 5000);
  }

  /* ------------------------- filtros de categoria ------------------------ */
  function montarFiltros() {
    var chips = ['<button class="chip' + (filtro.idCategoria === null ? ' on' : '') +
                 '" data-categoria="">Todas</button>'];

    categorias.forEach(function (c) {
      chips.push('<button class="chip' + (filtro.idCategoria === c.id ? ' on' : '') +
                 '" data-categoria="' + c.id + '">' + App.escapar(c.nome) + '</button>');
    });

    areaFiltros.innerHTML = chips.join('');

    areaFiltros.querySelectorAll('.chip').forEach(function (botao) {
      botao.addEventListener('click', function () {
        var valor = botao.getAttribute('data-categoria');
        filtro.idCategoria = valor ? Number(valor) : null;
        montarFiltros();
        montarLista();
      });
    });
  }

  async function carregarCategorias() {
    categorias = await Banco.listarCategorias();
    montarFiltros();
  }

  /* --------------------------- lista de produtos ------------------------- */
  async function montarLista() {
    App.carregando(areaLista, 'Carregando os produtos…');

    var produtos;
    try {
      produtos = await Banco.listarProdutos(filtro);
    } catch (e) {
      App.erro(areaLista, e);
      subtitulo.textContent = 'não foi possível carregar';
      return;
    }

    atualizarSubtitulo(produtos);

    if (!produtos.length) {
      areaLista.innerHTML = '<p class="vazio">Nenhum produto encontrado com esses critérios.<br>' +
                            'Ajuste a busca ou cadastre um novo produto.</p>';
      return;
    }

    areaLista.innerHTML = produtos.map(function (p) {
      var baixo = p.emAlerta === 1;
      var estoque = baixo
        ? '<div class="est baixo">Estoque: ' + p.estoque + ' un. · abaixo do mínimo</div>'
        : '<div class="est">Estoque: <b>' + p.estoque + '</b> un.</div>';

      return '<article class="card' + (baixo ? ' critico' : '') + '">' +
               '<div class="item">' +
                 '<div class="txt">' +
                   '<div class="nome">' + App.escapar(p.nome) + '</div>' +
                   '<div class="cat">' + App.escapar(p.categoria) + '</div>' +
                   estoque +
                 '</div>' +
                 '<div style="text-align:right">' +
                   '<div class="preco">' + App.moeda(p.preco) + '</div>' +
                   '<div class="acoes">' +
                     '<button class="editar" data-editar="' + p.id + '" title="Editar produto" ' +
                       'aria-label="Editar ' + App.escapar(p.nome) + '">' + App.icone('lapis', 'ic-sm') + '</button>' +
                     '<button class="excluir" data-excluir="' + p.id + '" title="Excluir produto" ' +
                       'aria-label="Excluir ' + App.escapar(p.nome) + '">' + App.icone('lixeira', 'ic-sm') + '</button>' +
                   '</div>' +
                 '</div>' +
               '</div>' +
             '</article>';
    }).join('');

    areaLista.querySelectorAll('[data-editar]').forEach(function (botao) {
      botao.addEventListener('click', function () {
        window.location.href = 'produto.html?id=' + botao.getAttribute('data-editar');
      });
    });

    areaLista.querySelectorAll('[data-excluir]').forEach(function (botao) {
      botao.addEventListener('click', function () {
        excluir(Number(botao.getAttribute('data-excluir')),
                produtos.find(function (p) { return p.id === Number(botao.getAttribute('data-excluir')); }));
      });
    });
  }

  function atualizarSubtitulo(produtos) {
    var alerta = produtos.filter(function (p) { return p.emAlerta === 1; }).length;
    subtitulo.textContent = produtos.length + (produtos.length === 1 ? ' produto' : ' produtos') +
      (alerta ? ' · ' + alerta + ' com estoque baixo' : '');
  }

  /* ---------------------------- exclusão (RF03) -------------------------- */
  /* A confirmação é feita em duas etapas no próprio botão, para não depender
     de janelas do navegador. */
  var aguardando = null;

  async function excluir(id, produto) {
    if (!produto) { return; }

    if (aguardando !== id) {
      aguardando = id;
      avisar('Toque novamente no ícone da lixeira para confirmar a exclusão de "' +
             produto.nome + '".');
      setTimeout(function () { if (aguardando === id) { aguardando = null; } }, 5000);
      return;
    }

    aguardando = null;
    try {
      await Banco.removerProduto(id);
      avisar('Produto "' + produto.nome + '" excluído do estoque.');
      await montarLista();
    } catch (e) {
      avisar(e.message);
    }
  }

  /* -------------------------- categorias (RF11) -------------------------- */
  async function montarCategorias() {
    App.carregando(listaCategorias, 'Carregando…');

    try {
      categorias = await Banco.listarCategorias();
    } catch (e) {
      App.erro(listaCategorias, e);
      return;
    }

    if (!categorias.length) {
      listaCategorias.innerHTML = '<p class="vazio">Nenhuma categoria cadastrada.</p>';
      montarFiltros();
      return;
    }

    listaCategorias.innerHTML = categorias.map(function (c) {
      return '<div class="linha-reg">' +
               '<div>' +
                 '<div class="n">' + App.escapar(c.nome) + '</div>' +
                 '<div class="sub">' + c.produtos + (c.produtos === 1 ? ' produto' : ' produtos') + '</div>' +
               '</div>' +
               '<button class="excluir" data-remover="' + c.id + '" ' +
                 'aria-label="Remover categoria ' + App.escapar(c.nome) + '">' +
                 App.icone('lixeira', 'ic-sm') + '</button>' +
             '</div>';
    }).join('');

    listaCategorias.querySelectorAll('[data-remover]').forEach(function (botao) {
      botao.addEventListener('click', async function () {
        try {
          await Banco.removerCategoria(Number(botao.getAttribute('data-remover')));
          erroCategoria.classList.add('oculto');
          await montarCategorias();
          await montarLista();
        } catch (e) {
          erroCategoria.textContent = e.message;
          erroCategoria.classList.remove('oculto');
        }
      });
    });

    montarFiltros();
  }

  async function abrirModal() {
    erroCategoria.classList.add('oculto');
    campoCategoria.value = '';
    modal.classList.remove('oculto');
    campoCategoria.focus();
    await montarCategorias();
  }

  function fecharModal() {
    modal.classList.add('oculto');
  }

  document.getElementById('btn-categorias').addEventListener('click', abrirModal);
  document.getElementById('fechar-categorias').addEventListener('click', fecharModal);
  modal.addEventListener('click', function (evento) {
    if (evento.target === modal) { fecharModal(); }
  });

  formCategoria.addEventListener('submit', async function (evento) {
    evento.preventDefault();

    try {
      await Banco.salvarCategoria(campoCategoria.value.trim());
      erroCategoria.classList.add('oculto');
      campoCategoria.value = '';
      await montarCategorias();
    } catch (e) {
      erroCategoria.textContent = e.message;
      erroCategoria.classList.remove('oculto');
    }
  });

  /* ------------------------------- busca --------------------------------- */
  /* Espera o usuário parar de digitar antes de consultar a API. */
  var esperaBusca = null;
  campoBusca.addEventListener('input', function () {
    filtro.termo = campoBusca.value;
    clearTimeout(esperaBusca);
    esperaBusca = setTimeout(montarLista, 300);
  });

  /* ------------------------------- início -------------------------------- */
  (async function () {
    var sessao = await App.iniciar('estoque');
    if (!sessao) { return; }

    try {
      await carregarCategorias();
    } catch (e) {
      areaFiltros.innerHTML = '';
    }
    await montarLista();
  })();
})();
