# 📦 Controle de Estoque

Sistema de controle de estoque em HTML, CSS, JavaScript e Supabase.

## Funcionalidades
- Login com Supabase Auth e páginas internas protegidas
- Cadastro, edição, exclusão e pesquisa de produtos
- Ajuste rápido de quantidade e destaque de estoque baixo
- Registro e histórico de entradas e saídas
- Relatórios com resumo, estoque baixo e movimentações
- Layout responsivo (celular, tablet e desktop)

## Estrutura
`app.css` (estilo único) · `common.js` (conexão, proteção de página, menu, avisos) · `script.js` (produtos) · `cadastro.js` · `movimentos.js` (entradas e saídas) · `relatorios.js` · `index.js` (login)

## Login
O acesso usa Supabase Auth. Para criar/alterar o usuário: Supabase → Authentication → Users → Add user (e-mail + senha, marcando "Auto Confirm User").
