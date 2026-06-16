const express = require('express');
const fetch = require('node-fetch');

const app = express();
const PORT = process.env.PORT || 3000;

// ─── Mapa de route_id → número de línea ────────────────────────────────────
// Generado desde routes.txt del GTFS estático del Metrobús CDMX
const ROUTE_TO_LINE = {
  // Línea 1
  "19492": "1", "19491": "1", "19494": "1", "19493": "1",
  "19497": "1", "19498": "1", "19499": "1", "19500": "1",
  "19997": "1", "20016": "1", "20015": "1", "20295": "1",
  "20296": "1", "19984": "1", "19983": "1", "26882": "1",
  "26884": "1", "26885": "1", "26888": "1",
  // Línea 2
  "19563": "2", "19562": "2", "19564": "2", "19565": "2",
  "19566": "2", "19567": "2", "26889": "2", "26890": "2",
  "26891": "2", "26892": "2", "20264": "2", "20263": "2",
  "20439": "2", "20440": "2",
  // Línea 3
  "19429": "3", "19430": "3", "19455": "3", "19456": "3",
  "19457": "3", "19458": "3", "19459": "3", "19460": "3",
  "26895": "3", "26899": "3",
  // Línea 4
  "19515": "4", "19516": "4", "19517": "4", "19518": "4",
  "19519": "4", "19520": "4", "19522": "4", "19523": "4",
  "27054": "4", "27055": "4", "27056": "4", "27057": "4",
  // Línea 5
  "19553": "5", "19555": "5", "19556": "5", "19557": "5",
  "19559": "5", "19558": "5", "20211": "5", "20212": "5",
  "26901": "5", "26903": "5", "26908": "5",
  // Línea 6
  "19470": "6", "19471": "6", "19473": "6", "19472": "6",
  "19474": "6", "19475": "6",
  // Línea 7
  "19576": "7", "19577": "7", "19578": "7", "19579": "7",
  "19582": "7", "19583": "7", "19584": "7", "19909": "7",
  "19908": "7", "19957": "7", "19956": "7", "19958": "7",
  "19959": "7", "26906": "7", "26909": "7",
};

// Colores oficiales por línea
const LINE_COLORS = {
  "1": "#D40D0D",
  "2": "#8D1A96",
  "3": "#7A9A01",
  "4": "#FF9A03",
  "5": "#141982",
  "6": "#E44599",
  "7": "#116633",
};

// ─── CORS ──────────────────────────────────────────────────────────────────
app.use((req, res, next) => {
  res.header('Access-Control-Allow-Origin', '*');
  res.header('Access-Control-Allow-Methods', 'GET');
  res.header('Access-Control-Allow-Headers', 'Content-Type');
  next();
});

// ─── Endpoint principal ────────────────────────────────────────────────────
// GET /api/buses
// Hace polling a organillero, filtra y enriquece los datos, responde JSON limpio
app.get('/api/buses', async (req, res) => {
  try {
    const response = await fetch('https://organillero.heliouz.com/api/realtime', {
      headers: {
        'User-Agent': 'BusPredict-ESCOM/1.0',
      },
      timeout: 10000,
    });

    if (!response.ok) {
      throw new Error(`Error al obtener datos: HTTP ${response.status}`);
    }

    const data = await response.json();

    // Filtrar y enriquecer cada camión
    const buses = data.buses
      .filter(bus => ROUTE_TO_LINE[bus.route]) // solo rutas conocidas del Metrobús
      .map(bus => ({
        id: bus.id,
        label: bus.lbl,
        lat: bus.lat,
        lon: bus.lon,
        bearing: bus.brg,
        speed: bus.spd,
        route: bus.route,
        line: ROUTE_TO_LINE[bus.route],
        color: LINE_COLORS[ROUTE_TO_LINE[bus.route]] || '#888888',
      }));

    res.json({
      ts: data.ts,
      buses,
      stats: {
        total: buses.length,
        byLine: countByLine(buses),
      },
    });

  } catch (error) {
    console.error('Error en /api/buses:', error.message);
    res.status(500).json({
      error: 'No se pudieron obtener los datos en tiempo real',
      message: error.message,
    });
  }
});

// ─── Endpoint de salud ─────────────────────────────────────────────────────
// GET /health — para verificar que el servidor está vivo en Railway
app.get('/health', (req, res) => {
  res.json({ status: 'ok', timestamp: Date.now() });
});

// ─── Helper ────────────────────────────────────────────────────────────────
function countByLine(buses) {
  const count = {};
  for (const bus of buses) {
    count[bus.line] = (count[bus.line] || 0) + 1;
  }
  return count;
}

// ─── Arrancar servidor ─────────────────────────────────────────────────────
app.listen(PORT, () => {
  console.log(`BusPredict backend corriendo en puerto ${PORT}`);
});
