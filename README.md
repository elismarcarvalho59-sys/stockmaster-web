# StockMaster — Sistema de Controle de Estoque e Vendas (UI)

Projeto desenvolvido na disciplina **Projeto Integrador II** do curso de
Tecnologia em Sistemas para Internet — UESPI / UAPI (EAD).
Orientador: Esp. Mateus Abreu.

Este repositório contém o **front-end (projeto UI)** do sistema. Na
**Entrega 4 — Integração UI/API**, as telas deixaram de guardar dados no
navegador e passaram a consumir a **API REST** do projeto, que grava tudo em
um banco de dados relacional.

- **Back-end (projeto API):** https://github.com/elismarcarvalho59-sys/stockmaster-api
- **Quadro no Trello:** https://trello.com/b/iZA2XD99

---

## Grupo 2 — Belém do Piauí

| Nº | Aluno(a) | E-mail |
|----|----------|--------|
| 01 | Matheus Lima Avelino Barros | mattslima@gmail.com |
| 02 | Elismar Francelina | elismarcarvalho59@gmail.com |
| 03 | Franciele Leal Gomes | lealgomesfranciele@gmail.com |
| 04 | José Abdias | joseabdiasdecarvalho@gmail.com |
| 05 | Kaenny Ribeiro | kaenny08rg@gmail.com |
| 06 | Mariana Gomes | marianacarvalho20166@gmail.com |

---

## O que mudou nesta entrega

Na Entrega 2 o front-end funcionava sozinho: os produtos, as vendas e os
usuários ficavam gravados no armazenamento local do navegador. Cada máquina
tinha o seu próprio estoque e nada era compartilhado.

Nesta entrega o sistema passou a funcionar como **cliente de uma API**:

| Antes (Entrega 2) | Agora (Entrega 4) |
|---|---|
| Dados no `localStorage` do navegador | Dados no banco relacional, pela API |
| Senha comparada em texto puro | Senha com hash **bcrypt**, conferida no servidor |
| Sessão era apenas uma marca no navegador | Sessão por **token JWT**, enviado em cada chamada |
| Total da venda calculado na tela | Total calculado **no servidor**, a partir do preço gravado |
| Baixa de estoque feita na tela | Baixa feita **na mesma transação** da venda |
| Perfil do usuário controlado só na interface | Perfil conferido **também na API** (RNF05) |

---

## Tecnologias do projeto UI

| Tecnologia | Aplicação no projeto |
|------------|----------------------|
| **HTML5** | Estrutura semântica das seis telas do sistema. |
| **CSS3** | Layout, identidade visual e responsividade. Usa variáveis CSS, Flexbox, Grid e *media queries*. |
| **JavaScript (ES6+)** | Lógica das telas, controle de sessão e consumo da API com `async`/`await`. |
| **Fetch API** | Comunicação HTTP com a API REST. |
| **JWT (consumo)** | O token recebido no login acompanha todas as chamadas seguintes. |
| **SVG inline** | Ícones e gráfico de barras dos relatórios, desenhados no próprio código. |
| **Git e GitHub** | Versionamento e repositório remoto compartilhado pelo grupo. |
| **Visual Studio Code** | Editor utilizado no desenvolvimento. |

### Por que continuamos sem framework

O escopo do front-end é formado por telas de formulário, listagem e relatório.
HTML, CSS e JavaScript puros mantêm o projeto **leve e sem etapa de build**:
não há `node_modules`, nem empacotador, nem compilação. Para avaliar basta
subir a API e abrir as páginas em um servidor estático simples.

---

## Como executar

O sistema agora tem **duas partes**. A API precisa estar no ar antes da UI.

### 1. Subir a API

```bash
git clone https://github.com/elismarcarvalho59-sys/stockmaster-api.git
cd stockmaster-api
npm install
npm run seed      # cria o banco e a carga de demonstração
npm start         # sobe a API em http://localhost:3334
```

### 2. Subir a UI

O front-end precisa ser servido por HTTP (abrir o arquivo com duplo clique não
funciona mais, porque o navegador bloqueia chamadas à API a partir de
`file://`). Qualquer servidor estático resolve:

```bash
git clone https://github.com/elismarcarvalho59-sys/stockmaster-web.git
cd stockmaster-web
python3 -m http.server 8080     # ou: npx serve -l 8080
```

Depois abra **http://localhost:8080** no navegador.

> Se a API estiver em outro endereço, basta alterar uma linha em
> **`js/config.js`**. Nenhum outro arquivo precisa ser tocado.

### Acessos para avaliação

As contas são criadas pelo administrador — não há auto-cadastro. A carga de
demonstração da API já deixa dois acessos prontos:

| Login | Senha | Perfil |
|-------|-------|--------|
| `matheus.barros` | `admin123` | administrador |
| `mariana.gomes` | `venda123` | operador |

---

## Estrutura do projeto

