CREATE DATABASE CampingDB;
GO
USE CampingDB;
GO

-- USER SERVICE
CREATE TABLE Roles (
    RoleId      INT PRIMARY KEY IDENTITY(1,1),
    RoleName    VARCHAR(50) NOT NULL,  -- admin, operador, cliente
    CreatedAt   DATETIME DEFAULT GETDATE()
);

CREATE TABLE Users (
    UserId      INT PRIMARY KEY IDENTITY(1,1),
    RoleId      INT NOT NULL,
    FullName    VARCHAR(150) NOT NULL,
    Email       VARCHAR(150) NOT NULL UNIQUE,
    Phone       VARCHAR(20),
    Password    VARCHAR(255) NOT NULL,  -- hash bcrypt
    IsActive    BIT DEFAULT 1,
    CreatedAt   DATETIME DEFAULT GETDATE(),
    UpdatedAt   DATETIME DEFAULT GETDATE(),
    FOREIGN KEY (RoleId) REFERENCES Roles(RoleId)
);

-- CAMPING SERVICE
CREATE TABLE States (
    StateId         INT PRIMARY KEY IDENTITY(1,1),
    StateName       VARCHAR(100) NOT NULL,
    Description     TEXT,
    ImageUrl        VARCHAR(500),
    Climate         VARCHAR(100),
    IsActive        BIT DEFAULT 1
);

CREATE TABLE Campings (
    CampingId       INT PRIMARY KEY IDENTITY(1,1),
    StateId         INT NOT NULL,
    Name            VARCHAR(150) NOT NULL,
    Description     TEXT,
    PricePerNight   DECIMAL(10,2) NOT NULL,
    Capacity        INT NOT NULL,
    TerrainType     VARCHAR(100),   -- montaña, bosque, lago, etc.
    Rules           TEXT,
    OpenTime        TIME,
    CloseTime       TIME,
    Latitude        DECIMAL(10,7),
    Longitude       DECIMAL(10,7),
    IsActive        BIT DEFAULT 1,
    CreatedAt       DATETIME DEFAULT GETDATE(),
    FOREIGN KEY (StateId) REFERENCES States(StateId)
);

CREATE TABLE Amenities (
    AmenityId       INT PRIMARY KEY IDENTITY(1,1),
    Name            VARCHAR(100) NOT NULL,   -- WiFi, Baños, Fogata...
    Icon            VARCHAR(100)             -- nombre del icono
);

CREATE TABLE CampingAmenities (
    CampingId       INT NOT NULL,
    AmenityId       INT NOT NULL,
    PRIMARY KEY (CampingId, AmenityId),
    FOREIGN KEY (CampingId) REFERENCES Campings(CampingId),
    FOREIGN KEY (AmenityId) REFERENCES Amenities(AmenityId)
);

CREATE TABLE CampingImages (
    ImageId         INT PRIMARY KEY IDENTITY(1,1),
    CampingId       INT NOT NULL,
    ImageUrl        VARCHAR(500) NOT NULL,
    IsMain          BIT DEFAULT 0,
    FOREIGN KEY (CampingId) REFERENCES Campings(CampingId)
);

-- BOOKING SERVICE
CREATE TABLE Bookings (
    BookingId       INT PRIMARY KEY IDENTITY(1,1),
    UserId          INT NOT NULL,
    CampingId       INT NOT NULL,
    PackageType     VARCHAR(50) NOT NULL,   -- basico, familiar, premium
    VehicleType     VARCHAR(50),            -- tienda, van, camper, auto
    NumPeople       INT NOT NULL,
    CheckIn         DATE NOT NULL,
    CheckOut        DATE NOT NULL,
    TotalPrice      DECIMAL(10,2) NOT NULL,
    Status          VARCHAR(30) DEFAULT 'pending',
    -- pending | confirmed | cancelled | completed
    CreatedAt       DATETIME DEFAULT GETDATE(),
    FOREIGN KEY (UserId)    REFERENCES Users(UserId),
    FOREIGN KEY (CampingId) REFERENCES Campings(CampingId)
);

CREATE TABLE Availability (
    AvailabilityId  INT PRIMARY KEY IDENTITY(1,1),
    CampingId       INT NOT NULL,
    Date            DATE NOT NULL,
    TotalSpots      INT NOT NULL,
    ReservedSpots   INT DEFAULT 0,
    Status          VARCHAR(20) DEFAULT 'available',
    -- available | partial | full
    FOREIGN KEY (CampingId) REFERENCES Campings(CampingId)
);

-- PAYMENT SERVICE
CREATE TABLE Payments (
    PaymentId       INT PRIMARY KEY IDENTITY(1,1),
    BookingId       INT NOT NULL,
    Amount          DECIMAL(10,2) NOT NULL,
    Method          VARCHAR(50) NOT NULL,   -- stripe, paypal, mercadopago
    Status          VARCHAR(30) DEFAULT 'pending',
    -- pending | completed | failed | refunded
    PaidAt          DATETIME,
    CreatedAt       DATETIME DEFAULT GETDATE(),
    FOREIGN KEY (BookingId) REFERENCES Bookings(BookingId)
);

