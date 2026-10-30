/* ==========================================================================
   produto.js - Cadastro e edição de produtos (RF02 e RF03)
   --------------------------------------------------------------------------
   A mesma tela atende aos dois casos: sem parâmetro na URL ela cadastra um
   produto novo; com ?id=... ela carrega o produto da API para edição.
   ========================================================================== */

(function () {
  'use strict';

  if (!Banco.sessaoAtual()) {
    window.location.replace('index.html');
    return;
  }

  var parametros = new URLSearchParams(window.location.search);
  var idProduto = Number(parametros.get('id')) || null;

  var formulario = document.getElementById('form-produto');
  var campoNome = document.getElementById('nome');
  var campoCategoria = document.getElementById('categoria');
  var campoPreco = document.getElementById('preco');
  var campoEstoque = document.getElementById('estoque');
  var campoMinimo = document.getElementById('minimo');
  var caixaErro = document.getElementById('erro');
  var botao = formulario.querySelector('button[type=submit]');

  /* --------------------------- lista de categorias ----------------------- */
  async function montarCategorias(selecionada) {
    campoCategoria.innerHTML = '<option value="">Carregando…</option>';

    var categorias = await Banco.listarCategorias();

    campoCategoria.innerHTML =
      '<option value="">Selecione…</option>' +
      categorias.map(function (c) {
        return '<option value="' + c.id + '"' +
               (c.id === selecionada ? ' selected' : '') + '>' +
               App.escapar(c.nome) + '</option>';
      }).join('');
  }

  /* ------------------------- carga para edição --------------------------- */
  async function carregarProduto() {
    var produto;
    try {
      produto = await Banco.buscarProduto(idProduto);
    } catch (e) {
      idProduto = null;
      await montarCategorias(null);
      mostrarErro(e.message);
      return;
    }

    document.title = 'StockMaster — Editar produto';
    document.getElementById('titulo').textContent = 'Editar produto';
    document.getElementById('subtitulo').textContent = 'Atualize os dados de ' + produto.nome;
    document.getElementById('texto-botao').textContent = 'Salvar alterações';

    campoNome.value = produto.nome;
    campoPreco.value = produto.preco;
    campoEstoque.value = produto.estoque;
    campoMinimo.value = produto.estoqueMinimo;
    await montarCategorias(produto.idCategoria);
  }

  /* ------------------------------- erros --------------------------------- */
  function mostrarErro(mensagem, campo) {
    caixaErro.textContent = mensagem;
    caixaErro.classList.remove('oculto');
    if (campo) { campo.classList.add('erro'); campo.focus(); }
  }

  function limparErros() {
    caixaErro.classList.add('oculto');
    [campoNome, campoCategoria, campoPreco, campoEstoque, campoMinimo].forEach(function (c) {
      c.classList.remove('erro');
    });
  }

  formulario.addEventListener('input', limparErros);

  /* ------------------------------ gravação ------------------------------- */
  formulario.addEventListener('submit', async function (evento) {
    evento.preventDefault();
    limparErros();

    /* Conferências feitas na tela antes de chamar a API, para que o usuário
       receba a mensagem já apontando o campo errado. */
    if (!campoNome.value.trim()) {
      mostrarErro('Informe o nome do produto.', campoNome);
      return;
    }
    if (!campoCategoria.value) {
      mostrarErro('Selecione a categoria do produto.', campoCategoria);
      return;
    }
    if (!(Number(campoPreco.value) > 0)) {
      mostrarErro('O preço de venda deve ser maior que zero.', campoPreco);
      return;
    }
    if (campoEstoque.value === '' || Number(campoEstoque.value) < 0) {
      mostrarErro('Informe a quantidade disponível em estoque.', campoEstoque);
      return;
    }
    if (campoMinimo.value === '' || Number(campoMinimo.value) < 0) {
      mostrarErro('Informe o estoque mínimo para o alerta de reposição.', campoMinimo);
      return;
    }

    botao.disabled = true;
    try {
      await Banco.salvarProduto({
        id: idProduto,
        nome: campoNome.value,
        idCategoria: Number(campoCategoria.value),
        preco: Number(campoPreco.value),
        estoque: Number(campoEstoque.value),
        estoqueMinimo: Number(campoMinimo.value)
      });
      window.location.href = 'estoque.html';
    } catch (e) {
      mostrarErro(e.message, campoNome);
      botao.disabled = false;
    }
  });

  /* ------------------------------- início -------------------------------- */
  (async function () {
    try {
      if (idProduto) { await carregarProduto(); } else { await montarCategorias(null); }
    } catch (e) {
      mostrarErro(e.message);
      campoCategoria.innerHTML = '<option value="">—</option>';
    }
    campoNome.focus();
  })();
})();
