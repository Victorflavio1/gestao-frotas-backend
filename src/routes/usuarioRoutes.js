const express = require('express');
const router = express.Router();
const usuarioController = require('../controllers/usuarioController');
const { autenticar, autorizarNivel } = require('../middlewares/authMiddleware');

router.get(
  '/',
  autenticar,
  autorizarNivel('ADMIN', 'GESTOR'),
  usuarioController.listarUsuarios,
);

router.post(
  '/',
  autenticar,
  autorizarNivel('ADMIN', 'GESTOR'),
  usuarioController.criarUsuario,
);

router.put(
  '/:id',
  autenticar,
  autorizarNivel('ADMIN', 'GESTOR'),
  usuarioController.atualizarUsuario,
);

module.exports = router;