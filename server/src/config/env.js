// src/config/env.js
require('dotenv').config();

const REQUIRED_ENVS = ['PORT', 'JWT_SECRET', 'JWT_REFRESH_SECRET'];

REQUIRED_ENVS.forEach((env) => {
  if (!process.env[env]) {
    console.warn(`⚠️  WARNING: Environment variable ${env} is missing.`);
    if (process.env.NODE_ENV === 'production') {
      console.error(`❌ ERROR: Missing required environment variable ${env} in production. Exiting...`);
      process.exit(1);
    }
  }
});

module.exports = {
  PORT: process.env.PORT || 5000,
  NODE_ENV: process.env.NODE_ENV || 'development',
  JWT_SECRET: process.env.JWT_SECRET || 'fallback_secret',
  JWT_REFRESH_SECRET: process.env.JWT_REFRESH_SECRET || 'fallback_refresh_secret',
  ALLOWED_ORIGINS: process.env.ALLOWED_ORIGINS 
    ? process.env.ALLOWED_ORIGINS.split(',').map(url => url.trim()) 
    : ['http://localhost:5173', 'http://localhost:3000', 'https://proyekdatascience-frontend.pages.dev'],
  UPLOAD_PATH: process.env.UPLOAD_PATH || 'uploads/',
  DB_HOST: process.env.DB_HOST || 'localhost',
  DB_PORT: parseInt(process.env.DB_PORT || '5432'),
  DB_NAME: process.env.DB_NAME || 'mbg_bandung',
  DB_USER: process.env.DB_USER || 'postgres',
  DB_PASSWORD: process.env.DB_PASSWORD || 'postgres',
};
