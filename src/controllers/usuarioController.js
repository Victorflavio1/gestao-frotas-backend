const bcrypt = require('bcryptjs');
const db = require('../config/db');

const NIVEIS_VALIDOS = ['MOTORISTA', 'GESTOR', 'ADMIN'];
const apenasDigitos = (valor = '') => String(valor).replace(/\D/g, '');
const normalizarBooleano = (valor) =>
  valor === true || valor === 1 || valor === '1' || valor === 'true' ? 1 : 0;
const limparTextoNulo = (valor) => {
  if (valor === undefined || valor === null) return null;
  const texto = String(valor).trim();
  return texto.length > 0 ? texto : null;
};

exports.listarUsuarios = async (req, res) => {
  try {
    const [rows] = await db.query(
      `SELECT id, nome, email, nivel_acesso, CPF, eh_motorista, cnh, categoria_cnh, vencimento_cnh, criado_em
       FROM usuarios
       ORDER BY id DESC`,
    );
    return res.json(rows);
  } catch (error) {
    console.error('Erro ao listar usuários:', error);
    return res.status(500).json({ erro: 'Erro interno ao listar usuários.' });
  }
};

exports.criarUsuario = async (req, res) => {
  try {
    const {
      nome,
      email,
      senha,
      nivel_acesso,
      cpf,
      CPF,
      eh_motorista,
      cnh,
      categoria_cnh,
      vencimento_cnh,
    } = req.body;

    const nivelSolicitado = (nivel_acesso || 'MOTORISTA').toUpperCase().trim();
    const nivelChamador = (req.usuario?.nivel_acesso || '')
      .toUpperCase()
      .trim();

    if (!nome || !email || !senha) {
      return res.status(400).json({ erro: 'Preencha nome, e-mail e senha.' });
    }

    if (!NIVEIS_VALIDOS.includes(nivelSolicitado)) {
      return res.status(400).json({ erro: 'Nível de acesso inválido.' });
    }

    if (nivelChamador === 'GESTOR' && nivelSolicitado === 'ADMIN') {
      return res.status(403).json({
        erro: 'Gestores não podem criar usuários com nível ADMIN.',
      });
    }

    const emailLimpo = email.trim().toLowerCase();
    const cpfLimpo = apenasDigitos(cpf ?? CPF) || null;
    const ehMotoristaFlag = normalizarBooleano(eh_motorista);

    const cnhLimpa = ehMotoristaFlag ? limparTextoNulo(cnh) : null;
    const categoriaLimpa = ehMotoristaFlag
      ? limparTextoNulo(categoria_cnh)?.toUpperCase() || null
      : null;
    const vencimentoLimpo = ehMotoristaFlag
      ? limparTextoNulo(vencimento_cnh)
      : null;

    const [existentes] = await db.query(
      'SELECT id FROM usuarios WHERE email = ?',
      [emailLimpo],
    );

    if (existentes.length > 0) {
      return res
        .status(409)
        .json({ erro: 'Já existe um usuário cadastrado com este e-mail.' });
    }

    const senhaHash = await bcrypt.hash(senha, 10);

    const [result] = await db.query(
      `INSERT INTO usuarios
        (nome, email, senha, nivel_acesso, CPF, eh_motorista, cnh, categoria_cnh, vencimento_cnh)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        nome.trim(),
        emailLimpo,
        senhaHash,
        nivelSolicitado,
        cpfLimpo,
        ehMotoristaFlag,
        cnhLimpa,
        categoriaLimpa,
        vencimentoLimpo,
      ],
    );

    return res.status(201).json({
      id: result.insertId,
      nome: nome.trim(),
      email: emailLimpo,
      nivel_acesso: nivelSolicitado,
      CPF: cpfLimpo,
      eh_motorista: ehMotoristaFlag,
      cnh: cnhLimpa,
      categoria_cnh: categoriaLimpa,
      vencimento_cnh: vencimentoLimpo,
      mensagem: 'Usuário criado com sucesso!',
    });
  } catch (error) {
    console.error('Erro ao criar usuário:', error);
    return res.status(500).json({ erro: 'Erro interno ao criar usuário.' });
  }
};

exports.atualizarUsuario = async (req, res) => {
  try {
    const { id } = req.params;
    const {
      nome,
      email,
      nivel_acesso,
      senha,
      cpf,
      CPF,
      eh_motorista,
      cnh,
      categoria_cnh,
      vencimento_cnh,
    } = req.body;

    const [usuarios] = await db.query(
      `SELECT id, nome, email, nivel_acesso, CPF, eh_motorista, cnh, categoria_cnh, vencimento_cnh
       FROM usuarios WHERE id = ?`,
      [id],
    );

    if (usuarios.length === 0) {
      return res.status(404).json({ erro: 'Usuário não encontrado.' });
    }

    const atual = usuarios[0];
    const novoNome = nome ? nome.trim() : atual.nome;
    const novoEmail = email ? email.trim().toLowerCase() : atual.email;
    const novoNivel = nivel_acesso
      ? nivel_acesso.toUpperCase().trim()
      : atual.nivel_acesso;
    const nivelChamador = (req.usuario?.nivel_acesso || '')
      .toUpperCase()
      .trim();

    if (!novoNome || !novoEmail) {
      return res.status(400).json({ erro: 'Nome e e-mail são obrigatórios.' });
    }

    if (!NIVEIS_VALIDOS.includes(novoNivel)) {
      return res.status(400).json({ erro: 'Nível de acesso inválido.' });
    }

    if (nivelChamador === 'GESTOR' && novoNivel === 'ADMIN') {
      return res.status(403).json({
        erro: 'Gestores não podem atribuir o nível ADMIN.',
      });
    }

    if (Number(id) === Number(req.usuario?.id) && novoNivel !== 'ADMIN') {
      return res.status(400).json({
        erro: 'Você não pode alterar o próprio nível de ADMIN.',
      });
    }

    const [duplicado] = await db.query(
      'SELECT id FROM usuarios WHERE email = ? AND id <> ?',
      [novoEmail, id],
    );

    if (duplicado.length > 0) {
      return res
        .status(409)
        .json({ erro: 'Este e-mail já está em uso por outro usuário.' });
    }

    const proximoEhMotorista =
      eh_motorista !== undefined
        ? normalizarBooleano(eh_motorista)
        : normalizarBooleano(atual.eh_motorista);

    const campos = [
      'nome = ?',
      'email = ?',
      'nivel_acesso = ?',
      'eh_motorista = ?',
    ];
    const valores = [novoNome, novoEmail, novoNivel, proximoEhMotorista];

    const cpfRecebido = cpf !== undefined ? cpf : CPF;
    if (cpfRecebido !== undefined) {
      campos.push('CPF = ?');
      valores.push(apenasDigitos(cpfRecebido) || null);
    }

    if (!proximoEhMotorista) {
      campos.push('cnh = ?', 'categoria_cnh = ?', 'vencimento_cnh = ?');
      valores.push(null, null, null);
    } else {
      if (cnh !== undefined) {
        campos.push('cnh = ?');
        valores.push(limparTextoNulo(cnh));
      }
      if (categoria_cnh !== undefined) {
        campos.push('categoria_cnh = ?');
        valores.push(limparTextoNulo(categoria_cnh)?.toUpperCase() || null);
      }
      if (vencimento_cnh !== undefined) {
        campos.push('vencimento_cnh = ?');
        valores.push(limparTextoNulo(vencimento_cnh));
      }
    }

    if (senha && senha.trim().length > 0) {
      const novaSenhaHash = await bcrypt.hash(senha.trim(), 10);
      campos.push('senha = ?');
      valores.push(novaSenhaHash);
    }

    valores.push(id);

    await db.query(
      `UPDATE usuarios SET ${campos.join(', ')} WHERE id = ?`,
      valores,
    );

    return res.json({
      id: Number(id),
      nome: novoNome,
      email: novoEmail,
      nivel_acesso: novoNivel,
      eh_motorista: proximoEhMotorista,
      mensagem: 'Usuário atualizado com sucesso!',
    });
  } catch (error) {
    console.error('Erro ao atualizar usuário:', error);
    return res.status(500).json({ erro: 'Erro interno ao atualizar usuário.' });
  }
};

exports.deletarUsuario = async (req, res) => {
  try {
    const { id } = req.params;
    const nivelChamador = (req.usuario?.nivel_acesso || '')
      .toUpperCase()
      .trim();

    if (nivelChamador !== 'ADMIN' && nivelChamador !== 'GESTOR') {
      return res
        .status(403)
        .json({ erro: 'Sem permissão para excluir usuários.' });
    }

    if (req.usuario?.id && Number(id) === Number(req.usuario.id)) {
      return res
        .status(400)
        .json({ erro: 'Você não pode excluir o próprio usuário logado.' });
    }

    const [usuarios] = await db.query(
      'SELECT id, nivel_acesso FROM usuarios WHERE id = ?',
      [id],
    );

    if (usuarios.length === 0) {
      return res.status(404).json({ erro: 'Usuário não encontrado.' });
    }

    const nivelAlvo = (usuarios[0].nivel_acesso || '').toUpperCase().trim();
    if (nivelChamador === 'GESTOR' && nivelAlvo === 'ADMIN') {
      return res
        .status(403)
        .json({ erro: 'Gestores não podem excluir usuários ADMIN.' });
    }

    await db.query('DELETE FROM usuarios WHERE id = ?', [id]);

    return res.json({ mensagem: 'Usuário excluído com sucesso!' });
  } catch (error) {
    if (error.code === 'ER_ROW_IS_REFERENCED_2') {
      return res.status(400).json({
        erro: 'Não é possível excluir este usuário pois existem registros vinculados a ele.',
      });
    }
    console.error('Erro ao excluir usuário:', error);
    return res.status(500).json({ erro: 'Erro interno ao excluir usuário.' });
  }
};

exports.resetarSenha = async (req, res) => {
  try {
    const { email, cpf, novaSenha } = req.body;
    const cpfInformado = apenasDigitos(cpf);

    if (!email || !cpfInformado || !novaSenha) {
      return res.status(400).json({
        erro: 'Preencha e-mail, CPF e nova senha.',
      });
    }

    if (novaSenha.trim().length < 4) {
      return res.status(400).json({
        erro: 'A nova senha deve ter pelo menos 4 caracteres.',
      });
    }

    const emailLimpo = email.trim().toLowerCase();

    const [rows] = await db.query(
      'SELECT id, nome, CPF FROM usuarios WHERE email = ?',
      [emailLimpo],
    );

    if (rows.length === 0) {
      return res.status(404).json({ erro: 'Dados de recuperação inválidos.' });
    }

    const usuario = rows[0];
    const bateuEmUsuario =
      apenasDigitos(usuario.CPF) && apenasDigitos(usuario.CPF) === cpfInformado;

    if (!bateuEmUsuario) {
      return res.status(401).json({
        erro: 'O CPF informado não confere com este usuário.',
      });
    }

    const senhaHash = await bcrypt.hash(novaSenha.trim(), 10);

    await db.query('UPDATE usuarios SET senha = ? WHERE id = ?', [
      senhaHash,
      usuario.id,
    ]);

    return res.json({
      mensagem: 'Senha redefinida com sucesso! Faça login com a nova senha.',
    });
  } catch (error) {
    console.error('Erro ao resetar senha:', error);
    return res.status(500).json({ erro: 'Erro interno ao redefinir senha.' });
  }
};
