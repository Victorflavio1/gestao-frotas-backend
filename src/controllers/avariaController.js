const db = require('../config/db');

const SEVERIDADES_VALIDAS = ['BAIXA', 'MEDIA', 'ALTA', 'CRITICA'];
const STATUS_VALIDOS = ['ABERTA', 'EM_REPARO', 'RESOLVIDA'];

const normalizarSeveridade = (valor) => {
  const s = String(valor || 'MEDIA')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toUpperCase()
    .trim();
  return SEVERIDADES_VALIDAS.includes(s) ? s : 'MEDIA';
};

const normalizarStatus = (valor) => {
  const st = String(valor || 'ABERTA').toUpperCase().trim();
  return STATUS_VALIDOS.includes(st) ? st : 'ABERTA';
};

const sincronizarKmVeiculo = async (veiculoId, novoKm) => {
  const kmNumerico = Number(novoKm);
  if (!veiculoId || !Number.isFinite(kmNumerico) || kmNumerico <= 0) {
    return;
  }

  await db.query(
    `UPDATE veiculos
     SET km_atual = ?
     WHERE id = ? AND COALESCE(km_atual, 0) < ?`,
    [kmNumerico, veiculoId, kmNumerico],
  );
};

exports.listarAvarias = async (req, res) => {
  try {
    const nivel = (req.usuario?.nivel_acesso || '').toUpperCase().trim();
    const usuarioId = req.usuario?.id;

    let sql = `
      SELECT
        a.id,
        a.veiculo_id,
        a.usuario_id,
        a.data_ocorrencia,
        a.km_atual,
        a.descricao,
        a.severidade,
        a.status,
        a.criado_em,
        v.placa AS veiculo_placa,
        v.modelo AS veiculo_modelo,
        v.marca AS veiculo_marca,
        u.nome AS usuario_nome,
        u.nome AS motorista_nome
      FROM avarias a
      LEFT JOIN veiculos v ON a.veiculo_id = v.id
      LEFT JOIN usuarios u ON a.usuario_id = u.id
    `;
    const params = [];

    if (nivel === 'MOTORISTA' && usuarioId) {
      sql += ' WHERE a.usuario_id = ?';
      params.push(usuarioId);
    }

    sql += ' ORDER BY a.data_ocorrencia DESC, a.id DESC';

    const [rows] = await db.query(sql, params);
    return res.json(rows);
  } catch (error) {
    console.error('Erro ao listar avarias:', error);
    return res.status(500).json({ erro: 'Erro interno ao listar avarias.' });
  }
};

