/* SkillByte — Living Gamified Chip Design Roadmap & Progression Hub */

const STORAGE_PREFIX = "skillbyte_progress_v1_";
const LAST_SLUG_KEY = "skillbyte_last_slug";
const STREAK_DAYS_KEY = "skillbyte_streak_days_v1";
const NIGHT_OWL_KEY = "skillbyte_night_owl_v1";
const SEEN_TROPHIES_KEY = "skillbyte_seen_trophies_v1";
const TROPHY_DATES_KEY = "skillbyte_trophy_dates_v1";
const SOUND_PREF_KEY = "skillbyte_sound_enabled_v1";
const MUSIC_MOOD_KEY = "skillbyte_music_mood_v1";
const MUSIC_VOL_KEY = "skillbyte_music_vol_v1";
const ONBOARDING_KEY = "skillbyte_onboarding_v1";
const WEEKLY_GOAL_KEY = "skillbyte_weekly_goal_v1";

const RING_CIRCUMFERENCE = 2 * Math.PI * 46; // 289.03 for r=46
const MINI_RING_CIRCUMFERENCE = 2 * Math.PI * 18; // 113.10 for r=18

const XP_VALUES = {
  drill: 25,
  gate: 100,
  module: 150,
  level: 500,
};

const RANK_LADDER = [
  { name: "Chip Explorer", minXp: 0, tagline: "Start with the basics: how simple on/off switches combine to make smart circuits." },
  { name: "Logic Tinkerer", minXp: 500, tagline: "Build clean data paths and read circuit timing with growing confidence." },
  { name: "Circuit Builder", minXp: 1500, tagline: "Write clean, real-world hardware blocks and step-by-step pipelines." },
  { name: "Pipeline Architect", minXp: 3200, tagline: "Design smooth RISC-V processors, fast memory caches, and chip highways." },
  { name: "Bug Hunter", minXp: 6000, tagline: "Track down tricky edge-case bugs using smart checks and formal proofs." },
  { name: "Timing Pro", minXp: 10000, tagline: "Keep signals fast and reliable across real-world chip layouts and temperatures." },
  { name: "Tape-Out Lead", minXp: 14500, tagline: "Take a complete chip design all the way from code to factory-ready layout." },
  { name: "Principal Chip Architect", minXp: 18000, tagline: "Top-tier mastery across chip architecture, bug-hunting, and physical layout." },
];

const state = {
  activeView: "overview",
  manifest: [],
  summaries: {},
  curriculum: null,
  progress: { slug: "", completed_drills: [], completed_gates: [], active_node_id: null },
  selectedNodeId: null,
  overriddenNodes: new Set(),
  hubFilter: "all",
  trophyFilter: "all",
  energyFilter: "all",
  searchQuery: "",
  viewMode: "tiers",
  serverOnline: false,
  resetArmed: false,
  resetTimer: null,
  streakDays: [],
  nightOwlEarned: false,
  seenTrophies: new Set(),
  trophyDates: {},
  pendingTrophyQueue: [],
  soundEnabled: true,
  musicPlaying: false,
  musicMood: "lofi",
  musicVolume: 0.4,
  archTrackFocus: "all",
  archSelectedSlug: null,
  lessonStep: "understand",
  mobileWorkspacePane: "roadmap",
  deckOpen: false,
  profileTab: "bento",
  resourcesExpanded: false,
  onboarding: { completed: false, bonusXp: 0, checkedSkills: [] },
  weeklyGoalTarget: 3,
  justMasteredNodeId: null,
  justUnlockedNodeIds: new Set(),
  auth: { auth_enabled: false, providers: [], user: null },
  prevMetrics: {
    heroXp: 0,
    heroPct: 0,
    heroStreak: 0,
    heroGates: 0,
    heroDrills: 0,
    heroTrophies: 0,
    wsPct: 0,
    wsXp: 0,
  },
};

const els = {
  brandHome: document.getElementById("brand-home-link"),
  navLinks: document.querySelectorAll(".nav-link"),
  mobileNavBtns: document.querySelectorAll(".mnav-btn"),
  soundToggleBtns: document.querySelectorAll("[data-sound-toggle]"),
  musicToggleBtns: document.querySelectorAll("[data-music-toggle]"),
  musicMoodSelects: document.querySelectorAll("[data-music-mood]"),
  musicVolumeSliders: document.querySelectorAll("[data-music-volume]"),
  btnHeaderContinue: document.getElementById("btn-header-continue"),
  headerContinueLabel: document.getElementById("header-continue-label"),
  banner: document.getElementById("status-banner"),
  bannerText: document.getElementById("status-banner-text"),
  btnRetry: document.getElementById("btn-retry"),
  loading: document.getElementById("loading-view"),
  empty: document.getElementById("empty-view"),
  overviewView: document.getElementById("overview-view"),
  workspaceView: document.getElementById("workspace-view"),
  trophiesView: document.getElementById("trophies-view"),
  // Overview Bento
  heroGreeting: document.getElementById("hero-greeting"),
  heroSyncText: document.getElementById("hero-sync-text"),
  heroRankTitle: document.getElementById("hero-rank-title"),
  heroRankSub: document.getElementById("hero-rank-sub"),
  heroMasteryArc: document.getElementById("hero-mastery-arc"),
  heroMasteryPct: document.getElementById("hero-mastery-pct"),
  heroXpTotal: document.getElementById("hero-xp-total"),
  heroXpNext: document.getElementById("hero-xp-next"),
  heroXpFill: document.getElementById("hero-xp-fill"),
  heroXpBarWrap: document.getElementById("hero-xp-bar-wrap"),
  heroStreakVal: document.getElementById("hero-streak-val"),
  heroGatesVal: document.getElementById("hero-gates-val"),
  heroDrillsVal: document.getElementById("hero-drills-val"),
  heroTrophiesVal: document.getElementById("hero-trophies-val"),
  continueCard: document.getElementById("continue-mission-card"),
  continueKicker: document.getElementById("continue-kicker"),
  continueLevelCode: document.getElementById("continue-level-code"),
  continueTitle: document.getElementById("continue-title"),
  continueDesc: document.getElementById("continue-desc"),
  continueMeta: document.getElementById("continue-meta"),
  btnHeroContinue: document.getElementById("btn-hero-continue"),
  btnHeroContinueText: document.getElementById("btn-hero-continue-text"),
  // Full-Width 3D Silicon Architecture Showcase
  archTrackFilterBar: document.getElementById("arch-track-filter-bar"),
  archPowerBadge: document.getElementById("arch-power-badge"),
  pyramidStage: document.getElementById("silicon-pyramid-stage"),
  archFrontierCard: document.getElementById("arch-frontier-card"),
  archFrontierCode: document.getElementById("arch-frontier-code"),
  archFrontierTitle: document.getElementById("arch-frontier-title"),
  archFrontierFill: document.getElementById("arch-frontier-fill"),
  archFrontierPct: document.getElementById("arch-frontier-pct"),
  archFrontierNudge: document.getElementById("arch-frontier-nudge"),
  archInspectTrack: document.getElementById("arch-inspect-track"),
  archInspectState: document.getElementById("arch-inspect-state"),
  pyramidReadoutTitle: document.getElementById("pyramid-readout-title"),
  pyramidReadoutMeta: document.getElementById("pyramid-readout-meta"),
  archInspectModCount: document.getElementById("arch-inspect-mod-count"),
  archModuleLeds: document.getElementById("arch-module-leds"),
  archInspectGates: document.getElementById("arch-inspect-gates"),
  archInspectDrills: document.getElementById("arch-inspect-drills"),
  archInspectXp: document.getElementById("arch-inspect-xp"),
  btnArchOpenLevel: document.getElementById("btn-arch-open-level"),
  btnArchOpenLabel: document.getElementById("btn-arch-open-label"),
  trophyPreviewGrid: document.getElementById("trophy-preview-grid"),
  trophyStripSub: document.getElementById("trophy-strip-sub"),
  btnOpenAllTrophies: document.getElementById("btn-open-all-trophies"),
  trackFilterBar: document.getElementById("track-filter-bar"),
  roadmapOverviewBand: document.getElementById("roadmap-overview-band"),
  levelHubGroups: document.getElementById("level-hub-groups"),
  // Workspace
  btnBackOverview: document.getElementById("btn-back-overview"),
  workspaceLevelCode: document.getElementById("workspace-level-code"),
  workspaceLevelTitle: document.getElementById("workspace-level-title"),
  syncBadge: document.getElementById("sync-badge"),
  btnOpenSpec: document.getElementById("btn-open-spec"),
  spotlightCard: document.getElementById("spotlight-card"),
  spotlightEyebrow: document.getElementById("spotlight-eyebrow"),
  spotlightLoadChip: document.getElementById("spotlight-load-chip"),
  spotlightTitle: document.getElementById("spotlight-title"),
  spotlightSummary: document.getElementById("spotlight-summary"),
  spotlightMeta: document.getElementById("spotlight-meta"),
  btnStartNext: document.getElementById("btn-start-next"),
  btnStartNextLabel: document.getElementById("btn-start-next-label"),
  domainChip: document.getElementById("curriculum-domain-chip"),
  budgetChip: document.getElementById("daily-budget-chip"),
  workspaceRingArc: document.getElementById("workspace-ring-arc"),
  progressPercent: document.getElementById("progress-percent"),
  progressGates: document.getElementById("progress-gates"),
  progressDrills: document.getElementById("progress-drills"),
  progressLevelXp: document.getElementById("progress-level-xp"),
  progressFill: document.getElementById("progress-fill"),
  search: document.getElementById("node-search"),
  tiersContainer: document.getElementById("roadmap-tiers-container"),
  dagContainer: document.getElementById("roadmap-dag-container"),
  viewTiers: document.getElementById("view-tiers"),
  viewDag: document.getElementById("view-dag"),
  // Inspector
  insEmpty: document.getElementById("inspector-empty"),
  insBody: document.getElementById("inspector-body"),
  insId: document.getElementById("ins-id"),
  insStatus: document.getElementById("ins-status"),
  insLoad: document.getElementById("ins-load"),
  insTime: document.getElementById("ins-time"),
  insTitle: document.getElementById("ins-title"),
  insSummary: document.getElementById("ins-summary"),
  insDims: document.getElementById("ins-dims"),
  insPrereqBar: document.getElementById("ins-prereq-bar"),
  insLockedGuard: document.getElementById("ins-locked-guard"),
  insLockedText: document.getElementById("ins-locked-text"),
  chkOverrideLock: document.getElementById("chk-override-lock"),
  insBridge: document.getElementById("ins-bridge"),
  insBridgeText: document.getElementById("ins-bridge-text"),
  insScaffold: document.getElementById("ins-scaffold"),
  insScaffoldText: document.getElementById("ins-scaffold-text"),
  insTakeaway: document.getElementById("ins-takeaway"),
  insConcepts: document.getElementById("ins-concepts"),
  insDrillCount: document.getElementById("ins-drill-count"),
  insDrills: document.getElementById("ins-drills"),
  insProjectTitle: document.getElementById("ins-project-title"),
  insProjectDesc: document.getElementById("ins-project-desc"),
  insProjectConstraints: document.getElementById("ins-project-constraints"),
  insGateCount: document.getElementById("ins-gate-count"),
  insGates: document.getElementById("ins-gates"),
  insResources: document.getElementById("ins-resources"),
  // Trophies vault
  vaultCountBig: document.getElementById("vault-count-big"),
  ladderXpSummary: document.getElementById("ladder-xp-summary"),
  rankLadderGrid: document.getElementById("rank-ladder-grid"),
  trophyVaultGrid: document.getElementById("trophy-vault-grid"),
  // Modals & Overlays
  trophyUnlockDialog: document.getElementById("trophy-unlock-dialog"),
  trophyUnlockContent: document.getElementById("trophy-unlock-content"),
  specDialog: document.getElementById("spec-dialog"),
  specBody: document.getElementById("spec-dialog-body"),
  backupDialog: document.getElementById("backup-dialog"),
  backupFeedback: document.getElementById("backup-feedback"),
  btnReset: document.getElementById("btn-reset-progress"),
  toastStack: document.getElementById("toast-stack"),
  xpBurstLayer: document.getElementById("xp-burst-layer"),
  confettiCanvas: document.getElementById("celebration-canvas"),
  techTooltip: document.getElementById("tech-tooltip"),
  techTooltipCat: document.getElementById("tech-tooltip-cat"),
  techTooltipTerm: document.getElementById("tech-tooltip-term"),
  techTooltipDef: document.getElementById("tech-tooltip-def"),
};

/* ============================================================
   ENGINE 0: SEMANTIC TECHNICAL TYPOGRAPHY & GLOSSARY TOOLTIPS
   ============================================================ */
const TOKEN_CATEGORY_LABELS = {
  "tok-logic": "Logic & Digital",
  "tok-hdl": "HDL / RTL Syntax",
  "tok-arch": "Architecture & Bus",
  "tok-metric": "Timing & Metrics",
  "tok-tool": "EDA Tool & CLI",
  "tok-file": "File & Format",
};

const RAW_GLOSSARY_ENTRIES = [
  // Logic & Digital
  ["AND", "tok-logic", "Logic gate that outputs 1 only when all inputs are 1.", true],
  ["OR", "tok-logic", "Logic gate that outputs 1 when at least one input is 1.", true],
  ["NOT", "tok-logic", "Inverter gate that flips a single binary bit (0 becomes 1, 1 becomes 0).", true],
  ["NAND", "tok-logic", "Universal gate (NOT-AND) that forms the most area-efficient building block in CMOS standard cells.", true],
  ["NOR", "tok-logic", "Universal gate (NOT-OR) that outputs 1 only when every input is 0.", true],
  ["XOR", "tok-logic", "Exclusive-OR: outputs 1 when the two inputs are different. Widely used in adders and parity checks.", true],
  ["XNOR", "tok-logic", "Complement of XOR that outputs 1 when both inputs match; the core of equality comparators.", true],
  ["SOP", "tok-logic", "Sum of Products: Boolean form combining AND terms (minterms) with an OR gate.", true],
  ["POS", "tok-logic", "Product of Sums: Boolean form combining OR terms (maxterms) with an AND gate.", true],
  ["K-Map", "tok-logic", "Karnaugh Map: visual grid used to simplify a truth table into the fewest possible logic gates.", false],
  ["De Morgan", "tok-logic", "Boolean laws used to convert AND/OR logic into NAND-only or NOR-only gate structures.", false],
  ["don't-care", "tok-logic", "Input combination whose output can be either 0 or 1 (marked X) to help simplify gate logic.", false],
  ["CMOS", "tok-logic", "Complementary MOS: digital circuit style pairing PMOS (pull-up) and NMOS (pull-down) transistors for ultra-low static power.", true],
  ["NMOS", "tok-logic", "N-channel transistor that turns ON when gate = 1; strongly pulls the output down to ground (0).", true],
  ["PMOS", "tok-logic", "P-channel transistor that turns ON when gate = 0; strongly pulls the output up to VDD (1).", true],
  ["MUX", "tok-logic", "Multiplexer: digital switch that selects one of several input signals using a selector input.", true],
  ["Mux", "tok-logic", "Multiplexer: digital switch that selects one of several input signals using a selector input.", true],
  ["Decoder", "tok-logic", "Combinational circuit that turns an N-bit binary code into exactly one active line out of 2^N outputs.", false],
  ["Priority Encoder", "tok-logic", "Circuit that picks the highest-priority active input and outputs its binary index.", false],
  ["D-Latch", "tok-logic", "Level-sensitive storage element that passes input D whenever enable is high; prone to glitches if unintended.", false],
  ["D-FF", "tok-logic", "D Flip-Flop: edge-triggered storage element that captures input D only on a clock edge.", false],
  ["FSM", "tok-logic", "Finite State Machine: synchronous control unit with a fixed set of states that sequences datapath steps.", true],
  ["Moore", "tok-logic", "FSM style whose outputs depend only on the current state, making it naturally immune to input glitches.", false],
  ["Mealy", "tok-logic", "FSM style whose outputs depend on both the current state and current inputs; faster response but adds a combinational path.", false],
  ["One-Hot", "tok-logic", "FSM state encoding where only one bit is 1 per state for simpler, faster state decoding.", false],
  ["RCA", "tok-logic", "Ripple-Carry Adder: simplest multi-bit adder where the carry ripples step by step from LSB to MSB.", true],
  ["CLA", "tok-logic", "Carry-Lookahead Adder: fast adder that computes carries in parallel using generate and propagate signals.", true],
  ["Kogge-Stone", "tok-logic", "Parallel-prefix adder architecture with O(log N) logic depth for very high-speed addition.", false],
  ["Gray-Code", "tok-logic", "Binary sequence where consecutive numbers differ by only 1 bit; required for safe Async FIFO pointers.", false],
  ["LFSR", "tok-logic", "Linear Feedback Shift Register: lightweight shift-register circuit that generates pseudo-random bit patterns in hardware.", true],

  // HDL / RTL Syntax
  ["logic", "tok-hdl", "SystemVerilog 4-state data type (0, 1, X, Z) that replaces reg/wire and enforces safer single-driver rules.", true],
  ["always_comb", "tok-hdl", "SystemVerilog block for combinational logic; builds the sensitivity list automatically and catches accidental latches.", true],
  ["always_ff", "tok-hdl", "SystemVerilog block for clocked flip-flops to make sure synthesis builds real registers.", true],
  ["typedef enum", "tok-hdl", "Named enumerated type in SystemVerilog that keeps FSM states type-safe and easy to read in waveforms.", false],
  ["unique case", "tok-hdl", "SystemVerilog case statement that checks all branches are mutually exclusive and complete.", false],
  ["reg", "tok-hdl", "Procedural variable type in Verilog-2001 (does not always mean a physical flip-flop—it depends on the always block).", true],
  ["wire", "tok-hdl", "Net type in Verilog-2001 used to connect gates or continuous assign statements.", true],
  ["assign", "tok-hdl", "Continuous assignment statement for combinational logic that updates whenever its inputs change.", true],
  ["parameter", "tok-hdl", "Configurable HDL module constant that can be overridden when instantiating reusable IP.", true],
  ["localparam", "tok-hdl", "Internal HDL module constant that cannot be overridden from outside the module.", true],
  ["generate", "tok-hdl", "HDL construct used to repeat hardware blocks or pick circuit structures conditionally at elaboration time.", true],
  ["interface", "tok-hdl", "SystemVerilog bundle that groups related protocol signals together for cleaner module connections.", true],
  ["modport", "tok-hdl", "Signal direction list inside a SystemVerilog interface that separates master and slave roles.", true],
  ["posedge", "tok-hdl", "Rising edge (0 to 1 transition) of a clock or reset signal that triggers a flip-flop.", true],
  ["negedge", "tok-hdl", "Falling edge (1 to 0 transition) of a clock or reset signal.", true],
  ["$clog2", "tok-hdl", "SystemVerilog system function that computes ceiling(log2(N)), commonly used for address or counter bit widths.", false],
  ["$dumpfile", "tok-hdl", "Verilog system task that sets the output waveform file name (.vcd).", false],
  ["$dumpvars", "tok-hdl", "Verilog system task that chooses which signal hierarchy gets recorded into the waveform file.", false],
  ["$dlatch", "tok-hdl", "Internal Yosys latch cell primitive; synchronous RTL designs should have zero $dlatch cells.", false],
  ["$past", "tok-hdl", "SVA and formal function that reads a signal's value from an earlier clock cycle.", false],
  ["SVA", "tok-hdl", "SystemVerilog Assertions: declarative rules that automatically check protocol behavior during simulation or formal proof.", true],
  ["MULTIDRIVEN", "tok-hdl", "Verilator lint warning triggered when two different blocks drive the same signal (a hardware short circuit).", true],
  ["CASEINCOMPLETE", "tok-hdl", "Lint warning when a case block misses possible input values, risking an unintended latch.", true],
  ["WIDTHTRUNC", "tok-hdl", "Verilator warning when a wider value is silently cut down to fit a narrower signal.", true],
  ["uvm_object", "tok-hdl", "Base UVM class for temporary data items such as transactions and sequences.", true],
  ["uvm_component", "tok-hdl", "Base UVM class for fixed testbench blocks (driver, monitor, agent, env) that follow UVM phases.", true],
  ["raise_objection", "tok-hdl", "UVM call that keeps simulation running until active test sequences finish.", true],

  // Architecture, Signals & Bus
  ["RTL", "tok-arch", "Register-Transfer Level: chip design level describing how data flows between registers through combinational logic.", true],
  ["ASIC", "tok-arch", "Application-Specific Integrated Circuit: custom silicon chip designed for one specific task or product.", true],
  ["SoC", "tok-arch", "System-on-Chip: single silicon die combining CPUs, memory, accelerators, and interconnects.", true],
  ["valid/ready", "tok-arch", "Industry-standard 2-wire handshake: data transfers on a clock edge only when valid = 1 and ready = 1 together.", false],
  ["backpressure", "tok-arch", "Flow-control signal where a receiver lowers ready when full so the sender pauses without dropping data.", false],
  ["combinational loop", "tok-arch", "Feedback loop with no flip-flop in between, causing unstable oscillation and synthesis failure.", false],
  ["skid buffer", "tok-arch", "Small 1–2 entry buffer that breaks the ready timing path without adding pipeline bubbles.", false],
  ["FIFO", "tok-arch", "First-In First-Out: buffer queue that absorbs speed differences between a data producer and consumer.", true],
  ["AXI4", "tok-arch", "Advanced eXtensible Interface 4: high-speed SoC bus protocol with 5 independent channels and burst transfers.", true],
  ["AXI4-Lite", "tok-arch", "Lightweight AXI4 variant (single transfers, no bursts) widely used for control and status registers (CSRs).", true],
  ["CDC", "tok-arch", "Clock Domain Crossing: passing signals between two independent clocks, requiring special synchronizers.", true],
  ["RDC", "tok-arch", "Reset Domain Crossing: signal interaction across different reset domains that can trigger metastability.", true],
  ["2-FF synchronizer", "tok-arch", "Two flip-flops in series inside the destination clock domain to safely reduce metastability risk on 1-bit signals.", false],
  ["SRAM", "tok-arch", "Static RAM: fast on-chip memory built from 6 transistors per bit with synchronous access (usually 1-cycle latency).", true],
  ["RDW", "tok-arch", "Read-During-Write: reading and writing the exact same memory address on the same clock cycle.", true],
  ["MAC", "tok-arch", "Multiply-Accumulate: core A*B + C operation powering DSP blocks and AI accelerators.", true],
  ["Qm.n", "tok-arch", "Fixed-point number format with m integer bits and n fractional bits for area-efficient math.", true],
  ["RV32I", "tok-arch", "Base 32-bit integer RISC-V instruction set that forms the foundation of open modern CPUs.", true],
  ["ISA", "tok-arch", "Instruction Set Architecture: contract defining the instructions and registers shared by software and CPU hardware.", true],
  ["CSR", "tok-arch", "Control and Status Register: special RISC-V register for system settings, interrupts, and performance counters.", true],
  ["RAW", "tok-arch", "Read-After-Write: true data hazard where an instruction reads a register before an older one finishes writing it.", true],
  ["WAR", "tok-arch", "Write-After-Read: false hazard where a newer instruction writes a register before an older one reads it.", true],
  ["WAW", "tok-arch", "Write-After-Write: false hazard where two instructions write to the same architectural register.", true],
  ["lwStall", "tok-arch", "1-cycle stall signal for load-use hazards when memory data is not ready until the end of the MEM stage.", true],
  ["FlushD", "tok-arch", "Signal that clears the Decode (IF/ID) stage when a branch is taken or mispredicted.", true],
  ["FlushE", "tok-arch", "Signal that turns the Execute (ID/EX) stage into a NOP during a hazard stall or branch flush.", true],
  ["BF16", "tok-arch", "Brain Floating Point 16-bit: AI-friendly floating-point format with the same exponent range as FP32.", true],
  ["FMA", "tok-arch", "Fused Multiply-Add: computes (A*B)+C with a single rounding step for higher accuracy and lower latency.", true],
  ["LZA", "tok-arch", "Leading Zero Anticipator: circuit that predicts the first 1-bit position early to speed up floating-point normalization.", true],
  ["PLRU", "tok-arch", "Pseudo-Least Recently Used: compact binary-tree approximation for choosing which cache way to evict.", true],
  ["Tree-PLRU", "tok-arch", "Bit-tree PLRU implementation that needs only N-1 bits per set for an N-way cache.", false],
  ["MSHR", "tok-arch", "Miss Status Holding Register: table tracking active cache misses so a non-blocking cache can keep serving hits.", true],
  ["Gshare", "tok-arch", "Dynamic branch predictor that XORs the PC address with global branch history to reduce table collisions.", false],
  ["TAGE", "tok-arch", "Tagged Geometric History Length: high-accuracy branch predictor combining multiple history tables of growing length.", true],
  ["RAT", "tok-arch", "Register Alias Table: maps architectural registers to physical registers to remove WAR/WAW false hazards.", true],
  ["ROB", "tok-arch", "Reorder Buffer: circular queue that commits out-of-order instructions back in strict program order.", true],
  ["OoO", "tok-arch", "Out-of-Order Execution: CPU technique that runs instructions as soon as operands are ready instead of waiting in line.", true],
  ["SIMT", "tok-arch", "Single Instruction Multiple Threads: GPU execution model running one instruction across many parallel lanes (a warp).", true],
  ["Systolic Array", "tok-arch", "Grid of Processing Elements (PEs) that pass data rhythmically between neighbors for fast AI matrix math.", false],
  ["PE", "tok-arch", "Processing Element: basic compute tile (MAC + local registers) inside a Systolic Array.", true],
  ["NoC", "tok-arch", "Network-on-Chip: packet-based router and link fabric connecting many cores and accelerators on one SoC.", true],
  ["MESI", "tok-arch", "4-state cache coherence protocol (Modified, Exclusive, Shared, Invalid) keeping memory consistent across cores.", true],
  ["MOESI", "tok-arch", "Extension of MESI adding the Owned state so caches can share dirty data without immediately writing to main memory.", true],
  ["UVM", "tok-arch", "Universal Verification Methodology: industry-standard OOP verification framework with factories, phases, and TLM.", true],
  ["CRV", "tok-arch", "Constrained-Random Verification: generating legal random stimulus automatically to uncover hidden corner-case bugs.", true],
  ["RAL", "tok-arch", "Register Abstraction Layer: software mirror of all DUT registers for automated read/write checking.", true],
  ["TLM", "tok-arch", "Transaction-Level Modeling: passing whole data packets between verification blocks instead of individual pin toggles.", true],
  ["vPlan", "tok-arch", "Verification Plan: document mapping every design feature to test strategies and coverage goals.", true],
  ["GLS", "tok-arch", "Gate-Level Simulation: simulating the post-synthesis or post-route gate netlist (often with SDF timing) before tape-out.", true],
  ["LEC", "tok-arch", "Logic Equivalence Checking: mathematical proof that a gate netlist behaves identically to the original RTL.", true],
  ["BMC", "tok-arch", "Bounded Model Checking: formal proof that checks all possible inputs up to a fixed depth of k clock cycles.", true],
  ["k-induction", "tok-arch", "Formal proof method showing a property stays true forever (unbounded), beyond BMC cycle limits.", false],
  ["IC3", "tok-arch", "Formal algorithm (Property-Directed Reachability / PDR) that automatically discovers inductive invariants.", true],
  ["PLL", "tok-arch", "Phase-Locked Loop: mixed-signal block that generates and multiplies a clean clock locked to a reference.", true],
  ["SAR ADC", "tok-arch", "Successive Approximation Register ADC: low-power analog-to-digital converter using binary search.", false],
  ["PDK", "tok-arch", "Process Design Kit: foundry package containing transistor models, standard cells, and physical rules (like Sky130).", true],
  ["Sky130", "tok-arch", "Open-source 130 nm CMOS PDK by SkyWater enabling real end-to-end RTL-to-GDSII chip builds.", false],
  ["NLDM", "tok-arch", "Non-Linear Delay Model: 2D lookup table in .lib files mapping cell delay from input slew and output load.", true],
  ["CCS", "tok-arch", "Composite Current Source: high-accuracy current-based timing model used in advanced process nodes.", true],
  ["Multi-Vt", "tok-arch", "Mixing High-Vt (low leakage) and Low-Vt (faster) cells to balance chip speed and static power.", false],
  ["MCMM", "tok-arch", "Multi-Corner Multi-Mode: checking timing simultaneously across multiple PVT corners and chip operating modes.", true],
  ["PVT", "tok-arch", "Process, Voltage, Temperature: three physical variation factors spanning fastest (FF) to slowest (SS) corners.", true],
  ["OCV", "tok-arch", "On-Chip Variation: modeling small local manufacturing differences between transistors on the same die.", true],
  ["AOCV", "tok-arch", "Advanced OCV: derating factors based on logic depth and physical distance to avoid overly pessimistic timing.", true],
  ["CPPR", "tok-arch", "Common Path Pessimism Removal: removing double-counted variation on clock paths shared by launch and capture.", true],
  ["SDC", "tok-arch", "Synopsys Design Constraints: standard format for defining clock periods, I/O delays, and timing exceptions.", true],
  ["PDN", "tok-arch", "Power Distribution Network: metal grid delivering VDD and VSS power across all standard cells and macros.", true],
  ["CTS", "tok-arch", "Clock Tree Synthesis: building a balanced clock buffer network so the clock reaches all flip-flops nearly together.", true],
  ["UPF", "tok-arch", "Unified Power Format: standard for specifying power domains, isolation cells, level shifters, and clock gating.", true],
  ["ICG", "tok-arch", "Integrated Clock Gating: standard cell that safely pauses the clock to idle blocks without creating glitches.", true],
  ["DFT", "tok-arch", "Design for Testability: adding scan chains and test logic so fabricated chips can be screened for factory defects.", true],
  ["ATPG", "tok-arch", "Automatic Test Pattern Generation: generating test vectors to catch stuck-at and transition faults after manufacturing.", true],
  ["ECO", "tok-arch", "Engineering Change Order: surgical late-stage netlist or layout fix without re-running the entire P&R flow.", true],
  ["GDSII", "tok-arch", "Final polygon geometry file sent to a semiconductor foundry to manufacture lithography masks.", true],
  ["DRC", "tok-arch", "Design Rule Check: verifying that layout widths, spacings, and overlaps obey all foundry manufacturing rules.", true],
  ["LVS", "tok-arch", "Layout Versus Schematic: verifying that physical layout connectivity matches the gate-level netlist 100%.", true],

  // Timing & Metrics
  ["propagation delay", "tok-metric", "Physical time it takes for a gate's output to respond and settle after an input changes.", false],
  ["critical path", "tok-metric", "Slowest combinational path between two flip-flops, which sets the chip's maximum clock speed (fmax).", false],
  ["glitch", "tok-metric", "Short unwanted pulse at an output caused by uneven arrival times across parallel logic paths.", false],
  ["fmax", "tok-metric", "Maximum clock frequency a circuit can run at without violating setup time.", false],
  ["setup/hold", "tok-metric", "Two flip-flop timing rules: data must settle before the clock edge (setup) and stay steady right after (hold).", false],
  ["setup slack", "tok-metric", "Time margin left before violating setup time; >= 0 means the path meets speed requirements.", false],
  ["hold slack", "tok-metric", "Safety margin after the clock edge; hold violations cannot be fixed simply by slowing the clock.", false],
  ["slack", "tok-metric", "Difference between required arrival time and actual arrival time. Negative slack means a timing failure.", false],
  ["skew", "tok-metric", "Difference in clock arrival times between a launching flip-flop and a capturing flip-flop.", false],
  ["jitter", "tok-metric", "Random cycle-to-cycle variation in clock period that directly reduces setup timing margin.", false],
  ["metastability", "tok-metric", "Unstable state between logic 0 and 1 when a flip-flop violates setup/hold (often on async signals).", false],
  ["MTBF", "tok-metric", "Mean Time Between Failures: average time between metastability errors; ASICs target thousands of years.", true],
  ["slew rate", "tok-metric", "How fast a signal rises or falls (10%–90%); slow edges increase delay and short-circuit power.", false],
  ["WNS", "tok-metric", "Worst Negative Slack: single worst timing violation across all paths in an STA report.", true],
  ["TNS", "tok-metric", "Total Negative Slack: sum of all negative slacks, showing how widespread timing violations are.", true],
  ["IR-drop", "tok-metric", "Local supply voltage drop caused by current flowing through power-grid resistance, slowing down gates.", false],
  ["PPA", "tok-metric", "Power, Performance, Area: the three core trade-offs balanced in every chip design decision.", true],
  ["X-propagation", "tok-metric", "Spread of unknown (X) logic values in simulation, which can expose missing resets or uninitialized state.", false],
  ["unintended latch", "tok-metric", "Accidental latch created by synthesis when an if/case block leaves some combinational branches unassigned.", false],

  // EDA Tools & CLI
  ["WSL2", "tok-tool", "Windows Subsystem for Linux 2: lightweight Ubuntu Linux environment on Windows for running open-source EDA tools.", true],
  ["Digital", "tok-tool", "Interactive visual digital-logic simulator by Helmut Neemann for exploring gates, K-Maps, and signals.", true],
  ["Icarus Verilog", "tok-tool", "Lightweight open-source Verilog/SystemVerilog simulator (iverilog + vvp) for RTL and gate-level runs.", false],
  ["iverilog", "tok-tool", "Icarus Verilog compiler that builds .v/.sv source files into a simulation executable for vvp.", true],
  ["vvp", "tok-tool", "Icarus Verilog runtime engine that runs compiled simulations and writes logs and .vcd waveforms.", true],
  ["Verilator", "tok-tool", "Strict SystemVerilog linter (--lint-only -Wall) and ultra-fast simulator that compiles RTL to C++.", false],
  ["Yosys", "tok-tool", "Open-source RTL synthesis suite for mapping SystemVerilog to standard cells, checking $dlatch, and running LEC.", false],
  ["ABC", "tok-tool", "Combinational logic optimization engine inside Yosys that balances gate area and depth.", true],
  ["Surfer", "tok-tool", "Fast modern waveform viewer for inspecting .vcd signals, timing delays, and bus transactions.", false],
  ["GTKWave", "tok-tool", "Classic lightweight open-source waveform viewer available directly via apt on Ubuntu/WSL2.", false],
  ["SymbiYosys", "tok-tool", "Open-source formal verification front-end (.sby) driving BMC, k-induction, and IC3/PDR solvers.", false],
  ["Cocotb", "tok-tool", "Python coroutine verification framework for writing drivers, monitors, scoreboards, and coverage for RTL DUTs.", false],
  ["pyuvm", "tok-tool", "Python implementation of UVM built on Cocotb that runs lightly inside WSL2.", true],
  ["ngspice", "tok-tool", "Open-source SPICE circuit simulator (.cir) for CMOS transient waveforms and RC delay analysis.", true],
  ["OpenSTA", "tok-tool", "Open-source Static Timing Analysis engine for computing arrival times, slew, WNS, TNS, and checking SDCs.", false],
  ["OpenROAD", "tok-tool", "Open-source physical design engine covering floorplanning, PDN, placement, CTS, and routing.", false],
  ["OpenLane", "tok-tool", "Automated RTL-to-GDSII orchestrator linking Yosys, OpenROAD, OpenSTA, Magic, and Netgen.", false],
  ["OpenRCX", "tok-tool", "Parasitic RC extractor inside OpenROAD that generates .spef files for post-route STA.", false],
  ["KLayout", "tok-tool", "GDSII/OASIS layout viewer and editor for inspecting metal layers, pins, and DRC markers.", false],
  ["Magic", "tok-tool", "VLSI layout editor and physical DRC/SPICE extraction tool for open PDKs like Sky130.", true],
  ["Netgen", "tok-tool", "Open-source netlist comparison tool used to run Layout Versus Schematic (LVS) checks.", false],

  // File Formats
  [".vcd", "tok-file", "Value Change Dump: standard simulation waveform file opened in Surfer or GTKWave.", false],
  [".sv", "tok-file", "SystemVerilog source file extension used for both synthesizable RTL and testbenches.", false],
  [".sby", "tok-file", "SymbiYosys configuration file specifying the formal mode (bmc/prove/cover), depth, and RTL files.", false],
  [".cir", "tok-file", "SPICE netlist file containing transistors, RC elements, and transient simulation commands for ngspice.", false],
  [".lib", "tok-file", "Liberty timing file storing NLDM/CCS delay tables, power, and area for each standard cell.", false],
  [".lef", "tok-file", "Library Exchange Format: abstract cell sizes, pin positions, and metal layer rules for place-and-route.", false],
  [".spef", "tok-file", "Standard Parasitic Exchange Format: extracted wire resistance and capacitance (RC) data after routing.", false],
  ["SDF", "tok-file", "Standard Delay Format: file annotating real gate and wire delays for Gate-Level Simulation.", true],
];

