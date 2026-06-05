const { getPool, sql } = require('../config/db');

// ── GET todos los campings ───────────────────────────────
const getAllCampings = async (req, res) => {
  try {
    const pool = await getPool();
    const result = await pool.request().query(`
      SELECT 
        c.CampingId, c.Name, c.Description, c.PricePerNight,
        c.Capacity, c.TerrainType, c.Latitude, c.Longitude,
        CAST(c.OpenTime  AS VARCHAR(5)) AS OpenTime,
        CAST(c.CloseTime AS VARCHAR(5)) AS CloseTime,
        c.IsActive,
        s.StateName, s.StateId,
        (SELECT TOP 1 ImageUrl FROM CampingImages 
         WHERE CampingId = c.CampingId AND IsMain = 1) AS MainImage
      FROM Campings c
      JOIN States s ON c.StateId = s.StateId
      WHERE c.IsActive = 1
      ORDER BY c.Name
    `);

    res.json({ campings: result.recordset });
  } catch (err) {
    console.error('Error en getAllCampings:', err);
    res.status(500).json({ message: 'Error interno del servidor' });
  }
};

// ── GET camping por ID ───────────────────────────────────
const getCampingById = async (req, res) => {
  const { id } = req.params;
  try {
    const pool = await getPool();

    // Datos del camping
    const camping = await pool.request()
  .input('CampingId', sql.Int, id)
  .query(`
    SELECT 
      c.CampingId, c.StateId, c.Name, c.Description,
      c.PricePerNight, c.Capacity, c.TerrainType,
      c.Rules, c.IsActive, c.CreatedAt,
      c.Latitude, c.Longitude,
      CAST(c.OpenTime  AS VARCHAR(5)) AS OpenTime,
      CAST(c.CloseTime AS VARCHAR(5)) AS CloseTime,
      s.StateName
    FROM Campings c
    JOIN States s ON c.StateId = s.StateId
    WHERE c.CampingId = @CampingId AND c.IsActive = 1
  `);

    if (camping.recordset.length === 0) {
      return res.status(404).json({ message: 'Camping no encontrado' });
    }

    // Imágenes
    const images = await pool.request()
      .input('CampingId', sql.Int, id)
      .query(`
        SELECT ImageId, ImageUrl, IsMain
        FROM CampingImages
        WHERE CampingId = @CampingId
      `);

    // Amenidades
    const amenities = await pool.request()
      .input('CampingId', sql.Int, id)
      .query(`
        SELECT a.AmenityId, a.Name, a.Icon
        FROM Amenities a
        JOIN CampingAmenities ca ON a.AmenityId = ca.AmenityId
        WHERE ca.CampingId = @CampingId
      `);

    res.json({
      camping: camping.recordset[0],
      images:    images.recordset,
      amenities: amenities.recordset
    });

  } catch (err) {
    console.error('Error en getCampingById:', err);
    res.status(500).json({ message: 'Error interno del servidor' });
  }
};

// ── GET campings por estado ──────────────────────────────
const getCampingsByState = async (req, res) => {
  const { stateId } = req.params;
  try {
    const pool = await getPool();
    const result = await pool.request()
      .input('StateId', sql.Int, stateId)
      .query(`
        SELECT 
          c.CampingId, c.Name, c.Description, c.PricePerNight,
          c.Capacity, c.TerrainType, c.Latitude, c.Longitude,
          s.StateName,
          (SELECT TOP 1 ImageUrl FROM CampingImages 
           WHERE CampingId = c.CampingId AND IsMain = 1) AS MainImage
        FROM Campings c
        JOIN States s ON c.StateId = s.StateId
        WHERE c.StateId = @StateId AND c.IsActive = 1
        ORDER BY c.Name
      `);

    res.json({ campings: result.recordset });
  } catch (err) {
    console.error('Error en getCampingsByState:', err);
    res.status(500).json({ message: 'Error interno del servidor' });
  }
};

// ── GET todos los estados ────────────────────────────────
const getAllStates = async (req, res) => {
  try {
    const pool = await getPool();
    const result = await pool.request().query(`
      SELECT 
        s.StateId, s.StateName, s.Description, 
        s.ImageUrl, s.Climate,
        COUNT(c.CampingId) AS TotalCampings
      FROM States s
      LEFT JOIN Campings c ON s.StateId = c.StateId AND c.IsActive = 1
      WHERE s.IsActive = 1
      GROUP BY s.StateId, s.StateName, s.Description, s.ImageUrl, s.Climate
      ORDER BY s.StateName
    `);

    res.json({ states: result.recordset });
  } catch (err) {
    console.error('Error en getAllStates:', err);
    res.status(500).json({ message: 'Error interno del servidor' });
  }
};

