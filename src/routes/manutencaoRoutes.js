const express = require('express');
const router = express.Router();

const manutencaoController = require('../controllers/manutencaoController');
const { autenticar, autorizarNivel } = require('../middlewares/authMiddleware');

const TODOS_PERFIS = ['MOTORISTA', 'GESTOR', 'ADMIN'];
const GESTAO_PERFIS = ['GESTOR', 'ADMIN'];

// Consulta: MOTORISTA, GESTOR e ADMIN
router.get(
  '/',
  autenticar,
  autorizarNivel(...TODOS_PERFIS),
  manutencaoController.listar,
);
router.get(
  '/:id',
  autenticar,
  autorizarNivel(...TODOS_PERFIS),
  manutencaoController.buscarPorId,
);

// Escrita: somente GESTOR e ADMIN
router.post(
  '/',
  autenticar,
  autorizarNivel(...GESTAO_PERFIS),
  manutencaoController.criar,
);
router.put(
  '/:id',
  autenticar,
  autorizarNivel(...GESTAO_PERFIS),
  manutencaoController.atualizar,
);
router.delete(
  '/:id',
  autenticar,
  autorizarNivel(...GESTAO_PERFIS),
  manutencaoController.excluir,
);

module.exports = router;
