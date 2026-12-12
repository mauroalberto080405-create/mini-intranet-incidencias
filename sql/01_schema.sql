-- Tablas. OJO: borra y recrea todo (es para desarrollo y pruebas).
-- Se borran en orden inverso a las claves foráneas.
DROP TABLE IF EXISTS dbo.Comentarios;
DROP TABLE IF EXISTS dbo.Incidencias;
DROP TABLE IF EXISTS dbo.Usuarios;
GO

CREATE TABLE dbo.Usuarios (
  Id        INT IDENTITY(1,1) CONSTRAINT PK_Usuarios PRIMARY KEY,
  Nombre    NVARCHAR(100) NOT NULL,
  Correo    NVARCHAR(150) NOT NULL CONSTRAINT UQ_Usuarios_Correo UNIQUE,
  Area      NVARCHAR(50)  NOT NULL,
  EsTecnico BIT           NOT NULL CONSTRAINT DF_Usuarios_EsTecnico DEFAULT 0,
  PasswordHash CHAR(60)   NOT NULL -- hash de bcrypt: nunca se guarda la contraseña
);

-- Las fechas se guardan en UTC para que no dependan de la zona horaria del servidor.
CREATE TABLE dbo.Incidencias (
  Id                 INT IDENTITY(1,1) CONSTRAINT PK_Incidencias PRIMARY KEY,
  Titulo             NVARCHAR(150) NOT NULL,
  Descripcion        NVARCHAR(MAX) NOT NULL,
  Prioridad          NVARCHAR(10)  NOT NULL
    CONSTRAINT CK_Incidencias_Prioridad CHECK (Prioridad IN ('baja', 'media', 'alta')),
  Estado             NVARCHAR(15)  NOT NULL
    CONSTRAINT DF_Incidencias_Estado DEFAULT 'abierta'
    CONSTRAINT CK_Incidencias_Estado CHECK (Estado IN ('abierta', 'en_proceso', 'resuelta', 'cerrada')),
  ReportadoPorId     INT NOT NULL
    CONSTRAINT FK_Incidencias_ReportadoPor REFERENCES dbo.Usuarios (Id),
  AsignadoAId        INT NULL
    CONSTRAINT FK_Incidencias_AsignadoA REFERENCES dbo.Usuarios (Id),
  FechaCreacion      DATETIME2 NOT NULL
    CONSTRAINT DF_Incidencias_FechaCreacion DEFAULT SYSUTCDATETIME(),
  FechaActualizacion DATETIME2 NULL
);

CREATE TABLE dbo.Comentarios (
  Id           INT IDENTITY(1,1) CONSTRAINT PK_Comentarios PRIMARY KEY,
  IncidenciaId INT NOT NULL
    CONSTRAINT FK_Comentarios_Incidencia REFERENCES dbo.Incidencias (Id) ON DELETE CASCADE,
  AutorId      INT NOT NULL
    CONSTRAINT FK_Comentarios_Autor REFERENCES dbo.Usuarios (Id),
  Texto        NVARCHAR(1000) NOT NULL,
  Fecha        DATETIME2 NOT NULL
    CONSTRAINT DF_Comentarios_Fecha DEFAULT SYSUTCDATETIME()
);
GO

-- Índices en las columnas por las que filtra GET /api/incidencias: con muchas filas,
-- SQL Server puede ir directo a las que coinciden en vez de recorrer la tabla entera.
CREATE INDEX IX_Incidencias_Estado ON dbo.Incidencias (Estado);
CREATE INDEX IX_Incidencias_AsignadoAId ON dbo.Incidencias (AsignadoAId);
-- Los empleados solo ven las suyas, así que su lista siempre filtra por esta columna.
CREATE INDEX IX_Incidencias_ReportadoPorId ON dbo.Incidencias (ReportadoPorId);
-- SQL Server no indexa las claves foráneas por su cuenta. Este sirve para el detalle y el borrado en cascada.
CREATE INDEX IX_Comentarios_IncidenciaId ON dbo.Comentarios (IncidenciaId);
GO
