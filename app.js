const Plot = window.Plot;

const VERMILION = "#C0392B";
const TEAL = "#0B5D69";
const SLATE = "#43505C";
const INK = "#101820";
const RULE = "#CFD7DF";

const TRANSITIONS = [
  { date: new Date("2002-07-01"), label: "Aqua" },
  { date: new Date("2012-01-01"), label: "VIIRS S-NPP" },
  { date: new Date("2018-04-01"), label: "NOAA-20" },
  { date: new Date("2023-01-01"), label: "NOAA-21" },
];

function makeLegend(items) {
  const wrap = document.createElement("div");
  wrap.className = "chart-legend";
  items.forEach(({ color, text, dashed }) => {
    const span = document.createElement("span");
    span.className = "legend-swatch";
    const sw = document.createElement("span");
    sw.className = "swatch-line";
    sw.style.background = dashed
      ? `repeating-linear-gradient(90deg, ${color} 0 4px, transparent 4px 7px)`
      : color;
    span.appendChild(sw);
    span.appendChild(document.createTextNode(text));
    wrap.appendChild(span);
  });
  return wrap;
}

function renderInto(host, chartNode, legendItems = []) {
  host.innerHTML = "";
  if (legendItems.length) {
    host.appendChild(makeLegend(legendItems));
  }
  host.appendChild(chartNode);
}

