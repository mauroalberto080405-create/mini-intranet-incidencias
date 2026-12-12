// zod con los mensajes de error en español. El resto del proyecto importa `z` desde aquí.
import { z } from "zod";

z.config(z.locales.es());

export { z };
