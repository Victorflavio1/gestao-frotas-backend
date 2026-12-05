const express = require('express');
const router = express.Router();
const authController = require('../controllers/authController');
const usuarioController = require('../controllers/usuarioController');

router.post('/cadastrar', authController.cadastrar);
router.post('/login', authController.login);
router.post('/resetar-senha', usuarioController.resetarSenha);

module.exports = router;
