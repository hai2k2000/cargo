function renderInlineEditorStyles() {
  return `
.custom-cell-summary::-webkit-details-marker { display:none; }
.custom-cell-edit { font-size:9px; color:#155eef; white-space:nowrap; font-weight:500; opacity:.72; }
.inline-board-editor:hover .custom-cell-edit, .inline-board-editor[open] .custom-cell-edit { opacity:1; }
.inline-board-editor[open] > .custom-cell-summary { background:#eff6ff; box-shadow:inset 0 0 0 1px #bfdbfe, 0 6px 18px rgba(37,99,235,.10); }
.inline-board-editor[open] { position:relative; z-index:3; }
.inline-board-editor-unified { background:#fff; border-radius:14px; min-width:180px; }
.inline-board-editor-unified[open] { padding:8px; border:1px solid #dbe7ff; box-shadow:0 16px 34px rgba(15,23,42,.10); min-width:260px; }
.custom-cell-form { display:grid; grid-template-columns:1fr auto; gap:6px; align-items:center; margin-top:6px; }
.custom-cell-form input, .custom-cell-form textarea, .custom-cell-form select { min-width:96px; }
.custom-cell-form textarea { min-height:60px; }
.custom-cell-form button { width:auto; min-width:88px; padding:6px 10px; white-space:nowrap; justify-self:end; }
.inline-editor-grid { display:grid; gap:8px; margin-top:8px; min-width:240px; }
.inline-form-compact { grid-template-columns:minmax(0,1fr); align-items:end; margin-top:0; }
.inline-form-compact button { display:none; }
.inline-field-grow { min-width:0; }
.inline-field-grow input, .inline-field-grow select { width:100%; min-width:0; }
.inline-editor-help { padding:4px 2px 0; }
.inline-saving { opacity:.55; pointer-events:none; }
.inline-save-ok > .custom-cell-summary { box-shadow:inset 0 0 0 1px #86efac, 0 6px 18px rgba(34,197,94,.14) !important; }
.inline-save-error > .custom-cell-summary { box-shadow:inset 0 0 0 1px #fca5a5, 0 6px 18px rgba(239,68,68,.16) !important; }
.inline-toast-stack { position:fixed; right:18px; bottom:18px; display:grid; gap:8px; z-index:50; }
.inline-toast { min-width:220px; max-width:320px; padding:10px 12px; border-radius:12px; background:#0f172a; color:#fff; box-shadow:0 14px 30px rgba(15,23,42,.24); font-size:12px; }
.inline-toast.success { background:#166534; }
.inline-toast.error { background:#b91c1c; }
`;
}

module.exports = { renderInlineEditorStyles };
