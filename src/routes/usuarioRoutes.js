const express = require('express');
const router = express.Router();
const usuarioController = require('../controllers/usuarioController');
const { autenticar, autorizarNivel } = require('../middlewares/authMiddleware');

router.get('/perfil', autenticar, usuarioController.obterPerfil);
router.put('/perfil', autenticar, usuarioController.atualizarPerfil);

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

router.delete(
  '/:id',
  autenticar,
  autorizarNivel('ADMIN', 'GESTOR'),
  usuarioController.deletarUsuario,
);

module.exports = router;
