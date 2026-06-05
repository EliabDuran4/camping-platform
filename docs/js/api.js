// ── URLs de cada microservicio ──────────────────────
const API = {
  user:         'http://localhost:3001/api',
  camping:      'http://localhost:3002/api',
  booking:      'http://localhost:3003/api',
  payment:      'http://localhost:3004/api',
  notification: 'http://localhost:3005/api',
  geo:          'http://localhost:3006/api',
  dashboard:    'http://localhost:3007/api'
};

// ── Helper para fetch con token ─────────────────────
async function apiFetch(url, options = {}) {
  const token = localStorage.getItem('token');

  const headers = {
    'Content-Type': 'application/json',
    ...(token ? { 'Authorization': `Bearer ${token}` } : {})
  };

  const res = await fetch(url, { ...options, headers });
  const data = await res.json();

  if (!res.ok) throw new Error(data.message || 'Error en la petición');
  return data;
}

// ── Auth ────────────────────────────────────────────
const AuthAPI = {
  login:    (body) => apiFetch(`${API.user}/auth/login`,    { method: 'POST', body: JSON.stringify(body) }),
  register: (body) => apiFetch(`${API.user}/auth/register`, { method: 'POST', body: JSON.stringify(body) }),
  profile:  ()     => apiFetch(`${API.user}/auth/profile`)
};

// ── Campings ────────────────────────────────────────
const CampingAPI = {
  getAll:      ()         => apiFetch(`${API.camping}/campings`),
  getById:     (id)       => apiFetch(`${API.camping}/campings/${id}`),
  getStates:   ()         => apiFetch(`${API.camping}/campings/states`),
  getByState:  (stateId)  => apiFetch(`${API.camping}/campings/state/${stateId}`)
};

// ── Bookings ────────────────────────────────────────
const BookingAPI = {
  checkAvailability: (campingId, checkIn, checkOut) =>
    apiFetch(`${API.booking}/bookings/availability/${campingId}?checkIn=${checkIn}&checkOut=${checkOut}`),
  create:     (body) => apiFetch(`${API.booking}/bookings`,      { method: 'POST', body: JSON.stringify(body) }),
  getMyBookings: ()  => apiFetch(`${API.booking}/bookings/my-bookings`)
};

// ── Pagos ───────────────────────────────────────────
const PaymentAPI = {
  create:  (body)      => apiFetch(`${API.payment}/payments`,               { method: 'POST', body: JSON.stringify(body) }),
  confirm: (paymentId) => apiFetch(`${API.payment}/payments/${paymentId}/confirm`, { method: 'PUT' })
};

// ── GeoJSON ─────────────────────────────────────────
const GeoAPI = {
  getZones:          (campingId) => apiFetch(`${API.geo}/geo/camping/${campingId}`),
  getStatus:         (campingId) => apiFetch(`${API.geo}/geo/zones/status/${campingId}`),
  getStatesGeoJSON:  ()          => apiFetch(`${API.geo}/geo/states`),
  getCampingsByState:(stateId)   => apiFetch(`${API.geo}/geo/states/${stateId}/campings`)
};

// ── Dashboard ───────────────────────────────────────
const DashboardAPI = {
  getSummary:  () => apiFetch(`${API.dashboard}/dashboard/summary`),
  getOccupancy:() => apiFetch(`${API.dashboard}/dashboard/occupancy`),
  getRevenue:  () => apiFetch(`${API.dashboard}/dashboard/revenue`),
  getPopular:  () => apiFetch(`${API.dashboard}/dashboard/popular-campings`),
  getBookingsByVehicle: () => apiFetch(`${API.dashboard}/dashboard/bookings-vehicle`) // ← esta
};