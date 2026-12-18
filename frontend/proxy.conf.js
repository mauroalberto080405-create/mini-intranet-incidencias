// En desarrollo, "ng serve" reenvía /api a la API de Express. Así navegador y API comparten
// dirección y no hace falta CORS. Otra dirección: API_URL=http://localhost:3100 npm start
module.exports = {
  '/api': { target: process.env.API_URL ?? 'http://localhost:3000', secure: false },
};
