router.use(autenticar, autorizarNivel('ADMIN', 'GESTOR'));

const express = require('express');
const router = express.Router();

const authController = require('../controllers/authController');
const { autenticar, autorizarNivel } = require('../middlewares/authMiddleware');

// Login (público)
router.post('/login', authController.login);

// Criar usuário (apenas GESTOR ou ADMIN autenticado)
router.post(
  '/usuarios',
  autenticar,
  autorizarNivel('GESTOR', 'ADMIN'),
  authController.cadastrar,
);

// Opcional: listar usuários apenas para GESTOR ou ADMIN
// router.get('/usuarios', autenticar, autorizarNivel('GESTOR', 'ADMIN'), usuarioController.listar);

module.exports = router;
