const express = require('express');
const router = express.Router();
const avariaController = require('../controllers/avariaController');
const { autenticar, autorizarNivel } = require('../middlewares/authMiddleware');

router.get('/', autenticar, avariaController.listarAvarias);
router.post('/', autenticar, avariaController.criarAvaria);
router.put('/:id', autenticar, avariaController.atualizarAvaria);
router.delete(
  '/:id',
  autenticar,
  autorizarNivel('GESTOR', 'ADMIN'),
  avariaController.deletarAvaria,
);

module.exports = router;
