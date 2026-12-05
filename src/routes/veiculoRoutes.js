// Importa o Express para poder usar a estrutura de roteamento
const express = require('express');
const router = express.Router();

// Importa o controller correspondente que tem a lógica dos veículos
const veiculoController = require('../controllers/veiculoController');

// Importa os middlewares de autenticação e autorização por perfil
const { autenticar, autorizarNivel } = require('../middlewares/authMiddleware');

const GESTAO_PERFIS = ['GESTOR', 'ADMIN'];

router.get(
  '/',
  autenticar,
  autorizarNivel('ADMIN', 'GESTOR', 'MOTORISTA'),
  veiculoController.listarVeiculos,
);

router.post(
  '/',
  autenticar,
  autorizarNivel('ADMIN', 'GESTOR'),
  veiculoController.cadastrarVeiculo,
);

router.delete(
  '/:id',
  autenticar,
  autorizarNivel(...GESTAO_PERFIS),
  veiculoController.deletarVeiculo,
);

router.put(
  '/:id',
  autenticar,
  autorizarNivel(...GESTAO_PERFIS),
  veiculoController.updateVeiculo,
);

// Exporta as rotas para serem registradas no server.js
module.exports = router;
