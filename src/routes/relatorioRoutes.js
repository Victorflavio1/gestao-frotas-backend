const express = require('express');
const router = express.Router();
const relatorioController = require('../controllers/relatorioController');
const { autenticar, autorizarNivel } = require('../middlewares/authMiddleware');

const GESTAO = ['GESTOR', 'ADMIN'];

router.get(
  '/consolidado-veiculos',
  autenticar,
  autorizarNivel(...GESTAO),
  relatorioController.consolidadoVeiculos,
);

router.get(
  '/abastecimentos',
  autenticar,
  autorizarNivel(...GESTAO),
  relatorioController.relatorioAbastecimentos,
);

router.get(
  '/manutencoes',
  autenticar,
  autorizarNivel(...GESTAO),
  relatorioController.relatorioManutencoes,
);

router.get(
  '/avarias',
  autenticar,
  autorizarNivel(...GESTAO),
  relatorioController.relatorioAvarias,
);

module.exports = router;