const GLOSSARY_MAP = new Map();
const GLOSSARY_LOWER_MAP = new Map();
const AUTO_SCAN_TERMS = [];

for (const [term, cat, def, caseSensitive] of RAW_GLOSSARY_ENTRIES) {
  const key = term.toLowerCase();
  const entry = { key, term, cat, catLabel: TOKEN_CATEGORY_LABELS[cat] || "Technical Term", def, caseSensitive: Boolean(caseSensitive) };
  GLOSSARY_MAP.set(term, entry);
  if (!GLOSSARY_LOWER_MAP.has(key)) GLOSSARY_LOWER_MAP.set(key, entry);
  // Skip dot-prefixed extensions from word-boundary scan (handled separately)
  if (!term.startsWith(".") && !term.startsWith("$")) {
    AUTO_SCAN_TERMS.push(entry);
  }
}

// Sort longest first so multi-word terms like "AXI4-Lite" match before "AXI4"
AUTO_SCAN_TERMS.sort((a, b) => b.term.length - a.term.length);

function escapeRegExp(s) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

const AUTO_SCAN_REGEX = new RegExp(
  `(?<![A-Za-z0-9_/-])(${AUTO_SCAN_TERMS.map((t) => escapeRegExp(t.term)).join("|")})(?![A-Za-z0-9_/-])`,
  "gi"
);

function lookupGlossary(rawToken) {
  const trimmed = rawToken.trim();
  if (!trimmed) return null;
  if (GLOSSARY_MAP.has(trimmed)) return GLOSSARY_MAP.get(trimmed);
  const lower = trimmed.toLowerCase();
  const ci = GLOSSARY_LOWER_MAP.get(lower);
  if (ci && (!ci.caseSensitive || ci.term === trimmed)) return ci;
  // Check trailing extension like monitor4.v or test.vcd
  const extMatch = trimmed.match(/(\.(?:vcd|sv|sby|cir|lib|lef|spef))$/i);
  if (extMatch) return GLOSSARY_LOWER_MAP.get(extMatch[1].toLowerCase()) || null;
  return null;
}

function classifyBacktickToken(token) {
  const t = token.trim();
  const gl = lookupGlossary(t);
  if (gl) return { cat: gl.cat, glossaryKey: gl.key };

  // File names & extensions
  if (/(?:^|\.)(?:sv|v|vcd|sby|cir|lib|lef|sdc|spef|hex|ld|py|tcl|yaml|xml|json|wslconfig)$|^Makefile$/i.test(t) || /^sky130_/i.test(t)) {
    return { cat: "tok-file", glossaryKey: null };
  }
  // CLI commands & flags
  if (/^(?:sudo|apt|free|iverilog|vvp|verilator|yosys|opensta|openroad|klayout|magic|netgen|ngspice|sby|mcy|make|python3?|riscv64|flatten;|--|\-[A-Za-z])/i.test(t)) {
    return { cat: "tok-tool", glossaryKey: null };
  }
  // HDL keywords, directives, system tasks, warnings
  if (/^(?:\$|`|%Warning-|always_|always\b|typedef\b|unique\b|localparam\b|parameter\b|assign\b|default:|ifdef\b|ifndef\b|posedge\b|negedge\b|force\b|release\b|reg\b|wire\b|logic\b|uvm_|cocotb|initial\b|virtual\b|class\b|pure\b|randc?\b|assert\b|cover\b|build_phase|connect_phase|run_phase|report_phase)/i.test(t)) {
    return { cat: "tok-hdl", glossaryKey: null };
  }
  // Timing, delays, equations, comparisons
  if (/^(?:#\d|[-+]?\d+(?:\.\.\+?\d+)?\s*(?:ns|ps|ms|MHz|GHz|%)|<=|>=|!==|==|<|>|f_?max|VDD|VSS|WNS|TNS|WIDTH=|STATE_W=|USE_ONEHOT|P\s*=)/i.test(t)) {
    return { cat: "tok-metric", glossaryKey: null };
  }
  // Boolean expressions & logic gates
  if (/[&|~^]/.test(t) || /^(?:AND|OR|NOT|NAND|NOR|XOR|XNOR|X|SOP|POS|FSM|MUX|NMOS|PMOS|CMOS|D-FF|D-Latch|Binary|One-Hot)$/i.test(t) || /\b(?:not|and|or|buf)\s*#\d/i.test(t)) {
    return { cat: "tok-logic", glossaryKey: null };
  }
  // Default: Architecture / Signal / Module identifier
  return { cat: "tok-arch", glossaryKey: null };
}

function renderTokenHtml(displayText, cat, glossaryKey) {
  const safeText = escapeHtml(displayText);
  if (glossaryKey) {
    return `<code class="tech-tok ${cat} has-glossary" data-glossary-key="${escapeHtml(glossaryKey)}" role="button" tabindex="0">${safeText}</code>`;
  }
  return `<code class="tech-tok ${cat}">${safeText}</code>`;
}

function formatCurriculumText(rawText, options = {}) {
  if (!rawText) return "";
  const str = String(rawText);
  const placeholders = [];
  const stash = (html) => {
    const idx = placeholders.length;
    placeholders.push(html);
    return `\u0000T${idx}\u0000`;
  };

  const validModIds =
    options.linkModules && state.curriculum
      ? new Set((state.curriculum.nodes || []).map((n) => n.id))
      : null;

  // 1. Handle double-backtick Verilog directive spans like `` `ifdef USE_ONEHOT ``
  let work = str.replace(/``\s*([^`]+?)\s*``/g, (_, inner) => {
    const { cat, glossaryKey } = classifyBacktickToken(inner);
    return stash(renderTokenHtml(inner.trim(), cat, glossaryKey));
  });

  // 2. Handle single-backtick spans (`...`)
  work = work.replace(/`([^`]+)`/g, (_, inner) => {
    const trimmed = inner.trim();
    if (validModIds && validModIds.has(trimmed) && trimmed !== state.selectedNodeId) {
      return stash(
        `<button type="button" class="inline-mod-jump" data-inline-jump="${escapeHtml(trimmed)}" title="Open module ${escapeHtml(trimmed)}">${escapeHtml(trimmed)}</button>`
      );
    }
    const { cat, glossaryKey } = classifyBacktickToken(trimmed);
    return stash(renderTokenHtml(trimmed, cat, glossaryKey));
  });

  // 3. Escape remaining plain prose safely
  work = escapeHtml(work);

  // 4. Convert *italicized technical phrases* cleanly
  work = work.replace(/\*([^*\n]{2,64})\*/g, (_, inner) => `<em class="prose-em">${inner}</em>`);

  // 5. Auto-highlight un-backticked curated logic/HDL/architecture/tool terms (strictly respecting case-sensitivity)
  work = work.replace(AUTO_SCAN_REGEX, (match) => {
    const exact = GLOSSARY_MAP.get(match);
    if (exact) {
      return stash(renderTokenHtml(match, exact.cat, exact.key));
    }
    const ci = GLOSSARY_LOWER_MAP.get(match.toLowerCase());
    if (ci && !ci.caseSensitive) {
      return stash(renderTokenHtml(match, ci.cat, ci.key));
    }
    return match;
  });

  // 6. Highlight standalone file extensions in prose (e.g. .vcd, .lib, .spef)
  work = work.replace(/(?<![A-Za-z0-9_/])(\.(?:vcd|sv|sby|cir|lib|lef|sdc|spef|hex|wslconfig))(?![A-Za-z0-9_])/gi, (match) => {
    const gl = lookupGlossary(match);
    return stash(renderTokenHtml(match, "tok-file", gl ? gl.key : null));
  });

  // 7. Restore stashed token HTML
  return work.replace(/\u0000T(\d+)\u0000/g, (_, idx) => placeholders[Number(idx)] || "");
}

function formatCoreConceptItem(rawConcept) {
  const str = String(rawConcept || "");
  // Split at the first ": " outside backticks for clean editorial scannability
  let inTick = false;
  let splitIdx = -1;
  for (let i = 0; i < str.length - 1; i++) {
    if (str[i] === "`") inTick = !inTick;
    if (!inTick && str[i] === ":" && str[i + 1] === " ") {
      splitIdx = i;
      break;
    }
  }
  if (splitIdx > 0 && splitIdx < 76) {
    const lead = str.slice(0, splitIdx).trim();
    const body = str.slice(splitIdx + 2).trim();
    return `<li class="concept-item"><span class="concept-lead">${formatCurriculumText(lead)}</span><span class="concept-body">${formatCurriculumText(body)}</span></li>`;
  }
  return `<li class="concept-item"><span class="concept-body">${formatCurriculumText(str)}</span></li>`;
}

const GlossaryTooltip = (() => {
  let activeEl = null;
  let pinned = false;

  function position(anchor) {
    const tip = els.techTooltip;
    if (!tip || !anchor) return;
    const rect = anchor.getBoundingClientRect();
    const pad = 12;
    const tipW = tip.offsetWidth || 280;
    const tipH = tip.offsetHeight || 96;

    let left = rect.left + rect.width / 2 - tipW / 2;
    left = Math.max(pad, Math.min(window.innerWidth - tipW - pad, left));

    let top = rect.top - tipH - 10;
    if (top < pad) {
      top = rect.bottom + 10;
    }
    top = Math.max(pad, Math.min(window.innerHeight - tipH - pad, top));

    tip.style.left = `${Math.round(left)}px`;
    tip.style.top = `${Math.round(top)}px`;
  }

  function show(anchor, pin = false) {
    if (!els.techTooltip || !anchor) return;
    const key = anchor.dataset.glossaryKey;
    const entry = key ? GLOSSARY_LOWER_MAP.get(key) : null;
    if (!entry) return;

    activeEl = anchor;
    pinned = pin;
    els.techTooltipCat.textContent = entry.catLabel;
    els.techTooltipCat.className = `tech-tooltip-cat ${entry.cat}`;
    els.techTooltipTerm.textContent = entry.term;
    els.techTooltipDef.textContent = entry.def;

    els.techTooltip.setAttribute("aria-hidden", "false");
    els.techTooltip.classList.add("is-visible");
    position(anchor);
  }

  function hide(force = false) {
    if (!els.techTooltip) return;
    if (pinned && !force) return;
    activeEl = null;
    pinned = false;
    els.techTooltip.classList.remove("is-visible");
    els.techTooltip.setAttribute("aria-hidden", "true");
  }

  function init() {
    document.addEventListener("pointerover", (e) => {
      const tok = e.target.closest?.("[data-glossary-key]");
      if (tok && e.pointerType !== "touch") {
        show(tok, false);
      }
    });

    document.addEventListener("pointerout", (e) => {
      const tok = e.target.closest?.("[data-glossary-key]");
      if (tok && tok === activeEl && !pinned) {
        hide(false);
      }
    });

    document.addEventListener("focusin", (e) => {
      const tok = e.target.closest?.("[data-glossary-key]");
      if (tok) show(tok, false);
    });

    document.addEventListener("focusout", (e) => {
      const tok = e.target.closest?.("[data-glossary-key]");
      if (tok && !pinned) hide(false);
    });

    document.addEventListener("click", (e) => {
      const jumpBtn = e.target.closest?.("[data-inline-jump]");
      if (jumpBtn) {
        e.preventDefault();
        e.stopPropagation();
        SoundEngine.play("tick");
        hide(true);
        selectNode(jumpBtn.dataset.inlineJump);
        return;
      }

      const tok = e.target.closest?.("[data-glossary-key]");
      if (tok) {
        // Prevent accidental checkbox toggle when tapping a glossary term inside a drill/gate label
        if (tok.closest("label.check-item")) {
          e.preventDefault();
          e.stopPropagation();
        }
        if (activeEl === tok && pinned) {
          hide(true);
        } else {
          SoundEngine.play("tick");
          show(tok, true);
        }
        return;
      }

      if (pinned) hide(true);
    });

    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && activeEl) {
        hide(true);
      }
    });

    window.addEventListener(
      "scroll",
      () => {
        if (activeEl) position(activeEl);
      },
      true
    );
  }

  return { init, hide };
})();

/* ============================================================
   ENGINE 1: WEB AUDIO TACTILE SFX + PROCEDURAL FOCUS MUSIC SYNTH
   ============================================================ */
const SPEAKER_ON_SVG = `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14"/></svg>`;
const SPEAKER_OFF_SVG = `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><line x1="22" y1="9" x2="16" y2="15"/><line x1="16" y1="9" x2="22" y2="15"/></svg>`;

const AudioHub = (() => {
  let ctx = null;
  let noiseBuf = null;

  function getContext() {
    if (!ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      ctx = new AudioCtx();
    }
    if (ctx.state === "suspended") {
      ctx.resume().catch(() => {});
    }
    return ctx;
  }

  function getNoiseBuffer(audioCtx) {
    if (noiseBuf && noiseBuf.sampleRate === audioCtx.sampleRate) return noiseBuf;
    const len = Math.floor(audioCtx.sampleRate * 0.25);
    const buf = audioCtx.createBuffer(1, len, audioCtx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i += 1) {
      data[i] = Math.random() * 2 - 1;
    }
    noiseBuf = buf;
    return noiseBuf;
  }

  return { getContext, getNoiseBuffer };
})();

const SoundEngine = (() => {
  let lastPlayMs = 0;
  let lastHoverMs = 0;

  function tone(audioCtx, freqStart, freqEnd, startTime, duration, type, peakGain) {
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, startTime);
    if (freqEnd !== freqStart) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), startTime + duration);
    }
    gain.gain.setValueAtTime(0.0001, startTime);
    gain.gain.exponentialRampToValueAtTime(peakGain, startTime + Math.min(0.012, duration * 0.35));
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start(startTime);
    osc.stop(startTime + duration + 0.025);
  }

  function clickTransient(audioCtx, startTime, peakGain = 0.018) {
    const src = audioCtx.createBufferSource();
    src.buffer = AudioHub.getNoiseBuffer(audioCtx);
    const bp = audioCtx.createBiquadFilter();
    bp.type = "bandpass";
    bp.frequency.setValueAtTime(2400, startTime);
    bp.Q.setValueAtTime(2.4, startTime);
    const gain = audioCtx.createGain();
    gain.gain.setValueAtTime(0.0001, startTime);
    gain.gain.exponentialRampToValueAtTime(peakGain, startTime + 0.003);
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + 0.018);
    src.connect(bp);
    bp.connect(gain);
    gain.connect(audioCtx.destination);
    src.start(startTime);
    src.stop(startTime + 0.024);
  }

  return {
    play(kind, options = {}) {
      if (!state.soundEnabled) return;
      const nowMs = performance.now();
      if (kind === "hover") {
        if (nowMs - lastHoverMs < 80) return;
        lastHoverMs = nowMs;
      } else if (options.delegated && nowMs - lastPlayMs < 60) {
        return;
      } else if (kind !== "hover") {
        lastPlayMs = nowMs;
      }

      const audioCtx = AudioHub.getContext();
      if (!audioCtx) return;
      const now = audioCtx.currentTime;

      if (kind === "tick") {
        clickTransient(audioCtx, now, 0.016);
        tone(audioCtx, 740, 440, now, 0.026, "triangle", 0.032);
      } else if (kind === "hover") {
        tone(audioCtx, 1080, 1340, now, 0.028, "sine", 0.015);
      } else if (kind === "select") {
        clickTransient(audioCtx, now, 0.015);
        tone(audioCtx, 440, 440, now, 0.075, "sine", 0.044);
        tone(audioCtx, 659.25, 659.25, now + 0.04, 0.11, "triangle", 0.04);
      } else if (kind === "modalOpen") {
        tone(audioCtx, 392, 587.33, now, 0.11, "sine", 0.042);
        tone(audioCtx, 587.33, 783.99, now + 0.045, 0.12, "triangle", 0.03);
      } else if (kind === "modalClose") {
        tone(audioCtx, 523.25, 349.23, now, 0.095, "sine", 0.036);
      } else if (kind === "uncheck") {
        tone(audioCtx, 420, 275, now, 0.06, "sine", 0.036);
      } else if (kind === "drill") {
        tone(audioCtx, 523.25, 523.25, now, 0.09, "sine", 0.055);
        tone(audioCtx, 783.99, 783.99, now + 0.055, 0.14, "triangle", 0.052);
      } else if (kind === "gate") {
        tone(audioCtx, 659.25, 659.25, now, 0.11, "sine", 0.06);
        tone(audioCtx, 830.61, 830.61, now + 0.06, 0.12, "triangle", 0.055);
        tone(audioCtx, 987.77, 987.77, now + 0.12, 0.21, "sine", 0.062);
      } else if (kind === "powerUp") {
        const chord = [261.63, 329.63, 392.0, 523.25, 659.25, 1046.5];
        chord.forEach((f, idx) => {
          tone(audioCtx, f, f * 1.003, now + idx * 0.055, 0.34, idx % 2 === 0 ? "triangle" : "sine", 0.048);
        });
      } else if (kind === "celebrate") {
        const notes = [523.25, 659.25, 783.99, 1046.5];
        notes.forEach((f, idx) => {
          tone(audioCtx, f, f, now + idx * 0.075, 0.25, idx === 3 ? "triangle" : "sine", 0.065);
        });
      }
    },
  };
})();

const MusicEngine = (() => {
  let masterGain = null;
  let busFilter = null;
  let delayNode = null;
  let delayFeedback = null;
  let delayWet = null;
  let timerId = null;
  let stepIndex = 0;

  function ensureBus(audioCtx) {
    if (masterGain && masterGain.context === audioCtx) return;
    masterGain = audioCtx.createGain();
    masterGain.gain.setValueAtTime(0.0001, audioCtx.currentTime);

    busFilter = audioCtx.createBiquadFilter();
    busFilter.type = "lowpass";
    busFilter.frequency.setValueAtTime(2100, audioCtx.currentTime);
    busFilter.Q.setValueAtTime(0.7, audioCtx.currentTime);

    delayNode = audioCtx.createDelay(1.0);
    delayNode.delayTime.setValueAtTime(0.32, audioCtx.currentTime);
    delayFeedback = audioCtx.createGain();
    delayFeedback.gain.setValueAtTime(0.24, audioCtx.currentTime);
    const delayTone = audioCtx.createBiquadFilter();
    delayTone.type = "lowpass";
    delayTone.frequency.setValueAtTime(1350, audioCtx.currentTime);
    delayWet = audioCtx.createGain();
    delayWet.gain.setValueAtTime(0.26, audioCtx.currentTime);

    busFilter.connect(masterGain);
    busFilter.connect(delayNode);
    delayNode.connect(delayTone);
    delayTone.connect(delayFeedback);
    delayFeedback.connect(delayNode);
    delayTone.connect(delayWet);
    delayWet.connect(masterGain);
    masterGain.connect(audioCtx.destination);
  }

  function applyMoodFilter(audioCtx, mood) {
    if (!busFilter) return;
    const cutoff = mood === "ambient" ? 1650 : mood === "pulse" ? 2550 : 2050;
    busFilter.frequency.setTargetAtTime(cutoff, audioCtx.currentTime, 0.12);
    if (delayWet) {
      delayWet.gain.setTargetAtTime(mood === "ambient" ? 0.42 : mood === "lofi" ? 0.28 : 0.2, audioCtx.currentTime, 0.12);
    }
  }

  function targetGain() {
    return Math.max(0.0001, Math.min(0.32, state.musicVolume * 0.28));
  }

  function playPadVoice(audioCtx, freqs, now, duration, attack, peak, wave = "triangle") {
    freqs.forEach((f, idx) => {
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = idx === 0 ? "sine" : wave;
      osc.frequency.setValueAtTime(f, now);
      osc.detune.setValueAtTime((idx % 2 === 0 ? -1 : 1) * (3 + idx * 1.6), now);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(peak / freqs.length, now + attack);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
      osc.connect(gain);
      gain.connect(busFilter);
      osc.start(now);
      osc.stop(now + duration + 0.08);
    });
  }

  function playPluck(audioCtx, freq, now, duration, peak, wave = "sine") {
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = wave;
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(peak, now + 0.014);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(busFilter);
    osc.start(now);
    osc.stop(now + duration + 0.05);
  }

  function playSoftKick(audioCtx, now, peak = 0.2) {
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(112, now);
    osc.frequency.exponentialRampToValueAtTime(42, now + 0.11);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(peak, now + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.19);
    osc.connect(gain);
    gain.connect(busFilter);
    osc.start(now);
    osc.stop(now + 0.22);
  }

  function playBrushHat(audioCtx, now, peak = 0.032) {
    const src = audioCtx.createBufferSource();
    src.buffer = AudioHub.getNoiseBuffer(audioCtx);
    const hp = audioCtx.createBiquadFilter();
    hp.type = "highpass";
    hp.frequency.setValueAtTime(4800, now);
    const lp = audioCtx.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.setValueAtTime(8600, now);
    const gain = audioCtx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(peak, now + 0.005);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.048);
    src.connect(hp);
    hp.connect(lp);
    lp.connect(gain);
    gain.connect(busFilter);
    src.start(now);
    src.stop(now + 0.06);
  }

  function tickLofi(audioCtx, step) {
    const now = audioCtx.currentTime + 0.03;
    const bar = Math.floor(step / 8) % 4;
    const beat = step % 8;

    // Warm jazz-lo-fi 9th chords: Dm9 -> G13 -> Cmaj9 -> Am9
    const chords = [
      [146.83, 220.0, 261.63, 329.63, 349.23],
      [196.0, 246.94, 329.63, 349.23, 440.0],
      [130.81, 196.0, 246.94, 293.66, 329.63],
      [110.0, 196.0, 246.94, 261.63, 329.63],
    ];
    const bass = [73.42, 98.0, 65.41, 55.0];
    const melody = [523.25, 587.33, 659.25, 783.99, 659.25, 587.33, 523.25, 440.0];

    if (beat === 0) {
      playPadVoice(audioCtx, chords[bar], now, 3.1, 0.14, 0.28, "triangle");
      playPluck(audioCtx, bass[bar], now, 1.5, 0.14, "sine");
      playSoftKick(audioCtx, now, 0.18);
    } else if (beat === 3) {
      playSoftKick(audioCtx, now, 0.11);
    } else if (beat === 4) {
      playBrushHat(audioCtx, now, 0.042);
      playPluck(audioCtx, bass[bar] * 2, now, 0.9, 0.075, "sine");
    }

    if (beat % 2 === 1) {
      playBrushHat(audioCtx, now, 0.022);
    }

    if (beat === 2 || beat === 6) {
      const note = melody[(bar * 2 + (beat === 6 ? 1 : 0)) % melody.length];
      playPluck(audioCtx, note, now, 0.65, 0.052, "sine");
    }
  }

  function tickAmbient(audioCtx, step) {
    const now = audioCtx.currentTime + 0.04;
    const drones = [
      [130.81, 196.0, 246.94, 293.66], // Cmaj9
      [146.83, 220.0, 261.63, 329.63], // Dm9
      [164.81, 246.94, 293.66, 392.0], // Em7
      [110.0, 164.81, 246.94, 329.63], // Am9
    ];
    const droplets = [523.25, 587.33, 659.25, 783.99, 987.77, 880.0];

    if (step % 2 === 0) {
      const chord = drones[Math.floor(step / 2) % drones.length];
      playPadVoice(audioCtx, chord, now, 4.6, 0.95, 0.26, "sine");
    }
    const bell = droplets[(step * 3 + 1) % droplets.length];
    playPluck(audioCtx, bell, now + 0.35, 1.85, 0.042, "sine");
  }

  function tickPulse(audioCtx, step) {
    const now = audioCtx.currentTime + 0.025;
    const bar = Math.floor(step / 8) % 4;
    const beat = step % 8;

    const arps = [
      [220.0, 261.63, 329.63, 392.0, 440.0, 392.0, 329.63, 261.63], // Am7
      [174.61, 220.0, 261.63, 329.63, 349.23, 329.63, 261.63, 220.0], // Fmaj7
      [130.81, 196.0, 246.94, 261.63, 329.63, 261.63, 246.94, 196.0], // Cmaj7
      [196.0, 246.94, 293.66, 329.63, 392.0, 329.63, 293.66, 246.94], // G6
    ];
    const sub = [110.0, 87.31, 65.41, 98.0];

    playPluck(audioCtx, arps[bar][beat], now, 0.32, 0.068, "triangle");
    if (beat === 0) {
      playPadVoice(audioCtx, [sub[bar], sub[bar] * 2], now, 2.3, 0.08, 0.16, "sine");
    }
    if (beat % 2 === 0) {
      playSoftKick(audioCtx, now, beat === 0 ? 0.17 : 0.11);
    } else {
      playBrushHat(audioCtx, now, 0.026);
    }
  }

  function startLoop(audioCtx) {
    if (timerId) {
      clearInterval(timerId);
      timerId = null;
    }
    stepIndex = 0;
    const mood = state.musicMood;
    const intervalMs = mood === "ambient" ? 1900 : mood === "pulse" ? 315 : 405;

    const runStep = () => {
      if (!state.musicPlaying) return;
      if (state.musicMood === "ambient") tickAmbient(audioCtx, stepIndex);
      else if (state.musicMood === "pulse") tickPulse(audioCtx, stepIndex);
      else tickLofi(audioCtx, stepIndex);
      stepIndex += 1;
    };

    runStep();
    timerId = setInterval(runStep, intervalMs);
  }

  return {
    start() {
      const audioCtx = AudioHub.getContext();
      if (!audioCtx) return;
      ensureBus(audioCtx);
      applyMoodFilter(audioCtx, state.musicMood);
      state.musicPlaying = true;
      const now = audioCtx.currentTime;
      masterGain.gain.cancelScheduledValues(now);
      masterGain.gain.setValueAtTime(Math.max(0.0001, masterGain.gain.value), now);
      masterGain.gain.linearRampToValueAtTime(targetGain(), now + 0.24);
      startLoop(audioCtx);
      syncAudioStudioUI();
    },

    stop() {
      state.musicPlaying = false;
      if (timerId) {
        clearInterval(timerId);
        timerId = null;
      }
      if (masterGain) {
        const now = masterGain.context.currentTime;
        masterGain.gain.cancelScheduledValues(now);
        masterGain.gain.setValueAtTime(Math.max(0.0001, masterGain.gain.value), now);
        masterGain.gain.linearRampToValueAtTime(0.0001, now + 0.22);
      }
      syncAudioStudioUI();
    },

    toggle() {
      if (state.musicPlaying) this.stop();
      else this.start();
    },

    setMood(mood) {
      state.musicMood = ["lofi", "ambient", "pulse"].includes(mood) ? mood : "lofi";
      saveLocalJson(MUSIC_MOOD_KEY, state.musicMood);
      if (state.musicPlaying) {
        const audioCtx = AudioHub.getContext();
        if (audioCtx) {
          ensureBus(audioCtx);
          applyMoodFilter(audioCtx, state.musicMood);
          startLoop(audioCtx);
        }
      }
      syncAudioStudioUI();
    },

    setVolume(vol01) {
      state.musicVolume = Math.max(0, Math.min(1, Number(vol01) || 0));
      saveLocalJson(MUSIC_VOL_KEY, state.musicVolume);
      if (masterGain && state.musicPlaying) {
        masterGain.gain.setTargetAtTime(targetGain(), masterGain.context.currentTime, 0.04);
      }
      syncAudioStudioUI();
    },
  };
})();

