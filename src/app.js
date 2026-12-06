const express = require('express');
const helmet = require('helmet');
const routes = require('./routes');
const errorHandler = require('./middlewares/errorHandler');
const env = require('./config/env');

const app = express();

if (env.trustProxy) app.set('trust proxy', env.trustProxy);

app.use(helmet());
app.use(express.json({ limit: '10kb' }));
app.use('/v1', routes);
app.use((req, res) => res.status(404).json({ status: 'error', message: 'Endpoint tidak ditemukan' }));
app.use(errorHandler);

module.exports = app;
