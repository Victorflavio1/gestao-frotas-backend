const db = require('../config/db');

const parseDataFim = (dataFim) => {
  if (!dataFim) return null;
  const s = String(dataFim).trim();
  return s.length === 10 ? `${s} 23:59:59` : s;
};
const pegarColunaExistente = async (tabela, candidatos) => {
  const [rows] = await db.query(`SHOW COLUMNS FROM ${tabela}`);
  const existentes = new Set(rows.map((r) => r.Field));
  return candidatos.find((col) => existentes.has(col)) || null;
};

const pegarColunasExistentes = async (tabela, candidatos) => {
  const [rows] = await db.query(`SHOW COLUMNS FROM ${tabela}`);
  const existentes = new Set(rows.map((r) => r.Field));
  return candidatos.filter((col) => existentes.has(col));
};
exports.consolidadoVeiculos = async (req, res) => {
  try {
    const { veiculo_id, data_inicio, data_fim } = req.query;

    const paramsVeic = [];
    let whereVeic = 'WHERE 1=1';
    if (veiculo_id) {
      whereVeic += ' AND v.id = ?';
      paramsVeic.push(Number(veiculo_id));
    }

    const [veiculos] = await db.query(
      `SELECT
         v.id,
         v.placa,
         v.marca,
         v.modelo,
         v.km_atual,
         v.status
       FROM veiculos v
       ${whereVeic}
       ORDER BY v.placa ASC`,
      paramsVeic,
    );

    // Descobre colunas reais uma vez antes do loop
    const abColVeiculo = await pegarColunaExistente('abastecimentos', [
      'veiculo_id',
    ]);
    const abColData = await pegarColunaExistente('abastecimentos', [
      'data_abastecimento',
      'data',
      'criado_em',
    ]);
    const abColsValor = await pegarColunasExistentes('abastecimentos', [
      'valor_total',
      'valor',
    ]);
    const abColsLitros = await pegarColunasExistentes('abastecimentos', [
      'litros',
      'quantidade_litros',
      'volume',
    ]);

    const manColVeiculo = await pegarColunaExistente('manutencoes', [
      'veiculo_id',
    ]);
    const manColData = await pegarColunaExistente('manutencoes', [
      'data_manutencao',
      'data',
      'criado_em',
    ]);
    const manColsValor = await pegarColunasExistentes('manutencoes', [
      'valor',
      'custo',
      'valor_total',
    ]);

    const mulColVeiculo = await pegarColunaExistente('multas', ['veiculo_id']);
    const mulColData = await pegarColunaExistente('multas', [
      'data_multa',
      'data_infracao',
      'data',
      'criado_em',
    ]);
    const mulColsValor = await pegarColunasExistentes('multas', [
      'valor',
      'valor_multa',
    ]);

    const avColVeiculo = await pegarColunaExistente('avarias', ['veiculo_id']);
    const avColData = await pegarColunaExistente('avarias', [
      'data_ocorrencia',
      'data_avaria',
      'data',
      'criado_em',
    ]);
    const avColStatus = await pegarColunaExistente('avarias', [
      'status',
      'situacao',
    ]);

    const resultado = [];

    for (const v of veiculos) {
      // 1. Abastecimentos
      let totalAbastecimento = 0;
      let totalLitros = 0;
      if (abColVeiculo) {
        const params = [v.id];
        let cond = `WHERE ${abColVeiculo} = ?`;
        if (data_inicio && abColData) {
          cond += ` AND ${abColData} >= ?`;
          params.push(data_inicio);
        }
        if (data_fim && abColData) {
          cond += ` AND ${abColData} <= ?`;
          params.push(parseDataFim(data_fim));
        }

        const exprValor =
          abColsValor.length > 0
            ? `COALESCE(SUM(COALESCE(${abColsValor.join(', ')}, 0)), 0)`
            : '0';
        const exprLitros =
          abColsLitros.length > 0
            ? `COALESCE(SUM(COALESCE(${abColsLitros.join(', ')}, 0)), 0)`
            : '0';

        const [rowsAb] = await db.query(
          `SELECT ${exprValor} AS total_valor, ${exprLitros} AS total_litros
           FROM abastecimentos ${cond}`,
          params,
        );
        totalAbastecimento = Number(rowsAb[0]?.total_valor || 0);
        totalLitros = Number(rowsAb[0]?.total_litros || 0);
      }
      let totalManutencao = 0;
      if (manColVeiculo) {
        const params = [v.id];
        let cond = `WHERE ${manColVeiculo} = ?`;
        if (data_inicio && manColData) {
          cond += ` AND ${manColData} >= ?`;
          params.push(data_inicio);
        }
        if (data_fim && manColData) {
          cond += ` AND ${manColData} <= ?`;
          params.push(parseDataFim(data_fim));
        }

        const exprManValor =
          manColsValor.length > 0
            ? `COALESCE(SUM(COALESCE(${manColsValor.join(', ')}, 0)), 0)`
            : '0';

        const [rowsMan] = await db.query(
          `SELECT ${exprManValor} AS total_valor
           FROM manutencoes ${cond}`,
          params,
        );
        totalManutencao = Number(rowsMan[0]?.total_valor || 0);
      }

      // 3. Multas
      let totalMultas = 0;
      if (mulColVeiculo) {
        const params = [v.id];
        let cond = `WHERE ${mulColVeiculo} = ?`;
        if (data_inicio && mulColData) {
          cond += ` AND ${mulColData} >= ?`;
          params.push(data_inicio);
        }
        if (data_fim && mulColData) {
          cond += ` AND ${mulColData} <= ?`;
          params.push(parseDataFim(data_fim));
        }

        const exprMulValor =
          mulColsValor.length > 0
            ? `COALESCE(SUM(COALESCE(${mulColsValor.join(', ')}, 0)), 0)`
            : '0';

        const [rowsMul] = await db.query(
          `SELECT ${exprMulValor} AS total_valor
           FROM multas ${cond}`,
          params,
        );
        totalMultas = Number(rowsMul[0]?.total_valor || 0);
      }

      // 4. Avarias abertas / em reparo
      let avariasAbertas = 0;
      if (avColVeiculo) {
        const params = [v.id];
        let cond = `WHERE ${avColVeiculo} = ?`;
        if (avColStatus) {
          cond += ` AND UPPER(COALESCE(${avColStatus}, '')) IN ('ABERTA', 'EM_REPARO', 'EM REPARO')`;
        }
        if (data_inicio && avColData) {
          cond += ` AND ${avColData} >= ?`;
          params.push(data_inicio);
        }
        if (data_fim && avColData) {
          cond += ` AND ${avColData} <= ?`;
          params.push(parseDataFim(data_fim));
        }

        const [rowsAv] = await db.query(
          `SELECT COUNT(*) AS qtd FROM avarias ${cond}`,
          params,
        );
        avariasAbertas = Number(rowsAv[0]?.qtd || 0);
      }

      const custoTotal = totalAbastecimento + totalManutencao + totalMultas;

      resultado.push({
        id: v.id,
        placa: v.placa,
        modelo: `${v.marca ? `${v.marca} ` : ''}${v.modelo || ''}`.trim(),
        km_atual: v.km_atual ?? 0,
        status: v.status || '-',
        litros: totalLitros,
        custo_abastecimento: totalAbastecimento,
        custo_manutencao: totalManutencao,
        custo_multas: totalMultas,
        avarias_abertas: avariasAbertas,
        custo_total: custoTotal,
      });
    }

    return res.json(resultado);
  } catch (error) {
    console.error('Erro no relatório consolidado de veículos:', error);
    return res
      .status(500)
      .json({ erro: 'Erro ao gerar relatório consolidado de veículos.' });
  }
};

