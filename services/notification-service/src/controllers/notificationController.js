const { getPool, sql } = require('../config/db');
const QRCode = require('qrcode');
const { v4: uuidv4 } = require('uuid');

const generateQR = async (req, res) => {
  const bookingId = parseInt(req.params.bookingId); // ← corregido

  try {
    const pool = await getPool();

    const booking = await pool.request()
      .input('BookingId', sql.Int, bookingId)
      .query(`
        SELECT b.BookingId, b.Status, b.CheckIn, b.CheckOut,
               u.FullName, u.Email,
               c.Name AS CampingName
        FROM Bookings b
        JOIN Users    u ON b.UserId    = u.UserId
        JOIN Campings c ON b.CampingId = c.CampingId
        WHERE b.BookingId = @BookingId
      `);

    if (booking.recordset.length === 0) {
      return res.status(404).json({ message: 'Reserva no encontrada' });
    }

    const b = booking.recordset[0];

    if (b.Status !== 'confirmed') {
      return res.status(400).json({
        message: 'Solo se puede generar QR para reservas confirmadas'
      });
    }

    const existingQR = await pool.request()
      .input('BookingId', sql.Int, bookingId)
      .query(`SELECT QRId, QRToken, QRImageUrl FROM QRCodes WHERE BookingId = @BookingId`);

    if (existingQR.recordset.length > 0) {
      const qr = existingQR.recordset[0];
      return res.json({
        message:   'QR ya existente',
        bookingId,
        qrToken:   qr.QRToken,
        qrImage:   qr.QRImageUrl,
        expiresAt: null
      });
    }

    const qrToken = uuidv4();

    const qrData = JSON.stringify({
      bookingId,
      token:       qrToken,
      campingName: b.CampingName,
      guestName:   b.FullName,
      checkIn:     b.CheckIn,
      checkOut:    b.CheckOut
    });

    const qrImageBase64 = await QRCode.toDataURL(qrData);
    const expiresAt     = new Date(b.CheckOut);

    await pool.request()
      .input('BookingId',  sql.Int,          bookingId)
      .input('QRToken',    sql.VarChar,       qrToken)
      .input('QRImageUrl', sql.NVarChar,      qrImageBase64)
      .input('ExpiresAt',  sql.DateTime,      expiresAt)
      .query(`
        INSERT INTO QRCodes (BookingId, QRToken, QRImageUrl, ExpiresAt)
        VALUES (@BookingId, @QRToken, @QRImageUrl, @ExpiresAt)
      `);

    await pool.request()
      .input('UserId',    sql.Int,     req.user.userId)
      .input('BookingId', sql.Int,     bookingId)
      .input('Type',      sql.VarChar, 'confirmation')
      .input('Channel',   sql.VarChar, 'email')
      .input('Message',   sql.VarChar, `QR generado para reserva #${bookingId}`)
      .query(`
        INSERT INTO Notifications (UserId, BookingId, Type, Channel, Message, SentAt, Status)
        VALUES (@UserId, @BookingId, @Type, @Channel, @Message, GETDATE(), 'sent')
      `);

    res.status(201).json({
      message:  'QR generado correctamente',
      bookingId,
      qrToken,
      qrImage:  qrImageBase64,
      expiresAt
    });

  } catch (err) {
    console.error('Error en generateQR:', err);
    res.status(500).json({ message: 'Error interno del servidor' });
  }
};

const validateQR = async (req, res) => {
  const { token } = req.body;

  if (!token) {
    return res.status(400).json({ message: 'Token QR requerido' });
  }

  try {
    const pool = await getPool();

    const result = await pool.request()
      .input('QRToken', sql.VarChar, token)
      .query(`
        SELECT q.QRId, q.BookingId, q.IsUsed, q.ExpiresAt,
               b.CheckIn, b.CheckOut, b.Status,
               u.FullName, u.Email,
               c.Name AS CampingName
        FROM QRCodes q
        JOIN Bookings b ON q.BookingId = b.BookingId
        JOIN Users    u ON b.UserId    = u.UserId
        JOIN Campings c ON b.CampingId = c.CampingId
        WHERE q.QRToken = @QRToken
      `);

    if (result.recordset.length === 0) {
      return res.status(404).json({ valid: false, message: 'QR no válido' });
    }

    const qr = result.recordset[0];

    if (qr.IsUsed) {
      return res.status(400).json({ valid: false, message: 'QR ya fue utilizado' });
    }

    if (new Date() > new Date(qr.ExpiresAt)) {
      return res.status(400).json({ valid: false, message: 'QR expirado' });
    }

    if (qr.Status !== 'confirmed') {
      return res.status(400).json({ valid: false, message: 'Reserva no confirmada' });
    }

    await pool.request()
      .input('QRId', sql.Int, qr.QRId)
      .query(`UPDATE QRCodes SET IsUsed = 1 WHERE QRId = @QRId`);

    res.json({
      valid:    true,
      message:  'Acceso permitido',
      guest:    qr.FullName,
      camping:  qr.CampingName,
      checkIn:  qr.CheckIn,
      checkOut: qr.CheckOut
    });

  } catch (err) {
    console.error('Error en validateQR:', err);
    res.status(500).json({ message: 'Error interno del servidor' });
  }
};

const getQRByBooking = async (req, res) => {
  const bookingId = parseInt(req.params.bookingId);

  try {
    const pool = await getPool();

    const result = await pool.request()
      .input('BookingId', sql.Int, bookingId)
      .query(`
        SELECT QRId, QRToken, QRImageUrl, IsUsed, ExpiresAt, CreatedAt
        FROM QRCodes
        WHERE BookingId = @BookingId
      `);

    if (result.recordset.length === 0) {
      return res.status(404).json({ message: 'QR no encontrado para esta reserva' });
    }

    res.json({ qr: result.recordset[0] });

  } catch (err) {
    console.error('Error en getQRByBooking:', err);
    res.status(500).json({ message: 'Error interno del servidor' });
  }
};

module.exports = { generateQR, validateQR, getQRByBooking };