async function init() {
  setupStaticInteractions();

  if (!Plot) {
    document.querySelectorAll(".plot-host").forEach((el) => {
      el.innerHTML = `<p class="plot-loading">Chart library failed to load.</p>`;
    });
    return;
  }

  let data = window.__PORTFOLIO_DATA__;
  if (!data) {
    try {
      const res = await fetch("data/portfolio_visuals.json");
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      data = await res.json();
    } catch (err) {
      document.querySelectorAll(".plot-host").forEach((el) => {
        el.innerHTML = `<p class="plot-loading">Unable to load chart dataset (${err.message}).</p>`;
      });
      return;
    }
  }

  let heroCountry = "South America (All 14)";
  let heroMode = "overlay";
  const heroHost = document.getElementById("chart-hero");
  const heroSelect = document.getElementById("hero-country-select");

  const drawHero = () => {
    const rows = data.fire_relay_hero.country_series[heroCountry].map((d) => ({
      ...d,
      date: new Date(`${d.year_month}-01`),
    }));

    const maxRaw = Math.max(...rows.map((r) => r.raw_det_k), 1);
    const maxHarm = Math.max(...rows.map((r) => r.harm_srehi_k), 1);
    const normRows = rows.map((r) => ({
      ...r,
      raw_norm: (r.raw_det_k / maxRaw) * 100,
      harm_norm: (r.harm_srehi_k / maxHarm) * 100,
    }));

    const transitionMarks = [
      Plot.ruleX(TRANSITIONS, { x: "date", stroke: SLATE, strokeOpacity: 0.45, strokeDasharray: "3,3" }),
      Plot.text(TRANSITIONS, {
        x: "date",
        text: "label",
        y: heroMode === "overlay" ? 98 : undefined,
        frameAnchor: heroMode === "overlay" ? undefined : "top",
        dy: heroMode === "overlay" ? 0 : 8,
        dx: 4,
        textAnchor: "start",
        fontSize: 9.5,
        fill: SLATE,
      }),
    ];

    if (heroMode === "overlay") {
      const chart = Plot.plot({
        width: 680,
        height: 310,
        marginLeft: 48,
        marginRight: 34,
        marginTop: 22,
        marginBottom: 32,
        x: { label: null },
        y: { label: "Index (% of series peak)", domain: [0, 108], grid: true },
        marks: [
          ...transitionMarks,
          Plot.lineY(normRows, { x: "date", y: "raw_norm", stroke: VERMILION, strokeWidth: 1.35, strokeOpacity: 0.8 }),
          Plot.lineY(normRows, { x: "date", y: "harm_norm", stroke: TEAL, strokeWidth: 2.0 }),
          Plot.ruleY([0], { stroke: RULE }),
        ],
      });
      renderInto(heroHost, chart, [
        { color: VERMILION, text: "Raw multi-sensor detections (step jumps on new satellites)" },
        { color: TEAL, text: "Harmonized fire signal (M3 calibrated across 2000–2026)" },
      ]);
    } else if (heroMode === "harmonized") {
      const chart = Plot.plot({
        width: 680,
        height: 310,
        marginLeft: 52,
        marginRight: 34,
        marginTop: 24,
        marginBottom: 32,
        x: { label: null },
        y: { label: "Harmonized SREHI (thousands)", grid: true },
        marks: [
          ...transitionMarks,
          Plot.areaY(rows, { x: "date", y1: "harm_lo90_k", y2: "harm_hi90_k", fill: TEAL, fillOpacity: 0.16 }),
          Plot.lineY(rows, { x: "date", y: "harm_srehi_k", stroke: TEAL, strokeWidth: 2.0 }),
          Plot.ruleY([0], { stroke: RULE }),
        ],
      });
      renderInto(heroHost, chart, [
        { color: TEAL, text: `Harmonized SREHI — ${heroCountry} (shaded 90% uncertainty band)` },
      ]);
    } else {
      const chart = Plot.plot({
        width: 680,
        height: 310,
        marginLeft: 52,
        marginRight: 34,
        marginTop: 24,
        marginBottom: 32,
        x: { label: null },
        y: { label: "Raw detections (thousands / month)", grid: true },
        marks: [
          ...transitionMarks,
          Plot.lineY(rows, { x: "date", y: "raw_det_k", stroke: VERMILION, strokeWidth: 1.65 }),
          Plot.ruleY([0], { stroke: RULE }),
        ],
      });
      renderInto(heroHost, chart, [
        { color: VERMILION, text: `Raw unharmonized FIRMS detections — ${heroCountry}` },
      ]);
    }
  };

  heroSelect?.addEventListener("change", (e) => {
    heroCountry = e.target.value;
    drawHero();
  });
  document.querySelectorAll("[data-hero-mode]").forEach((btn) => {
    btn.addEventListener("click", () => {
      heroMode = btn.getAttribute("data-hero-mode") || "overlay";
      document.querySelectorAll("[data-hero-mode]").forEach((b) =>
        b.setAttribute("aria-pressed", b === btn ? "true" : "false")
      );
      drawHero();
    });
  });
  drawHero();

  // Dossier 1: Global Trade
  let tradeMode = "volume";
  const tradeHost = document.getElementById("chart-trade");
  const drawTrade = () => {
    const rows = data.global_trade.series;
    const shocks = [
      { year: 2009, label: "2009 (-9.6%)" },
      { year: 2020, label: "2020 (-8.5%)" },
    ];
    if (tradeMode === "volume") {
      const chart = Plot.plot({
        width: 580,
        height: 270,
        marginLeft: 48,
        marginRight: 18,
        marginTop: 22,
        marginBottom: 32,
        x: { label: null, tickFormat: "d" },
        y: { label: "World exports (Trillions US$)", grid: true },
        marks: [
          Plot.ruleX(shocks, { x: "year", stroke: SLATE, strokeOpacity: 0.45, strokeDasharray: "3,3" }),
          Plot.text(shocks, { x: "year", text: "label", frameAnchor: "top", dy: 8, dx: 4, textAnchor: "start", fontSize: 9.5, fill: SLATE }),
          Plot.lineY(rows, { x: "year", y: "nominal_t", stroke: VERMILION, strokeWidth: 2.0 }),
          Plot.lineY(rows, { x: "year", y: "real_t", stroke: TEAL, strokeWidth: 2.2 }),
          Plot.dot(rows.slice(-1), { x: "year", y: "nominal_t", fill: VERMILION, r: 3.5 }),
          Plot.dot(rows.slice(-1), { x: "year", y: "real_t", fill: TEAL, r: 3.5 }),
        ],
      });
      renderInto(tradeHost, chart, [
        { color: VERMILION, text: "Nominal Exports ($4.33T -> $32.47T)" },
        { color: TEAL, text: "Real Constant 2015 US$ ($6.19T -> $27.01T)" },
      ]);
    } else {
      const chart = Plot.plot({
        width: 580,
        height: 270,
        marginLeft: 48,
        marginRight: 18,
        marginTop: 22,
        marginBottom: 32,
        x: { label: null, tickFormat: "d" },
        y: { label: "Export Price Deflator (2015 = 100)", grid: true },
        marks: [
          Plot.ruleY([100], { stroke: SLATE, strokeDasharray: "3,3", strokeOpacity: 0.6 }),
          Plot.areaY(rows, { x: "year", y: "deflator", fill: TEAL, fillOpacity: 0.14 }),
          Plot.lineY(rows, { x: "year", y: "deflator", stroke: TEAL, strokeWidth: 2.1 }),
        ],
      });
      renderInto(tradeHost, chart, [
        { color: TEAL, text: "World export deflator index (69.88 in 1990 -> 120.21 in 2024)" },
      ]);
    }
  };
  document.querySelectorAll("[data-trade-mode]").forEach((btn) => {
    btn.addEventListener("click", () => {
      tradeMode = btn.getAttribute("data-trade-mode") || "volume";
      document.querySelectorAll("[data-trade-mode]").forEach((b) =>
        b.setAttribute("aria-pressed", b === btn ? "true" : "false")
      );
      drawTrade();
    });
  });
  drawTrade();

  // Dossier 2: Credit Card Fraud
  let fraudMode = "savings";
  const fraudHost = document.getElementById("chart-fraud");
  const drawFraud = () => {
    if (fraudMode === "savings") {
      const rows = data.credit_fraud.holdout_policies;
      const chart = Plot.plot({
        width: 580,
        height: 255,
        marginLeft: 148,
        marginRight: 24,
        marginTop: 14,
        marginBottom: 34,
        x: { label: "Net Holdout Savings (EUR)", grid: true, domain: [0, 7900] },
        y: { label: null, domain: rows.map((r) => r.policy) },
        marks: [
          Plot.barX(rows, {
            x: "net_savings_eur",
            y: "policy",
            fill: (d) => (d.policy.includes("Bayes") ? TEAL : d.policy.includes("Naive") ? VERMILION : "#8FA3A6"),
          }),
          Plot.text(rows, {
            x: "net_savings_eur",
            y: "policy",
            text: (d) => `EUR ${d.net_savings_eur.toLocaleString("en-US", { maximumFractionDigits: 0 })} (${d.value_capture_pct}%)`,
            dx: 6,
            textAnchor: "start",
            fontSize: 10,
            fill: INK,
          }),
        ],
      });
      renderInto(fraudHost, chart, [
        { color: VERMILION, text: "Naive cutoff p >= 0.50 (53.3% captured)" },
        { color: TEAL, text: "Bayes tau*(A_i) policy (+26.2% net savings, 71.4% captured)" },
      ]);
    } else {
      const rows = data.credit_fraud.s6e11_ladder;
      const chart = Plot.plot({
        width: 580,
        height: 255,
        marginLeft: 56,
        marginRight: 18,
        marginTop: 18,
        marginBottom: 46,
        x: { label: null, tickRotate: -16 },
        y: { label: "Certified OOF ROC-AUC", domain: [0.9455, 0.9502], grid: true },
        marks: [
          Plot.lineY(rows, { x: "step", y: "cert_oof_auc", stroke: TEAL, strokeWidth: 2.0 }),
          Plot.dot(rows, { x: "step", y: "cert_oof_auc", fill: TEAL, r: 4.5 }),
          Plot.text(rows, {
            x: "step",
            y: "cert_oof_auc",
            text: (d) => d.cert_oof_auc.toFixed(5),
            dy: -10,
            fontSize: 9.5,
            fill: INK,
          }),
        ],
      });
      renderInto(fraudHost, chart, [
        { color: TEAL, text: "Kaggle S6E11 ablation ladder -> 0.94969 Certified CV / 0.94601 Private LB (+808 ranks)" },
      ]);
    }
  };
  document.querySelectorAll("[data-fraud-mode]").forEach((btn) => {
    btn.addEventListener("click", () => {
      fraudMode = btn.getAttribute("data-fraud-mode") || "savings";
      document.querySelectorAll("[data-fraud-mode]").forEach((b) =>
        b.setAttribute("aria-pressed", b === btn ? "true" : "false")
      );
      drawFraud();
    });
  });
  drawFraud();

  // Dossier 3: Endoscopic GI
  let endoMode = "cost";
  const endoHost = document.getElementById("chart-endo");
  const drawEndo = () => {
    if (endoMode === "cost") {
      const rows = data.endoscopic_gi.clinical_cost;
      const chart = Plot.plot({
        width: 580,
        height: 270,
        marginLeft: 98,
        marginRight: 118,
        marginTop: 16,
        marginBottom: 34,
        x: { label: "Mean Asymmetric Clinical Cost / Patient (Lower = Safer)", grid: true, domain: [0, 1.05] },
        y: { label: null, padding: 0.25 },
        fx: { label: null },
        color: { domain: ["MAP Argmax", "Bayes Min-Risk"], range: [VERMILION, TEAL] },
        marks: [
          Plot.barX(rows, { x: "mean_cost", y: "rule", fy: "model", fill: "rule" }),
          Plot.text(rows, {
            x: "mean_cost",
            y: "rule",
            fy: "model",
            text: (d) => `${d.mean_cost.toFixed(3)} (${d.polyp_recall_pct.toFixed(1)}% PR)`,
            dx: 5,
            textAnchor: "start",
            fontSize: 9.5,
            fill: INK,
          }),
        ],
      });
      renderInto(endoHost, chart, [
        { color: VERMILION, text: "Standard MAP Argmax" },
        { color: TEAL, text: "Bayes Minimum-Risk (C_FN Polyp = 8.0, C_FP = 1.0 | PR = Polyp Recall)" },
      ]);
    } else {
      const cells = data.endoscopic_gi.gradcam_grid_16x16;
      const chart = Plot.plot({
        width: 580,
        height: 270,
        marginLeft: 24,
        marginRight: 24,
        marginTop: 28,
        marginBottom: 20,
        aspectRatio: 1,
        fx: { padding: 0.12, label: null },
        x: { axis: null },
        y: { axis: null },
        color: { scheme: "inferno", label: "Cohort mean Grad-CAM intensity", legend: true },
        marks: [
          Plot.cell(cells, { fx: "cohort", x: "x", y: "y", fill: "intensity", inset: 0 }),
        ],
      });
      renderInto(endoHost, chart, [
        { color: VERMILION, text: "Aggregate cohort saliency over 601 valid frames (zero patient images)" },
      ]);
    }
  };
  document.querySelectorAll("[data-endo-mode]").forEach((btn) => {
    btn.addEventListener("click", () => {
      endoMode = btn.getAttribute("data-endo-mode") || "cost";
      document.querySelectorAll("[data-endo-mode]").forEach((b) =>
        b.setAttribute("aria-pressed", b === btn ? "true" : "false")
      );
      drawEndo();
    });
  });
  drawEndo();

  // Dossier 4: MovieLens
  let movieMode = "leakage";
  const movieHost = document.getElementById("chart-movie");
  const drawMovie = () => {
    if (movieMode === "leakage") {
      const rows = data.movielens.leakage_audit.flatMap((r) => [
        { model: r.model, split: "1. Chronological (<2022 -> 2022–2023)", ndcg10: r.temporal, inflation: r.inflation_pct },
        { model: r.model, split: "2. Naive Random Holdout", ndcg10: r.random, inflation: r.inflation_pct },
      ]);
      const chart = Plot.plot({
        width: 580,
        height: 265,
        marginLeft: 52,
        marginRight: 152,
        marginTop: 18,
        marginBottom: 34,
        x: { type: "point", label: null, padding: 0.35 },
        y: { label: "Offline NDCG@10 (15,217-Item Catalog)", domain: [0, 0.54], grid: true },
        color: { domain: ["EASE_R", "SpectralPureSVD", "EmpiricalBayesPop"], range: [VERMILION, TEAL, SLATE] },
        marks: [
          Plot.line(rows, { x: "split", y: "ndcg10", z: "model", stroke: "model", strokeWidth: 2.3 }),
          Plot.dot(rows, { x: "split", y: "ndcg10", fill: "model", r: 4.5 }),
          Plot.text(
            rows.filter((d) => d.split.startsWith("2.")),
            {
              x: "split",
              y: "ndcg10",
              text: (d) => `${d.model} (+${d.inflation}%)`,
              dx: 8,
              textAnchor: "start",
              fontSize: 9.8,
              fill: INK,
            }
          ),
        ],
      });
      renderInto(movieHost, chart, [
        { color: VERMILION, text: "EASE_R (+159.85% artificial inflation under random split)" },
        { color: TEAL, text: "SpectralPureSVD (+138.17%)" },
      ]);
    } else {
      const rows = data.movielens.leaderboard;
      const chart = Plot.plot({
        width: 580,
        height: 265,
        marginLeft: 52,
        marginRight: 28,
        marginTop: 18,
        marginBottom: 36,
        x: { label: "Catalog Coverage@10 (%)", domain: [0, 25], grid: true },
        y: { label: "Locked Test NDCG@10", domain: [0.09, 0.215], grid: true },
        marks: [
          Plot.dot(rows, {
            x: "coverage_pct",
            y: "ndcg10",
            r: 5.5,
            fill: (d) => (d.model === "Hybrid_Convex" || d.model === "TimeWeighted_EASE_R" ? VERMILION : TEAL),
          }),
          Plot.text(rows, {
            x: "coverage_pct",
            y: "ndcg10",
            text: "model",
            dy: -10,
            fontSize: 9.2,
            fill: INK,
          }),
        ],
      });
      renderInto(movieHost, chart, [
        { color: VERMILION, text: "Top ranking accuracy (Hybrid_Convex 0.19550)" },
        { color: TEAL, text: "Catalog discovery (SpectralPureSVD 21.60%)" },
      ]);
    }
  };
  document.querySelectorAll("[data-movie-mode]").forEach((btn) => {
    btn.addEventListener("click", () => {
      movieMode = btn.getAttribute("data-movie-mode") || "leakage";
      document.querySelectorAll("[data-movie-mode]").forEach((b) =>
        b.setAttribute("aria-pressed", b === btn ? "true" : "false")
      );
      drawMovie();
    });
  });
  drawMovie();

  // Dossier 5: NASA Fire Relay 5 Constellation Transitions
  const nasaHost = document.getElementById("chart-nasa-jumps");
  const transRows = data.fire_relay_hero.transitions.flatMap((t) => [
    { label: t.label, series: "Raw Unharmonized Jump", ratio: t.raw_ratio, red: t.step_reduction_pct },
    { label: t.label, series: "M3 Harmonized Jump", ratio: t.harmonized_ratio, red: t.step_reduction_pct },
  ]);
  const nasaChart = Plot.plot({
    width: 580,
    height: 275,
    marginLeft: 136,
    marginRight: 122,
    marginTop: 18,
    marginBottom: 34,
    x: { label: "Post / Pre 12-Month Ratio (1.0 = No Artificial Jump)", domain: [0, 4.7], grid: true },
    y: { label: null, padding: 0.2 },
    fy: { label: null, domain: data.fire_relay_hero.transitions.map((t) => t.label) },
    color: { domain: ["Raw Unharmonized Jump", "M3 Harmonized Jump"], range: [VERMILION, TEAL] },
    marks: [
      Plot.ruleX([1.0], { stroke: INK, strokeDasharray: "3,3", strokeOpacity: 0.7 }),
      Plot.barX(transRows, { x: "ratio", y: "series", fy: "label", fill: "series" }),
      Plot.text(transRows, {
        x: "ratio",
        y: "series",
        fy: "label",
        text: (d) => `${d.ratio.toFixed(2)}x`,
        dx: 5,
        textAnchor: "start",
        fontSize: 9.5,
        fill: INK,
      }),
    ],
  });
  renderInto(nasaHost, nasaChart, [
    { color: VERMILION, text: "Raw detection step ratio (up to 3.94x jump in 2012)" },
    { color: TEAL, text: "M3 Harmonized ratio (overall |delta_step| cut by 92.84%)" },
  ]);
}

function setupStaticInteractions() {
  const filterButtons = document.querySelectorAll(".filter-btn");
  const dossiers = document.querySelectorAll(".dossier");

  filterButtons.forEach((btn) => {
    btn.addEventListener("click", () => {
      const target = btn.getAttribute("data-filter") || "all";
      filterButtons.forEach((b) => b.setAttribute("aria-pressed", b === btn ? "true" : "false"));
      dossiers.forEach((d) => {
        const cat = d.getAttribute("data-category");
        d.hidden = target !== "all" && cat !== target;
      });
    });
  });

  const copyBtn = document.getElementById("copy-email-btn");
  const statusEl = document.getElementById("copy-status");
  if (copyBtn && statusEl) {
    copyBtn.addEventListener("click", async () => {
      const email = copyBtn.getAttribute("data-email") || "";
      try {
        await navigator.clipboard.writeText(email);
        statusEl.textContent = `Copied ${email} to clipboard.`;
      } catch {
        statusEl.textContent = `Email: ${email}`;
      }
    });
  }
}

init();
