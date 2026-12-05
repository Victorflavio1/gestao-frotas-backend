const express = require('express');
const router = express.Router();
const manutencaoController = require('../controllers/manutencaoController');
const { autenticar, autorizarNivel } = require('../middlewares/authMiddleware');

const TODOS_PERFIS = ['MOTORISTA', 'GESTOR', 'ADMIN'];
const GESTAO_PERFIS = ['GESTOR', 'ADMIN'];

router.get(
  '/',
  autenticar,
  autorizarNivel(...TODOS_PERFIS),
  manutencaoController.getManutencoes,
);
router.post(
  '/',
  autenticar,
  autorizarNivel(...GESTAO_PERFIS),
  manutencaoController.createManutencao,
);
router.put(
  '/:id',
  autenticar,
  autorizarNivel(...GESTAO_PERFIS),
  manutencaoController.updateManutencao,
);
router.delete(
  '/:id',
  autenticar,
  autorizarNivel(...GESTAO_PERFIS),
  manutencaoController.deleteManutencao,
);

module.exports = router;