const MUSIC_MOOD_SHORT = {
  lofi: "Lo-Fi",
  ambient: "Ambient",
  pulse: "Pulse",
};

function renderSoundToggleButtons() {
  els.soundToggleBtns.forEach((btn) => {
    btn.classList.toggle("is-muted", !state.soundEnabled);
    btn.setAttribute("aria-pressed", String(state.soundEnabled));
    const icon = btn.querySelector(".sound-icon");
    const label = btn.querySelector(".sound-label");
    if (icon) icon.innerHTML = state.soundEnabled ? SPEAKER_ON_SVG : SPEAKER_OFF_SVG;
    if (label) label.textContent = state.soundEnabled ? "SFX On" : "SFX Off";
  });
}

function syncAudioStudioUI() {
  renderSoundToggleButtons();
  const moodShort = MUSIC_MOOD_SHORT[state.musicMood] || "Lo-Fi";
  els.musicToggleBtns.forEach((btn) => {
    btn.classList.toggle("is-playing", state.musicPlaying);
    btn.setAttribute("aria-pressed", String(state.musicPlaying));
    const label = btn.querySelector(".music-label");
    if (label) label.textContent = state.musicPlaying ? `${moodShort} On` : `${moodShort} Off`;
  });
  els.musicMoodSelects.forEach((sel) => {
    if (sel.value !== state.musicMood) sel.value = state.musicMood;
  });
  const volPct = String(Math.round(state.musicVolume * 100));
  els.musicVolumeSliders.forEach((slider) => {
    if (slider.value !== volPct) slider.value = volPct;
  });
  const triggerBtn = document.getElementById("btn-audio-popover");
  const triggerLabel = document.getElementById("audio-trigger-label");
  if (triggerBtn) triggerBtn.classList.toggle("is-playing", state.musicPlaying);
  if (triggerLabel) triggerLabel.textContent = state.musicPlaying ? `${moodShort} On` : "Audio";
}

// Global delegated click SFX: ensures every button, tab, accordion, card & control gives tactile feedback
document.addEventListener(
  "click",
  (e) => {
    const interactive = e.target.closest(
      "button, a, summary, [role='button'], [role='tab'], .level-card, .node-card, .dag-node, .tech-tok"
    );
    if (!interactive || interactive.disabled) return;
    if (interactive.matches("[data-sound-toggle]")) return;
    // Defer slightly so explicit handlers that play drill/gate/select/modalOpen take priority without double-clicking
    setTimeout(() => {
      SoundEngine.play("tick", { delegated: true });
    }, 0);
  },
  true
);

/* ============================================================
   ENGINE 2: ROLLING ODOMETER & SVG RING ANIMATORS
   ============================================================ */
const activeNumberAnims = new WeakMap();

function animateNumber(el, fromVal, toVal, formatter, duration = 460) {
  if (!el) return;
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const prevRaf = activeNumberAnims.get(el);
  if (prevRaf) cancelAnimationFrame(prevRaf);

  if (reduced || fromVal === toVal) {
    el.textContent = formatter(toVal);
    return;
  }

  const start = performance.now();
  function tick(now) {
    const progress = Math.min(1, (now - start) / duration);
    const eased = 1 - Math.pow(1 - progress, 3);
    const current = Math.round(fromVal + (toVal - fromVal) * eased);
    el.textContent = formatter(current);
    if (progress < 1) {
      activeNumberAnims.set(el, requestAnimationFrame(tick));
    } else {
      activeNumberAnims.delete(el);
    }
  }
  activeNumberAnims.set(el, requestAnimationFrame(tick));
}

function setRingProgress(arcEl, pct) {
  if (!arcEl) return;
  const clamped = Math.max(0, Math.min(100, pct));
  const offset = RING_CIRCUMFERENCE * (1 - clamped / 100);
  arcEl.style.strokeDashoffset = String(offset.toFixed(2));
}

function spawnClickXpBurst(anchorEl, text, isEmerald = false) {
  if (!anchorEl || !els.xpBurstLayer) return;
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const rect = anchorEl.getBoundingClientRect();
  const burst = document.createElement("div");
  burst.className = `xp-float-burst ${isEmerald ? "is-emerald" : ""}`;
  burst.textContent = text;
  burst.style.left = `${rect.left + rect.width * 0.5}px`;
  burst.style.top = `${Math.max(24, rect.top - 6)}px`;
  els.xpBurstLayer.appendChild(burst);
  setTimeout(() => burst.remove(), 780);
}

/* ============================================================
   ENGINE 3: SLIDING SEGMENTED INDICATOR, SPOTLIGHT & 3D TILT
   ============================================================ */
function syncSegmentedBar(bar) {
  if (!bar) return;
  const slider = bar.querySelector(".seg-slider");
  const active = bar.querySelector(".seg-btn.is-active");
  if (!slider || !active) return;
  const barRect = bar.getBoundingClientRect();
  const btnRect = active.getBoundingClientRect();
  if (btnRect.width <= 0) return;

  bar.classList.add("has-slider");
  const offsetX = btnRect.left - barRect.left + bar.scrollLeft;
  slider.style.width = `${btnRect.width}px`;
  slider.style.transform = `translate3d(${offsetX}px, 0, 0)`;
  slider.style.opacity = "1";
}

function syncAllSegmentedSliders() {
  requestAnimationFrame(() => {
    document.querySelectorAll(".segmented-bar").forEach(syncSegmentedBar);
  });
}

function bindSpotlightSurfaces(root = document) {
  if (window.matchMedia("(pointer: coarse)").matches) return;
  root.querySelectorAll(".spotlight-surface, .level-card").forEach((el) => {
    if (el.dataset.spotlightBound) return;
    el.dataset.spotlightBound = "1";
    el.addEventListener("pointermove", (e) => {
      const rect = el.getBoundingClientRect();
      el.style.setProperty("--mx", `${e.clientX - rect.left}px`);
      el.style.setProperty("--my", `${e.clientY - rect.top}px`);
    });
  });
}

function bindTrophy3DTilt(root = document) {
  if (
    window.matchMedia("(prefers-reduced-motion: reduce)").matches ||
    window.matchMedia("(pointer: coarse)").matches
  ) {
    return;
  }
  root.querySelectorAll(".trophy-poster.is-unlocked").forEach((card) => {
    if (card.dataset.tiltBound) return;
    card.dataset.tiltBound = "1";
    let rafId = null;

    card.addEventListener("pointermove", (e) => {
      if (rafId) cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(() => {
        const rect = card.getBoundingClientRect();
        const px = (e.clientX - rect.left) / rect.width;
        const py = (e.clientY - rect.top) / rect.height;
        const rx = (0.5 - py) * 14;
        const ry = (px - 0.5) * 16;
        card.classList.add("is-tilting");
        card.style.setProperty("--rx", `${rx.toFixed(2)}deg`);
        card.style.setProperty("--ry", `${ry.toFixed(2)}deg`);
        card.style.setProperty("--gx", `${(px * 100).toFixed(1)}%`);
        card.style.setProperty("--gy", `${(py * 100).toFixed(1)}%`);
      });
    });

    card.addEventListener("pointerleave", () => {
      if (rafId) cancelAnimationFrame(rafId);
      card.classList.remove("is-tilting");
      card.style.setProperty("--rx", "0deg");
      card.style.setProperty("--ry", "0deg");
    });
  });
}

/* ============================================================
   UTILITIES & STORAGE
   ============================================================ */
function escapeHtml(text) {
  return String(text ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function getTodayDateKey() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
}

function loadLocalJson(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    if (raw !== null) return JSON.parse(raw);
  } catch (_) {}
  return fallback;
}

function saveLocalJson(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch (_) {}
}

function loadLocalProgress(slug) {
  const prog = loadLocalJson(STORAGE_PREFIX + slug, {
    slug,
    completed_drills: [],
    completed_gates: [],
    active_node_id: null,
    notes: {},
  });
  if (!prog.notes || typeof prog.notes !== "object" || Array.isArray(prog.notes)) {
    prog.notes = {};
  }
  return prog;
}

function saveLocalProgress(progress) {
  saveLocalJson(STORAGE_PREFIX + progress.slug, progress);
}

function hydrateGamificationStorage() {
  state.streakDays = loadLocalJson(STREAK_DAYS_KEY, []);
  state.nightOwlEarned = Boolean(loadLocalJson(NIGHT_OWL_KEY, false));
  state.seenTrophies = new Set(loadLocalJson(SEEN_TROPHIES_KEY, []));
  state.trophyDates = loadLocalJson(TROPHY_DATES_KEY, {});
  state.soundEnabled = Boolean(loadLocalJson(SOUND_PREF_KEY, true));
  const savedMood = loadLocalJson(MUSIC_MOOD_KEY, "lofi");
  state.musicMood = ["lofi", "ambient", "pulse"].includes(savedMood) ? savedMood : "lofi";
  const savedVol = loadLocalJson(MUSIC_VOL_KEY, 0.4);
  state.musicVolume = typeof savedVol === "number" ? Math.max(0, Math.min(1, savedVol)) : 0.4;
  const savedOnboarding = loadLocalJson(ONBOARDING_KEY, null);
  if (savedOnboarding && typeof savedOnboarding === "object") {
    state.onboarding = {
      completed: Boolean(savedOnboarding.completed),
      bonusXp: Number(savedOnboarding.bonusXp) || 0,
      checkedSkills: Array.isArray(savedOnboarding.checkedSkills) ? savedOnboarding.checkedSkills : [],
    };
  }
  const savedGoal = Number(loadLocalJson(WEEKLY_GOAL_KEY, 3));
  state.weeklyGoalTarget = [2, 3, 5].includes(savedGoal) ? savedGoal : 3;
  syncAudioStudioUI();
}

function computeWeeklyDays(days) {
  if (!Array.isArray(days) || days.length === 0) return 0;
  const now = new Date();
  const dayOfWeek = now.getDay(); // 0=Sun..6=Sat
  const diffToMonday = dayOfWeek === 0 ? 6 : dayOfWeek - 1;
  const monday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - diffToMonday);
  const weekKeys = new Set();
  for (let i = 0; i < 7; i++) {
    const d = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + i);
    weekKeys.add(
      `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`
    );
  }
  return new Set(days.filter((k) => weekKeys.has(k))).size;
}

function recordStudyActivity() {
  const today = getTodayDateKey();
  if (!state.streakDays.includes(today)) {
    state.streakDays = [...state.streakDays, today].sort();
    saveLocalJson(STREAK_DAYS_KEY, state.streakDays);
  }
  const hour = new Date().getHours();
  if (hour >= 22 || hour < 4) {
    state.nightOwlEarned = true;
    saveLocalJson(NIGHT_OWL_KEY, true);
  }
}

function computeCurrentStreak(days) {
  if (!Array.isArray(days) || days.length === 0) return 0;
  const set = new Set(days);
  const cursor = new Date();
  const todayKey = getTodayDateKey();

  if (!set.has(todayKey)) {
    cursor.setDate(cursor.getDate() - 1);
    const yKey = `${cursor.getFullYear()}-${String(cursor.getMonth() + 1).padStart(2, "0")}-${String(cursor.getDate()).padStart(2, "0")}`;
    if (!set.has(yKey)) return 0;
  }

  let streak = 0;
  while (true) {
    const key = `${cursor.getFullYear()}-${String(cursor.getMonth() + 1).padStart(2, "0")}-${String(cursor.getDate()).padStart(2, "0")}`;
    if (!set.has(key)) break;
    streak += 1;
    cursor.setDate(cursor.getDate() - 1);
  }
  return streak;
}

function setSyncStatus(online, label) {
  state.serverOnline = online;
  if (els.syncBadge) {
    els.syncBadge.textContent = label;
    els.syncBadge.classList.toggle("is-offline", !online);
  }
  if (els.heroSyncText) {
    els.heroSyncText.textContent = label;
    els.heroSyncText.classList.toggle("is-offline", !online);
  }
}

function showBanner(msg) {
  els.bannerText.textContent = msg;
  els.banner.classList.remove("hidden");
}

function hideBanner() {
  els.banner.classList.add("hidden");
}

async function fetchJson(url) {
  const res = await fetch(url, { cache: "no-store" });
  if (!res.ok) throw new Error(`HTTP ${res.status} while loading ${url}`);
  return res.json();
}

function getLevelBadge(slug) {
  const m = slug.match(/^chip-l(\d+[a-z]?)-/i);
  return m ? `L${m[1].toUpperCase()}` : "LVL";
}

function getTrackKey(slug) {
  if (/^chip-l\d+a-/i.test(slug)) return "track-a";
  if (/^chip-l\d+b-/i.test(slug)) return "track-b";
  if (/^chip-l\d+c-/i.test(slug)) return "track-c";
  return "track-core";
}

function stripLevelPrefix(title) {
  return String(title || "").replace(/^Chip Design L\d+[A-Z]?:\s*/i, "");
}

function statusLabel(status) {
  if (status === "mastered") return "Completed";
  if (status === "in_progress") return "In Progress";
  if (status === "ready") return "Ready";
  return "Up Next";
}

function loadLabel(load) {
  if (load === "ringan") return "Light";
  if (load === "sedang") return "Medium";
  return "Heavy";
}

/* ============================================================
   CUSTOM FLAT-VECTOR EMBLEMS & TROPHY CATALOG
   ============================================================ */
const TROPHY_EMBLEM_SVG = {
  first_spark: `<svg width="96" height="96" viewBox="0 0 120 120" fill="currentColor" aria-hidden="true"><polygon points="68,8 22,68 58,68 48,112 98,50 62,50"/></svg>`,
  gate_breaker: `<svg width="96" height="96" viewBox="0 0 120 120" fill="currentColor" aria-hidden="true"><path d="M18 22h38c26 0 46 16 46 38S82 98 56 98H18V22zm20 20v36h18c14 0 24-7 24-18s-10-18-24-18H38z"/><polygon points="58,52 106,12 96,56 112,68 62,108 72,64"/></svg>`,
  drill_sprinter: `<svg width="96" height="96" viewBox="0 0 120 120" fill="currentColor" aria-hidden="true"><polygon points="16,24 56,60 16,96 38,96 78,60 38,24"/><polygon points="56,24 96,60 56,96 78,96 114,60 78,24"/></svg>`,
  module_master: `<svg width="96" height="96" viewBox="0 0 120 120" fill="currentColor" aria-hidden="true"><rect x="30" y="30" width="60" height="60" rx="10"/><rect x="46" y="46" width="28" height="28" rx="4" fill="#C8FF2E"/><rect x="42" y="10" width="8" height="16"/><rect x="56" y="10" width="8" height="16"/><rect x="70" y="10" width="8" height="16"/><rect x="42" y="94" width="8" height="16"/><rect x="56" y="94" width="8" height="16"/><rect x="70" y="94" width="8" height="16"/><rect x="10" y="42" width="16" height="8"/><rect x="10" y="56" width="16" height="8"/><rect x="10" y="70" width="16" height="8"/><rect x="94" y="42" width="16" height="8"/><rect x="94" y="56" width="16" height="8"/><rect x="94" y="70" width="16" height="8"/></svg>`,
  night_owl: `<svg width="96" height="96" viewBox="0 0 120 120" fill="currentColor" aria-hidden="true"><path d="M12 24L44 46H76L108 24L98 78L60 108L22 78L12 24Z"/><circle cx="42" cy="60" r="14" fill="#C8FF2E"/><circle cx="78" cy="60" r="14" fill="#C8FF2E"/><circle cx="44" cy="60" r="6"/><circle cx="76" cy="60" r="6"/><polygon points="53,74 67,74 60,88" fill="#C8FF2E"/></svg>`,
  streak_forger: `<svg width="96" height="96" viewBox="0 0 120 120" fill="currentColor" aria-hidden="true"><path d="M62 10C78 30 96 46 96 72C96 94 80 110 60 110C40 110 24 94 24 72C24 54 34 40 44 28C43 42 50 48 54 44C54 28 58 18 62 10Z"/><path d="M60 58C70 68 74 76 74 84C74 93 68 98 60 98C52 98 46 93 46 84C46 76 52 68 60 58Z" fill="#C8FF2E"/></svg>`,
  core_architect: `<svg width="96" height="96" viewBox="0 0 120 120" fill="currentColor" aria-hidden="true"><polygon points="60,12 78,40 42,40"/><polygon points="36,48 84,48 96,74 24,74"/><polygon points="18,82 102,82 112,106 8,106"/></svg>`,
  track_pioneer: `<svg width="96" height="96" viewBox="0 0 120 120" fill="currentColor" aria-hidden="true"><rect x="53" y="54" width="14" height="54" rx="4"/><polygon points="60,10 78,34 67,34 67,56 53,56 53,34 42,34"/><polygon points="14,34 40,34 33,43 56,60 48,70 25,53 18,62"/><polygon points="106,34 80,34 87,43 64,60 72,70 95,53 102,62"/></svg>`,
  capstone_victor: `<svg width="96" height="96" viewBox="0 0 120 120" fill="currentColor" aria-hidden="true"><rect x="54" y="12" width="12" height="56" rx="3"/><rect x="34" y="34" width="52" height="11" rx="5"/><circle cx="60" cy="14" r="9"/><polygon points="16,108 32,68 88,68 104,108"/></svg>`,
  tapeout_legend: `<svg width="96" height="96" viewBox="0 0 120 120" fill="currentColor" aria-hidden="true"><polygon points="60,10 104,48 60,110 16,48"/><polygon points="60,26 84,48 60,86 36,48" fill="#C8FF2E"/><polygon points="60,38 72,48 60,68 48,48"/></svg>`,
};

const LEVEL_ICONS = {
  1: '<path d="M13 2L4 14h7l-1 8 9-12h-7l1-8z"/>',
  2: '<path d="M8 6l-6 6 6 6M16 6l6 6-6 6M14 4l-4 16"/>',
  3: '<rect x="6" y="6" width="12" height="12" rx="2"/><path d="M9 2v4M15 2v4M9 18v4M15 18v4M2 9h4M2 15h4M18 9h4M18 15h4"/>',
  4: '<path d="M4 8h13l-3-3M20 16H7l3 3"/>',
  5: '<path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6l8-3z"/><path d="M9 12l2 2 4-4"/>',
  6: '<path d="M12 3l9 5-9 5-9-5 9-5z"/><path d="M3 13l9 5 9-5M3 17.5l9 5 9-5"/>',
  7: '<ellipse cx="12" cy="6" rx="8" ry="3"/><path d="M4 6v6c0 1.7 3.6 3 8 3s8-1.3 8-3V6M4 12v6c0 1.7 3.6 3 8 3s8-1.3 8-3v-6"/>',
  8: '<circle cx="6" cy="5" r="2.5"/><circle cx="6" cy="19" r="2.5"/><circle cx="18" cy="12" r="2.5"/><path d="M6 7.5v9M8.5 5C14 5 18 7 18 9.5M8.5 19C14 19 18 17 18 14.5"/>',
  9: '<circle cx="12" cy="5" r="2.5"/><circle cx="5" cy="19" r="2.5"/><circle cx="19" cy="19" r="2.5"/><path d="M11 7.3L6 16.7M13 7.3l5 9.4M7.5 19h9"/>',
  10: '<path d="M12 3l2.6 5.6 6.1.7-4.5 4.2 1.2 6L12 16.5 6.6 19.5l1.2-6L3.3 9.3l6.1-.7L12 3z"/>',
};

