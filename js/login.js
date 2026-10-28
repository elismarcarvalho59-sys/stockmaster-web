/* ==========================================================================
   login.js - Tela de entrada no sistema (RF01)
   --------------------------------------------------------------------------
   Envia login e senha para a API. Quando a resposta é positiva, o token
   devolvido fica guardado e passa a ser enviado nas chamadas seguintes.
   ========================================================================== */

(function () {
  'use strict';

  /* Quem já tem sessão aberta vai direto para o dashboard. */
  if (Banco.sessaoAtual()) {
    window.location.replace('dashboard.html');
    return;
  }

  var formulario = document.getElementById('form-login');
  var campoLogin = document.getElementById('login');
  var campoSenha = document.getElementById('senha');
  var caixaErro = document.getElementById('erro');
  var botao = formulario.querySelector('button[type=submit]');
  var textoBotao = botao.innerHTML;

  function mostrarErro(mensagem) {
    caixaErro.textContent = mensagem;
    caixaErro.classList.remove('oculto');
    campoLogin.classList.add('erro');
    campoSenha.classList.add('erro');
  }

  function limparErro() {
    caixaErro.classList.add('oculto');
    campoLogin.classList.remove('erro');
    campoSenha.classList.remove('erro');
  }

  function ocupado(sim) {
    botao.disabled = sim;
    botao.innerHTML = sim ? 'Entrando…' : textoBotao;
  }

  campoLogin.addEventListener('input', limparErro);
  campoSenha.addEventListener('input', limparErro);

  formulario.addEventListener('submit', async function (evento) {
    evento.preventDefault();
    limparErro();

    var login = campoLogin.value.trim();
    var senha = campoSenha.value;

    if (!login || !senha) {
      mostrarErro('Informe o login e a senha para entrar.');
      return;
    }

    ocupado(true);
    try {
      await Banco.autenticar(login, senha);
      window.location.href = 'dashboard.html';
    } catch (e) {
      mostrarErro(e.message || 'Não foi possível entrar. Tente novamente.');
      campoSenha.value = '';
      campoSenha.focus();
      ocupado(false);
    }
  });

  campoLogin.focus();
})();
