const express = require('express');
const router = express.Router();
const abastecimentoController = require('../controllers/abastecimentoController');
const { autenticar, autorizarNivel } = require('../middlewares/authMiddleware');

const TODOS_PERFIS = ['MOTORISTA', 'GESTOR', 'ADMIN'];
const GESTAO_PERFIS = ['GESTOR', 'ADMIN'];

router.get(
  '/',
  autenticar,
  autorizarNivel(...TODOS_PERFIS),
  abastecimentoController.listarAbastecimentos,
);
router.post(
  '/',
  autenticar,
  autorizarNivel(...TODOS_PERFIS),
  abastecimentoController.cadastrarAbastecimento,
);
router.get(
  '/relatorio/:veiculo_id',
  autenticar,
  autorizarNivel(...TODOS_PERFIS),
  abastecimentoController.relatorioConsumo,
);

// Somente GESTOR e ADMIN podem editar ou excluir abastecimento
router.put(
  '/:id',
  autenticar,
  autorizarNivel(...GESTAO_PERFIS),
  abastecimentoController.atualizarAbastecimento,
);
router.delete(
  '/:id',
  autenticar,
  autorizarNivel(...GESTAO_PERFIS),
  abastecimentoController.deletarAbastecimento,
);

module.exports = router;
