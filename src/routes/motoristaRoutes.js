const express = require('express');
const router = express.Router();
const motoristaController = require('../controllers/motoristaController');
const { autenticar, autorizarNivel } = require('../middlewares/authMiddleware');

const GESTAO_PERFIS = ['GESTOR', 'ADMIN'];

router.get(
  '/',
  autenticar,
  autorizarNivel('ADMIN', 'GESTOR', 'MOTORISTA'),
  motoristaController.listarMotoristas,
);

router.put(
  '/:id',
  autenticar,
  autorizarNivel(...GESTAO_PERFIS),
  motoristaController.updateMotorista,
);

router.delete(
  '/:id',
  autenticar,
  autorizarNivel(...GESTAO_PERFIS),
  motoristaController.deletarMotorista,
);

module.exports = router;
