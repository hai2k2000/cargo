const { renderInlineEditorStyles } = require('./inline-editor-styles');

function renderAppStyles() {
  return `
:root {
  --color-bg:#eef2f7;
  --color-surface:#ffffff;
  --color-surface-soft:#f8fbff;
  --color-text:#1f2937;
  --color-text-strong:#111827;
  --color-text-muted:#6b7280;
  --color-border:#e5e7eb;
  --color-border-soft:#eef2f7;
  --color-primary:#1d4ed8;
  --color-primary-soft:#eff6ff;
  --color-primary-strong:#1e40af;
  --color-accent:#7c3aed;
  --radius-md:12px;
  --radius-lg:16px;
  --shadow-card:0 1px 2px rgba(16,24,40,.04);
  --shadow-soft:0 10px 30px rgba(15,23,42,.08);
  --shadow-focus:0 0 0 1px rgba(37,99,235,.18), 0 16px 38px rgba(37,99,235,.18);
}
body { font-family: Inter, Arial, sans-serif; margin: 0; background: radial-gradient(circle at top, #f8fbff 0%, #eef2f7 42%, #e9eef6 100%); color: var(--color-text); }
a { color: #2563eb; text-decoration: none; } a:hover { text-decoration: underline; }
.app { display:grid; grid-template-columns: 232px minmax(0, 1fr); min-height:100vh; }
.sidebar { position:sticky; top:0; align-self:start; height:100vh; overflow-y:auto; overflow-x:hidden; background:radial-gradient(circle at top left, rgba(56,189,248,.18) 0%, rgba(15,23,42,0) 28%), linear-gradient(180deg,#081120 0%,#0f172a 44%,#111827 100%); border-right:1px solid rgba(148,163,184,.16); padding:14px 10px 20px; color:#e5eefb; box-shadow:inset -1px 0 0 rgba(255,255,255,.04), 24px 0 48px rgba(2,6,23,.18); }
.main { min-width:0; padding:12px 22px 36px; }
.brand { font-size:20px; font-weight:800; margin-bottom:8px; color:#ffffff; }
.sidebar-shell { display:grid; gap:14px; }
.sidebar-shell-minimal { gap:12px; }
.sidebar-hero { padding:14px; border-radius:18px; background:linear-gradient(180deg,rgba(255,255,255,.08) 0%, rgba(255,255,255,.03) 100%); border:1px solid rgba(191,219,254,.16); box-shadow:inset 0 1px 0 rgba(255,255,255,.08), 0 18px 32px rgba(2,6,23,.2); }
.sidebar-hero-compact { padding-bottom:12px; }
.sidebar-hero-minimal { padding:12px 14px; }
.sidebar-kicker { display:inline-flex; align-items:center; gap:6px; padding:5px 8px; border-radius:999px; background:rgba(59,130,246,.16); color:#bfdbfe; font-size:11px; font-weight:800; letter-spacing:.08em; text-transform:uppercase; }
.sidebar-hero-meta { margin-top:10px; display:grid; gap:8px; }
.sidebar-metric-row { display:grid; grid-template-columns:repeat(3,minmax(0,1fr)); gap:8px; }
.sidebar-metric { padding:10px 8px; border-radius:14px; background:rgba(255,255,255,.04); border:1px solid rgba(148,163,184,.14); text-align:center; }
.sidebar-metric-value { font-size:20px; font-weight:800; color:#fff; line-height:1; }
.sidebar-metric-label { margin-top:4px; font-size:10px; letter-spacing:.08em; text-transform:uppercase; color:#94a3b8; }
.nav-group { margin-top:4px; padding:12px; border-radius:18px; background:linear-gradient(180deg,rgba(255,255,255,.045) 0%, rgba(255,255,255,.025) 100%); border:1px solid rgba(148,163,184,.12); box-shadow:inset 0 1px 0 rgba(255,255,255,.05); }
.nav-group-primary { border-color:rgba(96,165,250,.24); background:linear-gradient(180deg,rgba(29,78,216,.16) 0%, rgba(255,255,255,.035) 100%); }
.nav-group-secondary { opacity:.88; }
.nav-group-minimal { display:grid; gap:8px; }
.nav-item { display:flex; align-items:center; gap:10px; padding:10px 11px; border-radius:14px; color:#cbd5e1; background:rgba(255,255,255,.03); margin-top:8px; border:1px solid transparent; transition:all .16s ease; }
.nav-item-hero { background:linear-gradient(180deg,rgba(255,255,255,.12) 0%, rgba(255,255,255,.05) 100%); border-color:rgba(147,197,253,.18); box-shadow:0 14px 28px rgba(2,6,23,.18); }
.nav-item-secondary { background:rgba(255,255,255,.022); color:#aebed4; }
.nav-item:hover { background:rgba(255,255,255,.06); border-color:rgba(148,163,184,.18); text-decoration:none; }
.nav-item.active { background:linear-gradient(180deg,#eff6ff 0%,#dbeafe 100%); color:#0f172a; border-color:#93c5fd; font-weight:700; box-shadow:0 10px 24px rgba(37,99,235,.18); }
.nav-item-main { display:grid; gap:2px; min-width:0; flex:1; }
.nav-item-title { font-weight:700; color:inherit; }
.nav-item-sub { font-size:11px; color:inherit; opacity:.72; }
.nav-item-count { margin-left:auto; display:inline-flex; align-items:center; justify-content:center; min-width:28px; height:28px; padding:0 8px; border-radius:999px; background:rgba(148,163,184,.14); color:inherit; font-size:12px; font-weight:800; }
.board-list { display:grid; gap:10px; margin-top:10px; }
.board-list-compact { display:grid; gap:6px; }
.board-selector-card { display:block; margin-top:0; padding:12px; border-radius:16px; background:linear-gradient(180deg,rgba(255,255,255,.06) 0%, rgba(255,255,255,.035) 100%); border:1px solid rgba(148,163,184,.12); color:#e2e8f0; text-decoration:none; box-shadow:0 12px 24px rgba(2,6,23,.16); }
.board-selector-card.active { background:linear-gradient(180deg,#eff6ff 0%,#dbeafe 100%); color:#0f172a; border-color:#93c5fd; box-shadow:0 16px 28px rgba(37,99,235,.22); }
.workspace-menu-card { display:grid; gap:10px; padding:12px; border-radius:18px; background:linear-gradient(180deg,rgba(255,255,255,.08) 0%, rgba(255,255,255,.04) 100%); border:1px solid rgba(148,163,184,.14); box-shadow:0 16px 28px rgba(2,6,23,.16); }
.workspace-menu-top { display:flex; align-items:center; justify-content:space-between; gap:12px; }
.workspace-menu-title { margin-top:4px; font-size:18px; font-weight:800; color:#ffffff; }
.workspace-menu-plus { width:28px; height:28px; border-radius:999px; display:flex; align-items:center; justify-content:center; background:rgba(255,255,255,.08); border:1px solid rgba(148,163,184,.18); color:#e2e8f0; font-weight:700; cursor:pointer; text-decoration:none; }
.workspace-search { display:flex; align-items:center; gap:8px; padding:10px 12px; border-radius:12px; background:rgba(255,255,255,.04); border:1px solid rgba(148,163,184,.12); color:#94a3b8; font-size:13px; }
.workspace-search input { background:transparent; border:0; padding:0; color:#e2e8f0; outline:none; }
.workspace-search input::placeholder { color:#94a3b8; }
.workspace-search-icon { font-size:14px; }
.workspace-favorites-bar { display:grid; gap:8px; }
.workspace-favorites-list { display:flex; flex-wrap:wrap; gap:8px; }
.workspace-favorite-chip { display:inline-flex; align-items:center; padding:6px 10px; border-radius:999px; background:rgba(255,255,255,.08); border:1px solid rgba(148,163,184,.14); color:#e2e8f0; font-size:12px; font-weight:700; text-decoration:none; }
.workspace-group { display:grid; gap:8px; }
.workspace-group-head { display:flex; align-items:center; gap:8px; width:100%; padding:0; background:transparent; border:0; color:#cbd5e1; font-size:12px; font-weight:800; letter-spacing:.08em; text-transform:uppercase; cursor:pointer; }
.workspace-group-count { margin-left:auto; display:inline-flex; align-items:center; justify-content:center; min-width:22px; height:22px; padding:0 6px; border-radius:999px; background:rgba(255,255,255,.08); color:#cbd5e1; font-size:11px; }
.workspace-group-dot { width:8px; height:8px; border-radius:999px; box-shadow:0 0 0 4px rgba(255,255,255,.08); }
.workspace-group-chevron { color:#94a3b8; }
.workspace-group-list { display:grid; gap:6px; }
.workspace-group-list-flat { gap:4px; }
.workspace-item { display:flex; align-items:center; gap:8px; padding:9px 10px; border-radius:14px; color:#dbe7f5; border:1px solid transparent; background:rgba(255,255,255,.02); text-decoration:none; }
.workspace-item-flat { background:rgba(255,255,255,.025); border:1px solid rgba(148,163,184,.10); }
.workspace-item:hover { background:rgba(255,255,255,.06); border-color:rgba(148,163,184,.18); text-decoration:none; }
.workspace-item.active { position:relative; background:linear-gradient(180deg,#eff6ff 0%,#dbeafe 100%); color:#0f172a; border-color:#60a5fa; box-shadow:0 12px 24px rgba(37,99,235,.22); transform:translateX(2px); }
.workspace-item.active::before { content:''; position:absolute; left:-6px; top:8px; bottom:8px; width:4px; border-radius:999px; background:linear-gradient(180deg,#2563eb 0%,#1d4ed8 100%); box-shadow:0 0 0 3px rgba(37,99,235,.16); }
.workspace-item.active .workspace-item-label { font-weight:800; }
.workspace-item.active .workspace-item-meta { background:#2563eb; color:#fff; }
.workspace-item.active .workspace-item-dot { background:#2563eb; box-shadow:0 0 0 5px rgba(37,99,235,.18); }
.workspace-item mark { background:#fde68a; color:#111827; padding:0 2px; border-radius:4px; }
.workspace-pin { width:24px; height:24px; flex:0 0 auto; border-radius:999px; padding:0; display:inline-flex; align-items:center; justify-content:center; background:rgba(255,255,255,.04); border:1px solid rgba(148,163,184,.12); color:#64748b; cursor:pointer; }
.workspace-pin.active { color:#fbbf24; background:rgba(251,191,36,.12); border-color:rgba(251,191,36,.32); }
.workspace-item-dot { width:8px; height:8px; border-radius:999px; background:#60a5fa; box-shadow:0 0 0 4px rgba(96,165,250,.16); }
.workspace-item-label { font-size:13px; font-weight:700; min-width:0; flex:1; }
.workspace-item-meta { display:inline-flex; align-items:center; justify-content:center; min-width:24px; height:24px; padding:0 7px; border-radius:999px; background:rgba(255,255,255,.08); color:inherit; font-size:11px; font-weight:800; }
.workspace-empty { padding:10px 12px; border-radius:12px; background:rgba(255,255,255,.03); color:#94a3b8; font-size:13px; }
.workspace-admin-list { display:grid; gap:12px; }
.workspace-admin-group { display:grid; gap:12px; padding:14px; border-radius:16px; border:1px solid #e5e7eb; background:#f8fbff; }
.workspace-admin-group.dragging { opacity:.55; border-style:dashed; }
.workspace-admin-group.drag-target { border-color:#60a5fa; box-shadow:0 0 0 2px rgba(96,165,250,.16); }
.workspace-admin-group-head { display:flex; align-items:center; gap:10px; }
.workspace-admin-drag { color:#94a3b8; font-size:18px; line-height:1; cursor:grab; user-select:none; }
.workspace-admin-actions { margin-left:auto; display:flex; align-items:center; gap:8px; }
.workspace-order-btn { width:auto; min-width:36px; padding:8px 10px; border-radius:10px; }
.workspace-delete-chip { display:inline-flex; align-items:center; gap:6px; padding:8px 10px; border-radius:999px; background:#fff7ed; border:1px solid #fdba74; color:#c2410c; font-size:12px; font-weight:700; }
.workspace-delete-chip input { width:auto; }
.workspace-admin-swatch { width:14px; height:14px; border-radius:999px; box-shadow:0 0 0 4px rgba(96,165,250,.14); }
.workspace-client-mover { display:grid; gap:8px; }
.workspace-client-row { display:grid; grid-template-columns:minmax(0,1fr) 140px; gap:10px; align-items:center; }
.workspace-client-row.active { opacity:1; }
.workspace-client-row.dragging { opacity:.45; }
.workspace-client-chip { justify-content:flex-start; min-width:0; overflow:hidden; }
.workspace-client-drag { color:#94a3b8; font-size:16px; line-height:1; cursor:grab; user-select:none; }
.workspace-client-target { padding:8px 10px; }
.workspace-toast { position:absolute; right:20px; bottom:24px; z-index:30; padding:12px 14px; border-radius:12px; box-shadow:0 16px 32px rgba(15,23,42,.16); font-size:13px; font-weight:700; }
.workspace-toast.success { background:#ecfdf3; border:1px solid #a7f3d0; color:#166534; }
.workspace-toast.error { background:#fef2f2; border:1px solid #fecaca; color:#991b1b; }
.workspace-toast { display:flex; align-items:center; gap:10px; }
.workspace-toast-action { width:auto; padding:6px 10px; border-radius:10px; background:#111827; border-color:#111827; color:#fff; }
.workspace-history-list { display:grid; gap:10px; max-height:260px; overflow:auto; }
.workspace-history-item { border:1px solid var(--line); border-radius:12px; padding:10px 12px; background:#fff; }
.workspace-history-top { display:flex; justify-content:space-between; gap:12px; align-items:center; }
.workspace-history-time { color:var(--muted); font-size:12px; white-space:nowrap; }
.workspace-history-meta { color:var(--muted); font-size:13px; margin-top:4px; }
[data-master-data-search] { width:100%; }
[data-master-data-status] { font-size:13px; }
.simple-select-field select { width:100%; }
#workspace-menu-groups { display:grid; gap:8px; }
.board-selector-eyebrow { display:flex; align-items:center; justify-content:space-between; gap:8px; margin-bottom:8px; font-size:11px; font-weight:800; letter-spacing:.08em; text-transform:uppercase; opacity:.78; }
.board-selector-title { font-size:15px; font-weight:800; }
.board-selector-meta { margin-top:6px; display:flex; flex-wrap:wrap; gap:6px; }
.board-mini-chip { display:inline-flex; align-items:center; padding:4px 8px; border-radius:999px; background:rgba(255,255,255,.08); border:1px solid rgba(148,163,184,.14); font-size:11px; font-weight:700; }
.board-selector-card.active .board-mini-chip { background:rgba(255,255,255,.7); border-color:rgba(59,130,246,.18); }
.status-legend { display:grid; gap:8px; }
.status-legend-item { display:flex; align-items:center; justify-content:space-between; gap:10px; padding:8px 10px; border-radius:12px; background:rgba(255,255,255,.03); border:1px solid rgba(148,163,184,.1); }
.bucket-item { align-items:flex-start; }
.bucket-meta { display:flex; gap:10px; align-items:flex-start; min-width:0; }
.bucket-meta strong { display:block; color:#f8fbff; font-size:13px; }
.bucket-dot { width:9px; height:9px; margin-top:5px; box-shadow:none; }
.view-chip-row { display:flex; flex-wrap:wrap; gap:8px; margin-top:14px; }
.view-chip-row.tight { margin-top:0; }
.view-chip { display:inline-flex; align-items:center; padding:8px 12px; border-radius:999px; background:#ffffff; color:#4b5563; font-size:13px; border:1px solid #e5e7eb; }
.view-chip.active { background:#1d4ed8; color:#fff; border-color:#1d4ed8; }
.toolbar { display:grid; grid-template-columns: minmax(260px, 1.6fr) repeat(2, minmax(150px, 0.7fr)) repeat(2, auto) 120px; gap:12px; margin-top:16px; align-items:end; }
.toolbar.is-hidden { display:none; }
input, select, button, textarea { width:100%; min-width:0; box-sizing:border-box; border-radius:12px; border:1px solid #d4dce8; background:linear-gradient(180deg,#ffffff 0%,#fbfdff 100%); color:#111827; padding:11px 13px; font:inherit; box-shadow:inset 0 1px 0 rgba(255,255,255,.92), 0 1px 2px rgba(15,23,42,.03); transition:border-color .16s ease, box-shadow .16s ease, transform .16s ease; }
input:focus, select:focus, textarea:focus { outline:none; border-color:#93c5fd; box-shadow:0 0 0 4px rgba(59,130,246,.12), 0 10px 24px rgba(37,99,235,.08); background:#fff; }
button { background:linear-gradient(180deg,#2563eb 0%,#1d4ed8 100%); border-color:#1d4ed8; color:#fff; cursor:pointer; font-weight:700; box-shadow:0 14px 28px rgba(37,99,235,.22); }
button:hover { transform:translateY(-1px); }
.page-header { display:flex; align-items:flex-start; justify-content:space-between; gap:16px; }
.page-header.page-header-compact { margin-bottom:8px; }
.board-context-card { min-width:240px; }
.board-hero { display:flex; align-items:flex-end; justify-content:space-between; gap:18px; padding:10px 0 2px; }
.board-hero-copy { display:grid; gap:6px; min-width:0; }
.board-hero-title { margin:0; font-size:32px; line-height:1; letter-spacing:-.04em; color:#0f172a; }
.board-hero-sub { color:#475467; font-size:14px; max-width:720px; }
.board-hero-meta { display:grid; grid-template-columns:repeat(3,minmax(160px,1fr)); gap:10px; }
.board-hero-stat { display:grid; gap:4px; padding:12px 14px; border-radius:16px; background:#fff; border:1px solid #dbe7f5; box-shadow:0 10px 22px rgba(15,23,42,.05); min-width:0; }
.board-hero-stat span { color:#64748b; font-size:10px; font-weight:800; letter-spacing:.08em; text-transform:uppercase; }
.board-hero-stat strong { color:#0f172a; font-size:14px; }
.board-hero-stat.emphasis { background:linear-gradient(180deg,#eff6ff 0%,#dbeafe 100%); border-color:#bfdbfe; }
.board-controls-card { margin-top:16px; }
.board-controls-card-inline { margin-top:14px; padding:14px 16px; }
.board-controls-inline-top { display:flex; align-items:flex-start; justify-content:space-between; gap:14px; }
.board-controls-inline-copy { display:grid; gap:4px; min-width:0; }
.board-controls-inline-title { font-size:20px; font-weight:800; color:#0f172a; letter-spacing:-.02em; }
.board-controls-inline-sub { color:#64748b; font-size:13px; }
.board-controls-inline-meta { display:grid; grid-template-columns:repeat(3,minmax(140px,1fr)); gap:10px; }
.board-controls-inline-actions { display:grid; gap:12px; margin-top:14px; }
.board-primary-actions { display:flex; flex-wrap:wrap; gap:10px; align-items:center; }
.board-primary-actions.is-hidden { display:none; }
.board-import-chip { background:linear-gradient(180deg,#0f766e 0%,#0f766e 18%,#0ea5a4 100%); border-color:#0f766e; color:#fff; box-shadow:0 16px 30px rgba(15,118,110,.24); font-weight:800; }
.board-import-helper { font-weight:600; }
.toolbar-shell-inline { margin-top:0; grid-template-columns:minmax(260px,1.6fr) repeat(2,minmax(150px,.7fr)) 120px; }
.secondary-chip:not(.active) { opacity:.7; }
.drawer-backdrop { position:fixed; inset:0; background:rgba(15,23,42,.42); backdrop-filter:blur(6px); z-index:20; }
.drawer { position:fixed; top:0; right:0; width:min(560px, 100vw); height:100vh; background:linear-gradient(180deg,#ffffff 0%,#f7fbff 100%); border-left:1px solid #dbe7f5; box-shadow:-18px 0 54px rgba(15,23,42,.18); z-index:21; display:flex; flex-direction:column; }
.drawer.drawer-wide { width:min(720px, 100vw); }
.drawer-case-intake { background:linear-gradient(180deg,#fcfdff 0%,#f6faff 46%,#eef5ff 100%); }
.new-case-page-shell { max-width:1440px; margin:0 auto; padding:20px 0 32px; display:grid; gap:18px; }
.new-case-page { display:grid; gap:18px; background:transparent; border:0; box-shadow:none; position:relative; width:100%; max-width:none; height:auto; }
.new-case-page-header { display:grid; gap:0; padding:4px 0 0; background:transparent; border:0; box-shadow:none; }
.new-case-page-form { display:grid; gap:12px; }
.new-case-page-layout { display:grid; grid-template-columns:minmax(0,1fr); gap:12px; align-items:start; }
.new-case-page-layout.step-two-single-column { grid-template-columns:minmax(0,1fr); }
.new-case-page-main { display:grid; gap:10px; min-width:0; }
.new-case-page-rail { display:grid; gap:16px; position:sticky; top:116px; }
.new-case-inline-summary { display:grid; gap:10px; padding:12px 14px; border:1px solid #dbe7f5; border-radius:16px; background:linear-gradient(180deg,#ffffff 0%,#f8fbff 100%); }
.new-case-review-panel { margin-top:0; padding:14px; border:1px solid #dbe7f5; border-radius:18px; }
.compact-rail { display:grid; gap:12px; }
.compact-rail-head { display:flex; align-items:flex-start; justify-content:space-between; gap:12px; }
.compact-rail-title { font-size:18px; font-weight:900; color:#0f172a; letter-spacing:-.03em; }
.compact-rail-sub { margin-top:2px; font-size:12px; color:#64748b; }
.compact-rail-score { display:grid; gap:2px; text-align:right; }
.compact-rail-score strong { font-size:20px; line-height:1; color:#0f172a; }
.compact-rail-score span { font-size:11px; font-weight:800; text-transform:uppercase; letter-spacing:.08em; color:#64748b; }
.compact-rail-summary { font-size:12px; color:#475467; line-height:1.45; padding:9px 11px; border-radius:12px; background:#fff; border:1px solid #e2e8f0; }
.compact-rail-list { display:grid; gap:6px; }
.compact-rail-row { display:flex; align-items:center; justify-content:space-between; gap:10px; padding:9px 11px; border-radius:12px; background:#fff; border:1px solid #e2e8f0; }
.compact-rail-row-label { font-size:12px; font-weight:700; color:#0f172a; }
.compact-rail-row-state { font-size:11px; font-weight:800; text-transform:uppercase; letter-spacing:.08em; color:#64748b; }
.compact-rail-row.is-ready .compact-rail-row-state { color:#16a34a; }
.compact-rail-row.is-missing .compact-rail-row-state { color:#b45309; }
.new-case-page-shell .case-ready-shell { position:sticky; top:0; }
.new-case-actionbar { display:flex; justify-content:flex-end; gap:10px; padding:8px 0 0; border:0; background:transparent; position:sticky; bottom:0; z-index:6; box-shadow:none; border-radius:0; }
.new-case-actionbar-actions { display:flex; width:auto; justify-content:flex-end; gap:10px; align-items:center; margin-left:auto; }
.new-case-actionbar-status { margin-top:2px; font-size:11px; font-weight:800; color:#1d4ed8; letter-spacing:.02em; }
.new-case-page-form .field-stack .label { font-size:11px; margin-bottom:4px; }
.new-case-page-form input,
.new-case-page-form textarea,
.new-case-page-form select { border-radius:10px; padding:8px 10px; }
.new-case-page-form input { min-height:38px; }
.new-case-page-form textarea { min-height:78px; }
.drawer-head { display:flex; align-items:flex-start; justify-content:space-between; gap:12px; padding:20px; border-bottom:1px solid #eef2f7; position:sticky; top:0; background:rgba(255,255,255,.9); backdrop-filter:blur(12px); z-index:2; }
.drawer-head-intake { padding:22px 22px 18px; background:linear-gradient(180deg,rgba(255,255,255,.96) 0%,rgba(244,248,255,.92) 100%); border-bottom:1px solid #dbe7f5; box-shadow:inset 0 1px 0 rgba(255,255,255,.8); }
.drawer-head-main { display:grid; gap:10px; min-width:0; }
.drawer-back { display:inline-flex; align-items:center; gap:8px; width:max-content; padding:8px 12px; border-radius:999px; background:#eff6ff; border:1px solid #bfdbfe; color:#1d4ed8; font-size:13px; font-weight:700; }
.drawer-body { display:grid; gap:16px; padding:20px; overflow:auto; }
.drawer-body-intake { gap:18px; padding:22px; }
.drawer-section { display:grid; gap:12px; padding:16px; border:1px solid #dbe7f5; border-radius:18px; background:linear-gradient(180deg,#ffffff 0%,#f8fbff 100%); box-shadow:0 14px 28px rgba(15,23,42,.06), inset 0 1px 0 rgba(255,255,255,.86); }
.drawer-foot { display:flex; justify-content:space-between; gap:12px; padding:20px; border-top:1px solid #eef2f7; margin-top:auto; align-items:center; }
.drawer-foot-intake { padding:18px 22px 22px; border-top:1px solid #dbe7f5; background:linear-gradient(180deg,rgba(255,255,255,.72) 0%,rgba(244,248,255,.94) 100%); backdrop-filter:blur(10px); }
.drawer-foot-sticky { position:sticky; bottom:0; z-index:6; box-shadow:0 -14px 28px rgba(15,23,42,.10); }
.drawer-foot-actions { display:flex; justify-content:flex-end; gap:12px; align-items:center; }
.drawer-close { display:inline-flex; align-items:center; justify-content:center; gap:8px; padding:0 12px; height:42px; border:1px solid #dbe7f5; border-radius:12px; color:#334155; font-weight:700; background:rgba(255,255,255,.86); box-shadow:0 8px 20px rgba(15,23,42,.06); }
.case-step-rail { display:flex; align-items:center; gap:10px; flex-wrap:wrap; }
.case-step-pill { display:inline-flex; align-items:center; justify-content:center; min-width:74px; height:30px; padding:0 12px; border-radius:999px; background:#e2e8f0; color:#475467; font-size:11px; font-weight:800; letter-spacing:.08em; text-transform:uppercase; }
.case-step-pill.active { background:linear-gradient(180deg,#2563eb 0%,#1d4ed8 100%); color:#fff; box-shadow:0 10px 20px rgba(37,99,235,.22); }
.case-step-divider { width:34px; height:1px; background:linear-gradient(90deg,#93c5fd 0%, rgba(147,197,253,0) 100%); }
.case-step-copy { color:#64748b; font-size:12px; font-weight:700; }
.new-case-intro-card { display:grid; gap:8px; padding:18px 20px; border-radius:20px; border:1px solid #e2e8f0; background:linear-gradient(180deg,#ffffff 0%,#f8fafc 100%); box-shadow:0 10px 24px rgba(15,23,42,.05); }
.new-case-intro-eyebrow { font-size:11px; font-weight:800; letter-spacing:.08em; text-transform:uppercase; color:#64748b; }
.new-case-intro-title { font-size:28px; line-height:1.08; font-weight:900; letter-spacing:-.04em; color:#0f172a; }
.new-case-intro-sub { font-size:14px; line-height:1.6; color:#475467; max-width:780px; }
.case-intake-card { padding:18px; border-radius:18px; border:1px solid #e2e8f0; background:#ffffff; box-shadow:0 10px 24px rgba(15,23,42,.05); }
.case-intake-card-plain { padding:14px; border-radius:14px; box-shadow:none; }
.case-form-shell { padding:0; border:0; background:transparent; box-shadow:none; }
.case-form-shell-core { margin-bottom:2px; }
.case-form-shell-detail { padding-top:2px; }
.case-intake-grid { display:grid; grid-template-columns:repeat(3,minmax(0,1fr)); gap:10px; align-items:start; }
.case-intake-grid-step-1 { grid-template-columns:repeat(3,minmax(0,1fr)); }
.case-setup-grid { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:12px; }
.case-context-card { display:grid; gap:10px; align-content:start; box-shadow:none; border-radius:0; }
.case-form-stack { gap:10px; }
.case-form-stack .two-col { gap:10px; }
.case-form-stack textarea { min-height:78px; }
.case-more-details { border-top:1px solid #e5e7eb; padding-top:10px; }
.case-more-details summary { cursor:pointer; font-weight:700; color:#334155; list-style:none; }
.case-more-details summary::-webkit-details-marker { display:none; }
.case-more-details-body { display:grid; gap:12px; padding-top:12px; }
.compact-section { padding:14px 14px; }
.new-case-page-main .section-title h2 { font-size:16px; letter-spacing:-.01em; margin-bottom:4px; }
.new-case-page-main .section-title .sub { color:#64748b; font-size:12px; }
.case-soft-panel { border-radius:16px; background:linear-gradient(180deg,#fbfdff 0%,#f1f7ff 100%); border-color:#d9e7fb; box-shadow:inset 0 1px 0 rgba(255,255,255,.9); }
.case-selection-strip { padding:14px; border:1px solid #dbe7f5; border-radius:16px; background:linear-gradient(180deg,#ffffff 0%,#f8fbff 100%); box-shadow:inset 0 1px 0 rgba(255,255,255,.9); }
.case-review-section, .new-case-review-panel { border-color:#bfdbfe; background:linear-gradient(180deg,#ffffff 0%,#eff6ff 100%); }
.case-ready-shell { display:grid; gap:14px; padding:18px; border-radius:20px; border:1px solid #d7e6fb; background:linear-gradient(180deg,#ffffff 0%,#f7fbff 100%); box-shadow:0 18px 34px rgba(37,99,235,.08); }
.case-ready-shell.ready { border-color:#86efac; background:linear-gradient(180deg,#f7fff9 0%,#ecfdf3 100%); box-shadow:0 18px 34px rgba(22,163,74,.10); }
.case-ready-shell.warm { border-color:#fcd34d; background:linear-gradient(180deg,#fffdf5 0%,#fff7db 100%); box-shadow:0 18px 34px rgba(217,119,6,.10); }
.case-ready-shell.needs-work { border-color:#bfdbfe; }
.case-ready-main { display:flex; align-items:flex-start; justify-content:space-between; gap:14px; }
.case-ready-title { font-size:26px; font-weight:900; letter-spacing:-.04em; color:#0f172a; }
.case-ready-sub { margin-top:4px; color:#475467; font-size:14px; }
.case-ready-meter { display:grid; gap:4px; min-width:120px; padding:12px 14px; border-radius:16px; background:rgba(255,255,255,.82); border:1px solid rgba(191,219,254,.8); text-align:right; box-shadow:inset 0 1px 0 rgba(255,255,255,.88); }
.case-ready-meter span { font-size:28px; font-weight:900; line-height:1; color:#0f172a; letter-spacing:-.04em; }
.case-ready-meter strong { color:#475467; font-size:12px; text-transform:uppercase; letter-spacing:.08em; }
.case-ready-list { display:grid; gap:10px; }
.case-ready-row { display:flex; align-items:flex-start; justify-content:space-between; gap:12px; padding:12px 13px; border-radius:14px; border:1px solid #dbe7f5; background:rgba(255,255,255,.82); box-shadow:inset 0 1px 0 rgba(255,255,255,.88); }
.case-ready-row.is-ready { border-color:#bbf7d0; background:linear-gradient(180deg,#f7fff9 0%,#ecfdf3 100%); }
.case-ready-row.is-missing { border-color:#dbe7f5; background:linear-gradient(180deg,#ffffff 0%,#f8fbff 100%); }
.case-ready-item-label { font-size:10px; font-weight:800; letter-spacing:.08em; text-transform:uppercase; color:#64748b; }
.case-ready-item-value { font-size:13px; font-weight:800; color:#0f172a; line-height:1.4; }
.case-ready-item-state { font-size:11px; font-weight:800; color:#475467; white-space:nowrap; }
.case-preview-card { background:linear-gradient(180deg,#f8fbff 0%,#eef5ff 100%); border-color:#bfdbfe; box-shadow:0 12px 24px rgba(37,99,235,.08); }
.type-grid { display:grid; grid-template-columns:1fr 1fr; gap:10px; }
.type-card { display:grid; gap:4px; padding:12px; border:1px solid #e5e7eb; border-radius:14px; background:#fff; cursor:pointer; }
.type-card.active { border-color:#bfdbfe; background:#eff6ff; }
.type-card input { width:auto; }
.scope-grid { display:flex; flex-wrap:wrap; gap:8px; }
.preview-card { padding:16px; border-radius:18px; border:1px solid #dbeafe; background:linear-gradient(180deg,#f8fbff 0%,#eef5ff 100%); display:grid; gap:10px; box-shadow:0 14px 28px rgba(37,99,235,.08); }
.preview-sample { display:inline-flex; width:max-content; max-width:100%; align-items:center; padding:10px 14px; border-radius:14px; background:#fff; border:1px solid #dbeafe; color:#1f2937; font-size:13px; box-shadow:0 8px 18px rgba(15,23,42,.05); }
.drawer-warning { padding:12px 14px; border-radius:12px; background:#fffbeb; border:1px solid #fde68a; color:#92400e; font-size:13px; }
.field-error { font-size:13px; color:#b91c1c; }
.detail-form-card.is-disabled { opacity:.68; background:linear-gradient(180deg,#f8fafc 0%,#f1f5f9 100%); border-color:#dbe3ee; }
.detail-form-card.is-disabled button[disabled], .detail-form-card.is-disabled textarea[disabled] { cursor:not-allowed; opacity:.8; }
.danger-text { color:#b45309; font-weight:600; }
.manage-column-row { display:flex; align-items:flex-start; justify-content:space-between; gap:12px; padding:12px 0; border-bottom:1px solid #eef2f7; }
.manage-column-main { display:grid; gap:6px; min-width:0; }
.manage-column-actions { flex:0 0 auto; display:grid; gap:8px; justify-items:end; }
.reorder-controls { display:flex; gap:6px; }
.reorder-controls button { width:auto; padding:6px 10px; }
.controls-bar { display:grid; grid-template-columns: minmax(0, 1fr) 220px 180px; gap:12px; margin-top:14px; align-items:start; }
.columns-box { display:flex; flex-wrap:wrap; gap:8px; align-items:center; min-width:0; }
.column-chip { display:inline-flex; align-items:center; gap:6px; padding:6px 10px; border-radius:999px; background:#ffffff; font-size:12px; border:1px solid #e5e7eb; white-space:nowrap; }
.column-chip input { width:auto; }
.muted { color:#6b7280; } h1,h2,h3 { margin:0 0 12px; color:#111827; }
.surface-card { background:var(--color-surface); border:1px solid var(--color-border); border-radius:var(--radius-lg); box-shadow:var(--shadow-card); }
.info-card { padding:12px; border:1px solid var(--color-border-soft); border-radius:var(--radius-md); background:var(--color-surface); }
.stack-sm { display:grid; gap:3px; }
.stack-md { display:grid; gap:5px; }
.stack-lg { display:grid; gap:8px; }
.flex-between { display:flex; align-items:center; justify-content:space-between; gap:12px; }
.flex-between.wrap { flex-wrap:wrap; }
.inline-end { margin-left:auto; }
.inline-form { display:inline; }
.button-chip-warn { background:#fff7ed; color:#c2410c; border-color:#fdba74; }
.text-strong { font-weight:600; color:#1f2a44; }
.text-strong-sm { font-weight:600; color:#1f2a44; font-size:11.5px; }
.text-title-link { font-weight:600; color:#172554; font-size:11px; letter-spacing:-0.01em; }
.text-meta-xs { font-size:9.5px; margin-top:1px; color:#7b8496; }
.badge-row { display:flex; flex-wrap:wrap; gap:4px; }
.action-pill { display:inline-flex; align-items:center; padding:4px 7px; border-radius:8px; background:#e8f0ff; border:1px solid #d6e4ff; color:#155eef; font-weight:600; font-size:10px; }
.min-w-180 { min-width:132px; }
.min-w-320 { min-width:320px; }
.panel-stack { display:grid; gap:8px; }
.panel-card { padding:12px 14px; }
.panel-title { font-size:18px; font-weight:700; color:#111827; margin-top:6px; }
.section-row-head { display:flex; align-items:center; justify-content:space-between; gap:12px; }
.flash { margin-top:16px; padding:12px 14px; border-radius:12px; } .flash.success { background:#ecfdf3; border:1px solid #a7f3d0; color:#166534; } .flash.error { background:#fef2f2; border:1px solid #fecaca; color:#991b1b; }
.section { margin-top:24px; }
.card { background:linear-gradient(180deg,#ffffff 0%,#fbfdff 100%); border:1px solid #e3e8f0; border-radius:20px; padding:16px; box-shadow:0 14px 28px rgba(15,23,42,.05); }
.card.compact { padding:14px 16px; }
.card.rounded-xl { border-radius:22px; }
.summary-grid { display:grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap:14px; margin-top:18px; }
.summary-card { position:relative; overflow:hidden; padding:18px; border:1px solid rgba(219,234,254,.9); background:linear-gradient(180deg,#ffffff 0%,#f8fbff 100%); box-shadow:var(--shadow-soft); }
.summary-card::before { content:''; position:absolute; inset:0 auto auto 0; width:100%; height:4px; background:linear-gradient(90deg,var(--color-primary) 0%, var(--color-accent) 100%); }
.summary-card-header { display:flex; align-items:flex-start; justify-content:space-between; gap:12px; }
.summary-card-title { display:grid; gap:6px; }
.summary-card-icon { width:38px; height:38px; border-radius:12px; display:inline-flex; align-items:center; justify-content:center; background:linear-gradient(135deg,#e0ecff 0%,#ede9fe 100%); color:var(--color-primary-strong); font-size:18px; box-shadow:inset 0 1px 0 rgba(255,255,255,.8); }
.summary-kicker { display:inline-flex; align-items:center; gap:6px; padding:5px 9px; border-radius:999px; background:#eff6ff; color:var(--color-primary-strong); font-size:11px; font-weight:800; letter-spacing:.05em; text-transform:uppercase; }
.metric { font-size:34px; line-height:1; font-weight:800; margin-top:4px; color:#111827; letter-spacing:-0.03em; }
.label { color:#64748b; font-size:11px; text-transform:uppercase; letter-spacing:.1em; font-weight:800; }
.sub { margin-top:6px; color:#4b5563; font-size:14px; line-height:1.5; }
.two-col, .two-up { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:16px; }
.three-col { display:grid; grid-template-columns:repeat(3,minmax(0,1fr)); gap:16px; }
.four-col { display:grid; grid-template-columns:repeat(4,minmax(0,1fr)); gap:16px; }
.info-grid, .hint-grid { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:12px; }
.summary-split { display:flex; align-items:center; justify-content:space-between; gap:14px; margin-top:14px; padding-top:14px; border-top:1px solid #e7eef8; }
.summary-trend { font-size:13px; font-weight:700; color:#1f2a44; }
.summary-note { font-size:12.5px; color:#6b7280; }
.board-group { position:relative; margin-top:10px; border:1px solid #d7e2f1; border-radius:16px; overflow:hidden; background:linear-gradient(180deg,rgba(255,255,255,.985) 0%,rgba(246,249,255,.98) 100%); box-shadow:0 10px 18px rgba(15,23,42,.05), 0 1px 3px rgba(15,23,42,.035); }
.board-group::before { content:''; position:absolute; inset:0 0 auto 0; height:3px; background:linear-gradient(90deg, rgba(37,99,235,.9) 0%, rgba(124,58,237,.82) 52%, rgba(14,165,233,.82) 100%); }
.board-head { display:flex; justify-content:space-between; align-items:center; padding:8px 10px 7px; background:linear-gradient(180deg,#ffffff 0%,#f7faff 100%); border-bottom:1px solid #e6ebf5; gap:8px; box-shadow:inset 0 1px 0 rgba(255,255,255,.88); position:sticky; top:0; z-index:4; }
.board-head-actions { display:flex; align-items:center; gap:6px; flex-wrap:wrap; justify-content:flex-end; }
.board-import-mini { width:auto; padding:4px 8px; border-radius:999px; border:1px solid #99f6e4; background:#f0fdfa; color:#0f766e; font-weight:600; font-size:11px; box-shadow:none; }
.board-import-mini:hover { text-decoration:none; background:#ccfbf1; }
.board-title { display:flex; align-items:center; gap:6px; font-weight:600; color:#1f2a44; font-size:12px; line-height:1.15; letter-spacing:-.01em; }
.board-dot { width:7px; height:7px; border-radius:999px; display:inline-block; box-shadow:0 0 0 3px rgba(255,255,255,.92), 0 0 0 1px rgba(148,163,184,.18); }
.table-wrap { overflow:auto; background:linear-gradient(180deg,rgba(247,250,255,.94) 0%,rgba(255,255,255,.99) 26%,rgba(249,251,255,.98) 100%); }
.table-wrap-collapsed { max-height:320px; overflow:auto; }
.table-wrap-collapsed.is-expanded { max-height:720px; }
.lane-toggle { width:auto; min-width:0; padding:4px 8px; border-radius:999px; background:#ffffff; border:1px solid #cfe0ff; color:#1d4ed8; font-weight:600; font-size:11px; display:inline-flex; align-items:center; gap:5px; }
.lane-toggle-global { box-shadow:none; }
.lane-toggle-label { white-space:nowrap; }
.lane-toggle-count { display:inline-flex; align-items:center; justify-content:center; min-width:18px; height:18px; padding:0 5px; border-radius:999px; background:#dbeafe; color:#1d4ed8; font-size:9px; font-weight:600; }
.board-head-metrics { display:flex; align-items:center; gap:5px; flex-wrap:wrap; }
.stage-stat { display:inline-grid; gap:1px; min-width:52px; padding:4px 6px; border-radius:10px; background:#fff; border:1px solid #dde7f3; box-shadow:none; }
.stage-stat-value { font-size:11px; font-weight:600; color:#0f172a; line-height:1; }
.stage-stat-label { font-size:8px; font-weight:600; letter-spacing:.06em; text-transform:uppercase; color:#64748b; }
table { width:100%; border-collapse:separate; border-spacing:0; min-width:1120px; }
th, td { text-align:left; padding:7px 7px; border-bottom:1px solid #edf2f8; vertical-align:top; background:transparent; }
th { color:#667085; font-size:8.5px; font-weight:500; text-transform:none; letter-spacing:.015em; line-height:1.2; background:rgba(248,250,252,.95); position:sticky; top:0; z-index:3; backdrop-filter:blur(6px); white-space:nowrap; }
tbody tr:nth-child(even) td { background:rgba(248,250,252,.64); }
tr:hover td { background:#f3f8ff; }
.management-top-strip { margin-top:0; margin-bottom:12px; }
.management-top-strip-compact { padding:11px 14px; border-radius:16px; }
.management-summary-grid { margin-top:12px; }
.management-summary-card { min-height:0; padding:18px 18px 16px; }
.management-hero-shell { display:block; padding:16px 18px; border-radius:18px; border:1px solid #dbe7f5; background:#fff; box-shadow:0 8px 20px rgba(15,23,42,.05); }
.management-hero-copy { display:grid; gap:12px; align-content:start; }
.management-hero-kicker-row { display:flex; align-items:center; justify-content:space-between; gap:10px; flex-wrap:wrap; }
.management-hero-title-row { display:flex; align-items:flex-start; justify-content:space-between; gap:16px; flex-wrap:wrap; }
.management-hero-heading { display:grid; gap:8px; min-width:0; }
.management-hero-title { margin:0; font-size:28px; line-height:1.04; letter-spacing:-.04em; color:#0f172a; }
.management-hero-sub { color:#475467; font-size:14px; line-height:1.55; max-width:760px; }
.management-hero-pills { display:flex; flex-wrap:wrap; gap:8px; }
.management-hero-summary { display:grid; gap:3px; min-width:170px; padding:10px 12px; border-radius:14px; border:1px solid #e2e8f0; background:#f8fafc; }
.management-hero-summary span { color:#64748b; font-size:10px; font-weight:800; letter-spacing:.08em; text-transform:uppercase; }
.management-hero-summary strong { font-size:26px; line-height:1; color:#0f172a; letter-spacing:-.04em; }
.management-hero-summary small { color:#475467; font-size:12px; }
.management-hero-meta-strip { display:grid; grid-template-columns:repeat(3,minmax(0,1fr)); gap:10px; margin-top:0; }
.management-hero-meta-card { display:grid; gap:4px; padding:12px 13px; border-radius:14px; border:1px solid #e2e8f0; background:#f8fafc; box-shadow:none; }
.management-hero-meta-card span { color:#64748b; font-size:10px; font-weight:800; letter-spacing:.08em; text-transform:uppercase; }
.management-hero-meta-card strong { color:#0f172a; font-size:15px; font-weight:800; letter-spacing:-.02em; }
.management-hero-meta-card small { color:#64748b; font-size:12px; }
.management-hero-stats { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:10px; }
.management-hero-stats-compact { align-content:start; }
.management-hero-stats-users { grid-auto-rows:minmax(0,1fr); }
.management-hero-stat { display:grid; gap:4px; padding:14px 15px; border-radius:18px; border:1px solid #dbe7f5; background:rgba(255,255,255,.9); box-shadow:inset 0 1px 0 rgba(255,255,255,.88), 0 10px 22px rgba(15,23,42,.05); }
.management-hero-stat span { color:#64748b; font-size:10px; font-weight:800; letter-spacing:.08em; text-transform:uppercase; }
.management-hero-stat strong { font-size:24px; line-height:1; font-weight:900; color:#0f172a; letter-spacing:-.04em; }
.management-hero-stat small { color:#64748b; font-size:12px; }
.management-hero-stat.emphasis { background:linear-gradient(180deg,#eff6ff 0%,#dbeafe 100%); border-color:#bfdbfe; }
.management-hero-stat.tone-soft { background:linear-gradient(180deg,#fffaf0 0%,#fff1d6 100%); border-color:#f6d59b; }
.management-toolbar-card { position:sticky; top:16px; z-index:5; box-shadow:0 14px 30px rgba(15,23,42,.08); border-radius:20px; padding:18px; background:linear-gradient(180deg,#ffffff 0%,#f8fbff 100%); border:1px solid #dbe7f5; }
.management-toolbar-card-tight { margin-top:0; padding:14px 16px; }
.management-toolbar-card-users { top:12px; border-radius:18px; }
.management-toolbar-head { display:flex; align-items:center; justify-content:space-between; gap:12px; margin-bottom:12px; flex-wrap:wrap; }
.management-toolbar-head-tight { margin-bottom:10px; }
.management-toolbar-shell { display:grid; gap:12px; }
.management-toolbar-row { display:flex; align-items:center; justify-content:space-between; gap:10px; flex-wrap:wrap; }
.management-toolbar-row-primary { padding-bottom:2px; }
.management-toolbar-row-secondary { padding-top:2px; }
.management-toolbar-row-secondary-users { align-items:center; gap:12px; }
.management-segment-row { display:flex; flex-wrap:wrap; gap:8px; }
.management-toolbar-summary { display:flex; flex-wrap:wrap; gap:8px; justify-content:flex-end; }
.management-toolbar-inline-meta { display:grid; gap:3px; min-width:0; flex:1; }
.management-toolbar-inline-label { font-size:10px; font-weight:800; letter-spacing:.08em; text-transform:uppercase; color:#64748b; }
.management-toolbar-inline-copy { color:#475467; font-size:12px; }
.management-filter-grid { display:grid; grid-template-columns:minmax(280px,1.55fr) repeat(3,minmax(170px,.7fr)) auto; gap:12px; align-items:end; }
.management-filter-grid-users { gap:10px; }
.management-filter-field { min-width:0; }
.management-filter-search input { font-size:14px; }
.management-inline-search { max-width:360px; }
.management-toolbar-note { color:#64748b; font-size:12px; }
.management-table-hero { margin-top:16px; }
.management-table-head { padding-top:15px; padding-bottom:13px; }
.management-bulk-bar { margin-top:10px; display:flex; align-items:center; justify-content:space-between; gap:10px; padding:8px 10px; border-radius:12px; background:#eff6ff; border:1px solid #bfdbfe; flex-wrap:nowrap; overflow:auto hidden; }
.management-bulk-summary { display:flex; align-items:center; gap:8px; flex-wrap:nowrap; white-space:nowrap; }
.management-bulk-summary .sub { margin-top:0; font-size:12px; white-space:nowrap; }
.management-bulk-actions { display:flex; align-items:center; justify-content:flex-end; gap:6px; flex-wrap:nowrap; white-space:nowrap; margin-left:auto; }
.management-bulk-actions select { width:auto; min-width:130px; padding:7px 10px; }
.management-bulk-actions .ghost-link { padding:7px 10px; font-size:12px; width:auto; min-width:0; white-space:nowrap; }
.management-danger-link { border-color:#fecaca; background:#fef2f2; color:#b91c1c; }
.management-row-pending { opacity:.72; }
.client-spotlight-shell { position:relative; overflow:hidden; background:linear-gradient(180deg,#ffffff 0%,#f6f9ff 54%,#edf4ff 100%); border-color:#cfe0ff; box-shadow:0 18px 36px rgba(37,99,235,.08); }
.client-spotlight-shell::before { content:''; position:absolute; inset:0 0 auto 0; height:5px; background:linear-gradient(90deg,#2563eb 0%,#4f46e5 45%,#0ea5e9 100%); }
.client-spotlight-grid { display:grid; grid-template-columns:repeat(3,minmax(0,1fr)); gap:14px; }
.client-spotlight-card { display:grid; gap:10px; padding:18px; border:1px solid #d7e6fb; border-radius:20px; background:linear-gradient(180deg,rgba(255,255,255,.98) 0%,rgba(244,248,255,.98) 100%); box-shadow:inset 0 1px 0 rgba(255,255,255,.9), 0 16px 28px rgba(15,23,42,.07); color:#0f172a; position:relative; overflow:hidden; }
.client-spotlight-card::after { content:''; position:absolute; right:-18px; top:-18px; width:84px; height:84px; border-radius:999px; background:radial-gradient(circle, rgba(37,99,235,.12) 0%, rgba(37,99,235,0) 72%); }
.client-spotlight-card:hover { text-decoration:none; transform:translateY(-2px); box-shadow:inset 0 1px 0 rgba(255,255,255,.9), 0 22px 34px rgba(37,99,235,.12); }
.client-spotlight-top { display:flex; align-items:flex-start; justify-content:space-between; gap:10px; }
.client-spotlight-title { font-size:19px; font-weight:900; letter-spacing:-.03em; color:#0f172a; }
.client-spotlight-meta { color:#64748b; font-size:13px; }
.client-spotlight-contact { color:#1e293b; font-size:13px; font-weight:800; }
.client-directory-grid { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:18px; }
.client-directory-card { display:grid; gap:14px; padding:20px; border:1px solid #d7e6fb; border-radius:22px; background:linear-gradient(180deg,rgba(255,255,255,.99) 0%,rgba(245,249,255,.99) 100%); box-shadow:inset 0 1px 0 rgba(255,255,255,.92), 0 18px 30px rgba(15,23,42,.07); cursor:pointer; position:relative; overflow:hidden; }
.client-directory-card::before { content:''; position:absolute; inset:0 0 auto 0; height:4px; background:linear-gradient(90deg,rgba(37,99,235,.92) 0%, rgba(14,165,233,.88) 100%); opacity:.95; }
.client-directory-card:hover { box-shadow:inset 0 1px 0 rgba(255,255,255,.92), 0 24px 36px rgba(37,99,235,.12); transform:translateY(-2px); }
.client-directory-head { display:flex; align-items:flex-start; justify-content:space-between; gap:12px; }
.client-directory-title-row { display:flex; align-items:center; gap:10px; flex-wrap:wrap; }
.client-directory-body { display:grid; grid-template-columns:repeat(3,minmax(0,1fr)); gap:12px; }
.client-directory-block { display:grid; gap:4px; padding:13px 14px; border:1px solid #e3ecf8; border-radius:16px; background:rgba(255,255,255,.92); box-shadow:inset 0 1px 0 rgba(255,255,255,.88); }
.client-directory-actions { display:flex; align-items:center; justify-content:flex-end; gap:8px; flex-wrap:wrap; padding-top:4px; }
.management-primary-link { font-weight:800; color:#172554; font-size:15px; letter-spacing:-.01em; }
.management-secondary-text { font-size:12.5px; color:#6b7280; line-height:1.35; }
.management-cell-strong { color:#0f172a; font-weight:700; }
.management-table-users { border-color:#d6e2f0; border-radius:18px; box-shadow:0 10px 24px rgba(15,23,42,.05); }
.management-table-users::before { background:#dbeafe; }
.management-table-users .table-wrap { background:#fff; }
.management-table-users table { min-width:1180px; }
.management-table-users th { padding-top:14px; padding-bottom:14px; background:#f8fafc; color:#667085; font-size:10px; font-weight:800; letter-spacing:.08em; text-transform:uppercase; border-bottom:1px solid #e2e8f0; }
.management-table-users td { padding-top:16px; padding-bottom:16px; border-bottom:1px solid #e9eef5; }
.management-user-cell { display:grid; gap:7px; }
.management-user-identity { display:grid; gap:4px; }
.management-row-topline-tight { gap:8px; }
.management-user-contact { display:grid; gap:3px; }
.management-user-micro { display:flex; flex-wrap:wrap; gap:6px; }
.management-user-micro span { display:inline-flex; align-items:center; padding:4px 8px; border-radius:999px; background:#f8fafc; border:1px solid #e2e8f0; color:#64748b; font-size:11px; font-weight:700; }
.management-user-pill-stack { display:flex; align-items:flex-start; gap:6px; flex-wrap:wrap; }
.management-mini-note { display:inline-flex; align-items:center; padding:4px 8px; border-radius:999px; background:#f8fafc; border:1px solid #e2e8f0; color:#64748b; font-size:11px; font-weight:700; }
.management-access-cell, .management-status-stack { display:grid; gap:6px; }
.management-access-badge { display:inline-flex; align-items:center; width:max-content; max-width:100%; padding:6px 10px; border-radius:999px; font-size:11px; font-weight:800; letter-spacing:.04em; text-transform:uppercase; border:1px solid transparent; }
.management-access-badge.is-mapped { background:#ecfdf3; border-color:#a7f3d0; color:#166534; }
.management-access-badge.is-unmapped { background:#fff7ed; border-color:#fdba74; color:#c2410c; }
.management-cell-caption { color:#64748b; font-size:11px; line-height:1.4; }
.management-user-row td { vertical-align:middle; }
.management-user-row td:first-child { min-width:260px; }
.management-user-row:hover td { background:#f5f9ff; }
.management-user-row:hover .management-primary-link { color:#1d4ed8; }
.board-row-clickable td { cursor:pointer; }
.board-row-clickable:hover td { background:#eef6ff; }
.board-row-clickable:hover td.sticky-col { background:#eef6ff; }
.management-primary-link { font-weight:800; color:#0f172a; }
.management-primary-link:hover { color:#1d4ed8; text-decoration:none; }
.management-toast { position:fixed; right:20px; bottom:24px; z-index:40; padding:12px 14px; border-radius:12px; box-shadow:0 16px 32px rgba(15,23,42,.16); font-size:13px; font-weight:700; display:flex; align-items:center; gap:10px; }
.management-toast.success { background:#ecfdf3; border:1px solid #a7f3d0; color:#166534; }
.management-toast.error { background:#fef2f2; border:1px solid #fecaca; color:#991b1b; }
.board-row, .queue-row { cursor:pointer; transition:transform .14s ease, box-shadow .14s ease, background .14s ease; }
.board-row td { line-height:1.18; }
.board-row:hover td:first-child, .queue-row:hover td:first-child { box-shadow:inset 2px 0 0 rgba(37,99,235,.2); }
.board-row.active td, .queue-row.active td { background:linear-gradient(180deg,#eff5ff 0%,#dbeafe 100%); border-bottom-color:#bfd5ff; box-shadow:inset 0 1px 0 rgba(255,255,255,.88), inset 4px 0 0 #2563eb; }
.board-row.active .sticky-col, .queue-row.active .sticky-col { background:linear-gradient(180deg,#eff5ff 0%,#dbeafe 100%); }
.board-row.active td:last-child, .queue-row.active td:last-child { box-shadow:inset 0 1px 0 rgba(255,255,255,.88), inset 4px 0 0 #2563eb, inset -1px 0 0 rgba(37,99,235,.08); }
.focused-td { position:relative; }
.focused-td::after { content:''; position:absolute; inset:2px 3px; border:1px solid rgba(37,99,235,.2); border-radius:9px; pointer-events:none; }
.focused-cell { position:relative; }
.focused-row-kicker { display:inline-flex; align-items:center; gap:4px; margin-bottom:5px; padding:3px 7px; border-radius:999px; background:linear-gradient(90deg,#dbeafe 0%,#ede9fe 100%); color:#1d4ed8; font-size:9px; font-weight:700; letter-spacing:.045em; text-transform:uppercase; box-shadow:none; }
.focus-ring { display:inline-flex; align-items:center; gap:5px; padding:3px 7px; border-radius:999px; background:#1d4ed8; color:#fff; font-size:9px; font-weight:700; letter-spacing:.035em; text-transform:uppercase; box-shadow:none; }
.focus-panel-card { border:1px solid #bfd5ff; background:linear-gradient(180deg,#ffffff 0%,#f3f8ff 100%); box-shadow:var(--shadow-focus); }
.board-toolbar-card { margin-top:16px; }
.board-strip { margin-top:6px; padding:7px 10px; border-radius:12px; border:1px solid #dbe7f5; background:linear-gradient(180deg,#ffffff 0%,#f8fbff 100%); display:flex; align-items:center; justify-content:space-between; gap:8px; }
.board-strip-priority { margin-top:0; margin-bottom:6px; position:sticky; top:0; z-index:5; box-shadow:0 8px 16px rgba(15,23,42,.05); }
.board-strip-main { display:grid; gap:1px; }
.board-strip-title { font-size:13px; font-weight:600; color:#0f172a; }
.board-strip-sub { color:#64748b; font-size:11px; line-height:1.25; }
.board-strip-meta { display:flex; flex-wrap:wrap; gap:5px; align-items:center; }
.board-strip-pill { display:inline-flex; align-items:center; padding:3px 7px; border-radius:999px; background:#f8fafc; border:1px solid #e2e8f0; color:#475467; font-size:10px; font-weight:500; }
.board-strip-pill.active { background:#dbeafe; border-color:#93c5fd; color:#1d4ed8; }
.board-import-cta { width:auto; display:inline-flex; align-items:center; gap:10px; padding:10px 14px; border-radius:16px; border:1px solid #99f6e4; background:linear-gradient(135deg,#ecfeff 0%,#ccfbf1 52%,#f0fdfa 100%); color:#115e59; box-shadow:0 16px 32px rgba(13,148,136,.18); }
.board-import-cta-badge { display:inline-flex; align-items:center; justify-content:center; min-width:52px; padding:8px 10px; border-radius:999px; background:#0f766e; color:#fff; font-size:11px; font-weight:900; letter-spacing:.08em; text-transform:uppercase; }
.board-import-cta-copy { display:grid; gap:2px; text-align:left; }
.board-import-cta-copy strong { font-size:14px; line-height:1.1; }
.board-import-cta-copy small { color:#0f766e; font-size:11px; font-weight:700; }
.table-compact th, .table-compact td { padding:6px 6px; font-size:10.5px; }
.table-compact td .sub, .table-compact td .people-meta, .table-compact td .text-meta-xs { font-size:10px; line-height:1.18; }
.table-compact .text-title-link, .table-compact .compact-name { font-size:11px; font-weight:500; }
.table-compact .badge-row { gap:3px; }
.table-compact .stack-md, .table-compact .stack-sm { gap:3px; }
.sticky-col { position:sticky; background:#fff; z-index:2; box-shadow:1px 0 0 #edf1f7; }
.sticky-1 { left:0; width:34px; min-width:34px; }
.sticky-2 { left:36px; min-width:112px; width:112px; }
.sticky-3 { left:148px; min-width:122px; width:122px; }
.signal { display:inline-flex; align-items:center; padding:2px 6px; border-radius:999px; font-size:9px; font-weight:600; margin:1px 3px 1px 0; line-height:1.1; letter-spacing:.005em; border:1px solid rgba(15,23,42,.05); box-shadow:none; }
.signal::before { content:''; width:4px; height:4px; border-radius:999px; margin-right:4px; background:currentColor; box-shadow:0 0 0 1.5px rgba(255,255,255,.62); }
.signal.red { background:#feecee; color:#c1124f; border-color:#f9c6d3; }
.signal.green { background:#e3fbec; color:#0f9f6e; border-color:#b6efd0; }
.signal.blue { background:#e9f1ff; color:#245bdb; border-color:#cbdcff; }
.signal.amber { background:#fff4e1; color:#b86a00; border-color:#f3d19b; }
.signal.slate { background:#f2f5f9; color:#475467; border-color:#dde4ee; }
.board-cockpit { position:relative; overflow:hidden; padding:20px; border-radius:24px; background:linear-gradient(180deg,#fdfefe 0%,#f3f8ff 58%,#edf4ff 100%); border:1px solid #bfd5ff; box-shadow:0 0 0 1px rgba(255,255,255,.76) inset, 0 26px 54px rgba(37,99,235,.12); }
.board-cockpit::before { content:''; position:absolute; inset:0 0 auto 0; height:5px; background:linear-gradient(90deg,#2563eb 0%, #7c3aed 50%, #0ea5e9 100%); }
.board-cockpit-hero { display:grid; grid-template-columns:minmax(0,1.6fr) minmax(300px,.95fr); gap:18px; align-items:stretch; }
.board-cockpit-copy { display:grid; gap:10px; }
.board-cockpit-kicker { display:inline-flex; align-items:center; width:max-content; padding:6px 10px; border-radius:999px; background:#dbeafe; color:#1e40af; font-size:11px; font-weight:800; letter-spacing:.08em; text-transform:uppercase; }
.board-cockpit-title { margin:0; font-size:28px; line-height:1.05; letter-spacing:-.04em; color:#0f172a; }
.board-cockpit-subtitle { max-width:700px; color:#475467; font-size:14px; }
.board-cockpit-chip-row { display:flex; flex-wrap:wrap; gap:8px; margin-top:4px; }
.board-cockpit-focus { display:grid; gap:12px; padding:16px; border-radius:20px; border:1px solid #d7e6fb; background:linear-gradient(180deg,rgba(255,255,255,.94) 0%,rgba(239,246,255,.9) 100%); box-shadow:inset 0 1px 0 rgba(255,255,255,.9), 0 14px 28px rgba(15,23,42,.07); }
.board-cockpit-focus.is-active { border-color:#a9c8ff; box-shadow:inset 0 1px 0 rgba(255,255,255,.9), 0 18px 32px rgba(37,99,235,.12); }
.board-cockpit-focus-label { color:#64748b; font-size:11px; font-weight:800; letter-spacing:.08em; text-transform:uppercase; }
.board-cockpit-focus-main { display:flex; align-items:flex-start; justify-content:space-between; gap:12px; }
.board-cockpit-focus-title { font-size:20px; font-weight:900; color:#0f172a; letter-spacing:-.03em; }
.board-cockpit-focus-meta { margin-top:4px; color:#475467; font-size:13px; }
.board-cockpit-focus-rail { display:grid; grid-template-columns:repeat(3,minmax(0,1fr)); gap:10px; }
.board-cockpit-focus-rail > div { display:grid; gap:4px; padding:10px 12px; border-radius:14px; background:rgba(255,255,255,.76); border:1px solid #dbe7f5; }
.board-cockpit-focus-rail span { color:#64748b; font-size:10px; font-weight:800; letter-spacing:.08em; text-transform:uppercase; }
.board-cockpit-focus-rail strong { font-size:13px; line-height:1.35; color:#0f172a; }
.board-cockpit-signal-row { display:flex; flex-wrap:wrap; gap:6px; }
.board-cockpit-empty { font-size:14px; color:#475467; line-height:1.5; }
.muted-rail strong { color:#1f2937; }
.board-cockpit-stats { display:grid; grid-template-columns:repeat(4,minmax(0,1fr)); gap:12px; margin-top:18px; }
.cockpit-stat-tile { display:grid; gap:8px; padding:16px; border-radius:18px; background:rgba(255,255,255,.8); border:1px solid #dce8f8; box-shadow:0 12px 24px rgba(15,23,42,.05); }
.cockpit-stat-tile.emphasis { background:linear-gradient(180deg,#eff6ff 0%,#dbeafe 100%); border-color:#bfdbfe; }
.cockpit-stat-label { color:#64748b; font-size:11px; font-weight:800; letter-spacing:.08em; text-transform:uppercase; }
.cockpit-stat-value { font-size:34px; line-height:1; font-weight:900; color:#0f172a; letter-spacing:-.04em; }
.cockpit-stat-note { color:#475467; font-size:13px; }
.board-cockpit-state-rail { display:grid; grid-template-columns:repeat(3,minmax(0,1fr)); gap:10px; margin-top:16px; }
.status-banner-row { display:flex; flex-wrap:wrap; gap:10px; margin-top:16px; }
.status-banner { display:inline-grid; gap:4px; min-width:160px; padding:12px 14px; border-radius:16px; border:1px solid #e2e8f0; background:#fff; box-shadow:0 10px 22px rgba(15,23,42,.06); }
.status-banner .label { font-size:10px; }
.status-banner-value { font-size:14px; font-weight:800; color:#0f172a; }
.status-banner.blue { background:linear-gradient(180deg,#eef4ff 0%,#dbeafe 100%); border-color:#bfd5ff; }
.status-banner.amber { background:linear-gradient(180deg,#fff7e7 0%,#ffedd5 100%); border-color:#f4c98c; }
.status-banner.red { background:linear-gradient(180deg,#fff1f2 0%,#ffe4e6 100%); border-color:#f8b4c0; }
.custom-cell { display:grid; gap:4px; min-width:118px; }
.custom-cell-summary { display:flex; align-items:center; justify-content:space-between; gap:5px; cursor:pointer; list-style:none; min-height:22px; border-radius:10px; padding:4px 6px; transition:background .16s ease, box-shadow .16s ease, transform .16s ease; }
.custom-cell-summary:hover { background:#eef4ff; box-shadow:inset 0 0 0 1px #dbe7ff; }
.compact-identity { display:flex; align-items:center; gap:6px; min-width:0; }
.compact-avatar { width:18px; height:18px; border-radius:6px; display:inline-flex; align-items:center; justify-content:center; background:#e7efff; color:#155eef; font-size:8px; font-weight:600; flex:0 0 auto; }
.compact-avatar.empty { background:#e5e7eb; color:#6b7280; }
.compact-name { font-weight:500; color:#1f2a44; line-height:1.15; font-size:10.5px; }
${renderInlineEditorStyles()}
.file-chip-list { display:flex; flex-wrap:wrap; gap:4px; }
.file-chip { display:inline-flex; align-items:center; padding:3px 7px; border-radius:999px; background:#eff6ff; border:1px solid #bfdbfe; color:#1d4ed8; font-size:9px; font-weight:500; text-decoration:none; }
@media (max-width: 1100px) { .page-header { flex-direction:column; } .toolbar { grid-template-columns: repeat(2, minmax(0, 1fr)); } .controls-bar { grid-template-columns:1fr; } .summary-grid { grid-template-columns:1fr; } .board-cockpit-hero, .board-cockpit-stats, .board-cockpit-state-rail, .client-spotlight-grid, .client-directory-grid, .client-directory-body, .case-setup-grid, .new-case-page-layout, .management-hero-shell, .management-hero-stats, .management-hero-meta-strip { grid-template-columns:1fr; } .board-hero { flex-direction:column; align-items:flex-start; } .board-hero-meta { grid-template-columns:1fr; width:100%; } .board-controls-inline-top, .board-controls-inline-meta { grid-template-columns:1fr; display:grid; width:100%; } .toolbar-shell-inline { grid-template-columns:repeat(2, minmax(0,1fr)); } .management-toolbar-head, .client-directory-head, .management-toolbar-row, .management-hero-title-row, .management-hero-kicker-row { flex-direction:column; align-items:flex-start; } .management-filter-grid { grid-template-columns:repeat(2,minmax(0,1fr)); } .management-inline-search { max-width:none; width:100%; } .client-directory-actions { justify-content:flex-start; } .management-toolbar-card { position:static; } .new-case-page-rail { position:static; } }
@media (max-width: 1100px) { .app { grid-template-columns: 1fr; } .sidebar { display:none; } }
@media (max-width: 760px) { .toolbar { grid-template-columns:1fr; } .main { padding:12px 16px 24px; } .board-head { flex-direction:column; align-items:flex-start; } .type-grid { grid-template-columns:1fr; } .drawer-head { flex-direction:column; } .drawer-close { width:100%; } .board-cockpit { padding:16px; } .board-cockpit-title { font-size:24px; } .board-cockpit-focus-main, .board-cockpit-focus-rail, .two-col, .two-up, .three-col, .four-col, .info-grid, .hint-grid, .case-intake-grid, .new-case-page-layout, .management-filter-grid, .management-hero-stats { grid-template-columns:1fr; display:grid; } .board-hero-title { font-size:26px; } .toolbar-shell-inline, .board-controls-inline-meta { grid-template-columns:1fr; } .client-directory-card, .client-spotlight-card, .management-hero-shell { padding:14px; border-radius:14px; } .drawer-body-intake, .drawer-foot-intake, .new-case-actionbar { padding-left:16px; padding-right:16px; } .new-case-intro-title, .management-hero-title { font-size:24px; } .case-ready-main { grid-template-columns:1fr; display:grid; } .case-ready-meter { text-align:left; } .new-case-actionbar-actions { align-items:flex-start; flex-direction:column; } .case-ready-row, .compact-rail-head, .compact-rail-row { flex-direction:column; align-items:flex-start; } }
.board-summary-cell { display:flex; flex-direction:column; gap:4px; min-width:120px; }
.board-summary-top { display:flex; gap:4px; flex-wrap:wrap; }
.board-summary-sub { color:#5f6b7a; font-size:10px; line-height:1.2; }
.summary-pill { display:inline-flex; align-items:center; border-radius:999px; padding:2px 6px; font-size:9px; font-weight:600; letter-spacing:0.015em; }
.summary-pill-blue { background:#e8f1ff; color:#2457d6; }
.summary-pill-green { background:#e7f7ef; color:#117a43; }
.summary-pill-gold { background:#fff4d6; color:#9a6700; }
.section-block-head { display:flex; justify-content:space-between; align-items:flex-end; gap:12px; margin:18px 0 10px; }
.detail-item-card { border:1px solid #e8eef7; background:linear-gradient(180deg,#ffffff 0%,#f8fbff 100%); box-shadow:0 8px 20px rgba(15,23,42,.04); }
.detail-item-summary { display:flex; justify-content:space-between; align-items:flex-start; gap:16px; cursor:pointer; list-style:none; }
.detail-item-summary::-webkit-details-marker { display:none; }
.detail-item-badges { display:flex; gap:6px; flex-wrap:wrap; align-items:center; justify-content:flex-end; }
.detail-item-meta { margin-top:6px; color:#667085; font-size:11px; }
.detail-item-note { margin-top:8px; color:#475467; font-size:12px; line-height:1.45; max-width:560px; }
.detail-item-edit-hint { color:#155eef; font-size:11px; font-weight:700; }
.header-summary-strip { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:12px; margin-top:14px; }
.header-summary-card { padding:12px 14px; border-radius:14px; border:1px solid #dbe7ff; background:linear-gradient(180deg,#f8fbff 0%,#eef4ff 100%); box-shadow:inset 0 1px 0 rgba(255,255,255,.8); }
.header-summary-value { margin-top:4px; font-size:26px; line-height:1; font-weight:900; color:#0f172a; letter-spacing:-.04em; }
.quick-link-card { display:block; color:inherit; text-decoration:none; transition:transform .16s ease, box-shadow .16s ease, border-color .16s ease; }
.quick-link-card:hover { text-decoration:none; transform:translateY(-1px); border-color:#93c5fd; box-shadow:0 14px 28px rgba(37,99,235,.14); }
.header-summary-jump { margin-top:10px; color:#155eef; font-size:12px; font-weight:700; }
.detail-audit-table { margin-top:14px; border-top:1px dashed #d0d9e8; padding-top:12px; }
.detail-audit-table summary { cursor:pointer; list-style:none; color:#475467; font-size:12px; font-weight:700; }
.detail-audit-table summary::-webkit-details-marker { display:none; }
.detail-audit-table .card { margin-top:10px; box-shadow:none; border-color:#edf2f7; background:#fcfdff; }
.management-users-toolbar-single { padding: 16px 18px; }
.management-users-strip-root { display:block; }
.management-users-strip-main { display:grid; gap:12px; }
.management-users-strip-row { display:flex; flex-wrap:wrap; gap:12px; align-items:center; }
.management-users-strip-row-primary { flex-wrap:nowrap; }
.management-users-strip-row-secondary { align-items:flex-start; }
.management-users-strip .management-segment-row { display:flex; flex-wrap:wrap; gap:8px; align-items:center; flex:0 0 auto; }
.management-users-strip-search { flex:1 1 320px; min-width:260px; }
.management-users-strip select { min-width: 170px; flex:0 1 190px; }
.management-users-apply { width:auto; min-width:110px; flex:0 0 auto; white-space:nowrap; }
.management-users-admin-link { display:inline-flex; align-items:center; min-height:44px; white-space:nowrap; flex:0 0 auto; }
.management-users-strip-summary { display:flex; flex:1 1 360px; flex-wrap:wrap; gap:8px; align-items:center; justify-content:flex-end; min-width:280px; }
.management-user-row .management-action-cell { display:flex; flex-wrap:wrap; gap:10px; align-items:center; }
.management-user-row .management-action-cell .ghost-link { white-space: nowrap; }
.management-user-cell, .management-user-contact, .management-access-cell, .management-status-stack { gap: 6px; }
.management-user-micro { display:flex; flex-wrap:wrap; gap:8px; }
.management-user-pill-stack { display:flex; flex-wrap:wrap; gap:6px; align-items:center; }
@media (max-width: 1200px) {
  .management-users-strip-row-primary { flex-wrap:wrap; }
  .management-users-strip-summary { justify-content:flex-start; min-width:0; }
}
@media (max-width: 820px) {
  .management-users-strip-row,
  .management-users-strip-row-secondary { align-items:stretch; }
  .management-users-strip .management-segment-row,
  .management-users-strip-search,
  .management-users-strip select,
  .management-users-apply,
  .management-users-admin-link,
  .management-users-strip-summary { width:100%; min-width:0; }
}
`;
}

module.exports = {
  renderAppStyles,
};
