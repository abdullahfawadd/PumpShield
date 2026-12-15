// Synthetic loopback fixture. Never connect to a hosted service.
const http = require("node:http");
const id = (n) => "00000000-0000-4000-8000-" + String(n).padStart(12, "0");
const at = (n) => new Date(Date.now() + n * 36e5).toISOString();
const station_id = id(1);
function dashboard(role) {
  const member = {
    user_id: id(2),
    workspace_id: id(3),
    name: role === "owner" ? "Sara Ahmed" : "Ali Khan",
    role,
    station_id,
    active: true,
  };
  const tanks = ["MS", "HSD", "HOBC"].map((grade, i) => ({
    id: id(i + 10),
    station_id,
    grade,
    capacity: 20000,
    stock: [15400, 8900, 3160][i],
    name: "Tank 0" + (i + 1),
    updated_at: at(-3),
    chart: [
      { mm: 0, liters: 0 },
      { mm: 2000, liters: 20000 },
    ],
  }));
  const nozzles = tanks.map((t, i) => ({
    id: id(20 + i),
    station_id,
    tank_id: t.id,
    name: "Bay " + (i + 1),
    totalizer: 14022 + i,
  }));
  const prices = tanks.map((t, i) => ({
    id: id(30 + i),
    station_id,
    grade: t.grade,
    price: 265 + i * 5,
    beta: 0.001,
    margin: 8,
    source: "Test",
    effective_at: at(-48),
  }));
  const deliveries = ["dispatched", "submitted", "approved"].map(
    (status, i) => ({
      id: id(40 + i),
      station_id,
      tank_id: tanks[i].id,
      reference: "LAB-204" + i,
      vehicle: "ISB 406" + i,
      depot: "Rawalpindi",
      invoice: 3000,
      loading_temp: 24,
      price: prices[i].price,
      beta: 0.001,
      chambers: [tanks[i].chart],
      status,
      created_at: at(-6),
      ...(i
        ? {
            submitted_at: at(-2),
            measured: 2997,
            allowance: 2,
            shortage: 1,
            claim: 265,
            measurement: { arrival_temp: 24, dips: [300], evidence_id: id(99) },
          }
        : {}),
      approved_at: i === 2 ? at(-1) : null,
    }),
  );
  const shifts = ["open", "review", "verified"].map((status, i) => ({
    id: id(60 + i),
    station_id,
    status,
    name: ["Evening shift", "Morning shift", "Night shift"][i],
    opened_at: at(-3 - 8 * i),
    due_at: at(5 - 8 * i),
    closed_at: i ? at(5 - 8 * i) : null,
    opening: { nozzles, tanks, prices },
    result: i
      ? {
          liters: 600,
          revenue: 162000,
          cash: 135000,
          pos: 27000,
          credit: 0,
          expected_cash: 135000,
          cash_variance: 0,
          late: false,
          tanks: tanks.map((t, j) => ({
            ...t,
            tank_id: t.id,
            sold: 200,
            delivered: 0,
            expected: t.stock,
            actual: t.stock,
            variance: 0,
            price: prices[j].price,
          })),
        }
      : null,
    submission: null,
  }));
  return {
    member,
    workspace: "PumpShield - Design Lab",
    stations: [
      {
        id: station_id,
        name: "Margalla • Test Station",
        city: "Islamabad",
        omc: "Synthetic",
        tolerance: 0.5,
      },
    ],
    tanks,
    nozzles,
    prices,
    deliveries,
    shifts,
    accounts: [
      {
        id: id(71),
        station_id,
        name: "Test Logistics",
        credit_limit: 800000,
        balance: 312000,
      },
    ],
    vehicles: [
      {
        id: id(81),
        account_id: id(71),
        registration: "TEST 100",
        grade: "MS",
        max_liters: 60,
        active: true,
        token: "test-only",
      },
    ],
    invitations: [],
    members: [member],
    events: [],
    parchis: [],
    snapshot_at: at(0),
  };
}
const enc = (x) => Buffer.from(JSON.stringify(x)).toString("base64url");
http
  .createServer(async (req, res) => {
    res.setHeader("Access-Control-Allow-Origin", "http://localhost:3881");
    res.setHeader(
      "Access-Control-Allow-Headers",
      req.headers["access-control-request-headers"] || "*",
    );
    res.setHeader("Content-Type", "application/json");
    if (req.method === "OPTIONS") return res.end();
    let body = "";
    for await (const b of req) body += b;
    const role =
      body.includes("munshi@") || req.headers.authorization?.endsWith(".munshi")
        ? "munshi"
        : "owner";
    const user = {
      id: id(2),
      email: role + "@example.test",
      aud: "authenticated",
      role: "authenticated",
      app_metadata: {},
      user_metadata: {},
    };
    const auth = {
      access_token:
        enc({ alg: "HS256" }) +
        "." +
        enc({
          sub: user.id,
          exp: Math.floor(Date.now() / 1000) + 3600,
          role: "authenticated",
        }) +
        "." +
        role,
      token_type: "bearer",
      expires_in: 3600,
      refresh_token: "local",
      user,
    };
    let val = req.url.includes("/token?")
      ? auth
      : req.url.endsWith("/user")
        ? user
        : req.url.endsWith("/dashboard")
          ? dashboard(role)
          : req.url.includes("ops_snapshot")
            ? {
                exceptions: [],
                maintenance: [],
                indents: [],
                handovers: [],
                people: [],
                members: [],
                events: [],
                items: [],
              }
            : null;
    if (req.url.endsWith("/field") && JSON.parse(body).op === "context") {
      const data = dashboard(role);
      val = {
        user_id: user.id,
        workspace_id: id(3),
        person: data.member.name,
        prepared_at: at(0),
        expires_at: at(8),
        station: data.stations[0],
        shift: data.shifts[0],
        nozzles: data.nozzles.map((n, i) => ({
          ...n,
          grade: data.tanks[i].grade,
        })),
        tanks: data.tanks,
        deliveries: data.deliveries
          .slice(0, 1)
          .map((d) => ({ ...d, chamber_count: 1 })),
      };
    }
    if (req.url.startsWith("/rest/v1/deliveries?"))
      val = dashboard(role).deliveries[2];
    if (req.url.startsWith("/rest/v1/stations?"))
      val = dashboard(role).stations[0];
    if (!val) {
      console.log(req.url);
      res.statusCode = 404;
    }
    res.end(JSON.stringify(val));
  })
  .listen(4881, "127.0.0.1");
