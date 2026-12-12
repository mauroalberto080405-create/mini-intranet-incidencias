import { z } from "../config/zod";

export const loginSchema = z.object({
  correo: z.string().trim().min(1).max(150),
  password: z.string().min(1).max(72), // bcrypt solo tiene en cuenta los primeros 72 bytes
});

// Contenido del token. Se valida al leerlo, igual que cualquier dato que llega de fuera.
// sub (subject) es el nombre estándar en JWT para "de quién es este token", y es texto.
export const tokenSchema = z.object({
  sub: z.coerce.number().int().positive(),
  esTecnico: z.boolean(),
});

export type LoginDto = z.infer<typeof loginSchema>;
