const bcrypt = require('bcryptjs');
const db = require('../config/db');

exports.listarUsuarios = async (req, res) => {
  try {
    const [rows] = await db.query(
      'SELECT id, nome, email, nivel_acesso, criado_em FROM usuarios ORDER BY id DESC',
    );
    res.json(rows);
  } catch (err) {
    console.error('Erro ao listar usuários:', err);
    res.status(500).json({ erro: 'Erro ao buscar usuários.' });
  }
};

exports.criarUsuario = async (req, res) => {
  try {
    const { nome, email, senha, nivel_acesso } = req.body;
    const criadorNivel = (req.usuario?.nivel_acesso || '').toUpperCase().trim();

    if (!nome || !email || !senha) {
      return res.status(400).json({
        erro: 'Nome, e-mail e senha são obrigatórios.',
      });
    }

    let nivelFinal = 'MOTORISTA';

    if (criadorNivel === 'GESTOR') {
      // Gestor só pode criar usuários do tipo MOTORISTA
      if (
        nivel_acesso &&
        String(nivel_acesso).toUpperCase().trim() !== 'MOTORISTA'
      ) {
        return res.status(403).json({
          erro: 'Gestor só pode cadastrar usuários com função MOTORISTA.',
        });
      }
      nivelFinal = 'MOTORISTA';
    } else if (criadorNivel === 'ADMIN') {
      const solicitado = String(nivel_acesso || 'MOTORISTA')
        .toUpperCase()
        .trim();
      if (!['ADMIN', 'GESTOR', 'MOTORISTA'].includes(solicitado)) {
        return res.status(400).json({
          erro: 'Nível de acesso inválido. Escolha ADMIN, GESTOR ou MOTORISTA.',
        });
      }
      nivelFinal = solicitado;
    } else {
      return res.status(403).json({
        erro: 'Sem permissão para criar usuários.',
      });
    }

    const [existente] = await db.query(
      'SELECT id FROM usuarios WHERE email = ?',
      [email.trim()],
    );
    if (existente.length > 0) {
      return res
        .status(409)
        .json({ erro: 'Já existe um usuário com este e-mail.' });
    }

    const senhaHash = await bcrypt.hash(senha, 10);

    const [result] = await db.query(
      'INSERT INTO usuarios (nome, email, senha, nivel_acesso) VALUES (?, ?, ?, ?)',
      [nome.trim(), email.trim(), senhaHash, nivelFinal],
    );

    return res.status(201).json({
      mensagem: 'Usuário criado com sucesso!',
      usuario: {
        id: result.insertId,
        nome: nome.trim(),
        email: email.trim(),
        nivel_acesso: nivelFinal,
      },
    });
  } catch (err) {
    console.error('Erro ao criar usuário:', err);
    res.status(500).json({ erro: 'Erro interno ao criar usuário.' });
  }
};
