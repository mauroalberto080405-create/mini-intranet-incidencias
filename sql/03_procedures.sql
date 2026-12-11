-- Procedimientos almacenados. CREATE OR ALTER permite ejecutar este archivo varias veces.

-- 1) Resumen: devuelve dos tablas (cantidad por estado y cantidad por prioridad).
-- Parte de la lista fija de valores + LEFT JOIN para que también salgan los que tienen 0.
CREATE OR ALTER PROCEDURE dbo.sp_ResumenIncidenciasPorEstado
AS
BEGIN
  SET NOCOUNT ON; -- no enviar el mensaje "N filas afectadas" por cada sentencia

  SELECT e.Estado, COUNT(i.Id) AS Cantidad
  FROM (VALUES ('abierta'), ('en_proceso'), ('resuelta'), ('cerrada')) AS e (Estado)
  LEFT JOIN dbo.Incidencias AS i ON i.Estado = e.Estado
  GROUP BY e.Estado;

  SELECT p.Prioridad, COUNT(i.Id) AS Cantidad
  FROM (VALUES ('baja'), ('media'), ('alta')) AS p (Prioridad)
  LEFT JOIN dbo.Incidencias AS i ON i.Prioridad = p.Prioridad
  GROUP BY p.Prioridad;
END;
GO

-- 2) Cambio de estado: valida, actualiza y comenta. O se hace todo, o no se hace nada.
-- Errores propios que la API traduce a HTTP:
--   50404 = la incidencia no existe   (404)
--   50409 = transición no permitida   (409)
CREATE OR ALTER PROCEDURE dbo.sp_CambiarEstadoIncidencia
  @Id          INT,
  @NuevoEstado NVARCHAR(15),
  @UsuarioId   INT
AS
BEGIN
  SET NOCOUNT ON;
  SET XACT_ABORT ON; -- ante un error, la transacción nunca queda a medias

  BEGIN TRY
    BEGIN TRANSACTION;

    DECLARE @EstadoActual NVARCHAR(15);

    -- UPDLOCK reserva la fila hasta el COMMIT: si dos personas cambian el estado
    -- a la vez, la segunda espera y valida contra el estado ya actualizado.
    SELECT @EstadoActual = Estado
    FROM dbo.Incidencias WITH (UPDLOCK)
    WHERE Id = @Id;

    IF @EstadoActual IS NULL
      THROW 50404, N'La incidencia no existe', 1;

    IF @EstadoActual = 'cerrada' AND @NuevoEstado = 'abierta'
      THROW 50409, N'No se puede pasar una incidencia de ''cerrada'' a ''abierta''', 1;

    UPDATE dbo.Incidencias
    SET Estado = @NuevoEstado, FechaActualizacion = SYSUTCDATETIME()
    WHERE Id = @Id;

    INSERT INTO dbo.Comentarios (IncidenciaId, AutorId, Texto)
    VALUES (@Id, @UsuarioId, CONCAT(N'Estado cambiado a ', @NuevoEstado));

    COMMIT TRANSACTION;
  END TRY
  BEGIN CATCH
    IF XACT_STATE() <> 0 ROLLBACK TRANSACTION;
    THROW; -- relanza el error original para que llegue a Node
  END CATCH;
END;
GO
