/* ==========================================================================
   banco.js - Camada de comunicação com a API do StockMaster
   --------------------------------------------------------------------------
   Nenhuma tela chama fetch diretamente: todo o acesso a dados passa por este
   arquivo. Ele monta a requisição, envia o token do login no cabeçalho,
   confere a resposta e devolve apenas o que a tela precisa.

   Na Entrega 2 este mesmo arquivo gravava no armazenamento local do
   navegador. As funções mantiveram os nomes e passaram a consumir a API, de
   modo que as telas mudaram pouco. A diferença é que agora elas devolvem
   Promise: quem chama usa await.
   ========================================================================== */

var Banco = (function () {
  'use strict';

  var CHAVE_TOKEN = 'sm_token';
  var CHAVE_USUARIO = 'sm_usuario';

  var FORMAS_PAGAMENTO = ['Dinheiro', 'Cartão de débito', 'Cartão de crédito', 'PIX', 'Boleto'];

  /* ------------------------------- sessão -------------------------------- */

  function token() {
    try { return localStorage.getItem(CHAVE_TOKEN) || ''; } catch (e) { return ''; }
  }

  function sessaoAtual() {
    try { return JSON.parse(localStorage.getItem(CHAVE_USUARIO)); } catch (e) { return null; }
  }

  function guardarSessao(dados) {
    try {
      localStorage.setItem(CHAVE_TOKEN, dados.token);
      localStorage.setItem(CHAVE_USUARIO, JSON.stringify(dados.usuario));
    } catch (e) { /* navegador sem armazenamento disponível */ }
    return dados.usuario;
  }

  function encerrarSessao() {
    try {
      localStorage.removeItem(CHAVE_TOKEN);
      localStorage.removeItem(CHAVE_USUARIO);
    } catch (e) { /* nada a fazer */ }
  }

  /* RNF05 - a tela usa isto para esconder ações que só o administrador tem. */
  function ehAdministrador() {
    var s = sessaoAtual();
    return !!s && s.perfil === 'administrador';
  }

  /* --------------------------- erro de conexão --------------------------- */

  function ErroDeConexao() {
    var e = new Error('Não foi possível falar com o servidor. Verifique se a API está no ar em '
                      + Config.API + ' e tente novamente.');
    e.conexao = true;
    return e;
  }

  /* -------------------------- chamada à API ------------------------------ */

  async function chamar(metodo, rota, corpo) {
    var opcoes = { method: metodo, headers: {} };

    if (corpo !== undefined) {
      opcoes.headers['Content-Type'] = 'application/json';
      opcoes.body = JSON.stringify(corpo);
    }

    var chave = token();
    if (chave) { opcoes.headers.Authorization = 'Bearer ' + chave; }

    var resposta;
    try {
      resposta = await fetch(Config.API + rota, opcoes);
    } catch (e) {
      throw ErroDeConexao();
    }

    if (resposta.status === 204) { return null; }

    var dados = null;
    try { dados = await resposta.json(); } catch (e) { dados = null; }

    if (!resposta.ok) {
      /* Token expirado ou inválido: derruba a sessão e volta para o login. */
      if (resposta.status === 401 && rota !== '/auth/login') {
        encerrarSessao();
        window.location.replace('index.html');
      }
      throw new Error((dados && dados.mensagem) || 'Não foi possível concluir a operação.');
    }

    return dados;
  }

  /* ------------------------------- RF01 ---------------------------------- */

  async function autenticar(login, senha) {
    var dados = await chamar('POST', '/auth/login', { login: login, senha: senha });
    return guardarSessao(dados);
  }

  /* Confere no servidor se o token guardado ainda vale. */
  async function conferirSessao() {
    if (!token()) { return null; }
    var dados = await chamar('GET', '/auth/perfil');
    return dados ? dados.usuario : null;
  }

  /* ------------------------------- RF11 ---------------------------------- */

  async function listarCategorias() {
    var dados = await chamar('GET', '/categorias');
    return dados.categorias;
  }

  async function salvarCategoria(nome, id) {
    if (id) { return (await chamar('PUT', '/categorias/' + id, { nome: nome })).categoria; }
    return (await chamar('POST', '/categorias', { nome: nome })).categoria;
  }

  async function removerCategoria(id) {
    await chamar('DELETE', '/categorias/' + id);
  }

  /* --------------------------- RF02, RF03, RF04 -------------------------- */

  async function listarProdutos(filtro) {
    filtro = filtro || {};
    var busca = [];
    if (filtro.termo) { busca.push('busca=' + encodeURIComponent(filtro.termo)); }
    if (filtro.idCategoria) { busca.push('categoriaId=' + filtro.idCategoria); }
    if (filtro.somenteAlerta) { busca.push('alerta=true'); }

    var dados = await chamar('GET', '/produtos' + (busca.length ? '?' + busca.join('&') : ''));
    return dados.produtos;
  }

  async function buscarProduto(id) {
    var dados = await chamar('GET', '/produtos/' + id);
    return dados.produto;
  }

  async function salvarProduto(dados) {
    var corpo = {
      nome: dados.nome,
      preco: dados.preco,
      estoque: dados.estoque,
      estoqueMinimo: dados.estoqueMinimo,
      idCategoria: dados.idCategoria
    };
    if (dados.id) { return (await chamar('PUT', '/produtos/' + dados.id, corpo)).produto; }
    return (await chamar('POST', '/produtos', corpo)).produto;
  }

  async function removerProduto(id) {
    await chamar('DELETE', '/produtos/' + id);
  }

  /* ------------------------------- RF08 ---------------------------------- */

  async function produtosEmAlerta() {
    var dados = await chamar('GET', '/produtos/alertas');
    return dados.produtos;
  }

  /* --------------------- RF05, RF06, RF07, RF10, RNF06 ------------------- */

  async function proximoNumeroVenda() {
    var dados = await chamar('GET', '/vendas/proxima');
    return dados.numero;
  }

  async function registrarVenda(itens, formaPagamento) {
    var dados = await chamar('POST', '/vendas', {
      formaPagamento: formaPagamento,
      itens: itens.map(function (i) {
        return { idProduto: i.idProduto, quantidade: i.quantidade };
      })
    });
    return dados.venda;
  }

  async function listarVendas(limite) {
    var dados = await chamar('GET', '/vendas?limite=' + (limite || 30));
    return dados.vendas;
  }

  /* ---------------------------- RF08 e RF09 ------------------------------ */

  async function resumoDashboard() {
    return await chamar('GET', '/resumo');
  }

  async function relatorio(periodo) {
    return await chamar('GET', '/relatorios?periodo=' + (periodo || 'mes'));
  }

  /* ------------------------------ interface ------------------------------ */
  return {
    FORMAS_PAGAMENTO: FORMAS_PAGAMENTO,
    autenticar: autenticar,
    conferirSessao: conferirSessao,
    sessaoAtual: sessaoAtual,
    encerrarSessao: encerrarSessao,
    ehAdministrador: ehAdministrador,
    listarCategorias: listarCategorias,
    salvarCategoria: salvarCategoria,
    removerCategoria: removerCategoria,
    listarProdutos: listarProdutos,
    buscarProduto: buscarProduto,
    salvarProduto: salvarProduto,
    removerProduto: removerProduto,
    produtosEmAlerta: produtosEmAlerta,
    proximoNumeroVenda: proximoNumeroVenda,
    registrarVenda: registrarVenda,
    listarVendas: listarVendas,
    resumoDashboard: resumoDashboard,
    relatorio: relatorio
  };
})();
