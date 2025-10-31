import React, { useMemo, useState } from "react";
import Lottie from "lottie-react";
import animationData from "./assets/animation.json"; // small icon
import Wave from "./assets/Wave.json";               // background waves

/* ========= Optional seeded RNG (Mulberry32) ========= */
function makeRNG(seed) {
  if (seed === undefined || seed === null || seed === "" || Number.isNaN(Number(seed))) {
    return Math.random;
  }
  let t = Number(seed) >>> 0;
  return function mulberry32() {
    t += 0x6D2B79F5;
    let x = Math.imul(t ^ (t >>> 15), 1 | t);
    x ^= x + Math.imul(x ^ (x >>> 7), 61 | x);
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
}

/* ========= Mapping (match Python) ========= */
function mapInterarrival(rnat) {
  if (rnat <= 125) return 1;
  else if (rnat <= 250) return 2;
  else if (rnat <= 375) return 3;
  else if (rnat <= 500) return 4;
  else if (rnat <= 625) return 5;
  else if (rnat <= 750) return 6;
  else if (rnat <= 875) return 7;
  else return 8;
}
function mapService(rnst) {
  if (rnst <= 5) return 1;
  else if (rnst <= 25) return 2;
  else if (rnst <= 35) return 3;
  else if (rnst <= 60) return 4;
  else if (rnst <= 90) return 5;
  else return 6;
}

/* ========= Simulation ========= */
function simulate(n, seed) {
  const N = Number(n);
  if (!Number.isInteger(N) || N <= 0) return { rows: [], RNAT: [], RNST: [] };
  const rand = makeRNG(seed);

  const RNAT = new Array(N).fill(null);
  RNAT[0] = null;
  for (let i = 1; i < N; i++) RNAT[i] = Math.floor(rand() * 1001);

  const RNST = Array.from({ length: N }, () => Math.floor(rand() * 101));

  const IAT = new Array(N).fill(0);
  const ST  = new Array(N).fill(0);
  const AT  = new Array(N).fill(0);
  const TSB = new Array(N).fill(0);
  const WT  = new Array(N).fill(0);
  const IOS = new Array(N).fill(0);
  const TSE = new Array(N).fill(0);
  const TSS = new Array(N).fill(0);

  for (let i = 1; i < N; i++) IAT[i] = mapInterarrival(RNAT[i]);
  for (let i = 0; i < N; i++) ST[i] = mapService(RNST[i]);

  AT[0] = 0;
  for (let i = 1; i < N; i++) AT[i] = AT[i - 1] + IAT[i];

  TSB[0] = AT[0];
  WT[0]  = 0;
  IOS[0] = 0;
  TSE[0] = TSB[0] + ST[0];
  TSS[0] = TSE[0] - AT[0];

  for (let i = 1; i < N; i++) {
    TSB[i] = Math.max(AT[i], TSE[i - 1]);
    WT[i]  = TSB[i] - AT[i];
    TSE[i] = TSB[i] + ST[i];
    TSS[i] = TSE[i] - AT[i];
    IOS[i] = Math.max(0, AT[i] - TSE[i - 1]);
  }

  const rows = Array.from({ length: N }, (_, i) => ({
    cust: i + 1,
    rnat: RNAT[i] ?? "—",
    iat: IAT[i],
    at: AT[i],
    rnst: RNST[i],
    st: ST[i],
    tsb: TSB[i],
    wt: WT[i],
    tse: TSE[i],
    tss: TSS[i],
    ios: IOS[i],
  }));

  return { rows, RNAT, RNST };
}

export default function App() {
  const [n, setN] = useState(7);
  const [seed, setSeed] = useState("");
  const [data, setData] = useState(() => simulate(7, 123));

  // CSV text
  const csv = useMemo(() => {
    if (!data?.rows?.length) return "";
    const header = ["Cust","RNAT","IAT","AT","RNST","ST","TSB","WT","TSE","TSS","IOS"].join(",");
    const body = data.rows
      .map(r => [r.cust, r.rnat, r.iat, r.at, r.rnst, r.st, r.tsb, r.wt, r.tse, r.tss, r.ios].join(","))
      .join("\n");
    return header + "\n" + body;
  }, [data]);

  function handleGenerate(e) {
    e.preventDefault();
    setData(simulate(n, seed));
  }
  function downloadCSV() {
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `single_server_sim_${Date.now()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    // Create a stacking context:
    // - background waves at z=0
    // - white content at z=1
    <div style={{ minHeight: "100vh", position: "relative" }}>
      {/* Background Lottie (covers viewport) */}
      <div style={{ position: "fixed", inset: 0, zIndex: 0, pointerEvents: "none", overflow: "hidden" }}>
        <Lottie
          animationData={Wave}
          loop
          autoplay
          style={{ width: "100vw", height: "100vh", opacity: 0.35 }}
        />
      </div>

      {/* Foreground content (white text) */}
      <div style={{ position: "relative", zIndex: 1, maxWidth: 1100, margin: "0 auto", padding: 24, color: "#fff" }}>
        {/* Title centered + small icon */}
        <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 12, flexWrap: "wrap" }}>
          <h1 style={{ fontSize: "clamp(32px, 5vw, 56px)", fontWeight: 800, margin: 0, textAlign: "center" }}>
            Single-Server Queue Simulation
          </h1>
          <Lottie animationData={animationData} loop autoplay style={{ width: 220, height: 220 }} />
        </div>

        <p style={{ margin: "12px 0 16px", textAlign: "center", opacity: 0.85 }}>
          Enter number of customers (and an optional seed) to generate the table. Comments in code are in English.
        </p>

        {/* Controls (dark inputs + white text) */}
        <form
          onSubmit={handleGenerate}
          style={{ display: "flex", gap: 12, alignItems: "flex-end", marginBottom: 16, flexWrap: "wrap", justifyContent: "center" }}
        >
          <label style={{ display: "flex", flexDirection: "column", color: "#e2e8f0" }}>
            <span style={{ fontSize: 12 }}>Customers (n)</span>
            <input
              type="number"
              min={1}
              value={n}
              onChange={(e) => setN(parseInt(e.target.value || "0", 10))}
              style={{
                border: "1px solid #334155",
                borderRadius: 6,
                padding: "8px 12px",
                width: 160,
                background: "#111827",
                color: "#fff",
              }}
              required
            />
          </label>

          <label style={{ display: "flex", flexDirection: "column", color: "#e2e8f0" }}>
            <span style={{ fontSize: 12 }}>Seed (optional)</span>
            <input
              type="text"
              placeholder="e.g., 123"
              value={seed}
              onChange={(e) => setSeed(e.target.value)}
              style={{
                border: "1px solid #334155",
                borderRadius: 6,
                padding: "8px 12px",
                width: 160,
                background: "#111827",
                color: "#fff",
              }}
            />
          </label>

          <button type="submit" style={{ background: "#2563eb", color: "#fff", borderRadius: 8, padding: "10px 16px", border: 0 }}>
            Generate
          </button>
          <button
            type="button"
            onClick={downloadCSV}
            style={{ background: "transparent", color: "#fff", borderRadius: 8, padding: "10px 16px", border: "1px solid #64748b" }}
          >
            Export CSV
          </button>
        </form>

        {/* White card table (dark text inside so it pops) */}
        <div
          style={{
            overflowX: "auto",
            background: "#ffffff",
            color: "#0f172a",
            border: "1px solid #e2e8f0",
            borderRadius: 12,
            boxShadow: "0 8px 24px rgba(0,0,0,.35)",
          }}
        >
          <table style={{ width: "100%", borderCollapse: "collapse" }}>
            <thead>
              <tr style={{ background: "#f1f5f9" }}>
                {["Cust","RNAT","IAT","AT","RNST","ST","TSB","WT","TSE","TSS","IOS"].map((h) => (
                  <th key={h} style={{ textAlign: "left", padding: "10px 8px", borderBottom: "1px solid #e2e8f0", fontSize: 13 }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {data.rows.map((r) => (
                <tr key={r.cust}>
                  <td style={{ padding: "8px", borderTop: "1px solid #e2e8f0" }}>{r.cust}</td>
                  <td style={{ padding: "8px", borderTop: "1px solid #e2e8f0" }}>{r.rnat}</td>
                  <td style={{ padding: "8px", borderTop: "1px solid #e2e8f0" }}>{r.iat}</td>
                  <td style={{ padding: "8px", borderTop: "1px solid #e2e8f0" }}>{r.at}</td>
                  <td style={{ padding: "8px", borderTop: "1px solid #e2e8f0" }}>{r.rnst}</td>
                  <td style={{ padding: "8px", borderTop: "1px solid #e2e8f0" }}>{r.st}</td>
                  <td style={{ padding: "8px", borderTop: "1px solid #e2e8f0" }}>{r.tsb}</td>
                  <td style={{ padding: "8px", borderTop: "1px solid #e2e8f0" }}>{r.wt}</td>
                  <td style={{ padding: "8px", borderTop: "1px solid #e2e8f0" }}>{r.tse}</td>
                  <td style={{ padding: "8px", borderTop: "1px solid #e2e8f0" }}>{r.tss}</td>
                  <td style={{ padding: "8px", borderTop: "1px solid #e2e8f0" }}>{r.ios}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div style={{ marginTop: 12, fontSize: 12, color: "#cbd5e1", textAlign: "center" }}>
          <strong>Legend:</strong> IAT=Inter-Arrival Time, AT=Arrival Time, ST=Service Time,
          TSB=Time Service Begins, WT=Waiting Time, TSE=Time Service Ends, TSS=Time in System, IOS=Idle time of server.
        </div>
      </div>
    </div>
  );
}
