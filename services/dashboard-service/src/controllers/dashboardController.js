const { getPool, sql } = require('../config/db');

// ── Resumen general ──────────────────────────────────────
const getSummary = async (req, res) => {
  try {
    const pool = await getPool();

    const result = await pool.request().query(`
      SELECT
        (SELECT COUNT(*) FROM Users    WHERE IsActive = 1)              AS TotalUsers,
        (SELECT COUNT(*) FROM Campings WHERE IsActive = 1)              AS TotalCampings,
        (SELECT COUNT(*) FROM Bookings WHERE Status = 'confirmed')      AS ActiveBookings,
        (SELECT COUNT(*) FROM Bookings WHERE Status = 'pending')        AS PendingBookings,
        (SELECT ISNULL(SUM(Amount),0) FROM Payments WHERE Status = 'completed') AS TotalRevenue
    `);

    res.json({ summary: result.recordset[0] });

  } catch (err) {
    console.error('Error en getSummary:', err);
    res.status(500).json({ message: 'Error interno del servidor' });
  }
};

// ── Ocupación por camping ────────────────────────────────
const getOccupancy = async (req, res) => {
  try {
    const pool = await getPool();

    const result = await pool.request().query(`
      SELECT
        c.CampingId,
        c.Name AS CampingName,
        c.Capacity,
        COUNT(b.BookingId) AS TotalBookings,
        CAST(COUNT(b.BookingId) * 100.0 / NULLIF(c.Capacity, 0) AS DECIMAL(5,2)) AS OccupancyPct
      FROM Campings c
      LEFT JOIN Bookings b ON c.CampingId = b.CampingId
        AND b.Status IN ('confirmed', 'completed')
        AND b.CheckIn <= GETDATE()
        AND b.CheckOut >= GETDATE()
      WHERE c.IsActive = 1
      GROUP BY c.CampingId, c.Name, c.Capacity
      ORDER BY OccupancyPct DESC
    `);

    res.json({ occupancy: result.recordset });

  } catch (err) {
    console.error('Error en getOccupancy:', err);
    res.status(500).json({ message: 'Error interno del servidor' });
  }
};

// ── Ingresos por mes ─────────────────────────────────────
const getRevenue = async (req, res) => {
  try {
    const pool = await getPool();

    const result = await pool.request().query(`
      SELECT
        FORMAT(PaidAt, 'yyyy-MM') AS Month,
        SUM(Amount)               AS TotalRevenue,
        COUNT(*)                  AS TotalPayments
      FROM Payments
      WHERE Status = 'completed'
      GROUP BY FORMAT(PaidAt, 'yyyy-MM')
      ORDER BY Month DESC
    `);

    res.json({ revenue: result.recordset });

  } catch (err) {
    console.error('Error en getRevenue:', err);
    res.status(500).json({ message: 'Error interno del servidor' });
  }
};

// ── Campings más populares ───────────────────────────────
const getPopularCampings = async (req, res) => {
  try {
    const pool = await getPool();

    const result = await pool.request().query(`
      SELECT TOP 5
        c.CampingId,
        c.Name AS CampingName,
        s.StateName,
        COUNT(b.BookingId) AS TotalBookings,
        ISNULL(SUM(p.Amount), 0) AS TotalRevenue
      FROM Campings c
      JOIN States   s ON c.StateId   = s.StateId
      LEFT JOIN Bookings b ON c.CampingId = b.CampingId
        AND b.Status IN ('confirmed', 'completed')
      LEFT JOIN Payments p ON b.BookingId = p.BookingId
        AND p.Status = 'completed'
      WHERE c.IsActive = 1
      GROUP BY c.CampingId, c.Name, s.StateName
      ORDER BY TotalBookings DESC
    `);

    res.json({ popularCampings: result.recordset });

  } catch (err) {
    console.error('Error en getPopularCampings:', err);
    res.status(500).json({ message: 'Error interno del servidor' });
  }
};

// ── Reservas por tipo de vehículo ────────────────────────
const getBookingsByVehicle = async (req, res) => {
  try {
    const pool = await getPool();

    const result = await pool.request().query(`
      SELECT
        ISNULL(VehicleType, 'No especificado') AS VehicleType,
        COUNT(*) AS Total
      FROM Bookings
      WHERE Status NOT IN ('cancelled')
      GROUP BY VehicleType
      ORDER BY Total DESC
    `);

    res.json({ bookingsByVehicle: result.recordset });

  } catch (err) {
    console.error('Error en getBookingsByVehicle:', err);
    res.status(500).json({ message: 'Error interno del servidor' });
  }
};

module.exports = {
  getSummary,
  getOccupancy,
  getRevenue,
  getPopularCampings,
  getBookingsByVehicle
};