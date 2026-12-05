const db = require('../config/db');

async function atualizarKmVeiculoSeMaior(veiculoId, kmInformado) {
  const kmNum = Number(kmInformado);
  if (!veiculoId || isNaN(kmNum) || kmNum <= 0) return;

  await db.query(
    `UPDATE veiculos
     SET km_atual = ?
     WHERE id = ? AND (km_atual IS NULL OR km_atual < ?)`,
    [kmNum, veiculoId, kmNum],
  );
}

exports.criarChecklist = async (req, res) => {
  try {
    const {
      tipo_checklist,
      veiculo_id,
      motorista_id,
      km_atual,
      nivel_combustivel,
      cartao_combustivel,
      documento_crlv,
      triangulo,
      chave_roda,
      macaco,
      extintor,
      tacografos_faixas,
      nivel_oleo,
      liquido_arrefecimento,
      sistema_freio,
      suspensao_transmissao,
      hidraulico_munck,
      pneu_dd,
      pneu_de,
      pneu_td,
      pneu_te,
      estepe,
      eletrica_farois,
      parabrisa_limpadores,
      observacoes,
    } = req.body;

    const nivelChamador = (req.usuario?.nivel_acesso || '')
      .toUpperCase()
      .trim();
    const motoristaFinal =
      nivelChamador === 'MOTORISTA' ? req.usuario?.id : motorista_id;

    const sql = `
      INSERT INTO checklists (
        tipo_checklist, veiculo_id, motorista_id, km_atual, nivel_combustivel, cartao_combustivel,
        documento_crlv, triangulo, chave_roda, macaco, extintor, tacografos_faixas,
        nivel_oleo, liquido_arrefecimento, sistema_freio, suspensao_transmissao, hidraulico_munck,
        pneu_dd, pneu_de, pneu_td, pneu_te, estepe, eletrica_farois, parabrisa_limpadores,
        observacoes
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `;

    const values = [
      tipo_checklist,
      veiculo_id,
      motoristaFinal,
      km_atual,
      nivel_combustivel,
      cartao_combustivel,
      documento_crlv,
      triangulo,
      chave_roda,
      macaco,
      extintor,
      tacografos_faixas,
      nivel_oleo,
      liquido_arrefecimento,
      sistema_freio,
      suspensao_transmissao,
      hidraulico_munck,
      pneu_dd,
      pneu_de,
      pneu_td,
      pneu_te,
      estepe,
      eletrica_farois,
      parabrisa_limpadores,
      observacoes || null,
    ];

    const [result] = await db.query(sql, values);
    await atualizarKmVeiculoSeMaior(veiculo_id, km_atual);

    return res.status(201).json({
      id: result.insertId,
      mensagem: 'Checklist salvo com sucesso!',
    });
  } catch (error) {
    console.error('Erro ao salvar checklist:', error);
    return res
      .status(500)
      .json({ erro: 'Erro interno ao registrar checklist.' });
  }
};

exports.listarChecklists = async (req, res) => {
  try {
    const nivelChamador = (req.usuario?.nivel_acesso || '')
      .toUpperCase()
      .trim();
    const usuarioId = req.usuario?.id;

    let sql = `
      SELECT c.*, v.placa, v.modelo, u.nome AS motorista_nome
      FROM checklists c
      LEFT JOIN veiculos v ON c.veiculo_id = v.id
      LEFT JOIN usuarios u ON c.motorista_id = u.id
    `;
    const params = [];

    if (nivelChamador === 'MOTORISTA') {
      sql += ` WHERE c.motorista_id = ?`;
      params.push(usuarioId);
    }

    sql += ` ORDER BY c.data_checklist DESC`;

    const [rows] = await db.query(sql, params);
    return res.json(rows);
  } catch (error) {
    console.error('Erro ao buscar checklists:', error);
    return res.status(500).json({ erro: 'Erro interno ao buscar checklists.' });
  }
};

exports.atualizarChecklist = async (req, res) => {
  try {
    const { id } = req.params;
    const {
      tipo_checklist,
      veiculo_id,
      motorista_id,
      km_atual,
      nivel_combustivel,
      cartao_combustivel,
      documento_crlv,
      triangulo,
      chave_roda,
      macaco,
      extintor,
      tacografos_faixas,
      nivel_oleo,
      liquido_arrefecimento,
      sistema_freio,
      suspensao_transmissao,
      hidraulico_munck,
      pneu_dd,
      pneu_de,
      pneu_td,
      pneu_te,
      estepe,
      eletrica_farois,
      parabrisa_limpadores,
      observacoes,
    } = req.body;

    const sql = `
      UPDATE checklists SET
        tipo_checklist = ?, veiculo_id = ?, motorista_id = ?, km_atual = ?,
        nivel_combustivel = ?, cartao_combustivel = ?, documento_crlv = ?,
        triangulo = ?, chave_roda = ?, macaco = ?, extintor = ?,
        tacografos_faixas = ?, nivel_oleo = ?,
        liquido_arrefecimento = ?, sistema_freio = ?, suspensao_transmissao = ?,
        hidraulico_munck = ?, pneu_dd = ?, pneu_de = ?, pneu_td = ?,
        pneu_te = ?, estepe = ?, eletrica_farois = ?, parabrisa_limpadores = ?,
        observacoes = ?
      WHERE id = ?
    `;

    const values = [
      tipo_checklist,
      veiculo_id,
      motorista_id,
      km_atual,
      nivel_combustivel,
      cartao_combustivel,
      documento_crlv,
      triangulo,
      chave_roda,
      macaco,
      extintor,
      tacografos_faixas,
      nivel_oleo,
      liquido_arrefecimento,
      sistema_freio,
      suspensao_transmissao,
      hidraulico_munck,
      pneu_dd,
      pneu_de,
      pneu_td,
      pneu_te,
      estepe,
      eletrica_farois,
      parabrisa_limpadores,
      observacoes || null,
      id,
    ];

    const [result] = await db.query(sql, values);

    if (result.affectedRows === 0) {
      return res.status(404).json({ erro: 'Checklist não encontrado.' });
    }

    await atualizarKmVeiculoSeMaior(veiculo_id, km_atual);

    return res.json({
      mensagem: 'Checklist atualizado com sucesso!',
    });
  } catch (error) {
    console.error('Erro ao atualizar checklist:', error);
    return res
      .status(500)
      .json({ erro: 'Erro interno ao atualizar checklist.' });
  }
};

exports.deletarChecklist = async (req, res) => {
  try {
    const { id } = req.params;
    const [result] = await db.query('DELETE FROM checklists WHERE id = ?', [
      id,
    ]);

    if (result.affectedRows === 0) {
      return res.status(404).json({ erro: 'Checklist não encontrado.' });
    }

    return res.json({ mensagem: 'Checklist removido com sucesso!' });
  } catch (error) {
    console.error('Erro ao excluir checklist:', error);
    return res.status(500).json({ erro: 'Erro interno ao excluir checklist.' });
  }
};