exports.relatorioAbastecimentos = async (req, res) => {
  try {
    const { veiculo_id, usuario_id, data_inicio, data_fim } = req.query;
    const params = [];
    let where = 'WHERE 1=1';

    if (veiculo_id) {
      where += ' AND ab.veiculo_id = ?';
      params.push(Number(veiculo_id));
    }

    if (usuario_id) {
      where += ' AND ab.motorista_id = ?';
      params.push(Number(usuario_id));
    }

    if (data_inicio) {
      where += ' AND ab.data_abastecimento >= ?';
      params.push(data_inicio);
    }

    if (data_fim) {
      where += ' AND ab.data_abastecimento <= ?';
      params.push(data_fim);
    }

    const [rows] = await db.query(
      `SELECT
         ab.id,
         ab.data_abastecimento AS data,
         v.placa AS veiculo_placa,
         v.modelo AS veiculo_modelo,
         COALESCE(u.nome, '-') AS usuario_nome,
         ab.km_abastecimento AS km_atual,
         ab.litros,
         ab.valor_unitario,
         ab.valor_total,
         ab.posto,
         ab.tipo_combustivel
       FROM abastecimentos ab
       LEFT JOIN veiculos v ON ab.veiculo_id = v.id
       LEFT JOIN usuarios u ON ab.motorista_id = u.id
       ${where}
       ORDER BY ab.data_abastecimento DESC, ab.id DESC`,
      params,
    );

    return res.json(rows);
  } catch (error) {
    console.error('Erro no relatório de abastecimentos:', error);
    return res
      .status(500)
      .json({ erro: 'Erro ao gerar relatório de abastecimentos.' });
  }
};
exports.relatorioManutencoes = async (req, res) => {
  try {
    const { veiculo_id, data_inicio, data_fim, status } = req.query;
    const params = [];
    let where = 'WHERE 1=1';

    if (veiculo_id) {
      where += ' AND m.veiculo_id = ?';
      params.push(Number(veiculo_id));
    }
    if (status && status !== 'TODOS') {
      where += ' AND UPPER(m.status) = ?';
      params.push(String(status).toUpperCase().trim());
    }
    if (data_inicio) {
      where += ' AND m.data_manutencao >= ?';
      params.push(data_inicio);
    }
    if (data_fim) {
      where += ' AND m.data_manutencao <= ?';
      params.push(data_fim);
    }

    const [rows] = await db.query(
      `SELECT
         m.id,
         m.data_manutencao AS data,
         v.placa AS veiculo_placa,
         v.modelo AS veiculo_modelo,
         m.tipo_manutencao AS tipo,
         m.status,
         m.km_atual,
         m.oficina,
         m.valor_mao_obra,
         m.valor_pecas,
         COALESCE(m.custo_total, COALESCE(m.valor_mao_obra, 0) + COALESCE(m.valor_pecas, 0), 0) AS valor,
         m.descricao_servico AS descricao
       FROM manutencoes m
       LEFT JOIN veiculos v ON m.veiculo_id = v.id
       ${where}
       ORDER BY m.data_manutencao DESC, m.id DESC`,
      params,
    );

    const normalizados = rows.map((r) => ({
      ...r,
      valor: Number(r.valor || 0),
    }));

    return res.json(normalizados);
  } catch (error) {
    console.error('Erro no relatório de manutenções:', error);
    return res
      .status(500)
      .json({ erro: 'Erro ao gerar relatório de manutenções.' });
  }
};
exports.relatorioAvarias = async (req, res) => {
  try {
    const {
      veiculo_id,
      usuario_id,
      data_inicio,
      data_fim,
      status,
      severidade,
    } = req.query;

    const [colunasRows] = await db.query('SHOW COLUMNS FROM avarias');
    const colunas = new Set(colunasRows.map((c) => c.Field));

    const colunaVeiculo = ['veiculo_id', 'carro_id', 'vehicle_id'].find((col) =>
      colunas.has(col),
    );

    const colunaUsuario = [
      'usuario_id',
      'user_id',
      'motorista_id',
      'responsavel_id',
    ].find((col) => colunas.has(col));

    const colunaData = [
      'data_ocorrencia',
      'data_avaria',
      'data',
      'criado_em',
      'created_at',
    ].find((col) => colunas.has(col));

    const params = [];
    let where = 'WHERE 1=1';

    if (veiculo_id && colunaVeiculo) {
      where += ` AND a.${colunaVeiculo} = ?`;
      params.push(Number(veiculo_id));
    }

    if (usuario_id && colunaUsuario) {
      where += ` AND a.${colunaUsuario} = ?`;
      params.push(Number(usuario_id));
    }

    if (status && status !== 'TODOS' && colunas.has('status')) {
      where += ' AND UPPER(a.status) = ?';
      params.push(String(status).toUpperCase().trim());
    }

    if (severidade && severidade !== 'TODAS' && colunas.has('severidade')) {
      where += ' AND UPPER(a.severidade) = ?';
      params.push(String(severidade).toUpperCase().trim());
    }

    if (data_inicio && colunaData) {
      where += ` AND a.${colunaData} >= ?`;
      params.push(data_inicio);
    }

    if (data_fim && colunaData) {
      where += ` AND a.${colunaData} <= ?`;
      params.push(parseDataFim(data_fim));
    }

    const joinVeiculo = colunaVeiculo
      ? `LEFT JOIN veiculos v ON a.${colunaVeiculo} = v.id`
      : '';

    const camposVeiculo = colunaVeiculo
      ? 'v.placa AS veiculo_placa,\n         v.modelo AS veiculo_modelo,'
      : 'NULL AS veiculo_placa,\n         NULL AS veiculo_modelo,';

    const selectUsuario = colunaUsuario
      ? `LEFT JOIN usuarios u ON a.${colunaUsuario} = u.id`
      : '';

    const campoUsuarioNome = colunaUsuario
      ? 'u.nome AS usuario_nome,'
      : 'NULL AS usuario_nome,';

    const ordem = colunas.has('id') ? 'ORDER BY a.id DESC' : '';

    const [rows] = await db.query(
      `SELECT
         a.*,
         ${camposVeiculo}
         ${campoUsuarioNome}
         1 AS _ok
       FROM avarias a
       ${joinVeiculo}
       ${selectUsuario}
       ${where}
       ${ordem}`,
      params,
    );

    const normalizados = rows.map((r) => ({
      ...r,
      data:
        r.data_ocorrencia ??
        r.data_avaria ??
        r.data ??
        r.criado_em ??
        r.created_at ??
        null,
      usuario_nome:
        r.usuario_nome ??
        r.motorista_nome ??
        r.motorista ??
        r.responsavel ??
        '-',
      km_atual: r.km_atual ?? r.km ?? r.quilometragem ?? r.odometro ?? null,
      severidade: r.severidade ?? r.gravidade ?? '-',
      status: r.status ?? r.situacao ?? '-',
      descricao: r.descricao ?? r.observacao ?? '-',
    }));

    return res.json(normalizados);
  } catch (error) {
    console.error('Erro no relatório de avarias:', error);
    return res
      .status(500)
      .json({ erro: 'Erro ao gerar relatório de avarias.' });
  }
};