```
stockmaster-web/
├── index.html           → tela de login (RF01)
├── dashboard.html       → indicadores, alertas de estoque e últimas vendas
├── estoque.html         → consulta, busca, filtro, edição e exclusão de produtos
├── produto.html         → cadastro e edição de produto
├── vendas.html          → registro de venda e histórico
├── relatorios.html      → relatórios de vendas por período
├── assets/
│   └── favicon.svg
├── css/
│   └── style.css        → folha de estilo única do projeto
└── js/
    ├── config.js        → endereço da API (único ponto de configuração)
    ├── banco.js         → camada de comunicação com a API
    ├── app.js           → funções compartilhadas por todas as telas
    ├── login.js
    ├── dashboard.js
    ├── estoque.js
    ├── produto.js
    ├── vendas.js
    └── relatorios.js
```

### Arquitetura da integração

Na Entrega 2 todo o acesso a dados já estava concentrado em **`js/banco.js`**,
justamente prevendo esta etapa. A promessa feita naquele README era: *"será
necessário alterar apenas o corpo das funções desse arquivo"*.

Foi o que aconteceu. O `banco.js` manteve os mesmos nomes de função
(`listarProdutos`, `registrarVenda`, `relatorio`, …) e trocou apenas o
**interior** delas: onde havia leitura e escrita no navegador, agora há
chamadas `fetch` à API. As telas continuaram chamando as mesmas funções; o que
mudou nelas foi passarem a esperar a resposta (`await`), já que toda função
virou assíncrona.

O módulo concentra três responsabilidades:

1. **Montar a requisição** — adiciona o cabeçalho `Authorization: Bearer <token>`
   em toda chamada autenticada e converte o corpo para JSON.
2. **Guardar a sessão** — grava o token e os dados do usuário, e os limpa ao sair.
3. **Tratar a falha** — se a API não responder, devolve um erro de conexão que a
   tela exibe em português; se a API responder **401**, a sessão é encerrada e o
   usuário volta para o login.

O endereço da API fica isolado em **`js/config.js`**:

```js
var Config = { API: 'http://localhost:3334/api' };
```

Trocar o servidor da API — para um colega testar na rede ou para uma hospedagem
futura — exige mudar **essa única linha**.

---

## Tarefas da Sprint 2 implementadas

Tarefas retiradas da lista **Sprint 2** do quadro do grupo no Trello
(24/10 a 02/11/2026). Todas concluídas.

| # | Tarefa (cartão no Trello) | Requisito | Onde está |
|---|---------------------------|-----------|-----------|
| 1 | Criar o módulo de comunicação com a API | — | `js/config.js`, `js/banco.js` |
| 2 | Exibir avisos de carregamento e de falha de conexão | RNF04 | `js/app.js` |
| 3 | Integrar o login à API e controlar a sessão por token | RF01 | `index.html`, `js/login.js` |
| 4 | Integrar o dashboard e os alertas de estoque à API | RF08, RF09 | `js/dashboard.js` |
| 5 | Integrar a consulta, a exclusão e as categorias de produtos | RF03, RF04, RF11 | `js/estoque.js` |
| 6 | Integrar o cadastro e a edição de produtos à API | RF02, RF03 | `js/produto.js` |
| 7 | Integrar o registro de vendas e o histórico à API | RF05, RF06, RF07, RF10 | `js/vendas.js` |
| 8 | Integrar os relatórios de vendas por período à API | RF09 | `js/relatorios.js` |
| 9 | Atualizar a documentação do front-end | — | este `README.md` |

---

## Requisitos atendidos pela UI integrada

- **RF01** — login conferido pela API, com senha criptografada e token JWT;
- **RF02, RF03** — cadastro e edição de produtos gravados no banco;
- **RF04** — busca por nome e filtro por categoria consultando o servidor;
- **RF05, RF07** — registro de venda com total calculado pela API;
- **RF06** — baixa de estoque feita pela API na mesma transação da venda;
- **RF08** — alerta de estoque mínimo vindo da API;
- **RF09** — dashboard e relatórios por período alimentados pelos endpoints;
- **RF10** — histórico de vendas consultado no banco;
- **RF11** — categorias carregadas e mantidas pela API;
- **RNF01** — responsividade: layout de celular vira layout de desktop a partir de 760 px;
- **RNF04** — interface simples, com aviso de carregamento e mensagem de erro clara;
- **RNF05** — exclusão de produto permitida apenas ao administrador, conferido na API;
- **RNF06** — venda acima do estoque recusada pela API e avisada na tela;
- **RNF08** — funciona em qualquer navegador atualizado.

---

## Validações mantidas na interface

As validações continuam na tela para dar resposta imediata ao usuário, mas
**a API valida tudo de novo** — a interface não é a única barreira.

- Login e senha obrigatórios, com mensagem clara quando o acesso é negado;
- Nome do produto obrigatório; repetição é barrada pela API;
- Preço de venda obrigatoriamente maior que zero;
- Quantidade e estoque mínimo obrigatoriamente inteiros e não negativos;
- Categoria obrigatória no cadastro do produto;
- Venda exige ao menos um item e uma forma de pagamento;
- Confirmação em duas etapas antes de excluir um produto;
- Bloqueio de acesso às páginas internas sem token válido;
- Escape de HTML nos textos digitados pelo usuário, evitando injeção de código.

---

## Backlog

Continuam pendentes para as próximas etapas:

- **RF12** — tela de gerenciamento de usuários e perfis;
- exportação de relatórios em PDF;
- revisão de acessibilidade e usabilidade das telas (RNF04);
- manual básico do usuário.
