const { getPool, sql } = require('../config/db');
const Stripe = require('stripe');
const { MercadoPagoConfig, Preference, Payment } = require('mercadopago');

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY);

const mpClient = new MercadoPagoConfig({
  accessToken: process.env.MP_ACCESS_TOKEN
});

// ── Obtener claves públicas ──────────────────────────────
const getPublicKeys = (req, res) => {
  res.json({
    stripePublicKey: process.env.STRIPE_PUBLIC_KEY,
    mpPublicKey:     process.env.MP_PUBLIC_KEY
  });
};

// ── Crear PaymentIntent de Stripe ────────────────────────
const createStripeIntent = async (req, res) => {
  const { bookingId } = req.body;

  try {
    const pool = await getPool();

    const booking = await pool.request()
      .input('BookingId', sql.Int, bookingId)
      .query(`
        SELECT b.BookingId, b.TotalPrice, b.Status, u.Email, u.FullName
        FROM Bookings b
        JOIN Users u ON b.UserId = u.UserId
        WHERE b.BookingId = @BookingId
      `);

    if (booking.recordset.length === 0) {
      return res.status(404).json({ message: 'Reserva no encontrada' });
    }

    const b = booking.recordset[0];

    if (b.Status === 'cancelled') {
      return res.status(400).json({ message: 'Reserva cancelada' });
    }

    // Verificar pago duplicado
    const existing = await pool.request()
      .input('BookingId', sql.Int, bookingId)
      .query(`SELECT PaymentId FROM Payments WHERE BookingId = @BookingId AND Status = 'completed'`);

    if (existing.recordset.length > 0) {
      return res.status(409).json({ message: 'Esta reserva ya fue pagada' });
    }

    // Crear PaymentIntent en Stripe (monto en centavos)
    const intent = await stripe.paymentIntents.create({
      amount:   Math.round(b.TotalPrice * 100),
      currency: 'mxn',
      metadata: {
        bookingId: bookingId.toString(),
        email:     b.Email
      }
    });

    // Registrar pago pendiente en BD
    const result = await pool.request()
      .input('BookingId',   sql.Int,          bookingId)
      .input('Amount',      sql.Decimal(10,2), b.TotalPrice)
      .input('Method',      sql.VarChar,       'stripe')
      .input('ExternalRef', sql.VarChar,       intent.id)
      .query(`
        INSERT INTO Payments (BookingId, Amount, Method, Status)
        OUTPUT INSERTED.PaymentId
        VALUES (@BookingId, @Amount, @Method, 'pending')
      `);

    const paymentId = result.recordset[0].PaymentId;

    await pool.request()
      .input('PaymentId',    sql.Int,     paymentId)
      .input('ExternalRef',  sql.VarChar, intent.id)
      .input('ResponseCode', sql.VarChar, 'PENDING')
      .input('ResponseMsg',  sql.VarChar, 'PaymentIntent creado en Stripe')
      .query(`
        INSERT INTO Transactions (PaymentId, ExternalRef, ResponseCode, ResponseMessage)
        VALUES (@PaymentId, @ExternalRef, @ResponseCode, @ResponseMsg)
      `);

    res.json({
      clientSecret: intent.client_secret,
      paymentId,
      amount:       b.TotalPrice
    });

  } catch (err) {
    console.error('Error en createStripeIntent:', err);
    res.status(500).json({ message: 'Error interno del servidor' });
  }
};

// ── Confirmar pago de Stripe ─────────────────────────────
const confirmStripePayment = async (req, res) => {
  const { paymentIntentId, paymentId } = req.body;

  try {
    const pool = await getPool();

    // Verificar estado en Stripe
    const intent = await stripe.paymentIntents.retrieve(paymentIntentId);

    if (intent.status !== 'succeeded') {
      return res.status(400).json({ message: 'El pago no fue completado en Stripe' });
    }

    // Actualizar pago en BD
    await pool.request()
      .input('PaymentId', sql.Int, paymentId)
      .query(`UPDATE Payments SET Status = 'completed', PaidAt = GETDATE() WHERE PaymentId = @PaymentId`);

    // Obtener bookingId
    const payment = await pool.request()
      .input('PaymentId', sql.Int, paymentId)
      .query(`SELECT BookingId, Amount FROM Payments WHERE PaymentId = @PaymentId`);

    const { BookingId, Amount } = payment.recordset[0];

    // Confirmar reserva
    await pool.request()
      .input('BookingId', sql.Int, BookingId)
      .query(`UPDATE Bookings SET Status = 'confirmed' WHERE BookingId = @BookingId`);

    // Registrar transacción
    await pool.request()
      .input('PaymentId',    sql.Int,     paymentId)
      .input('ExternalRef',  sql.VarChar, paymentIntentId)
      .input('ResponseCode', sql.VarChar, 'SUCCESS')
      .input('ResponseMsg',  sql.VarChar, 'Pago confirmado por Stripe')
      .query(`
        INSERT INTO Transactions (PaymentId, ExternalRef, ResponseCode, ResponseMessage)
        VALUES (@PaymentId, @ExternalRef, @ResponseCode, @ResponseMsg)
      `);

    res.json({
      message:   'Pago confirmado exitosamente',
      paymentId,
      bookingId: BookingId,
      amount:    Amount,
      method:    'stripe',
      status:    'completed'
    });

  } catch (err) {
    console.error('Error en confirmStripePayment:', err);
    res.status(500).json({ message: 'Error interno del servidor' });
  }
};

