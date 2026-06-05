window.onload = async () => {
  requireAdmin();
  updateNavbar();
  await cargarTodo();
};

async function cargarTodo() {
  await Promise.all([
    cargarSummary(),
    cargarOcupacion(),
    cargarRevenue(),
    cargarPopulares(),
    cargarVehiculos()
  ]);
}

async function cargarSummary() {
  try {
    const data = await DashboardAPI.getSummary();
    const s    = data.summary;

    document.getElementById('kpi-users').textContent    = s.TotalUsers;
    document.getElementById('kpi-campings').textContent = s.TotalCampings;
    document.getElementById('kpi-bookings').textContent = s.ActiveBookings;
    document.getElementById('kpi-pending').textContent  = s.PendingBookings;
    document.getElementById('kpi-revenue').textContent  =
      '$' + parseFloat(s.TotalRevenue).toLocaleString('es-MX', { minimumFractionDigits: 2 });
  } catch (err) {
    console.error('Error summary:', err);
  }
}

async function cargarOcupacion() {
  const el = document.getElementById('ocupacion-list');
  try {
    const data = await DashboardAPI.getOccupancy();
    if (data.occupancy.length === 0) {
      el.innerHTML = '<p style="color:var(--gris)">Sin datos</p>';
      return;
    }
    el.innerHTML = data.occupancy.map(o => {
      const pct   = o.OccupancyPct || 0;
      const color = pct >= 80 ? '#e63946' : pct >= 50 ? '#ffd166' : '#52b788';
      return `
        <div style="margin-bottom:1rem">
          <div style="display:flex; justify-content:space-between; margin-bottom:0.3rem">
            <span style="font-weight:600">${o.CampingName}</span>
            <span style="color:var(--gris); font-size:0.85rem">${pct}%</span>
          </div>
          <div class="bar-container">
            <div class="bar-fill" style="width:${pct}%; background:${color}"></div>
          </div>
          <div style="font-size:0.8rem; color:var(--gris); margin-top:0.2rem">
            ${o.TotalBookings} reservas activas
          </div>
        </div>
      `;
    }).join('');
  } catch (err) {
    el.innerHTML = '<p style="color:red">Error cargando ocupación</p>';
  }
}

async function cargarRevenue() {
  const el = document.getElementById('revenue-list');
  try {
    const data = await DashboardAPI.getRevenue();
    if (data.revenue.length === 0) {
      el.innerHTML = '<p style="color:var(--gris)">Sin ingresos registrados</p>';
      return;
    }
    el.innerHTML = `
      <table style="width:100%; border-collapse:collapse; font-size:0.9rem">
        <thead>
          <tr>
            <th style="text-align:left; padding:0.5rem; color:var(--verde)">Mes</th>
            <th style="text-align:right; padding:0.5rem; color:var(--verde)">Ingresos</th>
            <th style="text-align:right; padding:0.5rem; color:var(--verde)">Pagos</th>
          </tr>
        </thead>
        <tbody>
          ${data.revenue.map(r => `
            <tr>
              <td style="padding:0.5rem; border-bottom:1px solid var(--crema)">${r.Month}</td>
              <td style="padding:0.5rem; border-bottom:1px solid var(--crema); text-align:right; font-weight:700; color:var(--verde)">
                $${parseFloat(r.TotalRevenue).toLocaleString('es-MX', { minimumFractionDigits: 2 })}
              </td>
              <td style="padding:0.5rem; border-bottom:1px solid var(--crema); text-align:right">
                ${r.TotalPayments}
              </td>
            </tr>
          `).join('')}
        </tbody>
      </table>
    `;
  } catch (err) {
    el.innerHTML = '<p style="color:red">Error cargando ingresos</p>';
  }
}

async function cargarPopulares() {
  const tbody = document.getElementById('popular-body');
  try {
    const data = await DashboardAPI.getPopular();
    if (data.popularCampings.length === 0) {
      tbody.innerHTML = '<tr><td colspan="4" style="color:var(--gris); padding:1rem">Sin datos</td></tr>';
      return;
    }
    tbody.innerHTML = data.popularCampings.map((c, i) => `
      <tr>
        <td>${i + 1}</td>
        <td><strong>${c.CampingName}</strong></td>
        <td>${c.StateName}</td>
        <td>
          <span class="badge ${c.TotalBookings > 5 ? 'badge-green' : c.TotalBookings > 2 ? 'badge-yellow' : 'badge-red'}">
            ${c.TotalBookings} reservas
          </span>
        </td>
      </tr>
    `).join('');
  } catch (err) {
    tbody.innerHTML = '<tr><td colspan="4" style="color:red">Error</td></tr>';
  }
}

async function cargarVehiculos() {
  const tbody = document.getElementById('vehicle-body');
  try {
    const data = await DashboardAPI.getBookingsByVehicle();
    if (data.bookingsByVehicle.length === 0) {
      tbody.innerHTML = '<tr><td colspan="2" style="color:var(--gris); padding:1rem">Sin datos</td></tr>';
      return;
    }
    const iconos = {
      auto: '🚗', van: '🚐',
      camper: '🚌', tienda: '⛺',
      'No especificado': '❓'
    };
    tbody.innerHTML = data.bookingsByVehicle.map(v => `
      <tr>
        <td>${iconos[v.VehicleType] || '🚗'} ${v.VehicleType}</td>
        <td><strong>${v.Total}</strong></td>
      </tr>
    `).join('');
  } catch (err) {
    tbody.innerHTML = '<tr><td colspan="2" style="color:red">Error</td></tr>';
  }
}