function getLevelIconSvg(slug) {
  const m = slug.match(/^chip-l(\d+)/i);
  const body = m ? LEVEL_ICONS[Number(m[1])] : LEVEL_ICONS[1];
  return `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;
}

const TROPHY_CATALOG = [
  {
    id: "first_spark",
    title: "First Spark",
    desc: "Finish your very first hands-on practice or milestone check.",
    evaluate: (s) => {
      const done = s.doneDrills + s.doneGates;
      return { unlocked: done >= 1, progressText: `${Math.min(done, 1)} / 1 completed` };
    },
  },
  {
    id: "gate_breaker",
    title: "Milestone Maker",
    desc: "Reach 5 milestones across any Chip Design level.",
    evaluate: (s) => ({
      unlocked: s.doneGates >= 5,
      progressText: `${Math.min(s.doneGates, 5)} / 5 milestones`,
    }),
  },
  {
    id: "drill_sprinter",
    title: "Practice Pro",
    desc: "Complete 10 hands-on practice sessions.",
    evaluate: (s) => ({
      unlocked: s.doneDrills >= 10,
      progressText: `${Math.min(s.doneDrills, 10)} / 10 practices`,
    }),
  },
  {
    id: "module_master",
    title: "Lesson Finisher",
    desc: "Complete every milestone in a full lesson.",
    evaluate: (s) => ({
      unlocked: s.masteredModules >= 1,
      progressText: `${Math.min(s.masteredModules, 1)} / 1 lesson`,
    }),
  },
  {
    id: "night_owl",
    title: "Night Owl",
    desc: "Log study progress during a late-night session (10 PM – 4 AM).",
    evaluate: (s) => ({
      unlocked: s.nightOwlEarned,
      progressText: s.nightOwlEarned ? "Earned late-night" : "Study 10 PM – 4 AM",
    }),
  },
  {
    id: "streak_forger",
    title: "Streak Builder",
    desc: "Show up and learn 3 days in a row.",
    evaluate: (s) => ({
      unlocked: s.streak >= 3,
      progressText: `${Math.min(s.streak, 3)} / 3 days`,
    }),
  },
  {
    id: "core_architect",
    title: "Core Builder",
    desc: "Finish all milestones in any Core Level (L1–L6).",
    evaluate: (s) => ({
      unlocked: s.completedCoreLevels >= 1,
      progressText: `${Math.min(s.completedCoreLevels, 1)} / 1 core level`,
    }),
  },
  {
    id: "track_pioneer",
    title: "Track Explorer",
    desc: "Start exploring any Specialization Track (A, B, or C).",
    evaluate: (s) => ({
      unlocked: s.startedTrackLevels >= 1,
      progressText: `${Math.min(s.startedTrackLevels, 1)} / 1 track started`,
    }),
  },
  {
    id: "capstone_victor",
    title: "Project Finisher",
    desc: "Complete a final capstone project at the end of a level.",
    evaluate: (s) => ({
      unlocked: s.capstonesMastered >= 1,
      progressText: `${Math.min(s.capstonesMastered, 1)} / 1 capstone`,
    }),
  },
  {
    id: "tapeout_legend",
    title: "Chip Design Legend",
    desc: "Complete 3 or more full Chip Design levels.",
    evaluate: (s) => ({
      unlocked: s.completedLevels >= 3,
      progressText: `${Math.min(s.completedLevels, 3)} / 3 levels`,
    }),
  },
];

/* ============================================================
   XP, RANK & TROPHY AGGREGATION ENGINE
   ============================================================ */
function computeGlobalStats() {
  let totalDrills = 0;
  let doneDrills = 0;
  let totalGates = 0;
  let doneGates = 0;
  let totalModules = 0;
  let masteredModules = 0;
  let completedLevels = 0;
  let completedCoreLevels = 0;
  let startedTrackLevels = 0;
  let capstonesMastered = 0;

  for (const item of state.manifest) {
    const sum = state.summaries[item.slug];
    if (!sum) continue;
    totalDrills += sum.total_drills || 0;
    doneDrills += sum.done_drills || 0;
    totalGates += sum.total_gates || 0;
    doneGates += sum.done_gates || 0;
    totalModules += sum.total_modules || 0;
    masteredModules += sum.mastered_modules || 0;
    if (sum.capstone_mastered) capstonesMastered += 1;

    const isLevelComplete = sum.total_gates > 0 && sum.done_gates >= sum.total_gates;
    if (isLevelComplete) {
      completedLevels += 1;
      if (/^chip-l[1-6]-/i.test(item.slug)) completedCoreLevels += 1;
    }
    if (/^chip-l\d+[abc]-/i.test(item.slug) && (sum.done_drills > 0 || sum.done_gates > 0)) {
      startedTrackLevels += 1;
    }
  }

  const overallPct = totalGates ? Math.round((doneGates / totalGates) * 100) : 0;
  const onboardingBonus = Number(state.onboarding?.bonusXp) || 0;
  const totalXp =
    onboardingBonus +
    doneDrills * XP_VALUES.drill +
    doneGates * XP_VALUES.gate +
    masteredModules * XP_VALUES.module +
    completedLevels * XP_VALUES.level;

  let currentRankIdx = 0;
  for (let i = 0; i < RANK_LADDER.length; i++) {
    if (totalXp >= RANK_LADDER[i].minXp) currentRankIdx = i;
  }
  const currentRank = RANK_LADDER[currentRankIdx];
  const nextRank = RANK_LADDER[currentRankIdx + 1] || null;
  let rankPct = 100;
  let xpToNext = 0;
  if (nextRank) {
    const span = nextRank.minXp - currentRank.minXp;
    const earnedInBand = totalXp - currentRank.minXp;
    rankPct = Math.max(0, Math.min(100, Math.round((earnedInBand / span) * 100)));
    xpToNext = Math.max(0, nextRank.minXp - totalXp);
  }

  const streak = computeCurrentStreak(state.streakDays);

  const rawStats = {
    totalDrills,
    doneDrills,
    totalGates,
    doneGates,
    totalModules,
    masteredModules,
    completedLevels,
    completedCoreLevels,
    startedTrackLevels,
    capstonesMastered,
    overallPct,
    totalXp,
    currentRank,
    currentRankIdx,
    nextRank,
    rankPct,
    xpToNext,
    streak,
    nightOwlEarned: state.nightOwlEarned,
  };

  const trophies = TROPHY_CATALOG.map((t) => {
    const res = t.evaluate(rawStats);
    return { ...t, unlocked: res.unlocked, progressText: res.progressText };
  });

  const unlockedCount = trophies.filter((t) => t.unlocked).length;
  return { ...rawStats, trophies, unlockedCount };
}

function syncTrophyUnlocks(stats, allowCelebrate) {
  let datesChanged = false;
  let seenChanged = false;
  const newlyUnlocked = [];

  for (const t of stats.trophies) {
    if (!t.unlocked) continue;
    if (!state.trophyDates[t.id]) {
      state.trophyDates[t.id] = getTodayDateKey();
      datesChanged = true;
    }
    if (!state.seenTrophies.has(t.id)) {
      state.seenTrophies.add(t.id);
      seenChanged = true;
      if (allowCelebrate) newlyUnlocked.push(t);
    }
  }

  if (datesChanged) saveLocalJson(TROPHY_DATES_KEY, state.trophyDates);
  if (seenChanged) saveLocalJson(SEEN_TROPHIES_KEY, Array.from(state.seenTrophies));

  if (allowCelebrate && newlyUnlocked.length > 0) {
    state.pendingTrophyQueue.push(...newlyUnlocked);
    if (!els.trophyUnlockDialog.open) {
      showNextCelebrationModal(stats);
    }
  }
}

/* ============================================================
   CELEBRATION CONFETTI, TOASTS & PNG POSTER EXPORTER
   ============================================================ */
function showXpToast(amountLabel, detailText) {
  const el = document.createElement("div");
  el.className = "xp-toast";
  el.innerHTML = `<span class="xp-toast-amount">${escapeHtml(amountLabel)}</span><span>${escapeHtml(detailText)}</span>`;
  els.toastStack.appendChild(el);
  setTimeout(() => {
    el.classList.add("is-leaving");
    setTimeout(() => el.remove(), 220);
  }, 2400);
}

function triggerConfettiBurst() {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const canvas = els.confettiCanvas;
  if (!canvas) return;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  canvas.width = window.innerWidth;
  canvas.height = window.innerHeight;

  const colors = ["#C8FF2E", "#00E599", "#835CFF", "#FF4D6A", "#F5F7FA"];
  const particles = Array.from({ length: 52 }, () => ({
    x: canvas.width * (0.32 + Math.random() * 0.36),
    y: canvas.height * 0.42,
    vx: (Math.random() - 0.5) * 15,
    vy: -6 - Math.random() * 11,
    size: 5 + Math.random() * 6,
    rot: Math.random() * Math.PI * 2,
    vrot: (Math.random() - 0.5) * 0.25,
    color: colors[Math.floor(Math.random() * colors.length)],
    life: 1,
  }));

  const start = performance.now();
  function frame(now) {
    const elapsed = now - start;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    let alive = false;
    for (const p of particles) {
      p.x += p.vx;
      p.y += p.vy;
      p.vy += 0.38;
      p.rot += p.vrot;
      p.life = Math.max(0, 1 - elapsed / 960);
      if (p.life > 0) {
        alive = true;
        ctx.save();
        ctx.globalAlpha = p.life;
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.fillStyle = p.color;
        ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size * 0.65);
        ctx.restore();
      }
    }
    if (alive && elapsed < 1000) {
      requestAnimationFrame(frame);
    } else {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
    }
  }
  requestAnimationFrame(frame);
}

function drawRoundedRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function drawCanvasEmblem(ctx, id) {
  ctx.save();
  ctx.translate(540, 415);
  ctx.scale(3.1, 3.1);
  ctx.translate(-60, -60);
  ctx.fillStyle = "#07080A";

  if (id === "first_spark") {
    ctx.beginPath();
    ctx.moveTo(68, 8); ctx.lineTo(22, 68); ctx.lineTo(58, 68);
    ctx.lineTo(48, 112); ctx.lineTo(98, 50); ctx.lineTo(62, 50);
    ctx.closePath(); ctx.fill();
  } else if (id === "gate_breaker") {
    ctx.beginPath();
    ctx.moveTo(18, 22); ctx.lineTo(56, 22);
    ctx.bezierCurveTo(86, 22, 102, 38, 102, 60);
    ctx.bezierCurveTo(102, 82, 86, 98, 56, 98);
    ctx.lineTo(18, 98); ctx.closePath(); ctx.fill();
    ctx.fillStyle = "#C8FF2E";
    ctx.beginPath();
    ctx.moveTo(38, 42); ctx.lineTo(56, 42);
    ctx.bezierCurveTo(72, 42, 80, 50, 80, 60);
    ctx.bezierCurveTo(80, 70, 72, 78, 56, 78);
    ctx.lineTo(38, 78); ctx.closePath(); ctx.fill();
    ctx.fillStyle = "#07080A";
    ctx.beginPath();
    ctx.moveTo(58, 52); ctx.lineTo(106, 12); ctx.lineTo(96, 56);
    ctx.lineTo(112, 68); ctx.lineTo(62, 108); ctx.lineTo(72, 64);
    ctx.closePath(); ctx.fill();
  } else if (id === "drill_sprinter") {
    [0, 40].forEach((dx) => {
      ctx.beginPath();
      ctx.moveTo(16 + dx, 24); ctx.lineTo(56 + dx, 60); ctx.lineTo(16 + dx, 96);
      ctx.lineTo(38 + dx, 96); ctx.lineTo(78 + dx, 60); ctx.lineTo(38 + dx, 24);
      ctx.closePath(); ctx.fill();
    });
  } else if (id === "module_master") {
    drawRoundedRect(ctx, 30, 30, 60, 60, 10); ctx.fill();
    [42, 56, 70].forEach((pos) => {
      ctx.fillRect(pos, 10, 8, 16);
      ctx.fillRect(pos, 94, 8, 16);
      ctx.fillRect(10, pos, 16, 8);
      ctx.fillRect(94, pos, 16, 8);
    });
    ctx.fillStyle = "#C8FF2E";
    drawRoundedRect(ctx, 46, 46, 28, 28, 4); ctx.fill();
  } else if (id === "night_owl") {
    ctx.beginPath();
    ctx.moveTo(12, 24); ctx.lineTo(44, 46); ctx.lineTo(76, 46);
    ctx.lineTo(108, 24); ctx.lineTo(98, 78); ctx.lineTo(60, 108);
    ctx.lineTo(22, 78); ctx.closePath(); ctx.fill();
    ctx.fillStyle = "#C8FF2E";
    ctx.beginPath(); ctx.arc(42, 60, 14, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(78, 60, 14, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.moveTo(53, 74); ctx.lineTo(67, 74); ctx.lineTo(60, 88); ctx.closePath(); ctx.fill();
    ctx.fillStyle = "#07080A";
    ctx.beginPath(); ctx.arc(44, 60, 6, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(76, 60, 6, 0, Math.PI * 2); ctx.fill();
  } else if (id === "streak_forger") {
    ctx.beginPath();
    ctx.moveTo(62, 10);
    ctx.bezierCurveTo(78, 30, 96, 46, 96, 72);
    ctx.bezierCurveTo(96, 94, 80, 110, 60, 110);
    ctx.bezierCurveTo(40, 110, 24, 94, 24, 72);
    ctx.bezierCurveTo(24, 54, 34, 40, 44, 28);
    ctx.bezierCurveTo(43, 42, 50, 48, 54, 44);
    ctx.bezierCurveTo(54, 28, 58, 18, 62, 10);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = "#C8FF2E";
    ctx.beginPath();
    ctx.moveTo(60, 58);
    ctx.bezierCurveTo(70, 68, 74, 76, 74, 84);
    ctx.bezierCurveTo(74, 93, 68, 98, 60, 98);
    ctx.bezierCurveTo(52, 98, 46, 93, 46, 84);
    ctx.bezierCurveTo(46, 76, 52, 68, 60, 58);
    ctx.closePath(); ctx.fill();
  } else if (id === "core_architect") {
    ctx.beginPath(); ctx.moveTo(60, 12); ctx.lineTo(78, 40); ctx.lineTo(42, 40); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(36, 48); ctx.lineTo(84, 48); ctx.lineTo(96, 74); ctx.lineTo(24, 74); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(18, 82); ctx.lineTo(102, 82); ctx.lineTo(112, 106); ctx.lineTo(8, 106); ctx.closePath(); ctx.fill();
  } else if (id === "track_pioneer") {
    drawRoundedRect(ctx, 53, 54, 14, 54, 4); ctx.fill();
    ctx.beginPath(); ctx.moveTo(60, 10); ctx.lineTo(78, 34); ctx.lineTo(67, 34); ctx.lineTo(67, 56); ctx.lineTo(53, 56); ctx.lineTo(53, 34); ctx.lineTo(42, 34); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(14, 34); ctx.lineTo(40, 34); ctx.lineTo(33, 43); ctx.lineTo(56, 60); ctx.lineTo(48, 70); ctx.lineTo(25, 53); ctx.lineTo(18, 62); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(106, 34); ctx.lineTo(80, 34); ctx.lineTo(87, 43); ctx.lineTo(64, 60); ctx.lineTo(72, 70); ctx.lineTo(95, 53); ctx.lineTo(102, 62); ctx.closePath(); ctx.fill();
  } else if (id === "capstone_victor") {
    drawRoundedRect(ctx, 54, 12, 12, 56, 3); ctx.fill();
    drawRoundedRect(ctx, 34, 34, 52, 11, 5); ctx.fill();
    ctx.beginPath(); ctx.arc(60, 14, 9, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.moveTo(16, 108); ctx.lineTo(32, 68); ctx.lineTo(88, 68); ctx.lineTo(104, 108); ctx.closePath(); ctx.fill();
  } else {
    ctx.beginPath(); ctx.moveTo(60, 10); ctx.lineTo(104, 48); ctx.lineTo(60, 110); ctx.lineTo(16, 48); ctx.closePath(); ctx.fill();
    ctx.fillStyle = "#C8FF2E";
    ctx.beginPath(); ctx.moveTo(60, 26); ctx.lineTo(84, 48); ctx.lineTo(60, 86); ctx.lineTo(36, 48); ctx.closePath(); ctx.fill();
    ctx.fillStyle = "#07080A";
    ctx.beginPath(); ctx.moveTo(60, 38); ctx.lineTo(72, 48); ctx.lineTo(60, 68); ctx.lineTo(48, 48); ctx.closePath(); ctx.fill();
  }
  ctx.restore();
}

function wrapCanvasText(ctx, text, x, y, maxWidth, lineHeight) {
  const words = String(text).split(/\s+/);
  let line = "";
  let cy = y;
  for (const w of words) {
    const test = line ? `${line} ${w}` : w;
    if (ctx.measureText(test).width > maxWidth && line) {
      ctx.fillText(line, x, cy);
      line = w;
      cy += lineHeight;
    } else {
      line = test;
    }
  }
  if (line) ctx.fillText(line, x, cy);
}

function downloadTrophyPng(trophyId) {
  const stats = computeGlobalStats();
  const trophy = stats.trophies.find((t) => t.id === trophyId);
  if (!trophy || !trophy.unlocked) return;

  const canvas = document.createElement("canvas");
  canvas.width = 1080;
  canvas.height = 1350;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  ctx.fillStyle = "#07080A";
  ctx.fillRect(0, 0, 1080, 1350);

  ctx.fillStyle = "#8C95A8";
  ctx.font = '700 24px "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = "center";
  ctx.fillText("SKILLBYTE · CHIP DESIGN ACHIEVEMENT", 540, 82);

  drawRoundedRect(ctx, 64, 120, 952, 1166, 56);
  ctx.fillStyle = "#C8FF2E";
  ctx.fill();

  drawCanvasEmblem(ctx, trophy.id);

  ctx.fillStyle = "#07080A";
  ctx.textAlign = "center";
  ctx.font = '800 32px "Plus Jakarta Sans", sans-serif';
  ctx.fillText("YOU ARE", 540, 692);

  ctx.font = '800 128px "Barlow Condensed", "Plus Jakarta Sans", sans-serif';
  ctx.fillText(trophy.title.toUpperCase(), 540, 818);

  ctx.font = '600 34px "Plus Jakarta Sans", sans-serif';
  wrapCanvasText(ctx, trophy.desc, 540, 902, 760, 48);

  const unlockedDate = state.trophyDates[trophy.id] || getTodayDateKey();
  ctx.font = '700 26px "JetBrains Mono", monospace';
  ctx.fillStyle = "rgba(7, 8, 10, 0.72)";
  ctx.fillText(`${stats.currentRank.name.toUpperCase()} · ${stats.totalXp.toLocaleString()} XP · ${unlockedDate}`, 540, 1084);

  drawRoundedRect(ctx, 136, 1138, 808, 92, 46);
  ctx.fillStyle = "#07080A";
  ctx.fill();
  ctx.fillStyle = "#C8FF2E";
  ctx.font = '800 36px "Barlow Condensed", sans-serif';
  ctx.fillText("SKILLBYTE SILICON ROADMAP", 540, 1197);

  const link = document.createElement("a");
  link.download = `skillbyte-trophy-${trophy.id}.png`;
  link.href = canvas.toDataURL("image/png");
  link.click();
  SoundEngine.play("gate");
  showXpToast("PNG Saved", `${trophy.title} poster downloaded`);
}

function showNextCelebrationModal(stats) {
  const next = state.pendingTrophyQueue.shift();
  if (!next) return;
  triggerConfettiBurst();
  SoundEngine.play("celebrate");

  els.trophyUnlockContent.innerHTML = `
    <div class="trophy-poster-stage">
      <div class="trophy-poster is-unlocked" style="border:0;padding:0">
        <div class="trophy-poster-head">NEW ACHIEVEMENT UNLOCKED</div>
        <div class="trophy-poster-canvas">
          <div class="trophy-emblem-stage">${TROPHY_EMBLEM_SVG[next.id] || TROPHY_EMBLEM_SVG.first_spark}</div>
          <div class="trophy-poster-copy">
            <span class="trophy-kicker">YOU ARE</span>
            <h2 id="trophy-unlock-title" class="trophy-title">${escapeHtml(next.title)}</h2>
            <p class="trophy-desc">${escapeHtml(next.desc)}</p>
          </div>
          <button type="button" class="trophy-action-btn" id="btn-modal-download-trophy">DOWNLOAD PNG CARD</button>
        </div>
      </div>
    </div>
    <div class="trophy-unlock-actions">
      <button type="button" class="btn-subtle" id="btn-modal-view-vault">Open Trophy Vault</button>
      <button type="button" class="btn-lime-cta" id="btn-modal-keep-going">Keep Going</button>
    </div>
  `;

  bindTrophy3DTilt(els.trophyUnlockContent);

  document.getElementById("btn-modal-download-trophy").addEventListener("click", () => {
    downloadTrophyPng(next.id);
  });
  document.getElementById("btn-modal-view-vault").addEventListener("click", () => {
    SoundEngine.play("tick");
    els.trophyUnlockDialog.close();
    switchView("trophies");
  });
  document.getElementById("btn-modal-keep-going").addEventListener("click", () => {
    SoundEngine.play("tick");
    els.trophyUnlockDialog.close();
    if (state.pendingTrophyQueue.length > 0) {
      setTimeout(() => showNextCelebrationModal(stats), 180);
    }
  });

  els.trophyUnlockDialog.showModal();
}

/* ============================================================
   LIVING OBJECT 1: 3D ISOMETRIC SILICON CHIP ARCHITECTURE TOWER
   ============================================================ */
const ARCH_PALETTES = {
  base: {
    trackName: "Core Foundations",
    accent: "#00E599",
    topLit: "#00E599",
    leftLit: "#00B578",
    rightLit: "#008256",
    strokeLit: "#5CFFC7",
    pinLit: "#7DFFCF",
    textLit: "#041F15",
  },
  a: {
    trackName: "Track A · Microarchitecture & RTL",
    accent: "#835CFF",
    topLit: "#835CFF",
    leftLit: "#653FE0",
    rightLit: "#4A2BB2",
    strokeLit: "#BBA6FF",
    pinLit: "#C6B5FF",
    textLit: "#F8F7FF",
  },
  b: {
    trackName: "Track B · Design Verification & Formal",
    accent: "#C8FF2E",
    topLit: "#C8FF2E",
    leftLit: "#9ED119",
    rightLit: "#72990E",
    strokeLit: "#E4FF94",
    pinLit: "#E0FF82",
    textLit: "#07080A",
  },
  c: {
    trackName: "Track C · Physical Design & STA",
    accent: "#FF4D6A",
    topLit: "#FF4D6A",
    leftLit: "#D63350",
    rightLit: "#A62038",
    strokeLit: "#FF9EB0",
    pinLit: "#FFA6B6",
    textLit: "#1A0408",
  },
};

const CORE_SHORT_LABELS = {
  1: "CMOS & Logic",
  2: "SystemVerilog",
  3: "RISC-V Core",
  4: "SoC & Memory",
  5: "Verification",
  6: "RTL → GDSII",
};

function buildArchLevelsData() {
  const buildEntry = (slugPattern, label, trackGroup, orderIdx) => {
    const item = state.manifest.find((c) => slugPattern.test(c.slug));
    const sum = item ? state.summaries[item.slug] : null;
    const totalGates = sum?.total_gates || 0;
    const doneGates = sum?.done_gates || 0;
    const totalDrills = sum?.total_drills || 0;
    const doneDrills = sum?.done_drills || 0;
    const totalModules = sum?.total_modules || item?.node_count || 7;
    const masteredModules = sum?.mastered_modules || 0;
    const pct = totalGates ? Math.round((doneGates / totalGates) * 100) : 0;
    const hasActivity = doneGates > 0 || doneDrills > 0;
    const stateKey = pct >= 100 ? "energized" : hasActivity ? "charging" : "standby";
    const visualCharge = stateKey === "energized" ? 100 : stateKey === "charging" ? Math.max(18, pct) : 0;
    const xp =
      doneDrills * XP_VALUES.drill +
      doneGates * XP_VALUES.gate +
      masteredModules * XP_VALUES.module +
      (pct >= 100 ? XP_VALUES.level : 0);

    return {
      slug: item?.slug || "",
      label,
      trackGroup,
      orderIdx,
      title: item ? stripLevelPrefix(item.title) : label,
      hours: item?.estimated_hours || 0,
      pct,
      visualCharge,
      stateKey,
      doneGates,
      totalGates,
      doneDrills,
      totalDrills,
      masteredModules,
      totalModules,
      nextNodeId: sum?.next_node_id || "M01",
      nextNodeTitle: sum?.next_node_title || "",
      xp,
    };
  };

  const core = [1, 2, 3, 4, 5, 6].map((n) => buildEntry(new RegExp(`^chip-l${n}-`, "i"), `L${n}`, "base", n));
  const trackA = [7, 8, 9, 10].map((n) => buildEntry(new RegExp(`^chip-l${n}a-`, "i"), `L${n}A`, "a", n));
  const trackB = [7, 8, 9, 10].map((n) => buildEntry(new RegExp(`^chip-l${n}b-`, "i"), `L${n}B`, "b", n));
  const trackC = [7, 8, 9, 10].map((n) => buildEntry(new RegExp(`^chip-l${n}c-`, "i"), `L${n}C`, "c", n));

  return { core, trackA, trackB, trackC, all: [...core, ...trackA, ...trackB, ...trackC] };
}

function resolveActiveFrontier(archData) {
  const lastSlug = state.curriculum?.slug || localStorage.getItem(LAST_SLUG_KEY);
  const chargingLevels = archData.all.filter((l) => l.stateKey === "charging");
  if (chargingLevels.length > 0) {
    const recent = chargingLevels.find((l) => l.slug === lastSlug);
    return recent || chargingLevels[chargingLevels.length - 1];
  }
  if (lastSlug) {
    const recentVisited = archData.all.find((l) => l.slug === lastSlug);
    if (recentVisited) return recentVisited;
  }
  const nextCore = archData.core.find((l) => l.stateKey !== "energized");
  if (nextCore) return nextCore;
  const nextSpec = [...archData.trackA, ...archData.trackB, ...archData.trackC].find((l) => l.stateKey !== "energized");
  return nextSpec || archData.trackB[archData.trackB.length - 1];
}

function renderIsoChipSvg(lvl, geom, options = {}) {
  const { cx, cy, rx, ry, h, pinCount = 4 } = geom;
  const { isFrontier = false, isSelected = false, isDimmed = false } = options;
  const pal = ARCH_PALETTES[lvl.trackGroup] || ARCH_PALETTES.base;

  // Isometric diamond vertices (top face)
  const topN = [cx, cy - ry];
  const topE = [cx + rx, cy];
  const topS = [cx, cy + ry];
  const topW = [cx - rx, cy];
  // Bottom rim vertices (extruded down by h)
  const botE = [cx + rx, cy + h];
  const botS = [cx, cy + ry + h];
  const botW = [cx - rx, cy + h];

  const topPts = `${topN[0]},${topN[1]} ${topE[0]},${topE[1]} ${topS[0]},${topS[1]} ${topW[0]},${topW[1]}`;
  const leftPts = `${topW[0]},${topW[1]} ${topS[0]},${topS[1]} ${botS[0]},${botS[1]} ${botW[0]},${botW[1]}`;
  const rightPts = `${topS[0]},${topS[1]} ${topE[0]},${topE[1]} ${botE[0]},${botE[1]} ${botS[0]},${botS[1]}`;

  const isEnergized = lvl.stateKey === "energized";
  const isCharging = lvl.stateKey === "charging";
  const clipId = `iso-clip-${lvl.label.toLowerCase()}`;

  // Surface colors based on live mastery state
  const baseTop = isEnergized ? pal.topLit : "#171C28";
  const baseLeft = isEnergized ? pal.leftLit : isCharging ? "#222E20" : "#111520";
  const baseRight = isEnergized ? pal.rightLit : isCharging ? "#182419" : "#0B0E16";
  const rimStroke = isEnergized
    ? pal.strokeLit
    : isFrontier || isCharging
      ? "#C8FF2E"
      : "rgba(160, 174, 200, 0.28)";
  const pinColor = isEnergized ? pal.pinLit : isCharging ? "#C8FF2E" : "#3A445C";
  const labelColor = isEnergized ? pal.textLit : isCharging ? "#F4FFCC" : "#D6DFEE";
  const pctColor = isEnergized ? pal.textLit : isCharging ? "#C8FF2E" : "#7E8BA3";

  // Metallic gull-wing IC pins along left & right walls
  let pinsSvg = "";
  for (let i = 1; i <= pinCount; i += 1) {
    const t = i / (pinCount + 1);
    // Left wall pin
    const lx = topW[0] + (topS[0] - topW[0]) * t;
    const ly = topW[1] + (topS[1] - topW[1]) * t + h * 0.42;
    pinsSvg += `<path d="M ${lx.toFixed(1)} ${ly.toFixed(1)} L ${(lx - 4.5).toFixed(1)} ${(ly + 3.5).toFixed(1)} L ${(lx - 4.5).toFixed(1)} ${(ly + 8.5).toFixed(1)}" stroke="${pinColor}" stroke-width="2" stroke-linecap="round" fill="none" opacity="${isEnergized || isCharging ? 0.92 : 0.65}" />`;
    // Right wall pin
    const rxp = topS[0] + (topE[0] - topS[0]) * t;
    const ryp = topS[1] + (topE[1] - topS[1]) * t + h * 0.42;
    pinsSvg += `<path d="M ${rxp.toFixed(1)} ${ryp.toFixed(1)} L ${(rxp + 4.5).toFixed(1)} ${(ryp + 3.5).toFixed(1)} L ${(rxp + 4.5).toFixed(1)} ${(ryp + 8.5).toFixed(1)}" stroke="${pinColor}" stroke-width="2" stroke-linecap="round" fill="none" opacity="${isEnergized || isCharging ? 0.92 : 0.65}" />`;
  }

  // Partial live charge overlay on top face + left/right walls when charging
  const chargeWidth = ((rx * 2) * lvl.visualCharge) / 100;
  const chargeStartX = cx - rx;
  const topClipId = `${clipId}-top`;
  const partialChargeSvg = isCharging
    ? `
      <defs>
        <clipPath id="${clipId}">
          <rect x="${chargeStartX.toFixed(1)}" y="${(cy - ry - 2).toFixed(1)}" width="${chargeWidth.toFixed(1)}" height="${(ry * 2 + h + 6).toFixed(1)}" />
        </clipPath>
        <clipPath id="${topClipId}">
          <polygon points="${topPts}" />
        </clipPath>
      </defs>
      <g clip-path="url(#${clipId})">
        <polygon points="${topPts}" fill="${pal.topLit}" fill-opacity="0.72" />
        <polygon points="${leftPts}" fill="${pal.leftLit}" fill-opacity="0.82" />
        <polygon points="${rightPts}" fill="${pal.rightLit}" fill-opacity="0.76" />
      </g>
      <line x1="${(chargeStartX + chargeWidth).toFixed(1)}" y1="${(cy - ry).toFixed(1)}" x2="${(chargeStartX + chargeWidth).toFixed(1)}" y2="${(cy + ry).toFixed(1)}" stroke="#C8FF2E" stroke-width="1.8" stroke-opacity="0.9" clip-path="url(#${topClipId})" />
    `
    : "";

  // Etched inner silicon die frame on top face
  const irx = rx * 0.62;
  const iry = ry * 0.62;
  const diePts = `${cx},${cy - iry} ${cx + irx},${cy} ${cx},${cy + iry} ${cx - irx},${cy}`;
  const dieStroke = isEnergized ? "rgba(7, 8, 10, 0.25)" : isCharging ? "rgba(200, 255, 46, 0.35)" : "rgba(255, 255, 255, 0.09)";

  // Active frontier breathing halo
  const haloPts = `${cx},${cy - ry - 4} ${cx + rx + 6},${cy} ${cx},${cy + ry + 4} ${cx - rx - 6},${cy}`;
  const haloSvg = isFrontier
    ? `<polygon class="iso-active-halo" points="${haloPts}" />`
    : "";

  const chipClasses = [
    "iso-chip",
    isSelected ? "is-selected-chip" : "",
    isDimmed ? "is-dimmed" : "",
  ]
    .filter(Boolean)
    .join(" ");

  const stateText = isEnergized ? "ENERGIZED" : isCharging ? "CHARGING" : "STANDBY";
  const fontSize = rx >= 100 ? 12 : 10.5;
  const subSize = rx >= 100 ? 10 : 9;

  return `
    <g class="${chipClasses}" tabindex="0" role="button"
       data-arch-slug="${escapeHtml(lvl.slug)}"
       aria-label="${escapeHtml(`${lvl.label} ${lvl.title} — ${stateText} ${lvl.pct}%`)}"
       focusable="true">
      ${haloSvg}
      <polygon points="${leftPts}" fill="${baseLeft}" stroke="${rimStroke}" stroke-width="1" stroke-linejoin="round" />
      <polygon points="${rightPts}" fill="${baseRight}" stroke="${rimStroke}" stroke-width="1" stroke-linejoin="round" />
      <polygon points="${topPts}" fill="${baseTop}" stroke="${rimStroke}" stroke-width="${isFrontier || isSelected ? 1.8 : 1.15}" stroke-linejoin="round" />
      ${partialChargeSvg}
      <polygon points="${diePts}" fill="none" stroke="${dieStroke}" stroke-width="1" />
      ${pinsSvg}
      <text x="${cx}" y="${cy - 1}" text-anchor="middle" fill="${labelColor}" font-size="${fontSize}" font-weight="800" font-family="JetBrains Mono, monospace">${escapeHtml(lvl.label)}</text>
      <text x="${cx}" y="${cy + 11}" text-anchor="middle" fill="${pctColor}" font-size="${subSize}" font-weight="700" font-family="JetBrains Mono, monospace">${lvl.pct}%</text>
    </g>`;
}

function updateArchTelemetry(archData, frontier, inspected) {
  const energizedCount = archData.all.filter((l) => l.stateKey === "energized").length;
  const chargingCount = archData.all.filter((l) => l.stateKey === "charging").length;

  if (els.archPowerBadge) {
    els.archPowerBadge.textContent =
      chargingCount > 0
        ? `${energizedCount} / 18 Completed · ${chargingCount} In Progress`
        : `${energizedCount} / 18 Layers Lit`;
  }

  // Frontier Motivation Card
  if (frontier && els.archFrontierCode) {
    els.archFrontierCode.textContent = frontier.label;
    els.archFrontierTitle.textContent = frontier.title;
    els.archFrontierFill.style.width = `${frontier.pct}%`;
    els.archFrontierPct.textContent = `${frontier.pct}%`;

    const remainingGates = Math.max(0, frontier.totalGates - frontier.doneGates);
    if (energizedCount === 18) {
      els.archFrontierNudge.textContent = "All 18 layers are lit up! You've reached Principal Chip Architect.";
    } else if (frontier.stateKey === "charging") {
      els.archFrontierNudge.textContent =
        remainingGates > 0
          ? `Just ${remainingGates} ${remainingGates === 1 ? "milestone" : "milestones"} left to finish ${frontier.label} and light up the next layer!`
          : `Wrap up the remaining practices to complete ${frontier.label}.`;
    } else {
      els.archFrontierNudge.textContent = `Try 1 quick practice in ${frontier.label} (${frontier.nextNodeId}) to light up this layer!`;
    }
  }

  updateArchInspector(inspected || frontier);
}

function updateArchInspector(lvl) {
  if (!lvl || !els.pyramidReadoutTitle) return;
  const pal = ARCH_PALETTES[lvl.trackGroup] || ARCH_PALETTES.base;

  if (els.archInspectTrack) els.archInspectTrack.textContent = pal.trackName;
  if (els.archInspectState) {
    els.archInspectState.className = `arch-state-label is-${lvl.stateKey}`;
    els.archInspectState.textContent =
      lvl.stateKey === "energized"
        ? `COMPLETED · 100%`
        : lvl.stateKey === "charging"
          ? `IN PROGRESS · ${lvl.pct}%`
          : `UP NEXT · 0%`;
  }

  els.pyramidReadoutTitle.textContent = `${lvl.label} · ${lvl.title}`;
  els.pyramidReadoutMeta.textContent =
    lvl.stateKey === "energized"
      ? `All done (${lvl.hours}h level)! Every milestone is complete—awesome work.`
      : lvl.stateKey === "charging"
        ? `Up next: ${lvl.nextNodeId}${lvl.nextNodeTitle ? ` (${lvl.nextNodeTitle})` : ""}. Check off milestones to finish this layer.`
        : `Ready when you are (${lvl.totalModules} lessons · ~${lvl.hours}h). Click below to jump into ${lvl.label}.`;

  if (els.archInspectModCount) {
    els.archInspectModCount.textContent = `${lvl.masteredModules} / ${lvl.totalModules} lessons`;
  }

  if (els.archModuleLeds) {
    const segCount = Math.max(1, Math.min(12, lvl.totalModules || 7));
    const doneSegs = Math.min(segCount, lvl.masteredModules || 0);
    const hasActiveSeg = lvl.stateKey === "charging" && doneSegs < segCount;
    els.archModuleLeds.innerHTML = Array.from({ length: segCount }, (_, idx) => {
      const cls =
        idx < doneSegs
          ? "arch-led-seg is-done"
          : idx === doneSegs && hasActiveSeg
            ? "arch-led-seg is-active"
            : "arch-led-seg";
      return `<span class="${cls}" title="Lesson M${String(idx + 1).padStart(2, "0")}"></span>`;
    }).join("");
  }

  if (els.archInspectGates) els.archInspectGates.textContent = `${lvl.doneGates} / ${lvl.totalGates}`;
  if (els.archInspectDrills) els.archInspectDrills.textContent = `${lvl.doneDrills} / ${lvl.totalDrills}`;
  if (els.archInspectXp) els.archInspectXp.textContent = `${lvl.xp.toLocaleString()} XP`;

  if (els.btnArchOpenLabel) {
    els.btnArchOpenLabel.textContent =
      lvl.stateKey === "charging"
        ? `Continue ${lvl.label} Lessons`
        : lvl.stateKey === "energized"
          ? `Review ${lvl.label} Lessons`
          : `Open ${lvl.label} Lessons`;
  }
  if (els.btnArchOpenLevel) {
    els.btnArchOpenLevel.dataset.targetSlug = lvl.slug;
  }
}

function applyArchTrackFilter(filterKey) {
  state.archTrackFocus = filterKey;
  if (els.archTrackFilterBar) {
    els.archTrackFilterBar.querySelectorAll("[data-arch-filter]").forEach((btn) => {
      const active = btn.dataset.archFilter === filterKey;
      btn.classList.toggle("is-active", active);
      btn.setAttribute("aria-selected", String(active));
    });
    syncSegmentedBar(els.archTrackFilterBar);
  }
  renderSiliconPyramid();
}

function renderSiliconPyramid() {
  if (!els.pyramidStage) return;

  const archData = buildArchLevelsData();
  const frontier = resolveActiveFrontier(archData);
  const bySlug = new Map(archData.all.map((l) => [l.slug, l]));
  const selectedLvl = (state.archSelectedSlug && bySlug.get(state.archSelectedSlug)) || frontier;
  const focus = state.archTrackFocus || "all";

  const isDimmed = (trackGroup) => focus !== "all" && focus !== trackGroup;

  // Geometry coordinates for all 18 3D Silicon Wafers (generous vertical pitch to prevent polygon occlusion)
  const coreGeoms = archData.core.map((lvl, idx) => ({
    lvl,
    cx: 380,
    cy: 516 - idx * 44,
    rx: 138 - idx * 6.5,
    ry: 33 - idx * 1.4,
    h: 14,
    pinCount: 5,
  }));

  const spireSpecs = [
    { list: archData.trackA, cx: 156, baseCy: 222, busClass: "bus-a", color: "#835CFF", label: "TRACK A · RTL", group: "a" },
    { list: archData.trackB, cx: 380, baseCy: 212, busClass: "bus-b", color: "#C8FF2E", label: "TRACK B · DV", group: "b" },
    { list: archData.trackC, cx: 604, baseCy: 222, busClass: "bus-c", color: "#FF4D6A", label: "TRACK C · PD", group: "c" },
  ];

  const spireGeoms = [];
  spireSpecs.forEach((sp) => {
    sp.list.forEach((lvl, idx) => {
      spireGeoms.push({
        lvl,
        cx: sp.cx,
        cy: sp.baseCy - idx * 44,
        rx: 76 - idx * 3.5,
        ry: 20 - idx * 0.8,
        h: 12,
        pinCount: 3,
      });
    });
  });

  const allGeoms = [...coreGeoms, ...spireGeoms];
  const frontierGeom = allGeoms.find((g) => g.lvl.slug === frontier?.slug);

  // Base PCB substrate plinth underneath L1
  const plinthSvg = `
    <g aria-hidden="true">
      <polygon points="380,502 554,554 380,598 206,554" fill="rgba(0, 229, 153, 0.05)" stroke="rgba(0, 229, 153, 0.22)" stroke-width="1.2" />
      <polygon points="206,554 380,598 380,608 206,564" fill="#0B0F17" stroke="rgba(255,255,255,0.09)" stroke-width="1" />
      <polygon points="380,598 554,554 554,564 380,608" fill="#070A10" stroke="rgba(255,255,255,0.07)" stroke-width="1" />
      <path d="M 164 554 L 206 554 M 554 554 L 596 554 M 266 578 L 236 590 M 494 578 L 524 590" stroke="rgba(0, 229, 153, 0.28)" stroke-width="1.4" stroke-linecap="round" />
      <circle cx="160" cy="554" r="3" fill="#00E599" opacity="0.55" />
      <circle cx="600" cy="554" r="3" fill="#00E599" opacity="0.55" />
      <text x="380" y="591" text-anchor="middle" fill="#8C9AB3" font-size="9.5" font-weight="700" font-family="JetBrains Mono, monospace" letter-spacing="1.4">SILICON SUBSTRATE · 18-LEVEL ASIC STACK</text>
    </g>`;

  // Interposer power/signal bus traces connecting L6 up to Track A, B, C spires
  const coreProgressAny = archData.core.some((l) => l.stateKey !== "standby");
  const l6Ready = archData.core[5]?.stateKey !== "standby";
  const busPaths = [
    {
      d: "M 326 286 C 280 264, 210 260, 156 240 L 156 90",
      cls: "bus-a",
      color: "#835CFF",
      lit: l6Ready || archData.trackA.some((l) => l.stateKey !== "standby"),
      dim: isDimmed("a"),
    },
    {
      d: "M 380 278 L 380 80",
      cls: "bus-b",
      color: "#C8FF2E",
      lit: l6Ready || archData.trackB.some((l) => l.stateKey !== "standby"),
      dim: isDimmed("b"),
    },
    {
      d: "M 434 286 C 480 264, 550 260, 604 240 L 604 90",
      cls: "bus-c",
      color: "#FF4D6A",
      lit: l6Ready || archData.trackC.some((l) => l.stateKey !== "standby"),
      dim: isDimmed("c"),
    },
  ];

  const busesSvg = `
    <g aria-hidden="true">
      <!-- Core central TSV power spine -->
      <path class="iso-bus-track" d="M 380 546 L 380 278" />
      ${coreProgressAny ? `<path class="iso-energy-pulse bus-core is-fast" d="M 380 546 L 380 278" />` : `<path class="iso-energy-pulse bus-core" d="M 380 546 L 380 278" opacity="0.45" />`}
      ${busPaths
        .map(
          (b) => `
          <g opacity="${b.dim ? 0.18 : 1}">
            <path class="iso-bus-track" d="${b.d}" />
            ${b.lit ? `<path class="iso-bus-lit" stroke="${b.color}" d="${b.d}" />` : ""}
            <path class="iso-energy-pulse ${b.cls} ${b.lit ? "is-fast" : ""}" d="${b.d}" opacity="${b.lit ? 0.95 : 0.42}" />
          </g>`
        )
        .join("")}
    </g>`;

  // Core side legend labels (left margin) — also clickable hit targets so every layer is easily selectable
  const coreMarginLabelsSvg = coreGeoms
    .map((g, idx) => {
      const num = idx + 1;
      const lit = g.lvl.stateKey !== "standby";
      const xEnd = g.cx - g.rx - 14;
      const xText = xEnd - 8;
      return `
        <g class="iso-margin-label" data-arch-slug="${escapeHtml(g.lvl.slug)}" tabindex="0" role="button" aria-label="Open ${escapeHtml(g.lvl.label)} ${escapeHtml(g.lvl.title)}" opacity="${isDimmed("base") ? 0.2 : 1}">
          <rect x="${Math.max(4, xText - 140)}" y="${g.cy - 14}" width="150" height="28" fill="transparent" />
          <line x1="${xEnd - 2}" y1="${g.cy}" x2="${g.cx - g.rx - 4}" y2="${g.cy}" stroke="${lit ? "rgba(0,229,153,0.65)" : "rgba(255,255,255,0.18)"}" stroke-width="1" />
          <text x="${xText}" y="${g.cy + 3.5}" text-anchor="end" fill="${lit ? "#D6FFF0" : "#939DB3"}" font-size="10" font-weight="700" font-family="JetBrains Mono, monospace">${escapeHtml(CORE_SHORT_LABELS[num])}</text>
        </g>`;
    })
    .join("");

  // Track spire header badges at the top of each spire
  const spireHeadersSvg = spireSpecs
    .map((sp) => {
      const doneGates = sp.list.reduce((a, l) => a + l.doneGates, 0);
      const totalGates = sp.list.reduce((a, l) => a + l.totalGates, 0);
      const trackPct = totalGates ? Math.round((doneGates / totalGates) * 100) : 0;
      const topY = sp.baseCy - 3 * 44 - 40;
      return `
        <g aria-hidden="true" opacity="${isDimmed(sp.group) ? 0.22 : 1}">
          <text x="${sp.cx}" y="${topY}" text-anchor="middle" fill="${sp.color}" font-size="10.5" font-weight="800" font-family="JetBrains Mono, monospace" letter-spacing="0.6">${sp.label}</text>
          <text x="${sp.cx}" y="${topY + 13}" text-anchor="middle" fill="#939DB3" font-size="9.5" font-weight="700" font-family="JetBrains Mono, monospace">${trackPct}% Track Charge</text>
        </g>`;
    })
    .join("");

  // Render chips bottom-to-top so upper 3D wafers naturally overlap lower ones in true isometric depth!
  const coreChipsSvg = coreGeoms
    .map((g) =>
      renderIsoChipSvg(g.lvl, g, {
        isFrontier: frontier?.slug === g.lvl.slug,
        isSelected: selectedLvl?.slug === g.lvl.slug,
        isDimmed: isDimmed(g.lvl.trackGroup),
      })
    )
    .join("");

  const spireChipsSvg = spireGeoms
    .map((g) =>
      renderIsoChipSvg(g.lvl, g, {
        isFrontier: frontier?.slug === g.lvl.slug,
        isSelected: selectedLvl?.slug === g.lvl.slug,
        isDimmed: isDimmed(g.lvl.trackGroup),
      })
    )
    .join("");

  // Floating "YOU ARE HERE" Isometric Hardware Probe Beacon pointing at the exact active frontier chip
  let beaconSvg = "";
  if (frontierGeom) {
    const anyProgress = archData.all.some((l) => l.stateKey !== "standby");
    const allDone = archData.all.every((l) => l.stateKey === "energized");
    const tagText = allDone
      ? `APEX · ${frontierGeom.lvl.label}`
      : anyProgress
        ? `YOU ARE HERE · ${frontierGeom.lvl.label}`
        : `START HERE · ${frontierGeom.lvl.label}`;
    const placeRight = frontierGeom.cx < 500;
    const tagW = tagText.length * 7.2 + 22;
    const bx = placeRight ? frontierGeom.cx + frontierGeom.rx + 18 : frontierGeom.cx - frontierGeom.rx - 18 - tagW;
    const by = frontierGeom.cy - 14;
    const pointerLine = placeRight
      ? `M ${frontierGeom.cx + frontierGeom.rx + 4} ${frontierGeom.cy} L ${bx} ${by + 13}`
      : `M ${frontierGeom.cx - frontierGeom.rx - 4} ${frontierGeom.cy} L ${bx + tagW} ${by + 13}`;

    beaconSvg = `
      <g class="iso-beacon-group" aria-hidden="true">
        <path d="${pointerLine}" stroke="#C8FF2E" stroke-width="1.8" stroke-dasharray="3 2" />
        <circle cx="${placeRight ? frontierGeom.cx + frontierGeom.rx + 4 : frontierGeom.cx - frontierGeom.rx - 4}" cy="${frontierGeom.cy}" r="3.5" fill="#C8FF2E" />
        <rect x="${bx}" y="${by}" width="${tagW.toFixed(0)}" height="26" rx="7" fill="#C8FF2E" stroke="#07080A" stroke-width="1.5" />
        <text x="${(bx + tagW / 2).toFixed(1)}" y="${by + 16.5}" text-anchor="middle" fill="#07080A" font-size="10.5" font-weight="800" font-family="JetBrains Mono, monospace">${escapeHtml(tagText)}</text>
      </g>`;
  }

  els.pyramidStage.innerHTML = `
    <svg class="iso-tower-svg" viewBox="0 0 760 616" role="img" aria-label="Interactive 3D Isometric 18-Level Chip Design Silicon Architecture Tower">
      ${plinthSvg}
      ${busesSvg}
      ${coreMarginLabelsSvg}
      ${spireHeadersSvg}
      ${coreChipsSvg}
      ${spireChipsSvg}
      ${beaconSvg}
    </svg>`;

  updateArchTelemetry(archData, frontier, selectedLvl);

  els.pyramidStage.querySelectorAll(".iso-chip, .iso-margin-label").forEach((chip) => {
    const slug = chip.dataset.archSlug;
    const lvl = bySlug.get(slug);
    if (!lvl) return;

    const inspectThis = (playHoverSound) => {
      state.archSelectedSlug = slug;
      els.pyramidStage.querySelectorAll(".iso-chip").forEach((el) => {
        el.classList.toggle("is-selected-chip", el.dataset.archSlug === slug);
      });
      updateArchInspector(lvl);
      if (playHoverSound) SoundEngine.play("hover");
    };

    const openThis = () => {
      SoundEngine.play("select");
      loadCurriculum(slug);
    };

    chip.addEventListener("pointerenter", () => inspectThis(true));
    chip.addEventListener("focus", () => inspectThis(false));
    chip.addEventListener("click", openThis);
    chip.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        openThis();
      }
    });
  });
}

/* ============================================================
   VIEW NAVIGATION & RECOMMENDED MISSION PICKER
   ============================================================ */
function pickRecommendedLevel() {
  if (!state.manifest.length) return null;
  const lastSlug = localStorage.getItem(LAST_SLUG_KEY);
  if (lastSlug) {
    const found = state.manifest.find((c) => c.slug === lastSlug);
    if (found) return found;
  }
  const inProgress = state.manifest.find((c) => {
    const sum = state.summaries[c.slug];
    return sum && (sum.done_drills > 0 || sum.done_gates > 0) && sum.done_gates < sum.total_gates;
  });
  return inProgress || state.manifest[0];
}

function updateNavIndicators() {
  els.navLinks.forEach((btn) => {
    btn.classList.toggle("is-active", btn.dataset.nav === state.activeView);
  });
  els.mobileNavBtns.forEach((btn) => {
    btn.classList.toggle("is-active", btn.dataset.nav === state.activeView);
  });
  document.querySelectorAll("[data-island-nav]").forEach((btn) => {
    const target = btn.dataset.islandNav;
    const isActive =
      target === state.activeView ||
      (target === "overview" && state.activeView === "trophies");
    btn.classList.toggle("is-active", isActive);
    btn.setAttribute("aria-current", isActive ? "page" : "false");
  });
}

function triggerViewEnterAnimation(viewEl) {
  if (!viewEl) return;
  viewEl.classList.remove("view-animate-in");
  void viewEl.offsetWidth;
  viewEl.classList.add("view-animate-in");
  clearTimeout(viewEl._enterAnimTimer);
  viewEl._enterAnimTimer = setTimeout(() => {
    viewEl.classList.remove("view-animate-in");
  }, 320);
}

function switchView(viewName) {
  if (viewName === "backup") {
    SoundEngine.play("tick");
    openBackupDialog();
    return;
  }
  if (viewName === "workspace" && !state.curriculum) {
    const rec = pickRecommendedLevel();
    if (rec) {
      loadCurriculum(rec.slug);
      return;
    }
  }
  closeDeck();
  state.activeView = viewName;
  document.body.classList.toggle("is-in-workspace", viewName === "workspace");
  els.loading.classList.add("hidden");
  els.empty.classList.add("hidden");
  els.overviewView.classList.toggle("hidden", viewName !== "overview");
  els.workspaceView.classList.toggle("hidden", viewName !== "workspace");
  els.trophiesView.classList.toggle("hidden", viewName !== "trophies");
  updateNavIndicators();

  if (viewName === "overview") {
    renderOverview();
    triggerViewEnterAnimation(els.overviewView);
  }
  if (viewName === "workspace") {
    renderWorkspace();
    triggerViewEnterAnimation(els.workspaceView);
  }
  if (viewName === "trophies") {
    renderTrophyVault();
    triggerViewEnterAnimation(els.trophiesView);
  }
  syncAllSegmentedSliders();
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function applyHubFilter(filterKey) {
  state.hubFilter = filterKey;
  els.trackFilterBar.querySelectorAll("[data-hub-filter]").forEach((b) => {
    const active = b.dataset.hubFilter === filterKey;
    b.classList.toggle("is-active", active);
    b.setAttribute("aria-selected", String(active));
  });
  renderOverviewLevels();
  syncSegmentedBar(els.trackFilterBar);
}

/* ============================================================
   VIEW 1: OVERVIEW & 10-LEVEL ROADMAP RENDERER
   ============================================================ */
function renderOverview() {
  const stats = computeGlobalStats();

  els.heroGreeting.textContent = `Chip Design Journey · ${state.manifest.length} Levels`;
  els.heroRankTitle.textContent = stats.currentRank.name;
  els.heroRankSub.textContent = stats.currentRank.tagline;
  els.heroXpNext.textContent = stats.nextRank
    ? `${stats.xpToNext.toLocaleString()} XP to ${stats.nextRank.name}`
    : "Top Rank Reached!";
  els.heroXpFill.style.width = `${stats.rankPct}%`;
  els.heroXpBarWrap.setAttribute("aria-valuenow", String(stats.rankPct));

  // Rolling counters + SVG Radial Ring
  animateNumber(els.heroMasteryPct, state.prevMetrics.heroPct, stats.overallPct, (v) => `${v}%`);
  setRingProgress(els.heroMasteryArc, stats.overallPct);
  animateNumber(els.heroXpTotal, state.prevMetrics.heroXp, stats.totalXp, (v) => `${v.toLocaleString()} XP`);
  animateNumber(els.heroStreakVal, state.prevMetrics.heroStreak, stats.streak, (v) => `${v} ${v === 1 ? "day" : "days"}`);
  animateNumber(els.heroGatesVal, state.prevMetrics.heroGates, stats.doneGates, (v) => `${v} / ${stats.totalGates}`);
  animateNumber(els.heroDrillsVal, state.prevMetrics.heroDrills, stats.doneDrills, (v) => `${v} / ${stats.totalDrills}`);
  animateNumber(els.heroTrophiesVal, state.prevMetrics.heroTrophies, stats.unlockedCount, (v) => `${v} / ${stats.trophies.length}`);

  renderWeeklyGoalUI();

  state.prevMetrics.heroPct = stats.overallPct;
  state.prevMetrics.heroXp = stats.totalXp;
  state.prevMetrics.heroStreak = stats.streak;
  state.prevMetrics.heroGates = stats.doneGates;
  state.prevMetrics.heroDrills = stats.doneDrills;
  state.prevMetrics.heroTrophies = stats.unlockedCount;

  // Continue Mission Color-Blocked Card
  const rec = pickRecommendedLevel();
  if (rec) {
    const sum = state.summaries[rec.slug];
    const trackClass = getTrackKey(rec.slug);
    const badge = getLevelBadge(rec.slug);
    const pct = sum && sum.total_gates ? Math.round((sum.done_gates / sum.total_gates) * 100) : 0;
    const hasStarted = sum && (sum.done_drills > 0 || sum.done_gates > 0);

    els.continueCard.className = `mission-block-card ${trackClass}`;
    els.continueLevelCode.textContent = badge;
    els.continueKicker.textContent = hasStarted ? "Pick Up Where You Left Off" : "Ready for Your First Win?";
    els.continueTitle.textContent = stripLevelPrefix(rec.title);
    els.continueDesc.innerHTML = formatCurriculumText(
      (sum && sum.level_overview) ||
        `Build real skills in ${stripLevelPrefix(rec.title)} with bite-sized practices and clear milestones.`
    );
    els.continueMeta.textContent = sum
      ? `Up next: ${sum.next_node_id || "M01"} · ${pct}% complete · ${sum.done_gates}/${sum.total_gates} milestones`
      : `${rec.node_count} lessons · ~${rec.estimated_hours}h`;
    els.btnHeroContinueText.textContent = hasStarted ? `Continue ${badge}` : `Start ${badge}`;
    els.headerContinueLabel.textContent = hasStarted ? `Continue ${badge}` : `Start ${badge}`;

    const jumpHandler = () => {
      SoundEngine.play("tick");
      loadCurriculum(rec.slug, sum?.next_node_id || null);
    };
    els.btnHeroContinue.onclick = jumpHandler;
    els.btnHeaderContinue.onclick = jumpHandler;
  }

  // Interactive 10-Level Silicon Pyramid
  renderSiliconPyramid();

  // Trophy Preview Strip
  const sortedPreview = [
    ...stats.trophies.filter((t) => t.unlocked),
    ...stats.trophies.filter((t) => !t.unlocked),
  ].slice(0, 4);

  els.trophyStripSub.textContent =
    stats.unlockedCount > 0
      ? `You've earned ${stats.unlockedCount} of ${stats.trophies.length} trophies! Open your shelf to tilt & download them as posters.`
      : "Finish your very first practice or milestone to unlock your first trophy poster!";

  els.trophyPreviewGrid.innerHTML = sortedPreview
    .map(
      (t, idx) => `
      <button type="button" class="trophy-mini-card ${t.unlocked ? "is-unlocked" : ""}" style="--i:${idx}" data-open-trophy="${escapeHtml(t.id)}">
        <div class="trophy-mini-icon">${TROPHY_EMBLEM_SVG[t.id].replace(/width="96" height="96"/, 'width="26" height="26"')}</div>
        <div class="trophy-mini-copy">
          <span class="trophy-mini-name">${escapeHtml(t.title)}</span>
          <span class="trophy-mini-status">${t.unlocked ? "Unlocked · Download PNG" : escapeHtml(t.progressText)}</span>
        </div>
      </button>`
    )
    .join("");

  els.trophyPreviewGrid.querySelectorAll("[data-open-trophy]").forEach((btn) => {
    btn.addEventListener("click", () => {
      SoundEngine.play("tick");
      switchView("trophies");
    });
  });

  renderOverviewLevels();
  bindSpotlightSurfaces(els.overviewView);
  syncSegmentedBar(els.trackFilterBar);
  if (els.archTrackFilterBar) syncSegmentedBar(els.archTrackFilterBar);
}

