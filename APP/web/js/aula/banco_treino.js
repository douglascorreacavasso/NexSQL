// SQL · Banco de treino da Aula (Claude, 02/12/2026). Dados inventados, pequenos, para conferir as respostas.
'use strict';
(function (G) {
  const T = (colunas, linhas) => ({ colunas, linhas });
  G.SQLBancoTreino = {
    descricao: 'Loja de exemplo: clientes, cidades, vendedores, categorias, produtos, pedidos e itens dos pedidos.',
    tabelas: {
      cidades: T(['id', 'nome', 'uf'], [[1, 'São Paulo', 'SP'], [2, 'Campinas', 'SP'], [3, 'Rio de Janeiro', 'RJ'], [4, 'Curitiba', 'PR'], [5, 'Foz do Iguaçu', 'PR']]),
      clientes: T(['id', 'nome', 'email', 'cidade_id', 'nascimento', 'ativo', 'vip'], [
        [1, 'Ana Souza', 'ana@ex.com', 1, '1990-03-12', 1, 1],
        [2, 'Bruno Lima', null, 2, '1985-07-30', 1, 0],
        [3, 'Carla Dias', 'carla@ex.com', 3, '2001-11-02', 1, 0],
        [4, 'Diego Alves', 'diego@ex.com', 1, '1978-01-25', 0, 0],
        [5, 'Elisa Ramos', 'elisa@ex.com', null, '1995-05-18', 1, 1],
        [6, 'Fábio Nunes', null, 4, '1999-09-09', 1, 0],
        [7, 'Gabi Torres', 'gabi@ex.com', 5, '1988-12-01', 1, 0],
        [8, 'Hugo Prado', 'hugo@ex.com', 3, '2003-02-14', 1, 0],
      ]),
      vendedores: T(['id', 'nome', 'gerente_id', 'meta'], [[1, 'Marta', null, 20000], [2, 'Paulo', 1, 8000], [3, 'Rita', 1, 9000], [4, 'Sérgio', 2, 5000]]),
      categorias: T(['id', 'nome'], [[1, 'Eletrônicos'], [2, 'Casa'], [3, 'Esporte'], [4, 'Livros']]),
      produtos: T(['id', 'nome', 'categoria_id', 'preco', 'estoque'], [
        [1, 'Fone Bluetooth', 1, 120.00, 35], [2, 'Carregador Turbo', 1, 59.90, 80], [3, 'Luminária LED', 2, 89.50, 12],
        [4, 'Garrafa Térmica', 3, 45.00, 0], [5, 'Bola de Futebol', 3, 99.90, 20], [6, 'Livro de SQL', 4, 75.00, 7],
        [7, 'Caixa de Som', 1, 249.00, 5], [8, 'Tapete de Yoga', 3, 130.00, null],
      ]),
      pedidos: T(['id', 'cliente_id', 'vendedor_id', 'data', 'status', 'frete'], [
        [101, 1, 2, '2026-01-10', 'entregue', 15.00], [102, 1, 3, '2026-02-03', 'entregue', 0.00], [103, 2, 2, '2026-02-15', 'cancelado', 20.00],
        [104, 3, 4, '2026-03-01', 'entregue', 12.50], [105, 5, 3, '2026-03-20', 'pendente', null], [106, 1, 2, '2026-04-05', 'entregue', 15.00],
        [107, 6, 4, '2026-04-18', 'entregue', 30.00], [108, 7, 3, '2026-05-02', 'pendente', 18.00], [109, 3, 2, '2026-05-25', 'entregue', 0.00],
        [110, 8, null, '2026-06-11', 'entregue', 9.90],
      ]),
      itens_pedido: T(['pedido_id', 'produto_id', 'quantidade', 'preco_unit'], [
        [101, 1, 1, 120.00], [101, 2, 2, 59.90], [102, 6, 1, 75.00], [103, 7, 1, 249.00], [104, 3, 2, 89.50], [104, 4, 1, 45.00],
        [105, 5, 3, 99.90], [106, 2, 1, 59.90], [106, 8, 1, 130.00], [107, 1, 2, 115.00], [108, 6, 2, 75.00], [109, 7, 1, 239.00],
        [109, 2, 1, 59.90], [110, 5, 1, 99.90],
      ]),
    },
  };
})(typeof window !== 'undefined' ? window : globalThis);
