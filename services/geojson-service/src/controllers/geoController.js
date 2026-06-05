const { getPool, sql } = require('../config/db');

// ── Obtener zonas GeoJSON de un camping ──────────────────
const getGeoZonesByCamping = async (req, res) => {
  const { campingId } = req.params;

  try {
    const pool = await getPool();

    const result = await pool.request()
      .input('CampingId', sql.Int, campingId)
      .query(`
        SELECT GeoZoneId, ZoneName, ZoneType,
               GeoJSON, ColorStatus, UpdatedAt
        FROM GeoZones
        WHERE CampingId = @CampingId
      `);

    // Construir FeatureCollection GeoJSON estándar
    const features = result.recordset.map(zone => ({
      type:       'Feature',
      properties: {
        geoZoneId:   zone.GeoZoneId,
        zoneName:    zone.ZoneName,
        zoneType:    zone.ZoneType,
        colorStatus: zone.ColorStatus,
        updatedAt:   zone.UpdatedAt
      },
      geometry: JSON.parse(zone.GeoJSON)
    }));

    res.json({
      type:     'FeatureCollection',
      campingId: parseInt(campingId),
      features
    });

  } catch (err) {
    console.error('Error en getGeoZonesByCamping:', err);
    res.status(500).json({ message: 'Error interno del servidor' });
  }
};

// ── Obtener estado de zonas (colores) ────────────────────
const getZonesStatus = async (req, res) => {
  const { campingId } = req.params;

  try {
    const pool = await getPool();

    const result = await pool.request()
      .input('CampingId', sql.Int, campingId)
      .query(`
        SELECT GeoZoneId, ZoneName, ZoneType, ColorStatus
        FROM GeoZones
        WHERE CampingId = @CampingId
      `);

    res.json({ zones: result.recordset });

  } catch (err) {
    console.error('Error en getZonesStatus:', err);
    res.status(500).json({ message: 'Error interno del servidor' });
  }
};

// ── Subir GeoJSON (admin) ────────────────────────────────
const uploadGeoZone = async (req, res) => {
  const { campingId, zoneName, zoneType, geoJSON, colorStatus } = req.body;

  if (!campingId || !zoneName || !geoJSON) {
    return res.status(400).json({ message: 'campingId, zoneName y geoJSON son requeridos' });
  }

  // Validar que el GeoJSON sea válido
  try {
    JSON.parse(typeof geoJSON === 'string' ? geoJSON : JSON.stringify(geoJSON));
  } catch {
    return res.status(400).json({ message: 'GeoJSON inválido' });
  }

  try {
    const pool = await getPool();

    const geoJSONString = typeof geoJSON === 'string'
      ? geoJSON
      : JSON.stringify(geoJSON);

    const result = await pool.request()
      .input('CampingId',   sql.Int,          campingId)
      .input('ZoneName',    sql.VarChar,       zoneName)
      .input('ZoneType',    sql.VarChar,       zoneType || 'camping')
      .input('GeoJSON',     sql.NVarChar,      geoJSONString)
      .input('ColorStatus', sql.VarChar,       colorStatus || 'green')
      .query(`
        INSERT INTO GeoZones (CampingId, ZoneName, ZoneType, GeoJSON, ColorStatus)
        OUTPUT INSERTED.GeoZoneId
        VALUES (@CampingId, @ZoneName, @ZoneType, @GeoJSON, @ColorStatus)
      `);

    res.status(201).json({
      message:   'Zona GeoJSON subida correctamente',
      geoZoneId: result.recordset[0].GeoZoneId
    });

  } catch (err) {
    console.error('Error en uploadGeoZone:', err);
    res.status(500).json({ message: 'Error interno del servidor' });
  }
};

// ── Actualizar color/status de zona ─────────────────────
const updateZoneStatus = async (req, res) => {
  const { geoZoneId } = req.params;
  const { colorStatus } = req.body;

  const validColors = ['green', 'yellow', 'red', 'blue'];
  if (!validColors.includes(colorStatus)) {
    return res.status(400).json({
      message: 'colorStatus debe ser: green, yellow, red o blue'
    });
  }

  try {
    const pool = await getPool();

    await pool.request()
      .input('GeoZoneId',   sql.Int,     geoZoneId)
      .input('ColorStatus', sql.VarChar, colorStatus)
      .query(`
        UPDATE GeoZones
        SET ColorStatus = @ColorStatus, UpdatedAt = GETDATE()
        WHERE GeoZoneId = @GeoZoneId
      `);

    res.json({ message: 'Estado de zona actualizado', colorStatus });

  } catch (err) {
    console.error('Error en updateZoneStatus:', err);
    res.status(500).json({ message: 'Error interno del servidor' });
  }
};

// ── Obtener GeoJSON de todos los estados ─────────────────
const getStatesGeoJSON = async (req, res) => {
  try {
    const pool = await getPool();

    const result = await pool.request().query(`
      SELECT s.StateId, s.StateName, s.GeoJSON,
             COUNT(c.CampingId) AS TotalCampings
      FROM States s
      LEFT JOIN Campings c ON s.StateId = c.StateId AND c.IsActive = 1
      WHERE s.IsActive = 1 AND s.GeoJSON IS NOT NULL
      GROUP BY s.StateId, s.StateName, s.GeoJSON
    `);

    const features = result.recordset.map(state => ({
      type: 'Feature',
      properties: {
        stateId:       state.StateId,
        stateName:     state.StateName,
        totalCampings: state.TotalCampings
      },
      geometry: JSON.parse(state.GeoJSON)
    }));

    res.json({ type: 'FeatureCollection', features });

  } catch (err) {
    console.error('Error en getStatesGeoJSON:', err);
    res.status(500).json({ message: 'Error interno del servidor' });
  }
};

// ── Obtener campings de un estado con coordenadas ────────
const getCampingsByStateGeo = async (req, res) => {
  const { stateId } = req.params;
  try {
    const pool = await getPool();

    const result = await pool.request()
      .input('StateId', sql.Int, stateId)
      .query(`
        SELECT c.CampingId, c.Name, c.Latitude, c.Longitude,
               c.PricePerNight, c.Capacity, c.TerrainType,
               s.StateName
        FROM Campings c
        JOIN States s ON c.StateId = s.StateId
        WHERE c.StateId = @StateId AND c.IsActive = 1
      `);

    res.json({ campings: result.recordset });

  } catch (err) {
    console.error('Error en getCampingsByStateGeo:', err);
    res.status(500).json({ message: 'Error interno del servidor' });
  }
};

module.exports = {
  getGeoZonesByCamping,
  getZonesStatus,
  uploadGeoZone,
  updateZoneStatus,
  getStatesGeoJSON,
  getCampingsByStateGeo
};