function renderOverviewLevels() {
  const rec = pickRecommendedLevel();
  const activeSlug = state.curriculum?.slug || rec?.slug || "";

  const groups = [
    {
      key: "base",
      trackClass: "track-core",
      title: "Core Foundations: From Switches to Full Chips (L1–L6)",
      items: state.manifest.filter((c) => /^chip-l[1-6]-/i.test(c.slug)),
    },
    {
      key: "a",
      trackClass: "track-a",
      title: "Track A · Chip Architecture & Hardware Code (L7A–L10A)",
      items: state.manifest.filter((c) => /^chip-l\d+a-/i.test(c.slug)),
    },
    {
      key: "b",
      trackClass: "track-b",
      title: "Track B · Testing, Proofs & Bug-Hunting (L7B–L10B)",
      items: state.manifest.filter((c) => /^chip-l\d+b-/i.test(c.slug)),
    },
    {
      key: "c",
      trackClass: "track-c",
      title: "Track C · Physical Layout & Chip Speed (L7C–L10C)",
      items: state.manifest.filter((c) => /^chip-l\d+c-/i.test(c.slug)),
    },
  ].filter((g) => g.items.length > 0);

  const visibleGroups =
    state.hubFilter === "all" ? groups : groups.filter((g) => g.key === state.hubFilter);

  let cardIndex = 0;
  els.levelHubGroups.innerHTML = visibleGroups
    .map((group) => {
      const groupGatesDone = group.items.reduce((acc, c) => acc + (state.summaries[c.slug]?.done_gates || 0), 0);
      const groupGatesTotal = group.items.reduce((acc, c) => acc + (state.summaries[c.slug]?.total_gates || 0), 0);
      const groupHours = Math.round(group.items.reduce((acc, c) => acc + (c.estimated_hours || 0), 0));

      const cardsHtml = group.items
        .map((item) => {
          const sum = state.summaries[item.slug];
          const pct = sum && sum.total_gates ? Math.round((sum.done_gates / sum.total_gates) * 100) : 0;
          const isCompleted = sum && sum.total_gates > 0 && sum.done_gates >= sum.total_gates;
          const isActive = item.slug === activeSlug;
          const dashOffset = (MINI_RING_CIRCUMFERENCE * (1 - pct / 100)).toFixed(2);

          return `
            <button type="button" class="level-card ${group.trackClass} ${isCompleted ? "is-completed" : ""} ${isActive ? "is-active-level" : ""}" style="--i:${cardIndex++}" data-slug="${escapeHtml(item.slug)}">
              <div class="level-card-head">
                <div class="level-code-cluster">
                  <span class="level-card-code">${escapeHtml(getLevelBadge(item.slug))}</span>
                  ${isActive && !isCompleted ? '<span class="level-active-label">ACTIVE</span>' : ""}
                </div>
                <div class="level-ring-wrap" aria-hidden="true">
                  <svg class="level-ring-svg" viewBox="0 0 42 42">
                    <circle class="level-ring-track" cx="21" cy="21" r="18" />
                    <circle class="level-ring-arc" cx="21" cy="21" r="18" stroke-dasharray="${MINI_RING_CIRCUMFERENCE.toFixed(2)}" stroke-dashoffset="${dashOffset}" />
                  </svg>
                  <span class="level-ring-icon">${getLevelIconSvg(item.slug)}</span>
                </div>
              </div>
              <h3 class="level-card-title">${escapeHtml(stripLevelPrefix(item.title))}</h3>
              <div class="level-card-footer">
                <div class="level-card-meta">
                  <span>${item.node_count} lessons · ~${item.estimated_hours}h</span>
                  <span class="mono-stat">${isCompleted ? "Completed" : `${pct}%`}</span>
                </div>
                <div class="level-mini-track" aria-hidden="true">
                  <div class="level-mini-fill" style="width:${pct}%"></div>
                </div>
              </div>
            </button>`;
        })
        .join("");

      const isGroupOpen =
        state.hubFilter !== "all" ||
        group.key === "base" ||
        group.items.some((i) => i.slug === activeSlug);

      return `
        <details class="track-group track-accordion" ${isGroupOpen ? "open" : ""}>
          <summary class="track-section-head">
            <span class="track-section-title">${escapeHtml(group.title)}</span>
            <span class="track-section-meta">${groupGatesDone}/${groupGatesTotal} milestones · ~${groupHours}h</span>
            <svg class="track-accordion-chevron" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <path d="m6 9 6 6 6-6" />
            </svg>
          </summary>
          <div class="level-cards-grid">${cardsHtml}</div>
        </details>`;
    })
    .join("");

  els.levelHubGroups.querySelectorAll(".level-card").forEach((card) => {
    card.addEventListener("click", () => {
      SoundEngine.play("tick");
      const slug = card.dataset.slug;
      if (slug) loadCurriculum(slug);
    });
  });

  bindSpotlightSurfaces(els.levelHubGroups);
}

/* ============================================================
   VIEW 2: WORKSPACE, SIGNAL-FLOW DAG & TACTILE INSPECTOR
   ============================================================ */
function computeStatuses(curriculum, progress) {
  const gateSet = new Set(progress.completed_gates || []);
  const drillSet = new Set(progress.completed_drills || []);
  const nodes = curriculum.nodes || [];
  const mastered = new Map();

  for (const node of nodes) {
    const gates = node.mastery_gates || [];
    const doneGates = gates.filter((g) => gateSet.has(g.id)).length;
    mastered.set(node.id, gates.length > 0 && doneGates === gates.length);
  }

  const statusMap = new Map();
  for (const node of nodes) {
    const prereqs = node.prerequisites || [];
    const missingPrereqs = prereqs.filter((pid) => !mastered.get(pid));
    const unlocked = missingPrereqs.length === 0;
    const gates = node.mastery_gates || [];
    const drills = node.drills || [];
    const doneGates = gates.filter((g) => gateSet.has(g.id)).length;
    const doneDrills = drills.filter((d) => drillSet.has(d.id)).length;

    let status = "locked";
    if (mastered.get(node.id)) {
      status = "mastered";
    } else if (unlocked) {
      status = doneGates > 0 || doneDrills > 0 ? "in_progress" : "ready";
    }
    statusMap.set(node.id, {
      status,
      unlocked,
      missingPrereqs,
      doneDrills,
      totalDrills: drills.length,
      doneGates,
      totalGates: gates.length,
    });
  }
  return statusMap;
}

function updateCachedSummaryFromActiveCurriculum(statusMap) {
  if (!state.curriculum) return;
  const nodes = state.curriculum.nodes || [];
  const drillSet = new Set(state.progress.completed_drills || []);
  let totalDrills = 0;
  let doneDrills = 0;
  let totalGates = 0;
  let doneGates = 0;
  let masteredModules = 0;
  let capstoneMastered = false;

  for (const n of nodes) {
    const st = statusMap.get(n.id);
    totalDrills += st.totalDrills;
    doneDrills += st.doneDrills;
    totalGates += st.totalGates;
    doneGates += st.doneGates;
    if (st.status === "mastered") {
      masteredModules += 1;
      if (n.is_capstone) capstoneMastered = true;
    }
  }

  const nextNode = chooseSpotlightNode(state.curriculum, statusMap) || nodes[0] || null;
  let nextStepTitle = null;
  let nextStepMinutes = null;
  if (nextNode) {
    const nextDrill = (nextNode.drills || []).find((d) => !drillSet.has(d.id));
    if (nextDrill) {
      nextStepTitle = nextDrill.title;
      nextStepMinutes = nextDrill.duration_minutes;
    } else if (statusMap.get(nextNode.id).status !== "mastered") {
      nextStepTitle = `Clear Mastery Gate · ${nextNode.id}`;
      nextStepMinutes = 30;
    } else {
      nextStepTitle = `Review Capstone · ${nextNode.id}`;
    }
  }

  state.summaries[state.curriculum.slug] = {
    slug: state.curriculum.slug,
    total_modules: nodes.length,
    mastered_modules: masteredModules,
    total_drills: totalDrills,
    done_drills: doneDrills,
    total_gates: totalGates,
    done_gates: doneGates,
    capstone_mastered: capstoneMastered,
    active_node_id: state.progress.active_node_id,
    updated_at: state.progress.updated_at || new Date().toISOString(),
    next_node_id: nextNode?.id || null,
    next_node_title: nextNode?.title || null,
    next_step_title: nextStepTitle,
    next_step_minutes: nextStepMinutes,
    level_overview: state.curriculum.mastery_spec?.target_output || null,
  };
}

function chooseSpotlightNode(curriculum, statusMap) {
  const nodes = curriculum.nodes || [];
  const energy = state.energyFilter;
  const matchesEnergy = (n) => energy === "all" || n.pedagogy.cognitive_load === energy;

  const activeInProgress = nodes.find((n) => statusMap.get(n.id).status === "in_progress" && matchesEnergy(n));
  if (activeInProgress) return activeInProgress;

  const firstReady = nodes.find((n) => statusMap.get(n.id).status === "ready" && matchesEnergy(n));
  if (firstReady) return firstReady;

  return (
    nodes.find((n) => {
      const st = statusMap.get(n.id).status;
      return st === "in_progress" || st === "ready";
    }) || null
  );
}

