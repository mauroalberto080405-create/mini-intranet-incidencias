// Con NODE_ENV=test, src/config/env.ts usa DB_NAME_TEST. Se fija aquí para que sea imposible
// lanzar las pruebas contra la base normal, aunque la terminal tenga otro NODE_ENV.
process.env.NODE_ENV = "test";

/** @type {import("jest").Config} */
module.exports = {
  testEnvironment: "node",
  roots: ["<rootDir>/tests"],
  transform: { "^.+\\.ts$": ["ts-jest", { tsconfig: "tsconfig.test.json" }] },
  maxWorkers: 1, // los archivos de prueba comparten la base: de uno en uno
  testTimeout: 20000,
};
