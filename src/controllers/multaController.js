const db = require('../config/db');

exports.getMultas = async (req, res) => {
  try {
    const nivelChamador = (req.usuario?.nivel_acesso || '')
      .toUpperCase()
      .trim();
    const usuarioId = req.usuario?.id;

    let sql = `
      SELECT m.*, 
             v.placa AS veiculo_placa, 
             v.modelo AS veiculo_modelo,
             u.nome AS motorista_nome
      FROM multas m
      JOIN veiculos v ON m.veiculo_id = v.id
      LEFT JOIN usuarios u ON m.motorista_id = u.id
    `;
    const params = [];

    if (nivelChamador === 'MOTORISTA') {
      sql += ` WHERE m.motorista_id = ?`;
      params.push(usuarioId);
    }

    sql += ` ORDER BY m.data_infracao DESC`;

    const [rows] = await db.execute(sql, params);
    return res.json(rows);
  } catch (err) {
    console.error('Erro ao buscar multas:', err);
    return res.status(500).json({ erro: 'Erro interno ao buscar multas.' });
  }
};

exports.createMulta = async (req, res) => {
  try {
    const {
      veiculo_id,
      motorista_id,
      auto_infracao,
      data_infracao,
      hora_infracao,
      localizacao,
      descricao_infracao,
      valor,
      pontos,
      status,
      vencimento,
    } = req.body;

    const nivelChamador = (req.usuario?.nivel_acesso || '')
      .toUpperCase()
      .trim();
    const motoristaFinal =
      nivelChamador === 'MOTORISTA' ? req.usuario?.id : motorista_id || null;

    const [result] = await db.execute(
      `INSERT INTO multas (veiculo_id, motorista_id, auto_infracao, data_infracao, hora_infracao, localizacao, descricao_infracao, valor, pontos, status, vencimento) 
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        veiculo_id,
        motoristaFinal,
        auto_infracao,
        data_infracao,
        hora_infracao || null,
        localizacao,
        descricao_infracao,
        valor,
        pontos || 0,
        status || 'PENDENTE',
        vencimento || null,
      ],
    );

    return res
      .status(201)
      .json({ id: result.insertId, mensagem: 'Multa cadastrada com sucesso!' });
  } catch (err) {
    console.error('Erro ao cadastrar multa:', err);
    return res.status(500).json({ erro: 'Erro ao cadastrar multa.' });
  }
};

exports.updateMulta = async (req, res) => {
  try {
    const { id } = req.params;
    const {
      veiculo_id,
      motorista_id,
      auto_infracao,
      data_infracao,
      hora_infracao,
      localizacao,
      descricao_infracao,
      valor,
      pontos,
      status,
      vencimento,
    } = req.body;

    await db.execute(
      `UPDATE multas SET veiculo_id = ?, motorista_id = ?, auto_infracao = ?, data_infracao = ?, hora_infracao = ?, localizacao = ?, descricao_infracao = ?, valor = ?, pontos = ?, status = ?, vencimento = ? WHERE id = ?`,
      [
        veiculo_id,
        motorista_id || null,
        auto_infracao,
        data_infracao,
        hora_infracao || null,
        localizacao,
        descricao_infracao,
        valor,
        pontos || 0,
        status,
        vencimento || null,
        id,
      ],
    );

    return res.json({ mensagem: 'Multa atualizada com sucesso!' });
  } catch (err) {
    console.error('Erro ao atualizar multa:', err);
    return res.status(500).json({ erro: 'Erro ao atualizar multa.' });
  }
};

exports.deleteMulta = async (req, res) => {
  try {
    const { id } = req.params;
    await db.execute('DELETE FROM multas WHERE id = ?', [id]);
    return res.json({ mensagem: 'Multa excluída com sucesso!' });
  } catch (err) {
    console.error('Erro ao excluir multa:', err);
    return res.status(500).json({ erro: 'Erro ao excluir multa.' });
  }
};