function renderSpotlight(curriculum, statusMap) {
  const nodes = curriculum.nodes || [];
  const nextNode = chooseSpotlightNode(curriculum, statusMap);
  const allMastered = nodes.length > 0 && nodes.every((n) => statusMap.get(n.id).status === "mastered");
  const trackClass = allMastered ? "track-victory" : getTrackKey(curriculum.slug);
  const levelBadge = getLevelBadge(curriculum.slug);
  const levelTitle = stripLevelPrefix(curriculum.title);
  const levelOverview = curriculum.mastery_spec?.target_output || nextNode?.summary || "";

  let totalDrills = 0;
  let doneDrills = 0;
  let totalGates = 0;
  let doneGates = 0;
  let masteredCount = 0;
  for (const n of nodes) {
    const s = statusMap.get(n.id);
    totalDrills += s.totalDrills;
    doneDrills += s.doneDrills;
    totalGates += s.totalGates;
    doneGates += s.doneGates;
    if (s.status === "mastered") masteredCount += 1;
  }

  els.spotlightCard.className = `mission-block-card ${trackClass}`;
  els.spotlightTitle.textContent = levelTitle;
  els.spotlightSummary.innerHTML = formatCurriculumText(levelOverview);

  if (allMastered) {
    els.spotlightEyebrow.textContent = `${levelBadge} Complete! · +500 XP Bonus`;
    els.spotlightLoadChip.textContent = `${masteredCount}/${nodes.length} Lessons`;
    els.spotlightMeta.textContent = `All ${totalDrills} practices & ${totalGates} milestones complete`;
    els.btnStartNextLabel.textContent = "Review Final Project";
    const cap = nodes.find((n) => n.is_capstone) || nodes[nodes.length - 1];
    els.btnStartNext.onclick = () => {
      SoundEngine.play("select");
      if (cap) startModuleSession(cap.id);
    };
    return;
  }

  if (!nextNode) return;
  const st = statusMap.get(nextNode.id);
  const ped = nextNode.pedagogy;
  const drillSet = new Set(state.progress.completed_drills || []);
  const nextDrill = (nextNode.drills || []).find((d) => !drillSet.has(d.id));
  const hasProgress = doneDrills > 0 || doneGates > 0;

  els.spotlightEyebrow.textContent = nextDrill
    ? `${levelBadge} · Next up: ${nextNode.id} (~${nextDrill.duration_minutes}m practice)`
    : `${levelBadge} · Next up: ${nextNode.id} Milestone Check`;
  els.spotlightLoadChip.textContent = `${levelBadge} · ${masteredCount}/${nodes.length} Lessons`;
  els.spotlightMeta.textContent = `${ped.session_minutes}m/session · ${doneDrills}/${totalDrills} practices · ${doneGates}/${totalGates} milestones`;
  els.btnStartNextLabel.textContent = hasProgress ? `Continue ${nextNode.id}` : `Start ${nextNode.id}`;
  els.btnStartNext.onclick = () => {
    SoundEngine.play("select");
    startModuleSession(nextNode.id);
  };
}

function renderProgressDeck(curriculum, statusMap) {
  const nodes = curriculum.nodes || [];
  let totalGates = 0;
  let doneGates = 0;
  let totalDrills = 0;
  let doneDrills = 0;
  let masteredModules = 0;

  for (const n of nodes) {
    const st = statusMap.get(n.id);
    totalGates += st.totalGates;
    doneGates += st.doneGates;
    totalDrills += st.totalDrills;
    doneDrills += st.doneDrills;
    if (st.status === "mastered") masteredModules += 1;
  }

  const pct = totalGates ? Math.round((doneGates / totalGates) * 100) : 0;
  const levelDone = totalGates > 0 && doneGates >= totalGates;
  const levelXp =
    doneDrills * XP_VALUES.drill +
    doneGates * XP_VALUES.gate +
    masteredModules * XP_VALUES.module +
    (levelDone ? XP_VALUES.level : 0);

  els.workspaceLevelCode.textContent = getLevelBadge(curriculum.slug);
  els.workspaceLevelTitle.textContent = stripLevelPrefix(curriculum.title);
  const metroSub = document.getElementById("metro-progress-summary");
  if (metroSub) {
    metroSub.textContent = `${pct}% · ${masteredModules}/${nodes.length} stations`;
  }
  els.domainChip.textContent = curriculum.domain;
  els.budgetChip.textContent = `${curriculum.learner_profile.daily_session_minutes}m / day`;

  animateNumber(els.progressPercent, state.prevMetrics.wsPct, pct, (v) => `${v}%`);
  animateNumber(els.progressLevelXp, state.prevMetrics.wsXp, levelXp, (v) => `${v.toLocaleString()} XP`);
  setRingProgress(els.workspaceRingArc, pct);

  state.prevMetrics.wsPct = pct;
  state.prevMetrics.wsXp = levelXp;

  els.progressGates.textContent = `${doneGates} / ${totalGates}`;
  els.progressDrills.textContent = `${doneDrills} / ${totalDrills}`;
  els.progressFill.style.width = `${pct}%`;
}

function matchesSearchAndFilter(node) {
  if (state.energyFilter !== "all" && node.pedagogy.cognitive_load !== state.energyFilter) {
    return false;
  }
  const q = state.searchQuery.trim().toLowerCase();
  if (!q) return true;
  const haystack = [
    node.id,
    node.title,
    node.summary,
    ...(node.theory.core_concepts || []),
    ...(node.drills || []).map((d) => d.title),
  ]
    .join(" ")
    .toLowerCase();
  return haystack.includes(q);
}

function getNodeStatusIconSvg(status, isNextTarget) {
  if (status === "mastered") {
    return `<span class="node-status-icon is-mastered" aria-hidden="true"><svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M5 13l4 4L19 7"/></svg></span>`;
  }
  if (status === "in_progress" || isNextTarget) {
    return `<span class="node-status-icon is-active" aria-hidden="true"><svg width="11" height="11" viewBox="0 0 24 24" fill="currentColor"><polygon points="6,4 20,12 6,20"/></svg></span>`;
  }
  if (status === "locked") {
    return `<span class="node-status-icon is-locked" aria-hidden="true"><svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg></span>`;
  }
  return `<span class="node-status-icon is-ready" aria-hidden="true"><svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6"><circle cx="12" cy="12" r="7"/></svg></span>`;
}

function getResourceTypeIconSvg(type) {
  const t = String(type || "").toLowerCase();
  if (/video|lecture|youtube|course/.test(t)) {
    return `<span class="resource-type-icon" aria-hidden="true"><svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor"><polygon points="6,4 20,12 6,20"/></svg></span>`;
  }
  if (/tool|lab|interactive|sim|repo|github|practice/.test(t)) {
    return `<span class="resource-type-icon" aria-hidden="true"><svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polyline points="16 18 22 12 16 6"/><polyline points="8 6 2 12 8 18"/></svg></span>`;
  }
  return `<span class="resource-type-icon" aria-hidden="true"><svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/></svg></span>`;
}

function renderTiersRoadmap(curriculum, statusMap) {
  const tiers = [...(curriculum.tiers || [])].sort((a, b) => a.order - b.order);
  const nodes = curriculum.nodes || [];
  const filteredNodes = nodes.filter(matchesSearchAndFilter);
  const spotlightTarget = chooseSpotlightNode(curriculum, statusMap);
  const spotlightTargetId =
    spotlightTarget && statusMap.get(spotlightTarget.id)?.status !== "mastered" ? spotlightTarget.id : null;

  if (filteredNodes.length === 0) {
    els.tiersContainer.innerHTML = `<div class="inspector-empty"><p>Nothing matches that filter yet—try clearing your search or switching Energy back to "All".</p></div>`;
    return;
  }

  els.tiersContainer.innerHTML = tiers
    .map((tier) => {
      const tierNodes = filteredNodes.filter((n) => n.tier_id === tier.id);
      if (tierNodes.length === 0) return "";
      const allTierNodes = nodes.filter((n) => n.tier_id === tier.id);
      const tierDoneCount = allTierNodes.filter((n) => statusMap.get(n.id)?.status === "mastered").length;
      const tierAllDone = allTierNodes.length > 0 && tierDoneCount === allTierNodes.length;

      const cardsHtml = tierNodes
        .map((node) => {
          const st = statusMap.get(node.id);
          const selected = node.id === state.selectedNodeId ? "is-selected" : "";
          const isNextTarget = node.id === spotlightTargetId;
          const pct = st.totalGates ? Math.round((st.doneGates / st.totalGates) * 100) : 0;
          const prereqText = (node.prerequisites || []).length
            ? `Try ${node.prerequisites.join(", ")} first`
            : "Great place to start";

          const hasNote = Boolean(
            state.progress?.notes?.[node.id]?.text?.trim() || state.progress?.notes?.[node.id]?.link?.trim()
          );

          const isJustUnlocked = state.justUnlockedNodeIds && state.justUnlockedNodeIds.has(node.id);

          return `
            <button type="button" class="node-card status-${st.status} ${selected} ${isNextTarget ? "is-next-target" : ""} ${isJustUnlocked ? "is-just-unlocked" : ""}" data-node-id="${escapeHtml(node.id)}">
              <div class="node-card-top">
                <div class="node-card-meta-inline">
                  ${getNodeStatusIconSvg(st.status, isNextTarget)}
                  <span class="mono-code">${escapeHtml(node.id)}</span>
                  ${isNextTarget ? '<span class="next-step-pill">Next Step</span>' : `<span class="meta-dot" aria-hidden="true">·</span><span class="status-text ${st.status}">${statusLabel(st.status)}</span>`}
                  <span class="meta-dot" aria-hidden="true">·</span>
                  <span class="meta-text">${loadLabel(node.pedagogy.cognitive_load)}</span>
                  ${node.is_capstone ? '<span class="meta-dot" aria-hidden="true">·</span><span class="capstone-label">Final Project</span>' : ""}
                  ${hasNote ? '<span class="node-note-badge">Note</span>' : ""}
                </div>
                <span class="mono-stat meta-text">${node.pedagogy.session_minutes}m × ${node.pedagogy.sessions_count}</span>
              </div>
              <h3 class="node-card-title">${escapeHtml(node.title)}</h3>
              <div class="node-card-bottom">
                <span>${escapeHtml(prereqText)} · ${st.doneDrills}/${st.totalDrills} practices · ${st.doneGates}/${st.totalGates} milestones</span>
                <div class="mini-bar" title="${pct}% milestones complete">
                  <div class="mini-bar-fill" style="width:${pct}%"></div>
                </div>
              </div>
            </button>`;
        })
        .join("");

      return `
        <div class="tier-group">
          <div class="tier-head">
            <div class="tier-head-top">
              <span class="tier-name">${escapeHtml(tier.id)} · ${escapeHtml(tier.name)}</span>
              <span class="tier-progress-pill ${tierAllDone ? "is-done" : ""}">${tierDoneCount}/${allTierNodes.length} done</span>
            </div>
            <span class="tier-desc">${formatCurriculumText(tier.description)}</span>
          </div>
          <div class="node-list">${cardsHtml}</div>
        </div>`;
    })
    .join("");

  els.tiersContainer.querySelectorAll(".node-card").forEach((btn) => {
    btn.addEventListener("click", () => {
      SoundEngine.play("tick");
      selectNode(btn.dataset.nodeId);
    });
  });
}

function wrapSvgTitle(title, maxChars = 21, maxLines = 3) {
  const words = title.split(/\s+/);
  const lines = [];
  let current = "";
  let usedWords = 0;

  for (let i = 0; i < words.length; i++) {
    const w = words[i];
    if (!current) {
      current = w;
      usedWords++;
    } else if (current.length + 1 + w.length <= maxChars) {
      current += " " + w;
      usedWords++;
    } else {
      lines.push(current);
      if (lines.length === maxLines) {
        current = "";
        break;
      }
      current = w;
      usedWords++;
    }
  }
  if (current && lines.length < maxLines) lines.push(current);
  if (usedWords < words.length && lines.length > 0) {
    const last = lines[lines.length - 1];
    lines[lines.length - 1] = last.length >= maxChars ? last.slice(0, maxChars - 1) + "…" : last + "…";
  }
  return lines;
}

/* LIVING OBJECT 3: SIGNAL-FLOW DAG MAP + DEPENDENCY LINEAGE HIGHLIGHTER */
function computeDependencyLineage(nodes, targetId) {
  const byId = new Map(nodes.map((n) => [n.id, n]));
  const childrenMap = new Map(nodes.map((n) => [n.id, []]));
  for (const n of nodes) {
    for (const p of n.prerequisites || []) {
      if (childrenMap.has(p)) childrenMap.get(p).push(n.id);
    }
  }

  const chainNodes = new Set([targetId]);
  const upQueue = [targetId];
  while (upQueue.length) {
    const curr = upQueue.shift();
    const node = byId.get(curr);
    for (const p of node?.prerequisites || []) {
      if (!chainNodes.has(p)) {
        chainNodes.add(p);
        upQueue.push(p);
      }
    }
  }

  const downQueue = [targetId];
  while (downQueue.length) {
    const curr = downQueue.shift();
    for (const child of childrenMap.get(curr) || []) {
      if (!chainNodes.has(child)) {
        chainNodes.add(child);
        downQueue.push(child);
      }
    }
  }

  return chainNodes;
}

function renderDagRoadmap(curriculum, statusMap) {
  const tiers = [...(curriculum.tiers || [])].sort((a, b) => a.order - b.order);
  const nodes = curriculum.nodes || [];
  const colWidth = 214;
  const rowHeight = 114;
  const padX = 16;
  const padY = 46;

  const byTier = tiers.map((t) => nodes.filter((n) => n.tier_id === t.id));
  const maxRows = Math.max(1, ...byTier.map((arr) => arr.length));
  const width = Math.max(560, tiers.length * colWidth + padX * 2);
  const height = maxRows * rowHeight + padY + 18;

  const coords = new Map();
  byTier.forEach((group, colIdx) => {
    group.forEach((node, rowIdx) => {
      coords.set(node.id, {
        x: padX + colIdx * colWidth,
        y: padY + rowIdx * rowHeight,
        w: 176,
        h: 88,
      });
    });
  });

  const colors = {
    mastered: { fill: "#10241e", stroke: "#34d399", text: "#34d399" },
    in_progress: { fill: "#1b220d", stroke: "#C8FF2E", text: "#C8FF2E" },
    ready: { fill: "#141926", stroke: "#7C9EFF", text: "#A8C3FF" },
    locked: { fill: "#0f1117", stroke: "#2b303f", text: "#7e879b" },
  };

  const tierHeaders = tiers
    .map((t, i) => {
      const fullLabel = `${t.id} · ${t.name}`;
      const shortLabel = fullLabel.length > 25 ? `${fullLabel.slice(0, 24).trimEnd()}…` : fullLabel;
      return `<text x="${padX + i * colWidth}" y="24" fill="#A9B1C2" font-size="11.5" font-weight="700"><title>${escapeHtml(fullLabel)}</title>${escapeHtml(shortLabel)}</text>`;
    })
    .join("");

  const matchMap = new Map(nodes.map((n) => [n.id, matchesSearchAndFilter(n)]));
  const edges = [];

  for (const node of nodes) {
    const to = coords.get(node.id);
    for (const pid of node.prerequisites || []) {
      const from = coords.get(pid);
      if (!from || !to) continue;
      const x1 = from.x + from.w;
      const y1 = from.y + from.h / 2;
      const x2 = to.x;
      const y2 = to.y + to.h / 2;
      const mx = (x1 + x2) / 2;
      const dPath = `M ${x1} ${y1} C ${mx} ${y1}, ${mx} ${y2}, ${x2} ${y2}`;
      const activeEdge = matchMap.get(pid) && matchMap.get(node.id);
      const isMasteredLink = statusMap.get(pid).status === "mastered";
      const isNewlyLit = isMasteredLink && state.justMasteredNodeId === pid;
      const stroke = isMasteredLink ? "#34d399" : "rgba(255,255,255,0.22)";

      edges.push(
        `<path class="dag-edge-base ${isNewlyLit ? "is-newly-lit" : ""}" pathLength="1" data-from="${escapeHtml(pid)}" data-to="${escapeHtml(node.id)}" d="${dPath}" fill="none" stroke="${stroke}" stroke-width="2" opacity="${activeEdge ? 1 : 0.2}" />`
      );
      if (isMasteredLink) {
        edges.push(
          `<path class="dag-edge-pulse" data-from="${escapeHtml(pid)}" data-to="${escapeHtml(node.id)}" d="${dPath}" opacity="${activeEdge ? 0.95 : 0.15}" />`
        );
      }
    }
  }

  const boxes = nodes
    .map((node) => {
      const c = coords.get(node.id);
      const st = statusMap.get(node.id);
      const basePal = colors[st.status];
      const pal = node.is_capstone
        ? {
            fill: st.status === "mastered" ? "#0e221b" : "#1c1330",
            stroke: st.status === "mastered" ? "#00E599" : "#835CFF",
            text: st.status === "mastered" ? "#00E599" : "#C4B2FF",
          }
        : basePal;
      const isSelected = node.id === state.selectedNodeId;
      const isMatch = matchMap.get(node.id);
      const titleLines = wrapSvgTitle(node.title, 21, 3);
      const tspans = titleLines
        .map((line, idx) => `<tspan x="${c.x + 11}" dy="${idx === 0 ? 0 : 14}">${escapeHtml(line)}</tspan>`)
        .join("");
      const capTag = node.is_capstone ? " ★" : "";

      return `
        <g class="dag-node-rect" data-node-id="${escapeHtml(node.id)}" opacity="${isMatch ? 1 : 0.22}" tabindex="0" role="button" aria-label="${escapeHtml(node.id + " " + node.title)}">
          <title>${escapeHtml(node.id + " · " + node.title + " (" + statusLabel(st.status) + ")")}</title>
          <rect x="${c.x}" y="${c.y}" width="${c.w}" height="${c.h}" rx="12" fill="${pal.fill}" stroke="${isSelected ? "#C8FF2E" : pal.stroke}" stroke-width="${isSelected ? 2.5 : 1.5}" />
          <text x="${c.x + 11}" y="${c.y + 20}" fill="${pal.text}" font-size="10.5" font-weight="700" font-family="JetBrains Mono, monospace">${escapeHtml(node.id + " · " + statusLabel(st.status) + capTag)}</text>
          <text x="${c.x + 11}" y="${c.y + 39}" fill="#F5F7FA" font-size="11.5" font-weight="700">${tspans}</text>
        </g>`;
    })
    .join("");

  els.dagContainer.innerHTML = `<svg class="dag-svg" viewBox="0 0 ${width} ${height}">${tierHeaders}${edges.join("")}${boxes}</svg>`;
  const svgEl = els.dagContainer.querySelector(".dag-svg");

  const highlightLineage = (nodeId) => {
    if (!svgEl) return;
    const chain = computeDependencyLineage(nodes, nodeId);
    svgEl.classList.add("has-dag-hover");
    svgEl.querySelectorAll(".dag-node-rect").forEach((n) => {
      n.classList.toggle("is-chain-active", chain.has(n.dataset.nodeId));
    });
    svgEl.querySelectorAll(".dag-edge-base, .dag-edge-pulse").forEach((edge) => {
      const connected = chain.has(edge.dataset.from) && chain.has(edge.dataset.to);
      edge.classList.toggle("is-chain-active", connected);
    });
  };

  const clearLineage = () => {
    if (!svgEl) return;
    svgEl.classList.remove("has-dag-hover");
    svgEl.querySelectorAll(".is-chain-active").forEach((el) => el.classList.remove("is-chain-active"));
  };

  els.dagContainer.querySelectorAll(".dag-node-rect").forEach((el) => {
    el.addEventListener("pointerenter", () => highlightLineage(el.dataset.nodeId));
    el.addEventListener("focus", () => highlightLineage(el.dataset.nodeId));
    el.addEventListener("pointerleave", clearLineage);
    el.addEventListener("blur", clearLineage);
    el.addEventListener("click", () => {
      SoundEngine.play("tick");
      selectNode(el.dataset.nodeId);
    });
    el.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        SoundEngine.play("tick");
        selectNode(el.dataset.nodeId);
      }
    });
  });
}

function renderCustomCheckboxSvg() {
  return `<span class="custom-check" aria-hidden="true"><svg viewBox="0 0 18 18"><path d="M3.5 9.5L7.5 13.5L14.5 5"/></svg></span>`;
}

function renderInspector(curriculum, statusMap) {
  const node = (curriculum.nodes || []).find((n) => n.id === state.selectedNodeId);
  if (!node) {
    els.insEmpty.classList.remove("hidden");
    els.insBody.classList.add("hidden");
    return;
  }

  els.insEmpty.classList.add("hidden");
  els.insBody.classList.remove("hidden");

  const st = statusMap.get(node.id);
  const isLockedAndBlocked = !st.unlocked && !state.overriddenNodes.has(node.id);
  const drillSet = new Set(state.progress.completed_drills || []);
  const gateSet = new Set(state.progress.completed_gates || []);

  els.insId.textContent = node.id;
  els.insStatus.textContent = statusLabel(st.status);
  els.insStatus.className = `status-text ${st.status}`;
  els.insLoad.textContent = `${loadLabel(node.pedagogy.cognitive_load)} · ${node.pedagogy.new_concepts_count} concepts`;
  els.insTime.textContent = `${node.pedagogy.session_minutes}m × ${node.pedagogy.sessions_count} (${node.pedagogy.estimated_hours}h)`;
  els.insTitle.textContent = node.title;
  els.insSummary.innerHTML = formatCurriculumText(node.summary);

  if ((node.dimensions || []).length > 0) {
    const dimLabels = {
      mental_model: "Mental Model",
      mechanics: "Mechanics",
      judgment: "Judgment",
    };
    const formattedDims = node.dimensions.map((d) => dimLabels[d] || d.replace(/_/g, " "));
    els.insDims.classList.remove("hidden");
    els.insDims.textContent = `Focus areas: ${formattedDims.join(" · ")}`;
  } else {
    els.insDims.classList.add("hidden");
  }

  if ((node.prerequisites || []).length > 0) {
    els.insPrereqBar.classList.remove("hidden");
    els.insPrereqBar.innerHTML =
      `<span>Helpful to try first:</span>` +
      node.prerequisites
        .map((pid) => `<button type="button" class="prereq-jump" data-jump-id="${escapeHtml(pid)}">${escapeHtml(pid)}</button>`)
        .join("");
    els.insPrereqBar.querySelectorAll(".prereq-jump").forEach((b) => {
      b.addEventListener("click", () => {
        SoundEngine.play("tick");
        selectNode(b.dataset.jumpId);
      });
    });
  } else {
    els.insPrereqBar.classList.add("hidden");
  }

  if (!st.unlocked) {
    els.insLockedGuard.classList.remove("hidden");
    els.chkOverrideLock.checked = state.overriddenNodes.has(node.id);
    els.insLockedText.textContent = `Finish the milestones in ${st.missingPrereqs.join(", ")} first so this feels much smoother—or toggle "Jump in anyway" if you want to explore and check things off right now.`;
  } else {
    els.insLockedGuard.classList.add("hidden");
  }

  if (node.pedagogy.concept_bridge) {
    els.insBridge.classList.remove("hidden");
    els.insBridgeText.innerHTML = formatCurriculumText(node.pedagogy.concept_bridge, { linkModules: true });
  } else {
    els.insBridge.classList.add("hidden");
  }

  if (node.pedagogy.scaffolding_note) {
    els.insScaffold.classList.remove("hidden");
    els.insScaffoldText.innerHTML = formatCurriculumText(node.pedagogy.scaffolding_note, { linkModules: true });
  } else {
    els.insScaffold.classList.add("hidden");
  }

  els.insTakeaway.innerHTML = formatCurriculumText(node.theory.key_takeaway);
  els.insConcepts.innerHTML = (node.theory.core_concepts || [])
    .map((c) => formatCoreConceptItem(c))
    .join("");

  els.insGateCount.textContent = `${st.doneGates}/${st.totalGates}`;
  els.insGates.innerHTML = (node.mastery_gates || [])
    .map((g) => {
      const done = gateSet.has(g.id);
      return `
        <label class="check-item gate-item ${done ? "is-done" : ""} ${isLockedAndBlocked ? "is-disabled" : ""}">
          <input class="check-input-native" type="checkbox" data-gate-id="${escapeHtml(g.id)}" ${done ? "checked" : ""} ${isLockedAndBlocked ? "disabled" : ""} />
          ${renderCustomCheckboxSvg()}
          <div class="check-content">
            <div class="check-title-row">
              <span class="mono-code">${escapeHtml(g.id)}</span>
              <span class="check-meta">${done ? "Verified · +100 XP" : "+100 XP"}</span>
            </div>
            <span class="check-title">${formatCurriculumText(g.criterion)}</span>
          </div>
        </label>`;
    })
    .join("");

  els.insGates.querySelectorAll("input[type='checkbox']").forEach((cb) => {
    cb.addEventListener("change", () =>
      toggleProgressItem(node.id, "completed_gates", cb.dataset.gateId, cb.checked, cb.closest(".check-item"))
    );
  });

  els.insDrillCount.textContent = `${st.doneDrills}/${st.totalDrills}`;
  els.insDrills.innerHTML = (node.drills || [])
    .map((d) => {
      const done = drillSet.has(d.id);
      const reviewMeta = (d.spaced_review_of || []).length
        ? ` · Review ${d.spaced_review_of.join(", ")}`
        : "";
      return `
        <label class="check-item ${done ? "is-done" : ""} ${isLockedAndBlocked ? "is-disabled" : ""}">
          <input class="check-input-native" type="checkbox" data-drill-id="${escapeHtml(d.id)}" ${done ? "checked" : ""} ${isLockedAndBlocked ? "disabled" : ""} />
          ${renderCustomCheckboxSvg()}
          <div class="check-content">
            <div class="check-title-row">
              <span class="check-title">${formatCurriculumText(d.title)}</span>
              <span class="check-meta">${d.duration_minutes}m${escapeHtml(reviewMeta)} · ${done ? "Done" : "+25 XP"}</span>
            </div>
            <span class="check-desc">${formatCurriculumText(d.instructions, { linkModules: true })}</span>
          </div>
        </label>`;
    })
    .join("");

  els.insDrills.querySelectorAll("input[type='checkbox']").forEach((cb) => {
    cb.addEventListener("change", () =>
      toggleProgressItem(node.id, "completed_drills", cb.dataset.drillId, cb.checked, cb.closest(".check-item"))
    );
  });

  els.insProjectTitle.innerHTML = formatCurriculumText(node.mini_project.title);
  els.insProjectDesc.innerHTML = formatCurriculumText(node.mini_project.description);
  els.insProjectConstraints.innerHTML = (node.mini_project.constraints || [])
    .map((c) => `<li>${formatCurriculumText(c)}</li>`)
    .join("");

  const allResources = node.resources || [];
  const visibleResources = state.resourcesExpanded ? allResources : allResources.slice(0, 3);
  els.insResources.innerHTML = visibleResources
    .map((r) => {
      const titleEl = r.url
        ? `<a class="resource-link" href="${escapeHtml(r.url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(r.title)}&nbsp;↗</a>`
        : `<span class="resource-title-plain">${escapeHtml(r.title)}${r.author ? " — " + escapeHtml(r.author) : ""}</span>`;
      const verText = r.verified ? "Verified" : "Unverified";
      return `
        <div class="resource-item">
          <div class="resource-top">
            <span class="resource-title-wrap">
              ${getResourceTypeIconSvg(r.type)}
              ${titleEl}
            </span>
            <span class="resource-meta">${escapeHtml(r.type)} · ${verText}</span>
          </div>
          ${r.note ? `<span class="resource-note">${formatCurriculumText(r.note)}</span>` : ""}
        </div>`;
    })
    .join("");

  const btnMoreRes = document.getElementById("btn-toggle-more-resources");
  if (btnMoreRes) {
    const extraCount = allResources.length - 3;
    if (extraCount > 0) {
      btnMoreRes.classList.remove("hidden");
      btnMoreRes.textContent = state.resourcesExpanded
        ? "Show top 3 only"
        : `Show ${extraCount} more ${extraCount === 1 ? "resource" : "resources"}`;
    } else {
      btnMoreRes.classList.add("hidden");
    }
  }

  // Sync 3-Step Guided Stepper & Mobile Sticky Bar
  const contextDetails = document.getElementById("ins-context-details");
  if (contextDetails) {
    const hasContext = Boolean(node.pedagogy.concept_bridge || node.pedagogy.scaffolding_note);
    contextDetails.classList.toggle("hidden", !hasContext);
  }
  const stepDrillBadge = document.getElementById("step-drill-badge");
  const stepGateBadge = document.getElementById("step-gate-badge");
  if (stepDrillBadge) stepDrillBadge.textContent = `${st.doneDrills}/${st.totalDrills}`;
  if (stepGateBadge) stepGateBadge.textContent = `${st.doneGates}/${st.totalGates}`;

  const allNodes = curriculum.nodes || [];
  const curIdx = allNodes.findIndex((n) => n.id === node.id);
  const nextMod = curIdx >= 0 && curIdx + 1 < allNodes.length ? allNodes[curIdx + 1] : null;
  const mobileCounter = document.getElementById("mobile-lesson-counter");
  const btnNextTop = document.getElementById("btn-next-lesson-top");
  const btnStepNext = document.getElementById("btn-step-next-lesson");
  const btnStepNextLabel = document.getElementById("btn-step-next-lesson-label");

  if (mobileCounter) {
    mobileCounter.textContent = `${node.id} · ${curIdx + 1}/${allNodes.length}`;
  }
  if (btnNextTop) {
    btnNextTop.disabled = !nextMod;
    btnNextTop.textContent = nextMod ? `${nextMod.id} →` : "Done";
  }
  if (btnStepNext && btnStepNextLabel) {
    btnStepNextLabel.textContent = nextMod ? `Next Lesson (${nextMod.id})` : "Back to All Lessons";
  }

  // Hydrate Per-Module Second Brain Notes & Link
  const noteObj = (state.progress?.notes && state.progress.notes[node.id]) || { text: "", link: "" };
  const noteTextEl = document.getElementById("ins-note-text");
  const noteLinkEl = document.getElementById("ins-note-link");
  const noteStatusEl = document.getElementById("ins-note-status");
  if (noteTextEl && document.activeElement !== noteTextEl) noteTextEl.value = noteObj.text || "";
  if (noteLinkEl && document.activeElement !== noteLinkEl) noteLinkEl.value = noteObj.link || "";
  syncNoteLinkButton(noteObj.link || "");
  if (noteStatusEl) {
    const hasSaved = Boolean((noteObj.text || "").trim() || (noteObj.link || "").trim());
    noteStatusEl.textContent = hasSaved ? "Saved ✓" : "Optional · Auto-saves";
    noteStatusEl.classList.toggle("is-saved", hasSaved);
  }

  applyLessonStepUI();
}