exports.criarAvaria = async (req, res) => {
  try {
    const nivel = (req.usuario?.nivel_acesso || '').toUpperCase().trim();
    const usuarioLogadoId = req.usuario?.id;

    const {
      veiculo_id,
      usuario_id,
      motorista_id,
      data_ocorrencia,
      km_atual,
      descricao,
      severidade,
      status,
    } = req.body;

    if (!veiculo_id || !data_ocorrencia || !descricao || !String(descricao).trim()) {
      return res.status(400).json({
        erro: 'Preencha veículo, data da ocorrência e descrição.',
      });
    }

    const [veiculos] = await db.query(
      'SELECT id, km_atual FROM veiculos WHERE id = ?',
      [veiculo_id],
    );
    if (veiculos.length === 0) {
      return res.status(404).json({ erro: 'Veículo não encontrado.' });
    }

    let usuarioResponsavelId = null;
    if (nivel === 'MOTORISTA') {
      usuarioResponsavelId = usuarioLogadoId || null;
    } else {
      const candidato = usuario_id ?? motorista_id ?? usuarioLogadoId ?? null;
      usuarioResponsavelId = candidato ? Number(candidato) : null;
    }

    const severidadeNormalizada = normalizarSeveridade(severidade);
    const statusNormalizado = normalizarStatus(status);
    const kmNumerico =
      km_atual !== undefined && km_atual !== null && km_atual !== ''
        ? Number(km_atual)
        : null;

    const [result] = await db.query(
      `INSERT INTO avarias
        (veiculo_id, usuario_id, data_ocorrencia, km_atual, descricao, severidade, status)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [
        Number(veiculo_id),
        usuarioResponsavelId,
        data_ocorrencia,
        kmNumerico,
        String(descricao).trim(),
        severidadeNormalizada,
        statusNormalizado,
      ],
    );

    if (kmNumerico !== null) {
      await sincronizarKmVeiculo(veiculo_id, kmNumerico);
    }

    return res.status(201).json({
      id: result.insertId,
      veiculo_id: Number(veiculo_id),
      usuario_id: usuarioResponsavelId,
      data_ocorrencia,
      km_atual: kmNumerico,
      descricao: String(descricao).trim(),
      severidade: severidadeNormalizada,
      status: statusNormalizado,
      mensagem: 'Avaria registrada com sucesso!',
    });
  } catch (error) {
    console.error('Erro ao criar avaria:', error);
    return res.status(500).json({ erro: 'Erro interno ao registrar avaria.' });
  }
};

exports.atualizarAvaria = async (req, res) => {
  try {
    const { id } = req.params;
    const nivel = (req.usuario?.nivel_acesso || '').toUpperCase().trim();
    const usuarioLogadoId = req.usuario?.id;

    const [avarias] = await db.query('SELECT * FROM avarias WHERE id = ?', [
      id,
    ]);
    if (avarias.length === 0) {
      return res.status(404).json({ erro: 'Avaria não encontrada.' });
    }

    const atual = avarias[0];

    if (
      nivel === 'MOTORISTA' &&
      String(atual.usuario_id) !== String(usuarioLogadoId)
    ) {
      return res
        .status(403)
        .json({ erro: 'Sem permissão para editar esta avaria.' });
    }

    const {
      veiculo_id,
      usuario_id,
      motorista_id,
      data_ocorrencia,
      km_atual,
      descricao,
      severidade,
      status,
    } = req.body;

    const proximoVeiculoId = veiculo_id ? Number(veiculo_id) : atual.veiculo_id;
    const proximaData = data_ocorrencia || atual.data_ocorrencia;
    const proximaDescricao =
      descricao !== undefined ? String(descricao).trim() : atual.descricao;

    if (!proximaDescricao) {
      return res.status(400).json({ erro: 'A descrição é obrigatória.' });
    }

    let proximoUsuarioId = atual.usuario_id;
    if (nivel !== 'MOTORISTA') {
      const candidato = usuario_id !== undefined ? usuario_id : motorista_id;
      if (candidato !== undefined) {
        proximoUsuarioId = candidato ? Number(candidato) : null;
      }
    }

    const proximaSeveridade =
      severidade !== undefined
        ? normalizarSeveridade(severidade)
        : normalizarSeveridade(atual.severidade);

    const proximoStatus =
      status !== undefined ? normalizarStatus(status) : normalizarStatus(atual.status);

    let proximoKm = atual.km_atual;
    if (km_atual !== undefined) {
      proximoKm =
        km_atual === null || km_atual === '' ? null : Number(km_atual);
    }

    await db.query(
      `UPDATE avarias
       SET veiculo_id = ?,
           usuario_id = ?,
           data_ocorrencia = ?,
           km_atual = ?,
           descricao = ?,
           severidade = ?,
           status = ?
       WHERE id = ?`,
      [
        proximoVeiculoId,
        proximoUsuarioId,
        proximaData,
        proximoKm,
        proximaDescricao,
        proximaSeveridade,
        proximoStatus,
        id,
      ],
    );

    if (proximoKm !== null) {
      await sincronizarKmVeiculo(proximoVeiculoId, proximoKm);
    }

    return res.json({
      id: Number(id),
      mensagem: 'Avaria atualizada com sucesso!',
    });
  } catch (error) {
    console.error('Erro ao atualizar avaria:', error);
    return res.status(500).json({ erro: 'Erro interno ao atualizar avaria.' });
  }
};

exports.deletarAvaria = async (req, res) => {
  try {
    const { id } = req.params;
    const nivel = (req.usuario?.nivel_acesso || '').toUpperCase().trim();

    if (nivel !== 'GESTOR' && nivel !== 'ADMIN') {
      return res
        .status(403)
        .json({ erro: 'Apenas GESTOR ou ADMIN podem excluir avarias.' });
    }

    const [result] = await db.query('DELETE FROM avarias WHERE id = ?', [id]);
    if (result.affectedRows === 0) {
      return res.status(404).json({ erro: 'Avaria não encontrada.' });
    }

    return res.json({ mensagem: 'Avaria excluída com sucesso!' });
  } catch (error) {
    console.error('Erro ao excluir avaria:', error);
    return res.status(500).json({ erro: 'Erro interno ao excluir avaria.' });
  }
};