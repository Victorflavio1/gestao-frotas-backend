const db = require('../config/db');

const apenasDigitos = (valor = '') => String(valor).replace(/\D/g, '');
const limparTextoNulo = (valor) => {
  if (valor === undefined || valor === null) return null;
  const texto = String(valor).trim();
  return texto.length > 0 ? texto : null;
};

const formatarDataSql = (vencimento_cnh) => {
  if (!vencimento_cnh || vencimento_cnh.toString().trim() === '') {
    return null;
  }
  const str = vencimento_cnh.toString().trim();
  if (str.includes('/')) {
    const [dia, mes, ano] = str.split('/');
    return `${ano}-${mes}-${dia}`;
  }
  return str.substring(0, 10);
};

// Listar usuários marcados como motorista
exports.listarMotoristas = async (req, res) => {
  try {
    const [rows] = await db.query(
      `SELECT
         id,
         nome,
         email,
         nivel_acesso,
         CPF AS cpf,
         eh_motorista,
         cnh,
         categoria_cnh,
         vencimento_cnh
       FROM usuarios
       WHERE eh_motorista = 1
       ORDER BY nome ASC`,
    );
    return res.json(rows);
  } catch (err) {
    return res
      .status(500)
      .json({ mensagem: 'Erro ao listar motoristas.', erro: err.message });
  }
};

// Cadastro avulso desativado: novos motoristas são cadastrados em Usuários
exports.cadastrarMotorista = async (req, res) => {
  return res.status(400).json({
    erro: 'O cadastro de motoristas é feito pelo módulo de Usuários marcando a opção de motorista.',
  });
};

// Remover motorista da frota (desmarca eh_motorista = 0 na tabela usuarios)
exports.deletarMotorista = async (req, res) => {
  const { id } = req.params;

  try {
    const [result] = await db.query(
      `UPDATE usuarios
       SET eh_motorista = 0,
           cnh = NULL,
           categoria_cnh = NULL,
           vencimento_cnh = NULL
       WHERE id = ? AND eh_motorista = 1`,
      [id],
    );

    if (result.affectedRows === 0) {
      return res.status(404).json({ mensagem: 'Motorista não encontrado.' });
    }

    return res.json({
      mensagem: 'Motorista removido da listagem com sucesso!',
    });
  } catch (err) {
    return res
      .status(500)
      .json({ mensagem: 'Erro ao remover motorista.', erro: err.message });
  }
};

// Atualizar dados de motorista diretamente em usuarios
exports.updateMotorista = async (req, res) => {
  try {
    const { id } = req.params;
    const { nome, cpf, CPF, cnh, categoria_cnh, vencimento_cnh } = req.body;

    const nomeLimpo = limparTextoNulo(nome);
    if (!nomeLimpo) {
      return res.status(400).json({ erro: 'Nome é obrigatório.' });
    }

    const cpfLimpo = apenasDigitos(cpf ?? CPF) || null;
    const cnhLimpa = limparTextoNulo(cnh);
    const categoriaLimpa =
      limparTextoNulo(categoria_cnh)?.toUpperCase() || null;
    const vencimentoFinal = formatarDataSql(vencimento_cnh);

    const query = `
      UPDATE usuarios
      SET nome = ?,
          CPF = ?,
          cnh = ?,
          categoria_cnh = ?,
          vencimento_cnh = ?,
          eh_motorista = 1
      WHERE id = ?
    `;

    const values = [
      nomeLimpo,
      cpfLimpo,
      cnhLimpa,
      categoriaLimpa,
      vencimentoFinal,
      id,
    ];

    const [result] = await db.query(query, values);

    if (result.affectedRows === 0) {
      return res.status(404).json({ erro: 'Motorista não encontrado.' });
    }

    return res
      .status(200)
      .json({ mensagem: 'Motorista atualizado com sucesso!' });
  } catch (error) {
    console.error('Erro ao atualizar motorista:', error);
    return res
      .status(500)
      .json({ erro: 'Erro interno ao atualizar motorista.' });
  }
};