function applyInspectorStagger() {
  const groups = [
    document.querySelectorAll("#ins-concepts > li"),
    document.querySelectorAll("#ins-drills > .check-item"),
    document.querySelectorAll("#ins-gates > .check-item"),
    document.querySelectorAll("#ins-resources > .resource-item"),
  ];
  groups.forEach((nodeList) => {
    nodeList.forEach((el, idx) => {
      el.classList.add("stagger-item");
      el.style.setProperty("--stagger-i", String(Math.min(idx, 6)));
    });
  });
}

function triggerHaptic(pattern = 8) {
  try {
    if (typeof navigator !== "undefined" && typeof navigator.vibrate === "function") {
      navigator.vibrate(pattern);
    }
  } catch (_) {}
}

function centerActiveDagNode() {
  if (!state.selectedNodeId || !els.dagContainer || els.dagContainer.classList.contains("hidden")) return;
  const activeEl = els.dagContainer.querySelector(`.dag-node-rect[data-node-id="${CSS.escape(state.selectedNodeId)}"]`);
  if (activeEl && typeof activeEl.scrollIntoView === "function") {
    requestAnimationFrame(() => {
      activeEl.scrollIntoView({ behavior: "smooth", inline: "center", block: "nearest" });
    });
  }
}

const DECK_STEPS = ["understand", "practice", "notes", "verify"];

function openDeck() {
  state.deckOpen = true;
  document.body.classList.add("is-deck-open");
  const inspector = document.getElementById("section-inspector");
  const backdrop = document.getElementById("deck-backdrop");
  if (inspector) {
    inspector.classList.add("is-deck-open");
    inspector.scrollTop = 0;
  }
  if (backdrop) backdrop.classList.remove("hidden");
}

function closeDeck() {
  state.deckOpen = false;
  document.body.classList.remove("is-deck-open");
  const inspector = document.getElementById("section-inspector");
  const backdrop = document.getElementById("deck-backdrop");
  if (inspector) inspector.classList.remove("is-deck-open");
  if (backdrop) backdrop.classList.add("hidden");
}

function applyLessonStepUI(direction = null) {
  const step = DECK_STEPS.includes(state.lessonStep) ? state.lessonStep : "understand";
  const stepIdx = DECK_STEPS.indexOf(step);

  document.querySelectorAll("[data-lesson-step]").forEach((btn) => {
    const active = btn.dataset.lessonStep === step;
    btn.classList.toggle("is-active", active);
    btn.setAttribute("aria-selected", String(active));
  });

  document.querySelectorAll("[data-deck-seg]").forEach((seg) => {
    const idx = Number(seg.dataset.deckSeg);
    seg.classList.toggle("is-active", idx === stepIdx);
    seg.classList.toggle("is-passed", idx < stepIdx);
  });

  const panes = {
    understand: document.getElementById("lesson-pane-understand"),
    practice: document.getElementById("lesson-pane-practice"),
    notes: document.getElementById("lesson-pane-notes"),
    verify: document.getElementById("lesson-pane-verify"),
  };
  Object.entries(panes).forEach(([key, pane]) => {
    if (!pane) return;
    const isCurrent = key === step;
    pane.classList.toggle("hidden", !isCurrent);
    pane.classList.remove("step-enter-forward", "step-enter-back");
    if (isCurrent && direction) {
      void pane.offsetWidth;
      pane.classList.add(direction === "back" ? "step-enter-back" : "step-enter-forward");
    }
  });
  applyInspectorStagger();
}

function setLessonStep(step) {
  if (!DECK_STEPS.includes(step)) return;
  const prevIdx = DECK_STEPS.indexOf(state.lessonStep || "understand");
  const nextIdx = DECK_STEPS.indexOf(step);
  const direction = nextIdx < prevIdx ? "back" : "forward";
  state.lessonStep = step;
  applyLessonStepUI(direction);
  const insPanel = document.getElementById("section-inspector");
  if (insPanel) insPanel.scrollTop = 0;
}

function setMobileWorkspacePane(pane) {
  state.mobileWorkspacePane = pane;
  if (pane === "lesson") {
    openDeck();
  } else {
    closeDeck();
  }
}

function renderSpecModal(curriculum) {
  const spec = curriculum.mastery_spec;
  els.specBody.innerHTML = `
    <div class="spec-block">
      <h3>What You'll Build by the End</h3>
      <p>${formatCurriculumText(spec.target_output)}</p>
    </div>
    <div class="spec-block">
      <h3>Setup &amp; Study Rhythm</h3>
      <ul class="concept-list">${(spec.real_world_constraints || []).map((c) => `<li class="concept-item"><span class="concept-body">${formatCurriculumText(c)}</span></li>`).join("")}</ul>
    </div>
    <div class="spec-block">
      <h3>Where You're Starting From</h3>
      <ul class="concept-list">${(spec.entry_baseline || []).map((b) => `<li class="concept-item"><span class="concept-body">${formatCurriculumText(b)}</span></li>`).join("")}</ul>
    </div>
    <div class="spec-block">
      <h3>What We're Skipping for Now (So You Can Focus)</h3>
      <ul class="concept-list">${(spec.non_goals || []).map((g) => `<li class="concept-item"><span class="concept-body">${formatCurriculumText(g)}</span></li>`).join("")}</ul>
    </div>`;
}

function renderWorkspace() {
  if (!state.curriculum) return;
  const statusMap = computeStatuses(state.curriculum, state.progress);
  updateCachedSummaryFromActiveCurriculum(statusMap);
  renderSpotlight(state.curriculum, statusMap);
  renderProgressDeck(state.curriculum, statusMap);
  renderTiersRoadmap(state.curriculum, statusMap);
  renderDagRoadmap(state.curriculum, statusMap);
  renderInspector(state.curriculum, statusMap);
  renderSpecModal(state.curriculum);
  bindSpotlightSurfaces(els.workspaceView);
  syncAllSegmentedSliders();
}

/* ============================================================
   VIEW 3: 3D TROPHY VAULT & RANK LADDER RENDERER
   ============================================================ */
function renderTrophyVault() {
  const stats = computeGlobalStats();
  els.vaultCountBig.textContent = `${stats.unlockedCount} / ${stats.trophies.length}`;
  els.ladderXpSummary.textContent = `${stats.totalXp.toLocaleString()} XP Total`;

  const trophyFilterBar = document.getElementById("trophy-filter-bar");
  if (trophyFilterBar) {
    requestAnimationFrame(() => syncSegmentedBar(trophyFilterBar));
  }

  els.rankLadderGrid.innerHTML = RANK_LADDER.map((rank, idx) => {
    const isCurrent = idx === stats.currentRankIdx;
    const isReached = idx <= stats.currentRankIdx;
    const label = isCurrent ? "Current Rank" : isReached ? "Achieved" : `${rank.minXp.toLocaleString()} XP`;
    return `
      <div class="rank-step ${isReached ? "is-reached" : ""} ${isCurrent ? "is-current" : ""}">
        <div class="rank-step-top">
          <span>Rank 0${idx + 1}</span>
          <span>${escapeHtml(label)}</span>
        </div>
        <span class="rank-step-name">${escapeHtml(rank.name)}</span>
      </div>`;
  }).join("");

  const filtered = stats.trophies.filter((t) => {
    if (state.trophyFilter === "unlocked") return t.unlocked;
    if (state.trophyFilter === "locked") return !t.unlocked;
    return true;
  });

  if (filtered.length === 0) {
    els.trophyVaultGrid.innerHTML = `<div class="inspector-empty" style="grid-column:1/-1"><p>Nothing here yet! Try switching back to "All" or finish a quick practice to earn your next trophy poster.</p></div>`;
    return;
  }

  els.trophyVaultGrid.innerHTML = filtered
    .map((t, idx) => {
      const actionHtml = t.unlocked
        ? `<button type="button" class="trophy-action-btn" data-download-trophy="${escapeHtml(t.id)}">DOWNLOAD POSTER</button>`
        : `<div class="trophy-locked-btn">${escapeHtml(t.progressText)}</div>`;

      return `
        <div class="trophy-poster-stage" style="--i:${idx}">
          <article class="trophy-poster ${t.unlocked ? "is-unlocked" : ""}">
            <div class="trophy-poster-head">ACHIEVEMENT</div>
            <div class="trophy-poster-canvas">
              <div class="trophy-emblem-stage">${TROPHY_EMBLEM_SVG[t.id] || TROPHY_EMBLEM_SVG.first_spark}</div>
              <div class="trophy-poster-copy">
                <span class="trophy-kicker">YOU ARE</span>
                <h3 class="trophy-title">${escapeHtml(t.title)}</h3>
                <p class="trophy-desc">${escapeHtml(t.desc)}</p>
              </div>
              ${actionHtml}
            </div>
          </article>
        </div>`;
    })
    .join("");

  els.trophyVaultGrid.querySelectorAll("[data-download-trophy]").forEach((btn) => {
    btn.addEventListener("click", () => downloadTrophyPng(btn.dataset.downloadTrophy));
  });

  bindTrophy3DTilt(els.trophyVaultGrid);
  syncAllSegmentedSliders();
}

/* ============================================================
   STATE MUTATIONS & PERSISTENCE
   ============================================================ */
async function persistProgress() {
  if (!state.curriculum) return;
  const payload = {
    slug: state.curriculum.slug,
    completed_drills: state.progress.completed_drills,
    completed_gates: state.progress.completed_gates,
    active_node_id: state.progress.active_node_id,
  };
  saveLocalProgress(payload);

  if (!state.serverOnline) {
    if (window.HubFirebase && window.HubFirebase.getUser()) {
      window.HubFirebase.saveProgress(payload.slug, payload)
        .then(() => setSyncStatus(true, "Cloud synced"))
        .catch(() => setSyncStatus(false, "Saved in browser"));
      return;
    }
    setSyncStatus(false, "Saved in browser");
    return;
  }
  try {
    const res = await fetch("/api/progress", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const saved = await res.json();
    state.progress = saved;
    setSyncStatus(true, "Synced");
  } catch (_) {
    setSyncStatus(false, "Offline · browser cache");
  }
}

function toggleProgressItem(nodeId, field, id, checked, anchorEl) {
  if (state.auth && state.auth.auth_enabled && !state.auth.user) {
    if (anchorEl && anchorEl.type === "checkbox") anchorEl.checked = !checked;
    renderWorkspace();
    const loginDialog = document.getElementById("login-prompt-dialog");
    if (loginDialog && typeof loginDialog.showModal === "function") {
      SoundEngine.play("modalOpen");
      if (!loginDialog.open) loginDialog.showModal();
    } else {
      showBanner("You're in Preview Mode—sign in with Google anytime to save your progress.");
    }
    return;
  }
  const prevStatusMap = computeStatuses(state.curriculum, state.progress);
  const prevModuleMastered = prevStatusMap.get(nodeId)?.status === "mastered";
  const prevRankName = computeGlobalStats().currentRank.name;

  const list = new Set(state.progress[field] || []);
  if (checked) list.add(id);
  else list.delete(id);
  state.progress[field] = Array.from(list);
  state.progress.active_node_id = nodeId;

  if (checked) recordStudyActivity();

  if (checked && anchorEl) {
    spawnClickXpBurst(
      anchorEl,
      field === "completed_gates" ? "+100 XP" : "+25 XP",
      field !== "completed_gates"
    );
  }

  const prevSum = state.summaries[state.curriculum.slug];
  const prevLevelEnergized = prevSum && prevSum.total_gates > 0 && prevSum.done_gates >= prevSum.total_gates;

  const previewNextMap = computeStatuses(state.curriculum, state.progress);
  const willMasterNow = !prevModuleMastered && previewNextMap.get(nodeId)?.status === "mastered";
  state.justMasteredNodeId = willMasterNow ? nodeId : null;
  state.justUnlockedNodeIds = new Set(
    willMasterNow
      ? (state.curriculum.nodes || [])
          .filter((n) => prevStatusMap.get(n.id)?.status === "locked" && previewNextMap.get(n.id)?.status !== "locked")
          .map((n) => n.id)
      : []
  );

  renderWorkspace();
  state.justMasteredNodeId = null;
  state.justUnlockedNodeIds = new Set();

  const nextStatusMap = computeStatuses(state.curriculum, state.progress);
  const nextModuleMastered = nextStatusMap.get(nodeId)?.status === "mastered";
  const nextSum = state.summaries[state.curriculum.slug];
  const nextLevelEnergized = nextSum && nextSum.total_gates > 0 && nextSum.done_gates >= nextSum.total_gates;
  const nextStats = computeGlobalStats();

  if (checked) {
    if (!prevLevelEnergized && nextLevelEnergized) {
      triggerHaptic([14, 30, 22]);
      SoundEngine.play("powerUp");
      triggerConfettiBurst();
      showXpToast("+500 XP", `${getLevelBadge(state.curriculum.slug)} Complete! Awesome work!`);
      openVictoryRecapModal(nodeId, prevStatusMap, nextStatusMap);
    } else if (!prevModuleMastered && nextModuleMastered) {
      triggerHaptic([12, 32, 18]);
      SoundEngine.play("celebrate");
      triggerConfettiBurst();
      showXpToast("+150 XP", `Lesson ${nodeId} Complete!`);
      openVictoryRecapModal(nodeId, prevStatusMap, nextStatusMap);
    } else if (field === "completed_gates") {
      triggerHaptic(10);
      SoundEngine.play("gate");
      showXpToast("+100 XP", `Milestone ${id} reached!`);
    } else {
      triggerHaptic(8);
      SoundEngine.play("drill");
      showXpToast("+25 XP", "Hands-on practice done!");
    }

    if (nextStats.currentRank.name !== prevRankName) {
      SoundEngine.play("powerUp");
      triggerConfettiBurst();
      showXpToast("Rank Up!", `You're now a ${nextStats.currentRank.name}`);
    }
    syncTrophyUnlocks(nextStats, true);
  } else {
    SoundEngine.play("uncheck");
    if (nextStats.doneGates === 0 && nextStats.doneDrills === 0) {
      const today = getTodayDateKey();
      if (state.streakDays.includes(today)) {
        state.streakDays = state.streakDays.filter((d) => d !== today);
        saveLocalJson(STREAK_DAYS_KEY, state.streakDays);
      }
    }
  }

  persistProgress();
}

function selectNode(nodeId) {
  const isNewNode = state.selectedNodeId !== nodeId;
  state.selectedNodeId = nodeId;
  if (isNewNode) {
    state.lessonStep = "understand";
    state.resourcesExpanded = false;
  }
  renderWorkspace();
  openDeck();
}

function startModuleSession(nodeId) {
  const isNewNode = state.selectedNodeId !== nodeId;
  state.selectedNodeId = nodeId;
  if (isNewNode) {
    state.lessonStep = "understand";
    state.resourcesExpanded = false;
  }
  state.progress.active_node_id = nodeId;
  renderWorkspace();
  persistProgress();
  openDeck();
}

async function loadCurriculum(slug, focusNodeId = null) {
  hideBanner();
  els.loading.classList.remove("hidden");
  els.overviewView.classList.add("hidden");
  els.workspaceView.classList.add("hidden");
  els.trophiesView.classList.add("hidden");
  els.empty.classList.add("hidden");
  state.overriddenNodes.clear();
  state.prevMetrics.wsPct = 0;
  state.prevMetrics.wsXp = 0;

  try {
    const curriculum = await fetchJson(`/api/curriculum?slug=${encodeURIComponent(slug)}`).catch(() =>
      fetchJson(`/curricula/${encodeURIComponent(slug)}/curriculum.json`)
    );
    let progress = loadLocalProgress(slug);
    if (!state.serverOnline && window.HubFirebase && window.HubFirebase.getUser()) {
      try {
        const cloudProg = await window.HubFirebase.loadProgress(slug);
        if (cloudProg) {
          progress = cloudProg;
          saveLocalProgress(progress);
        }
        setSyncStatus(true, "Cloud synced");
      } catch (_) {
        setSyncStatus(false, "Browser cache");
      }
    } else {
      try {
        const serverProg = await fetchJson(`/api/progress?slug=${encodeURIComponent(slug)}`);
        progress = serverProg;
        saveLocalProgress(progress);
        setSyncStatus(true, "Synced");
      } catch (_) {
        setSyncStatus(false, "Browser cache");
      }
    }

    state.curriculum = curriculum;
    state.progress = progress;
    localStorage.setItem(LAST_SLUG_KEY, slug);

    const statusMap = computeStatuses(curriculum, progress);
    const defaultNode =
      (focusNodeId && statusMap.has(focusNodeId) ? focusNodeId : null) ||
      (progress.active_node_id && statusMap.has(progress.active_node_id) ? progress.active_node_id : null) ||
      (chooseSpotlightNode(curriculum, statusMap) || curriculum.nodes[0] || {}).id ||
      null;
    state.selectedNodeId = defaultNode;
    state.lessonStep = "understand";

    state.activeView = "workspace";
    document.body.classList.add("is-in-workspace");
    els.loading.classList.add("hidden");
    els.workspaceView.classList.remove("hidden");
    setMobileWorkspacePane("roadmap");
    const activeBadge = getLevelBadge(slug);
    const activeStarted = (progress.completed_drills?.length || 0) > 0 || (progress.completed_gates?.length || 0) > 0;
    if (els.headerContinueLabel) {
      els.headerContinueLabel.textContent = activeStarted ? `Resume ${activeBadge}` : `Start ${activeBadge}`;
    }
    if (els.btnHeaderContinue) {
      els.btnHeaderContinue.onclick = () => {
        SoundEngine.play("tick");
        switchView("workspace");
      };
    }
    updateNavIndicators();
    renderWorkspace();
    triggerViewEnterAnimation(els.workspaceView);
    window.scrollTo({ top: 0, behavior: "smooth" });
  } catch (err) {
    els.loading.classList.add("hidden");
    showBanner(`Could not load level "${slug}": ${err.message}`);
  }
}

async function boot() {
  hydrateGamificationStorage();
  hideBanner();
  els.loading.classList.remove("hidden");
  els.overviewView.classList.add("hidden");
  els.workspaceView.classList.add("hidden");
  els.trophiesView.classList.add("hidden");
  els.empty.classList.add("hidden");

  try {
    let staticMode = false;
    const manifestData = await fetchJson("/api/manifest").catch(async () => {
      staticMode = true;
      return fetchJson("/curricula/manifest.json");
    });
    const [summaryData, authData] = staticMode
      ? [{ summaries: {} }, { auth_enabled: true, providers: ["firebase-google"], user: null }]
      : await Promise.all([
          fetchJson("/api/progress-summary").catch(() => ({ summaries: {} })),
          fetchJson("/auth/status").catch(() => ({ auth_enabled: false, providers: [], user: null })),
        ]);

    state.auth = authData;
    const bindFirebaseAuth = () => {
      if (!staticMode || !window.HubFirebase) return;
      window.HubFirebase.onAuthChange((fbUser) => {
        state.auth = {
          auth_enabled: true,
          providers: ["firebase-google"],
          user: fbUser ? { username: fbUser.displayName || fbUser.email || "User" } : null,
        };
        if (fbUser) hideBanner();
        renderAuthBar();
      });
    };
    renderAuthBar();
    if (staticMode) {
      if (window.HubFirebase) bindFirebaseAuth();
      else window.addEventListener("hub-firebase-ready", bindFirebaseAuth, { once: true });
    }

    const list = manifestData.curricula || [];
    state.manifest = list;
    state.summaries = summaryData.summaries || {};
    setSyncStatus(!staticMode, staticMode ? "Browser mode" : "Synced");

    if (list.length === 0) {
      els.loading.classList.add("hidden");
      els.empty.classList.remove("hidden");
      return;
    }

    const initialStats = computeGlobalStats();
    syncTrophyUnlocks(initialStats, false);

    // Layer 2 Default Landing: Land directly on Active Level Metro Track (< 3s Time-to-Start)
    const rec = pickRecommendedLevel();
    if (rec) {
      await loadCurriculum(rec.slug);
    } else {
      state.activeView = "overview";
      document.body.classList.remove("is-in-workspace");
      els.loading.classList.add("hidden");
      els.overviewView.classList.remove("hidden");
      updateNavIndicators();
      renderOverview();
      triggerViewEnterAnimation(els.overviewView);
      syncAllSegmentedSliders();
    }
    if (staticMode) {
      hydrateStaticSummariesInBackground(list);
    }
  } catch (err) {
    els.loading.classList.add("hidden");
    els.empty.classList.remove("hidden");
    setSyncStatus(false, "Offline");
    showBanner(`Couldn't connect to the local server right now (${err.message}). Try clicking Retry, or open a local curriculum file below.`);
  }
}

/* ============================================================
   BACKUP & DIALOG HELPERS
   ============================================================ */
function disarmResetButton() {
  state.resetArmed = false;
  if (state.resetTimer) {
    clearTimeout(state.resetTimer);
    state.resetTimer = null;
  }
  els.btnReset.textContent = "Start This Level Fresh";
  els.btnReset.classList.remove("is-armed");
}

function openBackupDialog() {
  const backupNote = document.getElementById("backup-dialog-note");
  if (backupNote) {
    if (state.serverOnline && window.HubFirebase && window.HubFirebase.getUser()) {
      backupNote.innerHTML =
        "Your progress syncs automatically to your cloud account and stays backed up in your browser. Download a copy anytime.";
    } else if (state.serverOnline) {
      backupNote.innerHTML =
        "Your progress saves automatically to this computer and your browser. Download a backup file anytime to keep it safe.";
    } else {
      backupNote.innerHTML =
        "Your progress is saved right here in your browser. Sign in with Google to sync across devices, or download a backup file anytime.";
    }
  }
  els.backupFeedback.textContent = state.curriculum
    ? `Active level: ${getLevelBadge(state.curriculum.slug)}`
    : "Open any level first to download, restore, or start fresh.";
  disarmResetButton();
  SoundEngine.play("modalOpen");
  els.backupDialog.showModal();
}

/* ============================================================
   EVENT WIRING
   ============================================================ */
els.brandHome.addEventListener("click", (e) => {
  e.preventDefault();
  SoundEngine.play("tick");
  switchView("workspace");
});

els.navLinks.forEach((btn) => {
  btn.addEventListener("click", () => {
    SoundEngine.play("tick");
    switchView(btn.dataset.nav);
  });
});

els.mobileNavBtns.forEach((btn) => {
  btn.addEventListener("click", () => {
    SoundEngine.play("tick");
    switchView(btn.dataset.nav);
  });
});

els.soundToggleBtns.forEach((btn) => {
  btn.addEventListener("click", () => {
    state.soundEnabled = !state.soundEnabled;
    saveLocalJson(SOUND_PREF_KEY, state.soundEnabled);
    syncAudioStudioUI();
    if (state.soundEnabled) SoundEngine.play("drill");
  });
});

els.musicToggleBtns.forEach((btn) => {
  btn.addEventListener("click", () => {
    SoundEngine.play("select");
    MusicEngine.toggle();
  });
});

els.musicMoodSelects.forEach((sel) => {
  sel.addEventListener("change", () => {
    SoundEngine.play("select");
    MusicEngine.setMood(sel.value);
  });
});

els.musicVolumeSliders.forEach((slider) => {
  slider.addEventListener("input", () => {
    MusicEngine.setVolume(Number(slider.value) / 100);
  });
});

if (els.archTrackFilterBar) {
  els.archTrackFilterBar.querySelectorAll("[data-arch-filter]").forEach((btn) => {
    btn.addEventListener("click", () => {
      SoundEngine.play("select");
      applyArchTrackFilter(btn.dataset.archFilter || "all");
    });
  });
}

if (els.btnArchOpenLevel) {
  els.btnArchOpenLevel.addEventListener("click", () => {
    const slug = els.btnArchOpenLevel.dataset.targetSlug;
    if (slug) {
      SoundEngine.play("select");
      loadCurriculum(slug);
    }
  });
}

els.btnBackOverview.addEventListener("click", () => {
  SoundEngine.play("tick");
  openCommandPalette();
});

els.btnOpenAllTrophies.addEventListener("click", () => {
  SoundEngine.play("tick");
  switchView("trophies");
});

els.btnRetry.addEventListener("click", boot);

els.trackFilterBar.querySelectorAll("[data-hub-filter]").forEach((btn) => {
  btn.addEventListener("click", () => {
    SoundEngine.play("tick");
    applyHubFilter(btn.dataset.hubFilter || "all");
  });
});

document.querySelectorAll("[data-trophy-filter]").forEach((btn) => {
  btn.addEventListener("click", () => {
    SoundEngine.play("tick");
    document.querySelectorAll("[data-trophy-filter]").forEach((b) => {
      const isCurrent = b === btn;
      b.classList.toggle("is-active", isCurrent);
      b.setAttribute("aria-pressed", String(isCurrent));
    });
    state.trophyFilter = btn.dataset.trophyFilter || "all";
    syncSegmentedBar(document.getElementById("trophy-filter-bar"));
    renderTrophyVault();
  });
});

els.search.addEventListener("input", () => {
  state.searchQuery = els.search.value;
  renderWorkspace();
});

els.chkOverrideLock.addEventListener("change", () => {
  if (!state.selectedNodeId) return;
  SoundEngine.play("tick");
  if (els.chkOverrideLock.checked) state.overriddenNodes.add(state.selectedNodeId);
  else state.overriddenNodes.delete(state.selectedNodeId);
  renderWorkspace();
});

document.querySelectorAll(".filter-pill").forEach((btn) => {
  btn.addEventListener("click", () => {
    SoundEngine.play("tick");
    document.querySelectorAll(".filter-pill").forEach((b) => {
      const isCurrent = b === btn;
      b.classList.toggle("is-active", isCurrent);
      b.setAttribute("aria-pressed", String(isCurrent));
    });
    state.energyFilter = btn.dataset.load || "all";
    syncSegmentedBar(document.getElementById("energy-filter-bar"));
    renderWorkspace();
  });
});

els.viewTiers.addEventListener("click", () => {
  SoundEngine.play("tick");
  state.viewMode = "tiers";
  els.viewTiers.classList.add("is-active");
  els.viewTiers.setAttribute("aria-pressed", "true");
  els.viewDag.classList.remove("is-active");
  els.viewDag.setAttribute("aria-pressed", "false");
  els.tiersContainer.classList.remove("hidden");
  els.dagContainer.classList.add("hidden");
  syncAllSegmentedSliders();
});

els.viewDag.addEventListener("click", () => {
  SoundEngine.play("tick");
  state.viewMode = "dag";
  els.viewDag.classList.add("is-active");
  els.viewDag.setAttribute("aria-pressed", "true");
  els.viewTiers.classList.remove("is-active");
  els.viewTiers.setAttribute("aria-pressed", "false");
  els.dagContainer.classList.remove("hidden");
  els.tiersContainer.classList.add("hidden");
  syncAllSegmentedSliders();
  centerActiveDagNode();
});

const btnImportProgress = document.getElementById("btn-import-progress");
if (btnImportProgress) {
  btnImportProgress.addEventListener("click", () => {
    SoundEngine.play("tick");
    document.getElementById("import-progress-input")?.click();
  });
}

els.btnOpenSpec.addEventListener("click", () => {
  SoundEngine.play("modalOpen");
  if (state.curriculum) els.specDialog.showModal();
});

document.querySelectorAll("[data-close-dialog]").forEach((btn) => {
  btn.addEventListener("click", () => {
    SoundEngine.play("modalClose");
    disarmResetButton();
    document.getElementById(btn.dataset.closeDialog)?.close();
  });
});

[els.specDialog, els.backupDialog, els.trophyUnlockDialog, document.getElementById("login-prompt-dialog")].filter(Boolean).forEach((dlg) => {
  dlg.addEventListener("click", (e) => {
    const rect = dlg.getBoundingClientRect();
    const inside =
      e.clientX >= rect.left &&
      e.clientX <= rect.right &&
      e.clientY >= rect.top &&
      e.clientY <= rect.bottom;
    if (!inside) {
      SoundEngine.play("modalClose");
      disarmResetButton();
      dlg.close();
    }
  });
});

const btnDialogGoogleSignIn = document.getElementById("btn-dialog-google-signin");
if (btnDialogGoogleSignIn) {
  btnDialogGoogleSignIn.addEventListener("click", () => {
    SoundEngine.play("tick");
    document.getElementById("login-prompt-dialog")?.close();
    if ((state.auth?.providers || []).includes("firebase-google") && window.HubFirebase) {
      window.HubFirebase.signInGoogle().catch((err) => {
        showBanner("Couldn't sign in with Google—check if pop-ups are allowed and try once more. (" + (err?.message || "pop-up blocked") + ")");
      });
    } else if ((state.auth?.providers || []).length) {
      window.location.href = `/auth/login?provider=${encodeURIComponent(state.auth.providers[0])}`;
    }
  });
}

document.getElementById("btn-export-progress").addEventListener("click", () => {
  if (!state.curriculum) {
    els.backupFeedback.textContent = "Open a level first so we know which progress to back up.";
    return;
  }
  const blob = new Blob([JSON.stringify(state.progress, null, 2)], { type: "application/json" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = `${state.curriculum.slug}-progress.json`;
  a.click();
  URL.revokeObjectURL(a.href);
  SoundEngine.play("drill");
  els.backupFeedback.textContent = `Backup downloaded (${state.curriculum.slug}-progress.json).`;
});

document.getElementById("import-progress-input").addEventListener("change", async (e) => {
  const file = e.target.files[0];
  if (!file || !state.curriculum) {
    els.backupFeedback.textContent = "Open the level you want to restore before choosing a backup file.";
    e.target.value = "";
    return;
  }
  try {
    const parsed = JSON.parse(await file.text());
    state.progress = {
      slug: state.curriculum.slug,
      completed_drills: parsed.completed_drills || [],
      completed_gates: parsed.completed_gates || [],
      active_node_id: parsed.active_node_id || state.selectedNodeId,
    };
    renderWorkspace();
    syncTrophyUnlocks(computeGlobalStats(), true);
    await persistProgress();
    SoundEngine.play("gate");
    els.backupFeedback.textContent = "All set! Your progress has been restored and saved.";
  } catch (err) {
    els.backupFeedback.textContent = `We couldn't read that file—make sure it's a valid progress backup (.json) and try again.`;
  } finally {
    e.target.value = "";
  }
});

els.btnReset.addEventListener("click", async () => {
  if (!state.curriculum) {
    els.backupFeedback.textContent = "Open a level first to start it fresh.";
    return;
  }
  if (!state.resetArmed) {
    SoundEngine.play("uncheck");
    state.resetArmed = true;
    els.btnReset.textContent = "Click once more to start fresh";
    els.btnReset.classList.add("is-armed");
    els.backupFeedback.textContent = "Ready to start fresh? Click once more within 4 seconds to clear your progress for this level.";
    state.resetTimer = setTimeout(disarmResetButton, 4000);
    return;
  }
  disarmResetButton();
  const firstId = state.curriculum.nodes[0]?.id || null;
  state.progress = {
    slug: state.curriculum.slug,
    completed_drills: [],
    completed_gates: [],
    active_node_id: firstId,
  };
  state.selectedNodeId = firstId;
  state.overriddenNodes.clear();
  renderWorkspace();
  await persistProgress();
  SoundEngine.play("uncheck");
  els.backupFeedback.textContent = "Clean slate! This level is ready for a fresh start.";
});

document.getElementById("local-json-input").addEventListener("change", async (e) => {
  const file = e.target.files[0];
  if (!file) return;
  try {
    const data = JSON.parse(await file.text());
    state.curriculum = data;
    state.progress = loadLocalProgress(data.slug || "local");
    state.selectedNodeId = data.nodes?.[0]?.id || null;
    state.activeView = "workspace";
    els.empty.classList.add("hidden");
    els.workspaceView.classList.remove("hidden");
    hideBanner();
    setSyncStatus(false, "Local file mode");
    updateNavIndicators();
    renderWorkspace();
    triggerViewEnterAnimation(els.workspaceView);
  } catch (err) {
    showBanner(`We couldn't open that file—make sure it's a valid curriculum.json file and try again.`);
  } finally {
    e.target.value = "";
  }
});

window.addEventListener("resize", () => {
  syncAllSegmentedSliders();
  GlossaryTooltip.hide(true);
});

function renderAuthBar() {
  const bar = document.getElementById("auth-bar");
  if (!bar) return;
  if (!state.auth || !state.auth.auth_enabled) {
    bar.classList.add("hidden");
    bar.innerHTML = "";
    return;
  }
  bar.classList.remove("hidden");
  if (state.auth.user) {
    bar.innerHTML = `
      <span class="auth-user-pill">@${escapeHtml(state.auth.user.username)}</span>
      <button type="button" id="btn-auth-logout" class="auth-action-btn">Sign out</button>
    `;
    const btn = document.getElementById("btn-auth-logout");
    if (btn) {
      btn.addEventListener("click", async () => {
        if (!state.serverOnline && window.HubFirebase) {
          await window.HubFirebase.signOutUser().catch(() => {});
          return;
        }
        await fetch("/auth/logout", { method: "POST" }).catch(() => {});
        window.location.reload();
      });
    }
  } else {
    const isFb = (state.auth.providers || []).includes("firebase-google");
    if (isFb) {
      bar.innerHTML = `<button type="button" id="btn-fb-signin" class="auth-action-btn">Sign in with Google</button>`;
      const btn = document.getElementById("btn-fb-signin");
      if (btn) {
        btn.addEventListener("click", () => {
          if (window.HubFirebase) {
            window.HubFirebase.signInGoogle().catch((err) => {
              showBanner(`Couldn't sign in with Google—make sure Google Sign-In is enabled and pop-ups are allowed. (${err?.message || "sign-in paused"})`);
            });
          }
        });
      }
      return;
    }
    const links = (state.auth.providers || [])
      .map((p) => `<a class="auth-action-btn" href="/auth/login?provider=${encodeURIComponent(p)}">Sign in (${escapeHtml(p === "github" ? "GitHub" : "Google")})</a>`)
      .join("");
    bar.innerHTML = links;
  }
}

function initWelcomeSplash() {
  const splash = document.getElementById("welcome-splash");
  if (!splash) return;
  const WELCOME_KEY = "skillbyte_welcomed_v1";
  if (sessionStorage.getItem(WELCOME_KEY) === "1") return;

  splash.classList.remove("hidden");
  const btnMusic = document.getElementById("btn-splash-enter-music");

  const dismiss = (startMusic) => {
    sessionStorage.setItem(WELCOME_KEY, "1");
    if (startMusic) {
      MusicEngine.start();
      SoundEngine.play("powerUp");
    } else {
      SoundEngine.play("tick");
    }
    splash.classList.add("is-exiting");
    setTimeout(() => {
      splash.classList.add("hidden");
      splash.classList.remove("is-exiting");
      maybeOpenOnboardingDialog();
    }, 280);
  };

  if (btnMusic) {
    btnMusic.addEventListener("click", () => dismiss(true));
    requestAnimationFrame(() => btnMusic.focus());
  }
  document.addEventListener("keydown", function onSplashEsc(e) {
    if (e.key === "Escape" && !splash.classList.contains("hidden")) {
      document.removeEventListener("keydown", onSplashEsc);
      dismiss(true);
    }
  });
}

async function hydrateStaticSummariesInBackground(list) {
  if (!Array.isArray(list) || list.length === 0) return;
  const results = await Promise.allSettled(
    list.map(async (item) => {
      const cur = await fetchJson(`/curricula/${encodeURIComponent(item.slug)}/curriculum.json`);
      const prog = loadLocalProgress(item.slug);
      const statusMap = computeStatuses(cur, prog);
      const nodes = cur.nodes || [];
      let totalGates = 0;
      let doneGates = 0;
      let totalDrills = 0;
      let doneDrills = 0;
      let masteredModules = 0;
      let capstoneMastered = false;
      for (const n of nodes) {
        const st = statusMap.get(n.id);
        totalGates += st.totalGates;
        doneGates += st.doneGates;
        totalDrills += st.totalDrills;
        doneDrills += st.doneDrills;
        if (st.status === "mastered") {
          masteredModules += 1;
          if (n.is_capstone) capstoneMastered = true;
        }
      }
      const nextNode = chooseSpotlightNode(cur, statusMap);
      return {
        slug: item.slug,
        summary: {
          total_modules: nodes.length,
          mastered_modules: masteredModules,
          total_gates: totalGates,
          done_gates: doneGates,
          total_drills: totalDrills,
          done_drills: doneDrills,
          capstone_mastered: capstoneMastered,
          next_node_id: nextNode?.id || "M01",
          next_node_title: nextNode?.title || "",
          level_overview: cur.mastery_spec?.target_mastery_output || "",
        },
      };
    })
  );
  let updated = false;
  for (const r of results) {
    if (r.status === "fulfilled" && r.value && !state.summaries[r.value.slug]) {
      state.summaries[r.value.slug] = r.value.summary;
      updated = true;
    }
  }
  if (updated && state.activeView === "overview") {
    renderOverview();
  }
}

function initUxOverhaulControls() {
  // 1. Unified Compact Audio Popover
  const audioTrigger = document.getElementById("btn-audio-popover");
  const audioPopover = document.getElementById("audio-studio-popover");
  if (audioTrigger && audioPopover) {
    const closeAudioPopover = () => {
      audioPopover.classList.add("hidden");
      audioTrigger.setAttribute("aria-expanded", "false");
    };
    audioTrigger.addEventListener("click", (e) => {
      e.stopPropagation();
      const willOpen = audioPopover.classList.contains("hidden");
      audioPopover.classList.toggle("hidden", !willOpen);
      audioTrigger.setAttribute("aria-expanded", String(willOpen));
    });
    audioPopover.addEventListener("click", (e) => e.stopPropagation());
    document.addEventListener("click", () => {
      if (!audioPopover.classList.contains("hidden")) closeAudioPopover();
    });
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && !audioPopover.classList.contains("hidden")) closeAudioPopover();
    });
  }

  // 2. Mobile Workspace Progress & Filter Deck Toggle
  const btnToggleFilters = document.getElementById("btn-toggle-ws-filters");
  const wsDeck = document.getElementById("ws-progress-deck");
  if (btnToggleFilters && wsDeck) {
    btnToggleFilters.addEventListener("click", () => {
      const expanded = wsDeck.classList.toggle("is-expanded");
      btnToggleFilters.setAttribute("aria-expanded", String(expanded));
      if (expanded) syncAllSegmentedSliders();
    });
  }

  // 3. Mobile 2-Pane Navigation (Back to All Lessons / Next Lesson)
  const btnBackRoadmap = document.getElementById("btn-back-to-roadmap");
  if (btnBackRoadmap) {
    btnBackRoadmap.addEventListener("click", () => {
      SoundEngine.play("tick");
      setMobileWorkspacePane("roadmap");
    });
  }

  const goToNextLesson = () => {
    if (!state.curriculum) return;
    const nodes = state.curriculum.nodes || [];
    const curIdx = nodes.findIndex((n) => n.id === state.selectedNodeId);
    if (curIdx >= 0 && curIdx + 1 < nodes.length) {
      SoundEngine.play("select");
      selectNode(nodes[curIdx + 1].id);
    } else if (window.innerWidth <= 900) {
      SoundEngine.play("tick");
      setMobileWorkspacePane("roadmap");
    }
  };

  const btnNextTop = document.getElementById("btn-next-lesson-top");
  if (btnNextTop) btnNextTop.addEventListener("click", goToNextLesson);

  // 4. 3-Step Guided Lesson Stepper
  document.querySelectorAll("[data-lesson-step]").forEach((btn) => {
    btn.addEventListener("click", () => {
      SoundEngine.play("tick");
      setLessonStep(btn.dataset.lessonStep || "understand");
    });
  });

  document.getElementById("btn-step-to-practice")?.addEventListener("click", () => {
    SoundEngine.play("tick");
    setLessonStep("practice");
  });
  document.getElementById("btn-step-back-understand")?.addEventListener("click", () => {
    SoundEngine.play("tick");
    setLessonStep("understand");
  });
  document.getElementById("btn-step-to-verify")?.addEventListener("click", () => {
    SoundEngine.play("tick");
    setLessonStep("verify");
  });
  document.getElementById("btn-step-back-practice")?.addEventListener("click", () => {
    SoundEngine.play("tick");
    setLessonStep("practice");
  });
  document.getElementById("btn-step-next-lesson")?.addEventListener("click", goToNextLesson);
}

