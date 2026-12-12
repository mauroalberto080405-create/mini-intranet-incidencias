-- Datos de ejemplo ficticios: 5 usuarios (2 técnicos), 15 incidencias y 3 comentarios.
-- Totales: abierta 6, en_proceso 4, resuelta 3, cerrada 2 | alta 5, media 6, baja 4.
-- El prefijo N'' es necesario para guardar bien tildes y eñes (Unicode).
-- Todos usan la contraseña de demostración Demo_1234. Solo para desarrollo.
DECLARE @Hash CHAR(60) = '$2b$10$kdWyke0IWhF5IFYhXO5Xm.vWni6ZLAeT6jwMicAY1LAscd3WCVU22';
INSERT INTO dbo.Usuarios (Nombre, Correo, Area, EsTecnico, PasswordHash) VALUES
  (N'Ana Torres',  N'ana.torres@empresa.test',  N'TI',           1, @Hash),
  (N'Luis Ramos',  N'luis.ramos@empresa.test',  N'TI',           1, @Hash),
  (N'Carla Díaz',  N'carla.diaz@empresa.test',  N'Ventas',       0, @Hash),
  (N'Jorge Salas', N'jorge.salas@empresa.test', N'Logística',    0, @Hash),
  (N'Rosa Medina', N'rosa.medina@empresa.test', N'Contabilidad', 0, @Hash);
GO

INSERT INTO dbo.Incidencias
  (Titulo, Descripcion, Prioridad, Estado, ReportadoPorId, AsignadoAId, FechaCreacion, FechaActualizacion)
VALUES
  (N'No funciona la impresora del 2.º piso', N'Marca error de papel atascado aunque no hay papel.', 'media', 'abierta', 3, NULL, '2026-12-01T09:15:00', NULL),
  (N'Sin acceso al sistema de ventas', N'Al iniciar sesión aparece "usuario bloqueado".', 'alta', 'en_proceso', 3, 1, '2026-12-02T10:00:00', '2026-12-02T11:30:00'),
  (N'Internet lento en almacén', N'Las guías tardan mucho en cargar.', 'media', 'abierta', 4, 2, '2026-12-03T08:40:00', NULL),
  (N'Instalar Excel en laptop nueva', N'Laptop de contabilidad sin Office.', 'baja', 'resuelta', 5, 2, '2026-12-04T14:20:00', '2026-12-05T09:00:00'),
  (N'Monitor parpadea', N'El monitor del puesto 12 parpadea cada pocos minutos.', 'baja', 'cerrada', 4, 1, '2026-12-05T16:00:00', '2026-12-06T10:00:00'),
  (N'Correo no sincroniza en el celular', N'Desde ayer no llegan correos al celular corporativo.', 'alta', 'abierta', 5, NULL, '2026-12-06T07:50:00', NULL),
  (N'Lector de código de barras no lee', N'El lector del muelle 3 enciende pero no lee las etiquetas.', 'alta', 'en_proceso', 4, 2, '2026-12-06T09:10:00', '2026-12-06T09:45:00'),
  (N'Carpeta compartida sin permisos', N'No puedo abrir la carpeta de reportes de ventas.', 'media', 'abierta', 3, 1, '2026-12-06T11:25:00', NULL),
  (N'Teléfono IP sin tono', N'El anexo 204 no tiene tono desde la mañana.', 'media', 'en_proceso', 5, 1, '2026-12-07T08:30:00', '2026-12-07T09:00:00'),
  (N'Cambio de tóner', N'La impresora de contabilidad imprime muy claro.', 'baja', 'resuelta', 5, 2, '2026-12-07T10:15:00', '2026-12-07T15:00:00'),
  (N'Error al exportar facturas', N'El sistema se cierra al exportar a PDF.', 'alta', 'abierta', 5, 1, '2026-12-08T09:05:00', NULL),
  (N'Laptop se apaga sola', N'Se apaga a los diez minutos aunque esté conectada.', 'alta', 'resuelta', 3, 2, '2026-12-08T12:40:00', '2026-12-09T10:00:00'),
  (N'Solicitud de segundo monitor', N'Para revisar guías y stock al mismo tiempo.', 'baja', 'abierta', 4, NULL, '2026-12-09T08:20:00', NULL),
  (N'Wifi no conecta en sala de reuniones', N'La red aparece pero rechaza la contraseña.', 'media', 'en_proceso', 3, 2, '2026-12-09T15:30:00', '2026-12-09T16:00:00'),
  (N'Antivirus vencido', N'Aparece un aviso de licencia vencida al iniciar.', 'media', 'cerrada', 4, 1, '2026-12-10T08:00:00', '2026-12-10T12:00:00');
GO

INSERT INTO dbo.Comentarios (IncidenciaId, AutorId, Texto, Fecha) VALUES
  (2, 1, N'Estado cambiado a en_proceso', '2026-12-02T11:30:00'),
  (2, 1, N'Desbloqueando usuario en el directorio activo.', '2026-12-02T11:35:00'),
  (4, 2, N'Office instalado y activado.', '2026-12-05T09:00:00');
GO