CREATE TABLE Transactions (
    TransactionId       INT PRIMARY KEY IDENTITY(1,1),
    PaymentId           INT NOT NULL,
    ExternalRef         VARCHAR(255),   -- ID de Stripe/PayPal
    ResponseCode        VARCHAR(50),
    ResponseMessage     TEXT,
    CreatedAt           DATETIME DEFAULT GETDATE(),
    FOREIGN KEY (PaymentId) REFERENCES Payments(PaymentId)
);

-- NOTIFICATION SERVICE
CREATE TABLE Notifications (
    NotificationId  INT PRIMARY KEY IDENTITY(1,1),
    UserId          INT NOT NULL,
    BookingId       INT,
    Type            VARCHAR(50),    -- confirmation, reminder, cancellation
    Channel         VARCHAR(30),    -- email, push
    Message         TEXT,
    SentAt          DATETIME,
    Status          VARCHAR(20) DEFAULT 'pending',
    FOREIGN KEY (UserId)    REFERENCES Users(UserId),
    FOREIGN KEY (BookingId) REFERENCES Bookings(BookingId)
);

CREATE TABLE QRCodes (
    QRId            INT PRIMARY KEY IDENTITY(1,1),
    BookingId       INT NOT NULL UNIQUE,
    QRToken         VARCHAR(500) NOT NULL UNIQUE,  -- token único
    QRImageUrl      VARCHAR(500),
    IsUsed          BIT DEFAULT 0,
    ExpiresAt       DATETIME NOT NULL,
    CreatedAt       DATETIME DEFAULT GETDATE(),
    FOREIGN KEY (BookingId) REFERENCES Bookings(BookingId)
);

-- GEOJSON SERVICE
CREATE TABLE GeoZones (
    GeoZoneId       INT PRIMARY KEY IDENTITY(1,1),
    CampingId       INT NOT NULL,
    ZoneName        VARCHAR(100),
    ZoneType        VARCHAR(50),    -- camping, sendero, estacionamiento
    GeoJSON         NVARCHAR(MAX) NOT NULL,  -- polígono GeoJSON completo
    ColorStatus     VARCHAR(20) DEFAULT 'green',
    -- green | yellow | red | blue
    UpdatedAt       DATETIME DEFAULT GETDATE(),
    FOREIGN KEY (CampingId) REFERENCES Campings(CampingId)
);

-- VISTAS PARA DASHBOARD SERVICE
-- Ocupación por camping
CREATE VIEW vw_OccupancyByCamping AS
SELECT
    c.CampingId,
    c.Name AS CampingName,
    SUM(a.TotalSpots) AS TotalSpots,
    SUM(a.ReservedSpots) AS ReservedSpots,
    CAST(
        SUM(a.ReservedSpots) * 100.0 / NULLIF(SUM(a.TotalSpots), 0)
    AS DECIMAL(5,2)) AS OccupancyPct
FROM Campings c
JOIN Availability a ON c.CampingId = a.CampingId
GROUP BY c.CampingId, c.Name;
GO

-- Ingresos por mes
CREATE VIEW vw_RevenueByMonth AS
SELECT
    FORMAT(p.PaidAt, 'yyyy-MM') AS Month,
    SUM(p.Amount) AS TotalRevenue,
    COUNT(*) AS TotalPayments
FROM Payments p
WHERE p.Status = 'completed'
GROUP BY FORMAT(p.PaidAt, 'yyyy-MM');
GO

-- Campings más reservados
CREATE VIEW vw_PopularCampings AS
SELECT TOP 10
    c.CampingId,
    c.Name,
    COUNT(b.BookingId) AS TotalBookings
FROM Campings c
JOIN Bookings b ON c.CampingId = b.CampingId
WHERE b.Status IN ('confirmed', 'completed')
GROUP BY c.CampingId, c.Name
ORDER BY TotalBookings DESC;
GO

INSERT INTO Roles (RoleName) VALUES ('admin'), ('operador'), ('cliente');

INSERT INTO Amenities (Name, Icon) VALUES
('WiFi',                'wifi'),
('Baños',               'bath'),
('Regaderas',           'shower'),
('Área de fogata',      'fire'),
('Electricidad',        'bolt'),
('Zona de parrillas',   'grill'),
('Estacionamiento',     'car'),
('Pet Friendly',        'paw'),
('Senderismo',          'hiking'),
('Seguridad',           'shield'),
('Tienda',              'store'),
('Renta de carpas',     'tent');

INSERT INTO States (StateName, Description, Climate) VALUES
('Hidalgo',   'Estado con bosques y barrancas espectaculares', 'Templado'),
('Morelos',   'Clima cálido y naturaleza exuberante',          'Cálido'),
('Querétaro', 'Sierras y cañones impresionantes',              'Semi-seco'),
('Oaxaca',    'Biodiversidad y cultura única',                 'Tropical'),
('Chiapas',   'Selvas y cascadas majestuosas',                 'Húmedo');
GO