function renderWeeklyGoalUI() {
  const target = state.weeklyGoalTarget || 3;
  const activeDays = computeWeeklyDays(state.streakDays);
  const hit = activeDays >= target;

  const textEl = document.getElementById("weekly-goal-text");
  const dotsEl = document.getElementById("weekly-goal-dots");
  if (textEl) {
    textEl.textContent = hit
      ? `${activeDays} / ${target} days · Goal Hit ✓`
      : `${activeDays} / ${target} days this week`;
    textEl.classList.toggle("is-hit", hit);
  }
  if (dotsEl) {
    dotsEl.innerHTML = Array.from({ length: target }, (_, i) => {
      const filled = i < activeDays ? "is-filled" : "";
      return `<span class="wg-dot ${filled}"></span>`;
    }).join("");
  }
  document.querySelectorAll("[data-weekly-target]").forEach((btn) => {
    const active = Number(btn.dataset.weeklyTarget) === target;
    btn.classList.toggle("is-active", active);
    btn.setAttribute("aria-pressed", String(active));
  });
}

function syncNoteLinkButton(rawUrl) {
  const openBtn = document.getElementById("btn-open-note-link");
  if (!openBtn) return;
  const trimmed = String(rawUrl || "").trim();
  const isValid = /^https?:\/\/[^\s]+$/i.test(trimmed);
  openBtn.classList.toggle("hidden", !isValid);
  if (isValid) openBtn.href = trimmed;
}

function maybeOpenOnboardingDialog() {
  if (state.onboarding?.completed) return;
  const stats = computeGlobalStats();
  if (stats.doneDrills > 0 || stats.doneGates > 0) {
    state.onboarding = { completed: true, bonusXp: 0, checkedSkills: [] };
    saveLocalJson(ONBOARDING_KEY, state.onboarding);
    return;
  }
  const dlg = document.getElementById("onboarding-dialog");
  if (dlg && typeof dlg.showModal === "function" && !dlg.open) {
    SoundEngine.play("modalOpen");
    dlg.showModal();
  }
}

let victoryNextNodeId = null;

function openVictoryRecapModal(nodeId, prevStatusMap, nextStatusMap) {
  const dlg = document.getElementById("victory-recap-dialog");
  if (!dlg || !state.curriculum || typeof dlg.showModal !== "function") return;
  const nodes = state.curriculum.nodes || [];
  const node = nodes.find((n) => n.id === nodeId);
  if (!node) return;

  const titleEl = document.getElementById("victory-recap-title");
  const takeawayEl = document.getElementById("victory-takeaway");
  const unlockedBox = document.getElementById("victory-unlocked-box");
  const unlockedList = document.getElementById("victory-unlocked-list");
  const progLabel = document.getElementById("victory-level-progress-label");
  const progPct = document.getElementById("victory-level-progress-pct");
  const progFill = document.getElementById("victory-level-progress-fill");
  const nudgeEl = document.getElementById("victory-zeigarnik-nudge");
  const btnContLabel = document.getElementById("btn-victory-continue-label");

  if (titleEl) titleEl.textContent = `${node.id} · ${node.title}`;
  if (takeawayEl) takeawayEl.innerHTML = formatCurriculumText(node.theory?.key_takeaway || node.summary || "");

  const newlyUnlocked = nodes.filter((n) => {
    const wasLocked = prevStatusMap?.get(n.id)?.status === "locked";
    const nowReady = nextStatusMap?.get(n.id)?.status !== "locked";
    return wasLocked && nowReady;
  });

  const curIdx = nodes.findIndex((n) => n.id === nodeId);
  const fallbackNext = curIdx >= 0 && curIdx + 1 < nodes.length ? nodes[curIdx + 1] : null;
  const nextTarget = newlyUnlocked[0] || fallbackNext;
  victoryNextNodeId = nextTarget ? nextTarget.id : null;

  if (unlockedBox && unlockedList) {
    if (newlyUnlocked.length > 0) {
      unlockedBox.classList.remove("hidden");
      unlockedList.innerHTML = newlyUnlocked
        .map((n) => `<span class="victory-unlocked-chip">${escapeHtml(n.id)} · ${escapeHtml(n.title)}</span>`)
        .join("");
    } else {
      unlockedBox.classList.add("hidden");
    }
  }

  const masteredCount = nodes.filter((n) => nextStatusMap?.get(n.id)?.status === "mastered").length;
  const pct = nodes.length ? Math.round((masteredCount / nodes.length) * 100) : 0;
  const remaining = Math.max(0, nodes.length - masteredCount);

  if (progLabel) progLabel.textContent = `${getLevelBadge(state.curriculum.slug)} Progress · ${masteredCount}/${nodes.length} lessons`;
  if (progPct) progPct.textContent = `${pct}%`;
  if (progFill) progFill.style.width = `${pct}%`;
  if (nudgeEl) {
    nudgeEl.textContent =
      remaining === 0
        ? "You conquered every lesson in this level! Ready for the next tier on the roadmap."
        : remaining === 1
          ? "Only 1 lesson left to finish this entire level—you're right at the finish line!"
          : `${remaining} lessons remaining in this level. Great momentum!`;
  }
  if (btnContLabel) {
    btnContLabel.textContent = nextTarget ? `Continue to ${nextTarget.id}` : "Back to All Levels";
  }

  if (!dlg.open) dlg.showModal();
}

function initUxPsychologyFeatures() {
  // 1. Endowed Progress Onboarding Modal
  const onboardingDlg = document.getElementById("onboarding-dialog");
  const skillList = document.getElementById("onboarding-skill-list");
  const xpPreview = document.getElementById("onboarding-xp-preview");
  const claimLabel = document.getElementById("btn-onboarding-claim-label");

  const calcOnboardingBoost = () => {
    const checked = skillList ? Array.from(skillList.querySelectorAll("input:checked")).map((i) => i.value) : [];
    const bonusXp = 50 + checked.length * 25;
    if (xpPreview) xpPreview.textContent = `+${bonusXp} XP`;
    if (claimLabel) claimLabel.textContent = `Claim +${bonusXp} XP & Start`;
    return { checked, bonusXp };
  };

  if (skillList) {
    skillList.addEventListener("change", () => {
      SoundEngine.play("tick");
      calcOnboardingBoost();
    });
  }

  const finishOnboarding = (claimBonus) => {
    const { checked, bonusXp } = calcOnboardingBoost();
    state.onboarding = {
      completed: true,
      bonusXp: claimBonus ? bonusXp : 0,
      checkedSkills: claimBonus ? checked : [],
    };
    saveLocalJson(ONBOARDING_KEY, state.onboarding);
    if (onboardingDlg?.open) onboardingDlg.close();
    if (claimBonus) {
      SoundEngine.play("celebrate");
      triggerConfettiBurst();
      showXpToast(`+${bonusXp} XP`, "Head Start unlocked! Your silicon journey is underway.");
      if (state.activeView === "overview") renderOverview();
    } else {
      SoundEngine.play("modalClose");
    }
  };

  document.getElementById("btn-onboarding-claim")?.addEventListener("click", () => finishOnboarding(true));
  document.getElementById("btn-onboarding-skip")?.addEventListener("click", () => finishOnboarding(false));
  document.getElementById("btn-onboarding-close")?.addEventListener("click", () => finishOnboarding(false));

  // 2. Weekly Goal Target Picker (2d / 3d / 5d)
  document.querySelectorAll("[data-weekly-target]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const nextTarget = Number(btn.dataset.weeklyTarget);
      if (![2, 3, 5].includes(nextTarget)) return;
      SoundEngine.play("tick");
      state.weeklyGoalTarget = nextTarget;
      saveLocalJson(WEEKLY_GOAL_KEY, nextTarget);
      renderWeeklyGoalUI();
    });
  });

  // 3. Per-Module Second Brain Auto-Save (Debounced 500ms)
  const noteTextEl = document.getElementById("ins-note-text");
  const noteLinkEl = document.getElementById("ins-note-link");
  const noteStatusEl = document.getElementById("ins-note-status");
  let noteSaveTimer = null;

  const scheduleNoteSave = () => {
    if (!state.curriculum || !state.selectedNodeId) return;
    const nodeId = state.selectedNodeId;
    const text = (noteTextEl?.value || "").slice(0, 2000);
    const link = (noteLinkEl?.value || "").trim().slice(0, 300);
    syncNoteLinkButton(link);

    if (noteStatusEl) {
      noteStatusEl.textContent = "Saving...";
      noteStatusEl.classList.remove("is-saved");
    }

    if (noteSaveTimer) clearTimeout(noteSaveTimer);
    noteSaveTimer = setTimeout(() => {
      if (!state.progress.notes || typeof state.progress.notes !== "object") {
        state.progress.notes = {};
      }
      if (!text.trim() && !link) {
        delete state.progress.notes[nodeId];
      } else {
        state.progress.notes[nodeId] = {
          text,
          link,
          updated_at: new Date().toISOString(),
        };
      }
      saveLocalProgress(state.progress);
      const isSignedInCloud = Boolean(!state.serverOnline && window.HubFirebase && window.HubFirebase.getUser());
      if (isSignedInCloud || state.serverOnline) {
        persistProgress();
      }
      if (noteStatusEl) {
        const hasAny = Boolean(text.trim() || link);
        noteStatusEl.textContent = hasAny
          ? isSignedInCloud
            ? "Cloud synced ✓"
            : "Saved in browser ✓"
          : "Optional · Auto-saves";
        noteStatusEl.classList.toggle("is-saved", hasAny);
      }
      const statusMap = computeStatuses(state.curriculum, state.progress);
      renderTiersRoadmap(state.curriculum, statusMap);
    }, 500);
  };

  noteTextEl?.addEventListener("input", scheduleNoteSave);
  noteLinkEl?.addEventListener("input", scheduleNoteSave);

  // 4. Peak-End Victory Recap Modal Actions
  const victoryDlg = document.getElementById("victory-recap-dialog");
  document.getElementById("btn-victory-continue")?.addEventListener("click", () => {
    SoundEngine.play("select");
    if (victoryDlg?.open) victoryDlg.close();
    if (victoryNextNodeId) {
      selectNode(victoryNextNodeId);
    } else {
      switchView("overview");
    }
  });
  document.getElementById("btn-victory-wrapup")?.addEventListener("click", () => {
    SoundEngine.play("tick");
    if (victoryDlg?.open) victoryDlg.close();
    showXpToast("Session Saved", "Awesome work today! Come back anytime to keep your momentum.");
  });
}

function setProfileTab(tabKey) {
  if (tabKey === "trophies") {
    switchView("trophies");
    return;
  }
  if (tabKey === "backup") {
    openBackupDialog();
    return;
  }
  state.profileTab = tabKey === "explore" ? "explore" : "bento";
  const paneBento = document.getElementById("profile-pane-bento");
  const paneExplore = document.getElementById("profile-pane-explore");
  if (paneBento) paneBento.classList.toggle("hidden", state.profileTab !== "bento");
  if (paneExplore) paneExplore.classList.toggle("hidden", state.profileTab !== "explore");

  document.querySelectorAll("[data-profile-tab]").forEach((btn) => {
    const active = btn.dataset.profileTab === state.profileTab;
    btn.classList.toggle("is-active", active);
    btn.setAttribute("aria-selected", String(active));
  });
  syncAllSegmentedSliders();
}

function renderCommandPaletteResults(query = "") {
  const container = document.getElementById("cmd-palette-results");
  if (!container) return;
  const q = String(query || "").trim().toLowerCase();
  const blocks = [];

  // 1. Active Level Stations
  if (state.curriculum && Array.isArray(state.curriculum.nodes)) {
    const badge = getLevelBadge(state.curriculum.slug);
    const matchingNodes = state.curriculum.nodes.filter((n) => {
      if (!q) return true;
      return `${n.id} ${n.title} ${n.summary || ""}`.toLowerCase().includes(q);
    });
    if (matchingNodes.length > 0) {
      blocks.push(`<div class="cmd-group-label">Stations in ${escapeHtml(badge)}</div>`);
      matchingNodes.slice(0, 8).forEach((n) => {
        blocks.push(`
          <button type="button" class="cmd-item" data-cmd-node="${escapeHtml(n.id)}">
            <span class="cmd-item-main">
              <span class="mono-code">${escapeHtml(n.id)}</span>
              <span class="cmd-item-title">${escapeHtml(n.title)}</span>
            </span>
            <span class="cmd-item-meta">${n.pedagogy.session_minutes}m × ${n.pedagogy.sessions_count}</span>
          </button>`);
      });
    }
  }

  // 2. All 18 Levels
  const matchingLevels = (state.manifest || []).filter((item) => {
    if (!q) return true;
    const badge = getLevelBadge(item.slug);
    return `${badge} ${item.title} ${item.slug}`.toLowerCase().includes(q);
  });
  if (matchingLevels.length > 0) {
    blocks.push(`<div class="cmd-group-label">All Levels (${matchingLevels.length})</div>`);
    matchingLevels.forEach((item) => {
      const badge = getLevelBadge(item.slug);
      const isCurrent = state.curriculum?.slug === item.slug;
      blocks.push(`
        <button type="button" class="cmd-item" data-cmd-slug="${escapeHtml(item.slug)}">
          <span class="cmd-item-main">
            <span class="mono-code">${escapeHtml(badge)}</span>
            <span class="cmd-item-title">${escapeHtml(stripLevelPrefix(item.title))}</span>
          </span>
          <span class="cmd-item-meta">${isCurrent ? "Current" : `${item.node_count} stations`}</span>
        </button>`);
    });
  }

  container.innerHTML = blocks.length
    ? blocks.join("")
    : `<div class="inspector-empty"><p>No matching level or station for "${escapeHtml(q)}".</p></div>`;

  container.querySelectorAll("[data-cmd-node]").forEach((btn) => {
    btn.addEventListener("click", () => {
      SoundEngine.play("select");
      document.getElementById("command-palette-dialog")?.close();
      if (state.activeView !== "workspace") switchView("workspace");
      selectNode(btn.dataset.cmdNode);
    });
  });

  container.querySelectorAll("[data-cmd-slug]").forEach((btn) => {
    btn.addEventListener("click", () => {
      SoundEngine.play("select");
      document.getElementById("command-palette-dialog")?.close();
      loadCurriculum(btn.dataset.cmdSlug);
    });
  });
}

function openCommandPalette() {
  const dlg = document.getElementById("command-palette-dialog");
  const input = document.getElementById("cmd-palette-input");
  if (!dlg || typeof dlg.showModal !== "function") return;
  if (input) input.value = "";
  renderCommandPaletteResults("");
  SoundEngine.play("modalOpen");
  if (!dlg.open) dlg.showModal();
  requestAnimationFrame(() => input?.focus());
}

function focusActiveMetroStation() {
  const scrollAndPulse = () => {
    const target =
      document.querySelector(".node-card.is-next-target") ||
      document.querySelector(".node-card.status-in_progress") ||
      document.querySelector(".node-card.status-ready") ||
      document.querySelector(".node-card");
    if (target) {
      target.scrollIntoView({ behavior: "smooth", block: "center" });
      target.classList.remove("is-just-unlocked");
      void target.offsetWidth;
      target.classList.add("is-just-unlocked");
    }
  };
  if (state.deckOpen) closeDeck();
  if (state.activeView !== "workspace") {
    switchView("workspace");
    setTimeout(scrollAndPulse, 180);
  } else {
    scrollAndPulse();
  }
}

function initHybridArchitectureControls() {
  // 1. Floating Island Navigation
  document.querySelectorAll("[data-island-nav]").forEach((btn) => {
    btn.addEventListener("click", () => {
      SoundEngine.play("tick");
      const targetView = btn.dataset.islandNav;
      if (targetView === "overview") {
        setProfileTab("bento");
      }
      switchView(targetView);
    });
  });

  document.getElementById("btn-island-focus")?.addEventListener("click", () => {
    SoundEngine.play("select");
    focusActiveMetroStation();
  });

  document.getElementById("btn-island-search")?.addEventListener("click", () => {
    SoundEngine.play("tick");
    openCommandPalette();
  });

  // Cmd+K / Ctrl+K Global Command Palette Shortcut
  document.addEventListener("keydown", (e) => {
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
      e.preventDefault();
      openCommandPalette();
    } else if (e.key === "Escape" && state.deckOpen) {
      const anyModalOpen = document.querySelector("dialog[open]");
      if (!anyModalOpen) {
        SoundEngine.play("modalClose");
        closeDeck();
      }
    } else if (state.deckOpen && (e.key === "ArrowRight" || e.key === "ArrowLeft")) {
      const tag = (document.activeElement?.tagName || "").toLowerCase();
      if (tag === "textarea" || tag === "input" || tag === "select") return;
      const curIdx = DECK_STEPS.indexOf(state.lessonStep || "understand");
      const nextIdx = e.key === "ArrowRight" ? curIdx + 1 : curIdx - 1;
      if (nextIdx >= 0 && nextIdx < DECK_STEPS.length) {
        SoundEngine.play("tick");
        setLessonStep(DECK_STEPS[nextIdx]);
      }
    }
  });

  const cmdInput = document.getElementById("cmd-palette-input");
  cmdInput?.addEventListener("input", () => renderCommandPaletteResults(cmdInput.value));
  cmdInput?.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      e.preventDefault();
      SoundEngine.play("modalClose");
      document.getElementById("command-palette-dialog")?.close();
    }
  });

  const cmdDialog = document.getElementById("command-palette-dialog");
  cmdDialog?.addEventListener("click", (e) => {
    const rect = cmdDialog.getBoundingClientRect();
    const inside = e.clientX >= rect.left && e.clientX <= rect.right && e.clientY >= rect.top && e.clientY <= rect.bottom;
    if (!inside) {
      SoundEngine.play("modalClose");
      cmdDialog.close();
    }
  });

  // 2. Single-Card Deck Backdrop Close, 4-Card Navigation & Swipe Gestures
  document.getElementById("deck-backdrop")?.addEventListener("click", () => {
    SoundEngine.play("modalClose");
    closeDeck();
  });

  document.getElementById("btn-step-to-notes")?.addEventListener("click", () => {
    SoundEngine.play("tick");
    setLessonStep("notes");
  });
  document.getElementById("btn-step-back-notes")?.addEventListener("click", () => {
    SoundEngine.play("tick");
    setLessonStep("notes");
  });

  document.getElementById("btn-toggle-more-resources")?.addEventListener("click", () => {
    SoundEngine.play("tick");
    state.resourcesExpanded = !state.resourcesExpanded;
    renderWorkspace();
  });

  // Touch Swipe Left/Right inside Single-Card Deck
  const deckEl = document.getElementById("section-inspector");
  if (deckEl) {
    let touchStartX = 0;
    let touchStartY = 0;
    deckEl.addEventListener(
      "touchstart",
      (e) => {
        if (!state.deckOpen || e.touches.length !== 1) return;
        touchStartX = e.touches[0].clientX;
        touchStartY = e.touches[0].clientY;
      },
      { passive: true }
    );
    deckEl.addEventListener(
      "touchend",
      (e) => {
        if (!state.deckOpen || e.changedTouches.length !== 1) return;
        const tag = (e.target?.tagName || "").toLowerCase();
        if (tag === "textarea" || tag === "input" || tag === "select") return;
        const dx = e.changedTouches[0].clientX - touchStartX;
        const dy = e.changedTouches[0].clientY - touchStartY;
        if (Math.abs(dx) > 55 && Math.abs(dx) > Math.abs(dy) * 1.4) {
          const curIdx = DECK_STEPS.indexOf(state.lessonStep || "understand");
          const nextIdx = dx < 0 ? curIdx + 1 : curIdx - 1;
          if (nextIdx >= 0 && nextIdx < DECK_STEPS.length) {
            SoundEngine.play("tick");
            triggerHaptic(6);
            setLessonStep(DECK_STEPS[nextIdx]);
          }
        }
      },
      { passive: true }
    );
  }

  // 3. Profile Bento Sub-Tabs
  document.querySelectorAll("[data-profile-tab]").forEach((btn) => {
    btn.addEventListener("click", () => {
      SoundEngine.play("tick");
      setProfileTab(btn.dataset.profileTab || "bento");
    });
  });
}

GlossaryTooltip.init();
initUxOverhaulControls();
initUxPsychologyFeatures();
initHybridArchitectureControls();
initWelcomeSplash();
boot();