// ── POST crear camping (solo admin/operador) ─────────────
const createCamping = async (req, res) => {
  const {
    stateId, name, description, pricePerNight,
    capacity, terrainType, rules,
    openTime, closeTime, latitude, longitude,
    amenities
  } = req.body;

  if (!stateId || !name || !pricePerNight || !capacity) {
    return res.status(400).json({ message: 'Faltan campos obligatorios' });
  }

  try {
    const pool = await getPool();

    // Insertar camping
    const result = await pool.request()
      .input('StateId',       sql.Int,          stateId)
      .input('Name',          sql.VarChar,       name)
      .input('Description',   sql.Text,          description || null)
      .input('PricePerNight', sql.Decimal(10,2), pricePerNight)
      .input('Capacity',      sql.Int,           capacity)
      .input('TerrainType',   sql.VarChar,       terrainType || null)
      .input('Rules',         sql.Text,          rules || null)
      .input('OpenTime',      sql.VarChar,       openTime || null)
      .input('CloseTime',     sql.VarChar,       closeTime || null)
      .input('Latitude',      sql.Decimal(10,7), latitude || null)
      .input('Longitude',     sql.Decimal(10,7), longitude || null)
      .query(`
        INSERT INTO Campings 
          (StateId, Name, Description, PricePerNight, Capacity,
           TerrainType, Rules, OpenTime, CloseTime, Latitude, Longitude)
        OUTPUT INSERTED.CampingId
        VALUES 
          (@StateId, @Name, @Description, @PricePerNight, @Capacity,
           @TerrainType, @Rules, @OpenTime, @CloseTime, @Latitude, @Longitude)
      `);

    const newCampingId = result.recordset[0].CampingId;

    // Insertar amenidades si vienen
    if (amenities && amenities.length > 0) {
      for (const amenityId of amenities) {
        await pool.request()
          .input('CampingId',  sql.Int, newCampingId)
          .input('AmenityId',  sql.Int, amenityId)
          .query(`
            INSERT INTO CampingAmenities (CampingId, AmenityId)
            VALUES (@CampingId, @AmenityId)
          `);
      }
    }

    res.status(201).json({
      message: 'Camping creado correctamente',
      campingId: newCampingId
    });

  } catch (err) {
    console.error('Error en createCamping:', err);
    res.status(500).json({ message: 'Error interno del servidor' });
  }
};

// ── PUT actualizar camping ───────────────────────────────
const updateCamping = async (req, res) => {
  const { id } = req.params;
  const {
    name, description, pricePerNight,
    capacity, terrainType, rules,
    openTime, closeTime, latitude, longitude
  } = req.body;

  try {
    const pool = await getPool();

    await pool.request()
      .input('CampingId',     sql.Int,          id)
      .input('Name',          sql.VarChar,       name)
      .input('Description',   sql.Text,          description || null)
      .input('PricePerNight', sql.Decimal(10,2), pricePerNight)
      .input('Capacity',      sql.Int,           capacity)
      .input('TerrainType',   sql.VarChar,       terrainType || null)
      .input('Rules',         sql.Text,          rules || null)
      .input('OpenTime',      sql.VarChar,       openTime || null)
      .input('CloseTime',     sql.VarChar,       closeTime || null)
      .input('Latitude',      sql.Decimal(10,7), latitude || null)
      .input('Longitude',     sql.Decimal(10,7), longitude || null)
      .query(`
        UPDATE Campings SET
          Name          = @Name,
          Description   = @Description,
          PricePerNight = @PricePerNight,
          Capacity      = @Capacity,
          TerrainType   = @TerrainType,
          Rules         = @Rules,
          OpenTime      = @OpenTime,
          CloseTime     = @CloseTime,
          Latitude      = @Latitude,
          Longitude     = @Longitude
        WHERE CampingId = @CampingId
      `);

    res.json({ message: 'Camping actualizado correctamente' });

  } catch (err) {
    console.error('Error en updateCamping:', err);
    res.status(500).json({ message: 'Error interno del servidor' });
  }
};

// ── DELETE (desactivar) camping ──────────────────────────
const deleteCamping = async (req, res) => {
  const { id } = req.params;
  try {
    const pool = await getPool();

    await pool.request()
      .input('CampingId', sql.Int, id)
      .query(`
        UPDATE Campings SET IsActive = 0
        WHERE CampingId = @CampingId
      `);

    res.json({ message: 'Camping desactivado correctamente' });

  } catch (err) {
    console.error('Error en deleteCamping:', err);
    res.status(500).json({ message: 'Error interno del servidor' });
  }
};

module.exports = {
  getAllCampings,
  getCampingById,
  getCampingsByState,
  getAllStates,
  createCamping,
  updateCamping,
  deleteCamping
};