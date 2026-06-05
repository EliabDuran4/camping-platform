const { getPool, sql } = require('../config/db');

// ── Verificar disponibilidad ─────────────────────────────
const checkAvailability = async (req, res) => {
  const { campingId } = req.params;
  const { checkIn, checkOut } = req.query;

  if (!checkIn || !checkOut) {
    return res.status(400).json({ message: 'Fechas requeridas' });
  }

  try {
    const pool = await getPool();

    // Obtener capacidad del camping
    const camping = await pool.request()
      .input('CampingId', sql.Int, campingId)
      .query(`
        SELECT CampingId, Name, Capacity 
        FROM Campings 
        WHERE CampingId = @CampingId AND IsActive = 1
      `);

    if (camping.recordset.length === 0) {
      return res.status(404).json({ message: 'Camping no encontrado' });
    }

    const capacity = camping.recordset[0].Capacity;

    // Reservas que se cruzan con las fechas solicitadas
    const bookings = await pool.request()
      .input('CampingId', sql.Int,  campingId)
      .input('CheckIn',   sql.Date, checkIn)
      .input('CheckOut',  sql.Date, checkOut)
      .query(`
        SELECT COUNT(*) AS ReservedSpots
        FROM Bookings
        WHERE CampingId = @CampingId
          AND Status NOT IN ('cancelled')
          AND CheckIn  < @CheckOut
          AND CheckOut > @CheckIn
      `);

    const reserved  = bookings.recordset[0].ReservedSpots;
    const available = capacity - reserved;
    const status    = available === 0 ? 'full'
                    : available < capacity * 0.3 ? 'partial'
                    : 'available';

    res.json({
      campingId:      parseInt(campingId),
      campingName:    camping.recordset[0].Name,
      checkIn,
      checkOut,
      capacity,
      reserved,
      available,
      status
    });

  } catch (err) {
    console.error('Error en checkAvailability:', err);
    res.status(500).json({ message: 'Error interno del servidor' });
  }
};

// ── Crear reserva ────────────────────────────────────────
const createBooking = async (req, res) => {
  const {
    campingId, packageType, vehicleType,
    numPeople, checkIn, checkOut
  } = req.body;

  if (!campingId || !packageType || !numPeople || !checkIn || !checkOut) {
    return res.status(400).json({ message: 'Faltan campos obligatorios' });
  }

  try {
    const pool = await getPool();

    // Verificar que el camping existe
    const camping = await pool.request()
      .input('CampingId', sql.Int, campingId)
      .query(`
        SELECT CampingId, Capacity, PricePerNight 
        FROM Campings 
        WHERE CampingId = @CampingId AND IsActive = 1
      `);

    if (camping.recordset.length === 0) {
      return res.status(404).json({ message: 'Camping no encontrado' });
    }

    const { Capacity, PricePerNight } = camping.recordset[0];

    // Verificar disponibilidad
    const bookings = await pool.request()
      .input('CampingId', sql.Int,  campingId)
      .input('CheckIn',   sql.Date, checkIn)
      .input('CheckOut',  sql.Date, checkOut)
      .query(`
        SELECT COUNT(*) AS ReservedSpots
        FROM Bookings
        WHERE CampingId = @CampingId
          AND Status NOT IN ('cancelled')
          AND CheckIn  < @CheckOut
          AND CheckOut > @CheckIn
      `);

    const reserved = bookings.recordset[0].ReservedSpots;
    if (reserved >= Capacity) {
      return res.status(409).json({ message: 'No hay disponibilidad en esas fechas' });
    }

    // Calcular precio total
    const nights = Math.ceil(
      (new Date(checkOut) - new Date(checkIn)) / (1000 * 60 * 60 * 24)
    );

    // Multiplicador por paquete
    const multiplier = packageType === 'premium'  ? 1.5
                     : packageType === 'familiar' ? 1.2
                     : 1.0;

    const totalPrice = (PricePerNight * nights * multiplier).toFixed(2);

    // Crear la reserva
    const result = await pool.request()
      .input('UserId',      sql.Int,          req.user.userId)
      .input('CampingId',   sql.Int,          campingId)
      .input('PackageType', sql.VarChar,       packageType)
      .input('VehicleType', sql.VarChar,       vehicleType || null)
      .input('NumPeople',   sql.Int,           numPeople)
      .input('CheckIn',     sql.Date,          checkIn)
      .input('CheckOut',    sql.Date,          checkOut)
      .input('TotalPrice',  sql.Decimal(10,2), totalPrice)
      .query(`
        INSERT INTO Bookings
          (UserId, CampingId, PackageType, VehicleType,
           NumPeople, CheckIn, CheckOut, TotalPrice, Status)
        OUTPUT INSERTED.BookingId
        VALUES
          (@UserId, @CampingId, @PackageType, @VehicleType,
           @NumPeople, @CheckIn, @CheckOut, @TotalPrice, 'pending')
      `);

    const bookingId = result.recordset[0].BookingId;

    res.status(201).json({
      message:    'Reserva creada correctamente',
      bookingId,
      totalPrice,
      nights,
      status:     'pending'
    });

  } catch (err) {
    console.error('Error en createBooking:', err);
    res.status(500).json({ message: 'Error interno del servidor' });
  }
};