// ── Crear preferencia de MercadoPago ────────────────────
const createMPPreference = async (req, res) => {
  const { bookingId } = req.body;

  try {
    const pool = await getPool();

    const booking = await pool.request()
      .input('BookingId', sql.Int, bookingId)
      .query(`
        SELECT b.BookingId, b.TotalPrice, b.Status,
               u.Email, u.FullName, c.Name AS CampingName
        FROM Bookings b
        JOIN Users    u ON b.UserId    = u.UserId
        JOIN Campings c ON b.CampingId = c.CampingId
        WHERE b.BookingId = @BookingId
      `);

    if (booking.recordset.length === 0) {
      return res.status(404).json({ message: 'Reserva no encontrada' });
    }

    const b = booking.recordset[0];

    // Verificar pago duplicado
    const existing = await pool.request()
      .input('BookingId', sql.Int, bookingId)
      .query(`SELECT PaymentId FROM Payments WHERE BookingId = @BookingId AND Status = 'completed'`);

    if (existing.recordset.length > 0) {
      return res.status(409).json({ message: 'Esta reserva ya fue pagada' });
    }

    // Crear preferencia en MercadoPago
    const preference = new Preference(mpClient);
    const mpResponse = await preference.create({
      body: {
        items: [{
          title:      `Reserva Camping: ${b.CampingName}`,
          quantity:   1,
          unit_price: parseFloat(b.TotalPrice),
          currency_id: 'MXN'
        }],
        payer: {
          email: b.Email
        },
        external_reference: bookingId.toString(),
        back_urls: {
          success: `http://localhost:5500/confirmacion.html?bookingId=${bookingId}`,
          failure: `http://localhost:5500/reservacion.html?campingId=1`,
          pending: `http://localhost:5500/confirmacion.html?bookingId=${bookingId}`
        },
        auto_approve: false
      }
    });

    // Registrar pago pendiente
    const result = await pool.request()
      .input('BookingId',   sql.Int,          bookingId)
      .input('Amount',      sql.Decimal(10,2), b.TotalPrice)
      .input('Method',      sql.VarChar,       'mercadopago')
      .input('ExternalRef', sql.VarChar,       mpResponse.id)
      .query(`
        INSERT INTO Payments (BookingId, Amount, Method, Status)
        OUTPUT INSERTED.PaymentId
        VALUES (@BookingId, @Amount, @Method, 'pending')
      `);

    const paymentId = result.recordset[0].PaymentId;

    await pool.request()
      .input('PaymentId',    sql.Int,     paymentId)
      .input('ExternalRef',  sql.VarChar, mpResponse.id)
      .input('ResponseCode', sql.VarChar, 'PENDING')
      .input('ResponseMsg',  sql.VarChar, 'Preferencia creada en MercadoPago')
      .query(`
        INSERT INTO Transactions (PaymentId, ExternalRef, ResponseCode, ResponseMessage)
        VALUES (@PaymentId, @ExternalRef, @ResponseCode, @ResponseMsg)
      `);

    res.json({
      preferenceId: mpResponse.id,
      initPoint:    mpResponse.sandbox_init_point,
      paymentId,
      amount:       b.TotalPrice
    });

  } catch (err) {
    console.error('Error en createMPPreference:', err);
    res.status(500).json({ message: 'Error interno del servidor' });
  }
};

// ── Confirmar pago MercadoPago ───────────────────────────
const confirmMPPayment = async (req, res) => {
  const { paymentId, mpPaymentId } = req.body;

  try {
    const pool = await getPool();

    // Verificar pago en MercadoPago
    const mpPayment = new Payment(mpClient);
    const mpResponse = await mpPayment.get({ id: mpPaymentId });

    if (mpResponse.status !== 'approved') {
      return res.status(400).json({
        message: `Pago no aprobado. Estado: ${mpResponse.status}`
      });
    }

    // Actualizar pago en BD
    await pool.request()
      .input('PaymentId', sql.Int, paymentId)
      .query(`UPDATE Payments SET Status = 'completed', PaidAt = GETDATE() WHERE PaymentId = @PaymentId`);

    const payment = await pool.request()
      .input('PaymentId', sql.Int, paymentId)
      .query(`SELECT BookingId, Amount FROM Payments WHERE PaymentId = @PaymentId`);

    const { BookingId, Amount } = payment.recordset[0];

    await pool.request()
      .input('BookingId', sql.Int, BookingId)
      .query(`UPDATE Bookings SET Status = 'confirmed' WHERE BookingId = @BookingId`);

    await pool.request()
      .input('PaymentId',    sql.Int,     paymentId)
      .input('ExternalRef',  sql.VarChar, mpPaymentId.toString())
      .input('ResponseCode', sql.VarChar, 'SUCCESS')
      .input('ResponseMsg',  sql.VarChar, 'Pago aprobado por MercadoPago')
      .query(`
        INSERT INTO Transactions (PaymentId, ExternalRef, ResponseCode, ResponseMessage)
        VALUES (@PaymentId, @ExternalRef, @ResponseCode, @ResponseMsg)
      `);

    res.json({
      message:   'Pago confirmado exitosamente',
      paymentId,
      bookingId: BookingId,
      amount:    Amount,
      method:    'mercadopago',
      status:    'completed'
    });

  } catch (err) {
    console.error('Error en confirmMPPayment:', err);
    res.status(500).json({ message: 'Error interno del servidor' });
  }
};

module.exports = {
  getPublicKeys,
  createStripeIntent,
  confirmStripePayment,
  createMPPreference,
  confirmMPPayment
};