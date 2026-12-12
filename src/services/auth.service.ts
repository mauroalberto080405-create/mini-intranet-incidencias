// Inicio de sesión y tokens JWT.
// Un JWT va FIRMADO, no cifrado: cualquiera puede leerlo, pero nadie puede cambiarlo sin JWT_SECRET.
// Por eso dentro solo van el id y el rol, nunca datos privados.
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { env } from "../config/env";
import * as usuariosRepo from "../repositories/usuarios.repo";
import { tokenSchema, type LoginDto } from "../schemas/auth.schema";
import type { Usuario, UsuarioSesion } from "../types/incidencia.types";
import { AppError } from "../utils/AppError";

const DURACION_SEGUNDOS = 60 * 60; // 1 hora
const ALGORITMO = "HS256";

// Hash de relleno para cuando el correo no existe: así la respuesta tarda lo mismo
// y no se puede averiguar qué correos están registrados midiendo el tiempo.
const HASH_RELLENO = bcrypt.hashSync("relleno", 10);

export function crearToken(usuario: UsuarioSesion): string {
  return jwt.sign({ esTecnico: usuario.esTecnico }, env.jwtSecret, {
    subject: String(usuario.id),
    expiresIn: DURACION_SEGUNDOS,
    algorithm: ALGORITMO,
  });
}

// Comprueba la firma y la caducidad. Cualquier problema da el mismo 401.
export function verificarToken(token: string): UsuarioSesion {
  try {
    // Se fija el algoritmo para no aceptar el que diga el propio token (por ejemplo "none").
    const { sub, esTecnico } = tokenSchema.parse(jwt.verify(token, env.jwtSecret, { algorithms: [ALGORITMO] }));
    return { id: sub, esTecnico };
  } catch {
    throw AppError.unauthorized("El token no es válido o ha caducado");
  }
}

export async function login({ correo, password }: LoginDto): Promise<{
  token: string;
  expiraEnSegundos: number;
  usuario: Usuario;
}> {
  const encontrado = await usuariosRepo.buscarPorCorreo(correo);
  const coincide = await bcrypt.compare(password, encontrado?.passwordHash ?? HASH_RELLENO);

  // Mismo mensaje en los dos casos: no se revela si lo que falla es el correo o la contraseña.
  if (!encontrado || !coincide) throw AppError.unauthorized("Correo o contraseña incorrectos");

  return {
    token: crearToken(encontrado.usuario),
    expiraEnSegundos: DURACION_SEGUNDOS,
    usuario: encontrado.usuario,
  };
}
