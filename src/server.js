const express = require('express');
const path = require('path');
const cors = require('cors');

require('dotenv').config();

// Importação das Rotas
const authRoutes = require('./routes/authRoutes');
const usuarioRoutes = require('./routes/usuarioRoutes');
const veiculoRoutes = require('./routes/veiculoRoutes');
const checklistRoutes = require('./routes/checklistRoutes');
const abastecimentoRoutes = require('./routes/abastecimentoRoutes');
const motoristaRoutes = require('./routes/motoristaRoutes');
const manutencaoRoutes = require('./routes/manutencaoRoutes');
const multaRoutes = require('./routes/multaRoutes');
const pneuRoutes = require('./routes/pneuRoutes');
const documentoRoutes = require('./routes/documentoRoutes');
const avariaRoutes = require('./routes/avariaRoutes');
const relatorioRoutes = require('./routes/relatorioRoutes');

// Inicialização do App
const app = express();

const normalizeOrigin = (url) => (url ? url.trim().replace(/\/$/, '') : null);

const allowedOrigins = [
  'http://localhost:5173',
  'http://localhost:3000',
  normalizeOrigin(process.env.FRONTEND_URL),
].filter(Boolean);

// Middlewares
app.use(
  cors({
    origin: (origin, callback) => {
      const cleanOrigin = normalizeOrigin(origin);
      if (!cleanOrigin || allowedOrigins.includes(cleanOrigin)) {
        return callback(null, true);
      }
      const err = new Error('Origem não permitida pelo CORS');
      err.status = 403;
      return callback(err);
    },
    credentials: true,
  }),
);
app.use(express.json());

// Registro dos Endpoints da API
app.use('/api/auth', authRoutes);
app.use('/api/usuarios', usuarioRoutes);
app.use('/api/veiculos', veiculoRoutes);
app.use('/api/checklists', checklistRoutes);
app.use('/api/abastecimentos', abastecimentoRoutes);
app.use('/api/motoristas', motoristaRoutes);
app.use('/api/manutencoes', manutencaoRoutes);
app.use('/api/multas', multaRoutes);
app.use('/api/pneus', pneuRoutes);
app.use('/api/documentos', documentoRoutes);
app.use('/uploads', express.static(path.join(__dirname, '../uploads')));
app.use('/api/avarias', avariaRoutes);
app.use('/api/relatorios', relatorioRoutes);

app.get('/', (req, res) => {
  res.send('API da Gestão de Frotas rodando com sucesso!');
});

// Middleware de tratamento de erros (incluindo CORS)
app.use((err, req, res, next) => {
  const status = err.status || 500;
  res.status(status).json({
    erro: err.message || 'Erro interno no servidor',
  });
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`🚀 Servidor rodando na porta ${PORT}`);
});