// ── Obtener reserva por ID ───────────────────────────────
const getBookingById = async (req, res) => {
  const { id } = req.params;
  try {
    const pool = await getPool();

    const result = await pool.request()
      .input('BookingId', sql.Int, id)
      .query(`
        SELECT 
          b.BookingId, b.PackageType, b.VehicleType,
          b.NumPeople, b.CheckIn, b.CheckOut,
          b.TotalPrice, b.Status, b.CreatedAt,
          u.FullName, u.Email,
          c.Name AS CampingName,
          s.StateName
        FROM Bookings b
        JOIN Users    u ON b.UserId    = u.UserId
        JOIN Campings c ON b.CampingId = c.CampingId
        JOIN States   s ON c.StateId   = s.StateId
        WHERE b.BookingId = @BookingId
      `);

    if (result.recordset.length === 0) {
      return res.status(404).json({ message: 'Reserva no encontrada' });
    }

    // Solo el dueño o admin puede ver la reserva
    const booking = result.recordset[0];
    if (req.user.role !== 'admin' && booking.Email !== req.user.email) {
      return res.status(403).json({ message: 'Acceso denegado' });
    }

    res.json({ booking });

  } catch (err) {
    console.error('Error en getBookingById:', err);
    res.status(500).json({ message: 'Error interno del servidor' });
  }
};

// ── Mis reservas ─────────────────────────────────────────
const getMyBookings = async (req, res) => {
  try {
    const pool = await getPool();

    const result = await pool.request()
      .input('UserId', sql.Int, req.user.userId)
      .query(`
        SELECT 
          b.BookingId, b.PackageType, b.VehicleType,
          b.NumPeople, b.CheckIn, b.CheckOut,
          b.TotalPrice, b.Status, b.CreatedAt,
          c.Name AS CampingName,
          s.StateName
        FROM Bookings b
        JOIN Campings c ON b.CampingId = c.CampingId
        JOIN States   s ON c.StateId   = s.StateId
        WHERE b.UserId = @UserId
        ORDER BY b.CreatedAt DESC
      `);

    res.json({ bookings: result.recordset });

  } catch (err) {
    console.error('Error en getMyBookings:', err);
    res.status(500).json({ message: 'Error interno del servidor' });
  }
};

// ── Cancelar reserva ─────────────────────────────────────
const cancelBooking = async (req, res) => {
  const { id } = req.params;
  try {
    const pool = await getPool();

    // Verificar que existe y pertenece al usuario
    const booking = await pool.request()
      .input('BookingId', sql.Int, id)
      .query(`
        SELECT b.BookingId, b.Status, u.Email
        FROM Bookings b
        JOIN Users u ON b.UserId = u.UserId
        WHERE b.BookingId = @BookingId
      `);

    if (booking.recordset.length === 0) {
      return res.status(404).json({ message: 'Reserva no encontrada' });
    }

    const b = booking.recordset[0];

    if (req.user.role !== 'admin' && b.Email !== req.user.email) {
      return res.status(403).json({ message: 'Acceso denegado' });
    }

    if (b.Status === 'cancelled') {
      return res.status(400).json({ message: 'La reserva ya está cancelada' });
    }

    await pool.request()
      .input('BookingId', sql.Int, id)
      .query(`
        UPDATE Bookings SET Status = 'cancelled'
        WHERE BookingId = @BookingId
      `);

    res.json({ message: 'Reserva cancelada correctamente' });

  } catch (err) {
    console.error('Error en cancelBooking:', err);
    res.status(500).json({ message: 'Error interno del servidor' });
  }
};

module.exports = {
  checkAvailability,
  createBooking,
  getBookingById,
  getMyBookings,
  cancelBooking
};