const bcrypt = require('bcryptjs');
const jwt    = require('jsonwebtoken');
const { getPool, sql } = require('../config/db');

// ── REGISTER ────────────────────────────────────────────
const register = async (req, res) => {
  const { fullName, email, phone, password } = req.body;

  if (!fullName || !email || !password) {
    return res.status(400).json({ message: 'Faltan campos obligatorios' });
  }

  try {
    const pool = await getPool();

    // Verificar si el email ya existe
    const existing = await pool.request()
      .input('Email', sql.VarChar, email)
      .query('SELECT UserId FROM Users WHERE Email = @Email');

    if (existing.recordset.length > 0) {
      return res.status(409).json({ message: 'El correo ya está registrado' });
    }

    // Hash de la contraseña
    const hashedPassword = await bcrypt.hash(password, 10);

    // RoleId 3 = cliente por defecto
    await pool.request()
      .input('RoleId',    sql.Int,     3)
      .input('FullName',  sql.VarChar, fullName)
      .input('Email',     sql.VarChar, email)
      .input('Phone',     sql.VarChar, phone || null)
      .input('Password',  sql.VarChar, hashedPassword)
      .query(`
        INSERT INTO Users (RoleId, FullName, Email, Phone, Password)
        VALUES (@RoleId, @FullName, @Email, @Phone, @Password)
      `);

    res.status(201).json({ message: 'Usuario registrado correctamente' });

  } catch (err) {
    console.error('Error en register:', err);
    res.status(500).json({ message: 'Error interno del servidor' });
  }
};

// ── LOGIN ───────────────────────────────────────────────
const login = async (req, res) => {
  const { email, password } = req.body;

  if (!email || !password) {
    return res.status(400).json({ message: 'Correo y contraseña requeridos' });
  }

  try {
    const pool = await getPool();

    const result = await pool.request()
      .input('Email', sql.VarChar, email)
      .query(`
        SELECT u.UserId, u.FullName, u.Email, u.Password, u.IsActive,
               r.RoleName
        FROM Users u
        JOIN Roles r ON u.RoleId = r.RoleId
        WHERE u.Email = @Email
      `);

    const user = result.recordset[0];

    if (!user) {
      return res.status(401).json({ message: 'Credenciales inválidas' });
    }

    if (!user.IsActive) {
      return res.status(403).json({ message: 'Usuario inactivo' });
    }

    const validPassword = await bcrypt.compare(password, user.Password);
    if (!validPassword) {
      return res.status(401).json({ message: 'Credenciales inválidas' });
    }

    // Generar JWT
    const token = jwt.sign(
      {
        userId:   user.UserId,
        email:    user.Email,
        role:     user.RoleName
      },
      process.env.JWT_SECRET,
      { expiresIn: process.env.JWT_EXPIRES_IN }
    );

    res.json({
      message: 'Login exitoso',
      token,
      user: {
        userId:   user.UserId,
        fullName: user.FullName,
        email:    user.Email,
        role:     user.RoleName
      }
    });

  } catch (err) {
    console.error('Error en login:', err);
    res.status(500).json({ message: 'Error interno del servidor' });
  }
};

// ── GET PERFIL ──────────────────────────────────────────
const getProfile = async (req, res) => {
  try {
    const pool = await getPool();

    const result = await pool.request()
      .input('UserId', sql.Int, req.user.userId)
      .query(`
        SELECT u.UserId, u.FullName, u.Email, u.Phone,
               u.CreatedAt, r.RoleName
        FROM Users u
        JOIN Roles r ON u.RoleId = r.RoleId
        WHERE u.UserId = @UserId
      `);

    const user = result.recordset[0];
    if (!user) return res.status(404).json({ message: 'Usuario no encontrado' });

    res.json({ user });

  } catch (err) {
    console.error('Error en getProfile:', err);
    res.status(500).json({ message: 'Error interno del servidor' });
  }
};

// ── UPDATE PERFIL ───────────────────────────────────────
const updateProfile = async (req, res) => {
  const { fullName, phone } = req.body;

  try {
    const pool = await getPool();

    await pool.request()
      .input('UserId',   sql.Int,     req.user.userId)
      .input('FullName', sql.VarChar, fullName)
      .input('Phone',    sql.VarChar, phone || null)
      .query(`
        UPDATE Users
        SET FullName  = @FullName,
            Phone     = @Phone,
            UpdatedAt = GETDATE()
        WHERE UserId = @UserId
      `);

    res.json({ message: 'Perfil actualizado correctamente' });

  } catch (err) {
    console.error('Error en updateProfile:', err);
    res.status(500).json({ message: 'Error interno del servidor' });
  }
};

module.exports = { register, login, getProfile, updateProfile };