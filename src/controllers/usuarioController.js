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

const buscarUsuarioAutenticado = async (req) => {
  const idToken = req.usuario?.id ?? req.usuario?.userId ?? req.usuario?.sub;
  const emailToken = req.usuario?.email;

  if (idToken) {
    const [porId] = await db.query(
      `SELECT id, nome, email, nivel_acesso, CPF, eh_motorista, cnh, categoria_cnh, vencimento_cnh
       FROM usuarios WHERE id = ?`,
      [idToken],
    );
    if (porId.length > 0) {
      return porId[0];
    }
  }

  if (emailToken) {
    const [porEmail] = await db.query(
      `SELECT id, nome, email, nivel_acesso, CPF, eh_motorista, cnh, categoria_cnh, vencimento_cnh
       FROM usuarios WHERE email = ?`,
      [String(emailToken).trim().toLowerCase()],
    );
    if (porEmail.length > 0) {
      return porEmail[0];
    }
  }

  return null;
};

exports.listarUsuarios = async (req, res) => {
  try {
    const nivelChamador = (req.usuario?.nivel_acesso || '')
      .toUpperCase()
      .trim();

    if (nivelChamador !== 'ADMIN' && nivelChamador !== 'GESTOR') {
      return res
        .status(403)
        .json({ erro: 'Sem permissão para listar usuários.' });
    }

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

    if (nivelChamador === 'MOTORISTA') {
      return res.status(403).json({
        erro: 'Motoristas não têm permissão para cadastrar usuários.',
      });
    }

    if (nivelChamador !== 'ADMIN' && nivelChamador !== 'GESTOR') {
      return res.status(403).json({
        erro: 'Sem permissão para cadastrar usuários.',
      });
    }

    if (!nome || !email || !senha) {
      return res.status(400).json({ erro: 'Preencha nome, e-mail e senha.' });
    }

    if (!NIVEIS_VALIDOS.includes(nivelSolicitado)) {
      return res.status(400).json({ erro: 'Nível de acesso inválido.' });
    }

    if (nivelChamador === 'GESTOR' && nivelSolicitado !== 'MOTORISTA') {
      return res.status(403).json({
        erro: 'Gestores só podem cadastrar usuários com nível MOTORISTA.',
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

    const nivelChamador = (req.usuario?.nivel_acesso || '')
      .toUpperCase()
      .trim();
    const idChamador = Number(req.usuario?.id);
    const idAlvo = Number(id);

    if (nivelChamador !== 'ADMIN' && nivelChamador !== 'GESTOR') {
      return res
        .status(403)
        .json({ erro: 'Sem permissão para atualizar usuários.' });
    }

    const [usuarios] = await db.query(
      `SELECT id, nome, email, nivel_acesso, CPF, eh_motorista, cnh, categoria_cnh, vencimento_cnh
       FROM usuarios WHERE id = ?`,
      [id],
    );

    if (usuarios.length === 0) {
      return res.status(404).json({ erro: 'Usuário não encontrado.' });
    }

    const atual = usuarios[0];
    const nivelAtualAlvo = (atual.nivel_acesso || '').toUpperCase().trim();
    const ehProprioCadastro = idChamador && idAlvo === idChamador;

    // GESTOR só pode alterar o próprio usuário ou usuários MOTORISTA
    if (
      nivelChamador === 'GESTOR' &&
      !ehProprioCadastro &&
      nivelAtualAlvo !== 'MOTORISTA'
    ) {
      return res.status(403).json({
        erro: 'Gestores só podem alterar o próprio cadastro ou usuários MOTORISTA.',
      });
    }

    const novoNome = nome ? nome.trim() : atual.nome;
    const novoEmail = email ? email.trim().toLowerCase() : atual.email;

    let novoNivel = atual.nivel_acesso;
    if (nivelChamador === 'ADMIN' && nivel_acesso) {
      novoNivel = nivel_acesso.toUpperCase().trim();
    } else if (nivelChamador === 'GESTOR') {
      // Se estiver editando a si mesmo, mantém GESTOR; se for motorista, mantém MOTORISTA
      novoNivel = ehProprioCadastro ? 'GESTOR' : 'MOTORISTA';
    }

    if (!NIVEIS_VALIDOS.includes(novoNivel)) {
      return res.status(400).json({ erro: 'Nível de acesso inválido.' });
    }

    if (
      ehProprioCadastro &&
      atual.nivel_acesso === 'ADMIN' &&
      novoNivel !== 'ADMIN'
    ) {
      return res.status(400).json({
        erro: 'Você não pode alterar o próprio nível de ADMIN.',
      });
    }

    if (!novoNome || !novoEmail) {
      return res.status(400).json({ erro: 'Nome e e-mail são obrigatórios.' });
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
    if (nivelChamador === 'GESTOR' && nivelAlvo !== 'MOTORISTA') {
      return res.status(403).json({
        erro: 'Gestores só podem excluir usuários com nível MOTORISTA.',
      });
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

exports.obterPerfil = async (req, res) => {
  try {
    const usuario = await buscarUsuarioAutenticado(req);

    if (!usuario) {
      return res.status(404).json({ erro: 'Usuário não encontrado.' });
    }

    return res.json(usuario);
  } catch (error) {
    console.error('Erro ao buscar perfil:', error);
    return res.status(500).json({ erro: 'Erro interno ao buscar perfil.' });
  }
};

exports.atualizarPerfil = async (req, res) => {
  try {
    const atual = await buscarUsuarioAutenticado(req);

    if (!atual) {
      return res.status(404).json({ erro: 'Usuário não encontrado.' });
    }

    const userId = atual.id;
    const {
      nome,
      email,
      cpf,
      CPF,
      senha,
      eh_motorista,
      cnh,
      categoria_cnh,
      vencimento_cnh,
    } = req.body;

    const novoNome = nome !== undefined ? String(nome).trim() : atual.nome;
    const novoEmail =
      email !== undefined ? String(email).trim().toLowerCase() : atual.email;

    if (!novoNome || !novoEmail) {
      return res.status(400).json({ erro: 'Nome e e-mail são obrigatórios.' });
    }

    const [duplicado] = await db.query(
      'SELECT id FROM usuarios WHERE email = ? AND id <> ?',
      [novoEmail, userId],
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

    const campos = ['nome = ?', 'email = ?', 'eh_motorista = ?'];
    const valores = [novoNome, novoEmail, proximoEhMotorista];

    const cpfRecebido = cpf !== undefined ? cpf : CPF;
    const proximoCpf =
      cpfRecebido !== undefined
        ? apenasDigitos(cpfRecebido) || null
        : atual.CPF;
    campos.push('CPF = ?');
    valores.push(proximoCpf);

    let proximaCnh = atual.cnh;
    let proximaCategoria = atual.categoria_cnh;
    let proximoVencimento = atual.vencimento_cnh;

    if (!proximoEhMotorista) {
      proximaCnh = null;
      proximaCategoria = null;
      proximoVencimento = null;
    } else {
      if (cnh !== undefined) proximaCnh = limparTextoNulo(cnh);
      if (categoria_cnh !== undefined) {
        proximaCategoria =
          limparTextoNulo(categoria_cnh)?.toUpperCase() || null;
      }
      if (vencimento_cnh !== undefined) {
        proximoVencimento = limparTextoNulo(vencimento_cnh);
      }
    }

    campos.push('cnh = ?', 'categoria_cnh = ?', 'vencimento_cnh = ?');
    valores.push(proximaCnh, proximaCategoria, proximoVencimento);

    if (senha && senha.trim().length > 0) {
      if (senha.trim().length < 4) {
        return res.status(400).json({
          erro: 'A nova senha deve ter pelo menos 4 caracteres.',
        });
      }
      const novaSenhaHash = await bcrypt.hash(senha.trim(), 10);
      campos.push('senha = ?');
      valores.push(novaSenhaHash);
    }

    valores.push(userId);

    await db.query(
      `UPDATE usuarios SET ${campos.join(', ')} WHERE id = ?`,
      valores,
    );

    return res.json({
      id: Number(userId),
      nome: novoNome,
      email: novoEmail,
      nivel_acesso: atual.nivel_acesso,
      CPF: proximoCpf,
      eh_motorista: proximoEhMotorista,
      cnh: proximaCnh,
      categoria_cnh: proximaCategoria,
      vencimento_cnh: proximoVencimento,
      mensagem: 'Perfil atualizado com sucesso!',
    });
  } catch (error) {
    console.error('Erro ao atualizar perfil:', error);
    return res.status(500).json({ erro: 'Erro interno ao atualizar perfil.' });
  }
};
