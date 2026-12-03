const express = require('express');
const router = express.Router();
const checklistController = require('../controllers/checklistController');
const { autenticar, autorizarNivel } = require('../middlewares/authMiddleware');

const TODOS_PERFIS = ['MOTORISTA', 'GESTOR', 'ADMIN'];
const GESTAO_PERFIS = ['GESTOR', 'ADMIN'];

router.get(
  '/',
  autenticar,
  autorizarNivel(...TODOS_PERFIS),
  checklistController.listarChecklists,
);
router.post(
  '/',
  autenticar,
  autorizarNivel(...TODOS_PERFIS),
  checklistController.cadastrarChecklist,
);

// Somente GESTOR e ADMIN podem editar ou excluir checklist
router.put(
  '/:id',
  autenticar,
  autorizarNivel(...GESTAO_PERFIS),
  checklistController.atualizarChecklist,
);
router.delete(
  '/:id',
  autenticar,
  autorizarNivel(...GESTAO_PERFIS),
  checklistController.deletarChecklist,
);

module.exports = router;
