export const STYLE_TEXT = `
:where(.lsc-page, .lsc-editor-backdrop, .lsc-modal-backdrop, .lsc-drawer, .lsc-toast) {
  box-sizing: border-box;
  --lsc-blue: var(--dsw-alias-state-business-primary);
  --lsc-green: var(--dsw-alias-state-success-primary);
  --lsc-amber: var(--dsw-alias-state-warn-primary);
  --lsc-violet: var(--dsw-alias-state-done-primary);
  --lsc-border-control: color-mix(in srgb, var(--dsw-alias-label-secondary) 70%, transparent);
  --lsc-border-card: color-mix(in srgb, var(--dsw-alias-label-secondary) 56%, transparent);
  --lsc-border-soft: color-mix(in srgb, var(--dsw-alias-label-secondary) 27%, transparent);
  --lsc-blue-text: color-mix(in srgb, var(--lsc-blue) 58%, var(--dsw-alias-label-primary));
  --lsc-green-text: color-mix(in srgb, var(--lsc-green) 42%, var(--dsw-alias-label-primary));
  --lsc-amber-text: color-mix(in srgb, var(--lsc-amber) 42%, var(--dsw-alias-label-primary));
  --lsc-violet-text: color-mix(in srgb, var(--lsc-violet) 58%, var(--dsw-alias-label-primary));
  --lsc-error-text: color-mix(in srgb, var(--dsw-alias-state-error-primary) 75%, var(--dsw-alias-label-primary));
  --lsc-shadow-1: 0 1px 2px color-mix(in srgb, var(--dsw-alias-label-primary) 8%, transparent), 0 4px 12px color-mix(in srgb, var(--dsw-alias-label-primary) 5%, transparent);
  --lsc-shadow-2: 0 14px 38px color-mix(in srgb, var(--dsw-alias-label-primary) 18%, transparent);
  color: var(--dsw-alias-label-primary);
  font-family: inherit;
}
:where(.lsc-page, .lsc-editor-backdrop, .lsc-modal-backdrop, .lsc-drawer, .lsc-toast) *,
:where(.lsc-page, .lsc-editor-backdrop, .lsc-modal-backdrop, .lsc-drawer, .lsc-toast) *::before,
:where(.lsc-page, .lsc-editor-backdrop, .lsc-modal-backdrop, .lsc-drawer, .lsc-toast) *::after { box-sizing: border-box; }
:where(.lsc-page, .lsc-editor-backdrop, .lsc-modal-backdrop, .lsc-drawer, .lsc-toast) :where(button, input, select, textarea) { font: inherit; }
:where(.lsc-page, .lsc-editor-backdrop, .lsc-modal-backdrop, .lsc-drawer, .lsc-toast) :where(button, input, select, textarea):focus-visible {
  outline: var(--dsw-focus-ring-width, 2px) solid var(--dsw-focus-ring-color, var(--lsc-blue));
  outline-offset: 2px;
}
:where(.lsc-page, .lsc-editor-backdrop, .lsc-modal-backdrop) :where(input:not([type="file"]), select, textarea) {
  min-height: 34px;
  padding: 7px 10px;
  border: 1px solid var(--lsc-border-control);
  border-radius: 8px;
  color: var(--dsw-alias-label-primary);
  background: var(--dsw-alias-bg-layer-1);
  box-shadow: inset 0 1px 1px color-mix(in srgb, var(--dsw-alias-label-primary) 4%, transparent);
  transition: border-color 120ms ease, box-shadow 120ms ease;
}
:where(.lsc-page, .lsc-editor-backdrop, .lsc-modal-backdrop) :where(input:not([type="file"]), select, textarea):hover:not(:disabled) {
  border-color: color-mix(in srgb, var(--dsw-alias-label-secondary) 88%, transparent);
}
:where(.lsc-page, .lsc-editor-backdrop, .lsc-modal-backdrop) :where(input:not([type="file"]), select, textarea):focus-visible {
  border-color: var(--lsc-blue);
  box-shadow: 0 0 0 3px color-mix(in srgb, var(--lsc-blue) 22%, transparent);
}
:where(.lsc-page, .lsc-editor-backdrop, .lsc-modal-backdrop) textarea { resize: vertical; line-height: 1.55; }
:where(.lsc-page, .lsc-editor-backdrop, .lsc-modal-backdrop) :where(input, textarea)::placeholder {
  color: color-mix(in srgb, var(--dsw-alias-label-secondary) 78%, transparent);
}
.lsc-page {
  position: relative;
  width: 100%;
  max-width: 1220px;
  min-height: 100%;
  margin: 0 auto;
  padding: max(28px, var(--dsh-frame-top-clearance, 0px)) clamp(18px, 3.6vw, 42px) 72px;
  color: var(--dsw-alias-label-primary);
  background-color: var(--dsw-alias-bg-base);
  background-image:
    radial-gradient(1100px 390px at 4% -8%, color-mix(in srgb, var(--lsc-blue) 11%, transparent), transparent 72%),
    radial-gradient(900px 360px at 100% -10%, color-mix(in srgb, var(--lsc-violet) 8%, transparent), transparent 72%);
  background-repeat: no-repeat;
  overflow-y: auto;
}
.lsc-header { display: flex; align-items: flex-start; gap: 16px; }
.lsc-mark {
  flex: 0 0 auto;
  display: grid;
  place-items: center;
  width: 56px;
  height: 56px;
  border: 1px solid color-mix(in srgb, var(--lsc-blue) 42%, var(--lsc-border-card));
  border-radius: 17px;
  color: var(--lsc-blue);
  background: linear-gradient(145deg, color-mix(in srgb, var(--lsc-blue) 16%, var(--dsw-alias-bg-layer-1)), color-mix(in srgb, var(--lsc-violet) 10%, var(--dsw-alias-bg-layer-1)));
  box-shadow: 0 8px 22px color-mix(in srgb, var(--lsc-blue) 14%, transparent), var(--lsc-shadow-1);
}
.lsc-header-copy { min-width: 0; flex: 1; }
.lsc-header h1 { margin: 0; font-size: clamp(24px, 2.4vw, 32px); line-height: 1.15; letter-spacing: -0.025em; font-weight: 700; }
.lsc-identity-line { margin-top: 6px; }
.lsc-identity-line code, .lsc-fullname, .lsc-skill-fullname { font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; }
.lsc-identity-line code {
  padding: 2px 8px;
  border: 1px solid var(--lsc-border-soft);
  border-radius: 6px;
  color: var(--dsw-alias-label-secondary);
  background: color-mix(in srgb, var(--lsc-blue) 4%, var(--dsw-alias-bg-layer-1));
  font-size: 12px;
}
.lsc-header-copy p { max-width: 78ch; margin: 10px 0 0; color: var(--dsw-alias-label-secondary); font-size: 13.5px; line-height: 1.65; }
.lsc-header-actions { flex: 0 0 auto; padding-top: 6px; }
.lsc-nav { display: flex; align-items: center; justify-content: space-between; gap: 16px; flex-wrap: wrap; margin-top: 22px; padding-bottom: 10px; border-bottom: 1px solid var(--lsc-border-soft); }
.lsc-tabs {
  display: flex;
  align-items: center;
  gap: 3px;
  padding: 4px;
  border: 1px solid var(--lsc-border-soft);
  border-radius: 12px;
  background: var(--dsw-alias-bg-layer-1);
  box-shadow: var(--lsc-shadow-1);
}
.lsc-tab {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  padding: 6px 11px;
  margin: 0;
  border: 1px solid transparent;
  border-radius: 8px;
  color: var(--dsw-alias-label-secondary);
  background: transparent;
  cursor: pointer;
  font-size: 13px;
  font-weight: 550;
  line-height: 1.35;
  transition: background 120ms ease, border-color 120ms ease, color 120ms ease;
}
.lsc-tab:hover { color: var(--dsw-alias-label-primary); background: color-mix(in srgb, var(--lsc-blue) 6%, var(--dsw-alias-bg-layer-1)); }
.lsc-tab-active {
  color: var(--dsw-alias-label-primary);
  border-color: color-mix(in srgb, var(--lsc-blue) 46%, var(--lsc-border-card));
  background: color-mix(in srgb, var(--lsc-blue) 10%, var(--dsw-alias-bg-layer-1));
  box-shadow: var(--lsc-shadow-1);
  font-weight: 650;
}
.lsc-tab-count {
  display: inline-grid;
  min-width: 20px;
  height: 19px;
  padding: 0 5px;
  place-items: center;
  border: 1px solid var(--lsc-border-soft);
  border-radius: 20px;
  color: var(--dsw-alias-label-secondary);
  background: var(--dsw-alias-bg-layer-2);
  font-size: 11px;
  font-weight: 600;
}
.lsc-nav-right { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; }
.lsc-workspace-select { display: flex; align-items: center; gap: 7px; color: var(--dsw-alias-label-secondary); font-size: 12.5px; }
.lsc-workspace-select select { max-width: 230px; min-height: 30px; padding: 3px 24px 3px 8px; font-size: 12.5px; }
.lsc-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  min-height: 34px;
  padding: 5px 12px;
  border: 1px solid var(--lsc-border-control);
  border-radius: 8px;
  color: var(--dsw-alias-label-primary);
  background: var(--dsw-alias-bg-layer-1);
  box-shadow: var(--lsc-shadow-1);
  cursor: pointer;
  font-size: 13px;
  font-weight: 550;
  line-height: 1.2;
  white-space: nowrap;
  transition: background 120ms ease, border-color 120ms ease, box-shadow 120ms ease;
}
.lsc-btn:hover:not(:disabled) {
  border-color: color-mix(in srgb, var(--lsc-blue) 52%, var(--lsc-border-control));
  background: color-mix(in srgb, var(--lsc-blue) 7%, var(--dsw-alias-bg-layer-1));
  box-shadow: var(--lsc-shadow-1);
}
.lsc-btn:active:not(:disabled) { box-shadow: inset 0 1px 2px color-mix(in srgb, var(--dsw-alias-label-primary) 14%, transparent); }
.lsc-btn:disabled { opacity: 0.46; cursor: not-allowed; box-shadow: none; }
.lsc-btn-primary { border-color: var(--dsw-alias-brand-primary); color: var(--dsw-alias-bg-base); background: var(--dsw-alias-brand-primary); font-weight: 650; box-shadow: var(--lsc-shadow-1); }
.lsc-btn-primary:hover:not(:disabled) {
  border-color: var(--dsw-alias-brand-primary);
  background: color-mix(in srgb, var(--dsw-alias-brand-primary) 88%, var(--dsw-alias-label-secondary));
  box-shadow: var(--lsc-shadow-1);
}
.lsc-btn-small { min-height: 28px; padding: 3px 9px; border-radius: 6px; font-size: 12px; }
.lsc-btn-quiet { border-color: var(--lsc-border-soft); background: transparent; color: var(--dsw-alias-label-secondary); box-shadow: none; }
.lsc-btn-quiet:hover:not(:disabled) { border-color: var(--lsc-border-control); background: color-mix(in srgb, var(--lsc-blue) 5%, transparent); }
.lsc-btn-danger { color: var(--lsc-error-text); border-color: color-mix(in srgb, var(--dsw-alias-state-error-primary) 62%, var(--lsc-border-control)); }
.lsc-btn-danger:hover:not(:disabled) { border-color: var(--dsw-alias-state-error-primary); background: color-mix(in srgb, var(--dsw-alias-state-error-primary) 8%, var(--dsw-alias-bg-layer-1)); }
.lsc-icon-btn {
  display: inline-grid;
  flex: 0 0 auto;
  width: 30px;
  height: 30px;
  place-items: center;
  border: 1px solid var(--lsc-border-soft);
  border-radius: 8px;
  color: var(--dsw-alias-label-secondary);
  background: var(--dsw-alias-bg-layer-1);
  cursor: pointer;
  font-size: 20px;
  line-height: 1;
}
.lsc-icon-btn:hover { border-color: var(--lsc-border-control); color: var(--dsw-alias-label-primary); background: color-mix(in srgb, var(--lsc-blue) 7%, var(--dsw-alias-bg-layer-1)); }
.lsc-banner {
  display: flex;
  align-items: center;
  gap: 10px;
  margin: 14px 0;
  padding: 10px 13px;
  border: 1px solid var(--lsc-border-soft);
  border-radius: 10px;
  background: color-mix(in srgb, var(--lsc-blue) 4%, var(--dsw-alias-bg-layer-1));
  font-size: 13px;
  line-height: 1.55;
}
.lsc-banner > span { flex: 1; min-width: 0; }
.lsc-banner-info { border-color: color-mix(in srgb, var(--lsc-blue) 45%, var(--lsc-border-soft)); background: color-mix(in srgb, var(--lsc-blue) 7%, var(--dsw-alias-bg-layer-1)); }
.lsc-banner-warn { border-color: color-mix(in srgb, var(--lsc-amber) 52%, var(--lsc-border-soft)); background: color-mix(in srgb, var(--lsc-amber) 7%, var(--dsw-alias-bg-layer-1)); }
.lsc-banner-error { border-color: color-mix(in srgb, var(--dsw-alias-state-error-primary) 55%, var(--lsc-border-soft)); color: var(--lsc-error-text); background: color-mix(in srgb, var(--dsw-alias-state-error-primary) 6%, var(--dsw-alias-bg-layer-1)); }
.lsc-main { margin-top: 18px; }
.lsc-loading { display: flex; align-items: center; justify-content: center; gap: 9px; min-height: 180px; color: var(--dsw-alias-label-secondary); font-size: 13px; }
.lsc-inline-loading { display: inline-flex; align-items: center; gap: 6px; }
.lsc-spinner { display: inline-block; width: 17px; height: 17px; flex: 0 0 auto; border: 2px solid var(--lsc-border-control); border-top-color: var(--lsc-blue); border-radius: 50%; animation: lsc-spin 0.8s linear infinite; }
.lsc-spinner-small { width: 12px; height: 12px; border-width: 1.5px; }
@keyframes lsc-spin { to { transform: rotate(360deg); } }
.lsc-toolbar { display: flex; flex-wrap: wrap; align-items: flex-end; gap: 12px; justify-content: space-between; }
.lsc-search { position: relative; display: flex; align-items: center; flex: 1 1 290px; max-width: 650px; }
.lsc-search svg { position: absolute; left: 11px; color: var(--dsw-alias-label-secondary); pointer-events: none; }
.lsc-search input { width: 100%; min-height: 38px; padding-left: 35px; }
.lsc-filters { display: flex; flex-wrap: wrap; align-items: flex-end; gap: 9px; }
.lsc-filters label { display: flex; flex-direction: column; gap: 4px; color: var(--dsw-alias-label-secondary); font-size: 11px; }
.lsc-filters select { min-height: 30px; max-width: 190px; padding: 3px 25px 3px 8px; font-size: 12px; }
.lsc-result-line { display: flex; align-items: center; justify-content: space-between; gap: 10px; margin: 16px 2px 9px; color: var(--dsw-alias-label-secondary); font-size: 12px; }
.lsc-groups { display: flex; flex-direction: column; gap: 13px; }
.lsc-group {
  --lsc-accent: var(--dsw-alias-label-secondary);
  overflow: hidden;
  border: 1px solid var(--lsc-border-card);
  border-radius: 16px;
  background: color-mix(in srgb, var(--lsc-accent) 5%, var(--dsw-alias-bg-base));
  box-shadow: var(--lsc-shadow-1);
}
.lsc-group-head {
  display: flex;
  width: 100%;
  align-items: center;
  gap: 9px;
  padding: 11px 14px;
  border: 0;
  border-bottom: 1px solid var(--lsc-border-soft);
  color: var(--dsw-alias-label-primary);
  background: linear-gradient(90deg, color-mix(in srgb, var(--lsc-accent) 18%, var(--dsw-alias-bg-layer-1)), color-mix(in srgb, var(--lsc-accent) 7%, var(--dsw-alias-bg-layer-1)) 58%, var(--dsw-alias-bg-layer-1));
  cursor: pointer;
  text-align: left;
  transition: background 120ms ease;
}
.lsc-group-head:hover { background: linear-gradient(90deg, color-mix(in srgb, var(--lsc-accent) 25%, var(--dsw-alias-bg-layer-1)), color-mix(in srgb, var(--lsc-accent) 10%, var(--dsw-alias-bg-layer-1)) 62%, var(--dsw-alias-bg-layer-1)); }
.lsc-chevron { width: 12px; color: var(--dsw-alias-label-secondary); font-size: 17px; line-height: 1; }
.lsc-group-mark { flex: 0 0 auto; width: 8px; height: 8px; border-radius: 50%; background: var(--lsc-accent); box-shadow: 0 0 0 4px color-mix(in srgb, var(--lsc-accent) 15%, transparent); }
.lsc-group-title { font-size: 13px; font-weight: 650; }
.lsc-group-count {
  display: inline-grid;
  min-width: 20px;
  height: 19px;
  padding: 0 5px;
  place-items: center;
  border: 1px solid color-mix(in srgb, var(--lsc-accent) 30%, var(--lsc-border-soft));
  border-radius: 16px;
  color: var(--dsw-alias-label-primary);
  background: color-mix(in srgb, var(--lsc-accent) 10%, var(--dsw-alias-bg-layer-1));
  font-size: 11px;
  font-weight: 600;
}
.lsc-list { display: flex; flex-direction: column; gap: 8px; padding: 10px; }
.lsc-skill-row {
  --lsc-row-accent: var(--dsw-alias-label-secondary);
  display: flex;
  width: 100%;
  align-items: center;
  gap: 14px;
  padding: 12px 14px 12px 17px;
  border: 1px solid var(--lsc-border-control);
  border-radius: 11px;
  color: inherit;
  background: linear-gradient(90deg, color-mix(in srgb, var(--lsc-row-accent) 7%, var(--dsw-alias-bg-layer-1)), var(--dsw-alias-bg-layer-1) 46%);
  box-shadow: inset 3px 0 0 color-mix(in srgb, var(--lsc-row-accent) 74%, transparent), var(--lsc-shadow-1);
  cursor: pointer;
  text-align: left;
  transition: background 120ms ease, border-color 120ms ease, box-shadow 120ms ease;
}
.lsc-skill-row:hover {
  border-color: color-mix(in srgb, var(--lsc-row-accent) 58%, var(--lsc-border-control));
  background: linear-gradient(90deg, color-mix(in srgb, var(--lsc-row-accent) 11%, var(--dsw-alias-bg-layer-1)), var(--dsw-alias-bg-layer-1) 62%);
  box-shadow: inset 3px 0 0 var(--lsc-row-accent), 0 6px 19px color-mix(in srgb, var(--lsc-row-accent) 16%, transparent);
}
.lsc-skill-main { min-width: 0; flex: 1; }
.lsc-skill-title-line { display: flex; align-items: center; flex-wrap: wrap; gap: 6px 8px; }
.lsc-skill-title { font-size: 16px; font-weight: 650; line-height: 1.35; letter-spacing: -0.01em; }
.lsc-skill-fullname { display: block; width: fit-content; margin-top: 3px; color: var(--dsw-alias-label-secondary); font-size: 11.5px; line-height: 1.4; word-break: break-word; }
.lsc-skill-summary { display: -webkit-box; margin-top: 5px; overflow: hidden; color: var(--dsw-alias-label-secondary); font-size: 13px; line-height: 1.55; -webkit-box-orient: vertical; -webkit-line-clamp: 2; }
.lsc-row-chevron { flex: 0 0 auto; color: color-mix(in srgb, var(--lsc-row-accent) 38%, var(--dsw-alias-label-secondary)); font-size: 24px; line-height: 1; opacity: 0.7; }
.lsc-chip {
  display: inline-flex;
  align-items: center;
  min-height: 20px;
  padding: 1px 7px;
  border: 1px solid var(--lsc-border-soft);
  border-radius: 20px;
  color: var(--dsw-alias-label-secondary);
  background: var(--dsw-alias-bg-layer-1);
  font-size: 10.5px;
  font-weight: 550;
  line-height: 1.3;
  white-space: nowrap;
}
.lsc-chip-author {
  color: var(--lsc-green-text);
  border-color: color-mix(in srgb, var(--lsc-green) 47%, var(--lsc-border-card));
  background: var(--dsw-alias-state-success-tertiary);
}
.lsc-chip-auto {
  color: var(--lsc-blue-text);
  border-color: color-mix(in srgb, var(--lsc-blue) 42%, var(--lsc-border-card));
  background: color-mix(in srgb, var(--lsc-blue) 9%, var(--dsw-alias-bg-layer-1));
}
.lsc-chip-warn {
  color: var(--lsc-amber-text);
  border-color: color-mix(in srgb, var(--lsc-amber) 46%, var(--lsc-border-card));
  background: var(--dsw-alias-state-warn-tertiary);
}
.lsc-chip-muted { color: var(--dsw-alias-label-secondary); border-color: var(--lsc-border-soft); background: color-mix(in srgb, var(--dsw-alias-label-secondary) 6%, var(--dsw-alias-bg-layer-1)); }
.lsc-empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 8px;
  min-height: 260px;
  padding: 30px;
  border: 1px dashed var(--lsc-border-control);
  border-radius: 14px;
  color: var(--dsw-alias-label-secondary);
  background: color-mix(in srgb, var(--lsc-blue) 3%, var(--dsw-alias-bg-layer-1));
  text-align: center;
}
.lsc-empty-compact { min-height: 190px; }
.lsc-empty h2 { margin: 0 0 4px; color: var(--dsw-alias-label-primary); font-size: 15px; font-weight: 600; }
.lsc-empty-icon { color: var(--dsw-alias-label-secondary); font-size: 28px; opacity: 0.6; }
.lsc-panel {
  padding: clamp(16px, 2.5vw, 25px);
  border: 1px solid var(--lsc-border-card);
  border-radius: 16px;
  background: linear-gradient(145deg, color-mix(in srgb, var(--lsc-blue) 5%, var(--dsw-alias-bg-layer-1)), var(--dsw-alias-bg-layer-1) 42%);
  box-shadow: var(--lsc-shadow-1);
}
.lsc-panel-head { display: flex; align-items: flex-start; justify-content: space-between; gap: 16px; margin-bottom: 16px; }
.lsc-panel-head h2 { margin: 0 0 6px; font-size: 20px; letter-spacing: -0.02em; }
.lsc-panel-head p { max-width: 78ch; margin: 0; color: var(--dsw-alias-label-secondary); font-size: 13px; line-height: 1.6; }
.lsc-field { display: flex; flex-direction: column; gap: 6px; margin: 0 0 13px; color: var(--dsw-alias-label-secondary); font-size: 12.5px; }
.lsc-field > span:first-child { color: var(--dsw-alias-label-primary); font-weight: 550; }
.lsc-field input, .lsc-field select, .lsc-field textarea { width: 100%; color: var(--dsw-alias-label-primary); }
.lsc-field small { color: var(--dsw-alias-label-secondary); font-size: 11.5px; line-height: 1.5; }
.lsc-field-short { max-width: 360px; }
.lsc-import-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 14px; margin-top: 8px; }
.lsc-import-card {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 12px;
  padding: 17px;
  border: 1px solid var(--lsc-border-card);
  border-radius: 12px;
  background: linear-gradient(145deg, color-mix(in srgb, var(--lsc-blue) 5%, var(--dsw-alias-bg-layer-1)), var(--dsw-alias-bg-layer-1) 55%);
}
.lsc-import-card h3 { margin: 0; font-size: 14px; }
.lsc-import-card p { margin: 0; color: var(--dsw-alias-label-secondary); font-size: 12.5px; line-height: 1.55; }
.lsc-import-card .lsc-field { width: 100%; margin: 0; }
.lsc-import-card > .lsc-btn { margin-top: auto; }
.lsc-file-picker { position: relative; display: flex; flex-wrap: wrap; align-items: center; gap: 9px; cursor: pointer; }
.lsc-file-picker input[type="file"] { position: absolute; width: 1px; height: 1px; padding: 0; overflow: hidden; opacity: 0; }
.lsc-file-name { color: var(--dsw-alias-label-secondary); font-size: 12px; overflow-wrap: anywhere; }
.lsc-import-results { margin-top: 22px; padding-top: 17px; border-top: 1px solid var(--lsc-border-soft); }
.lsc-import-results h3 { margin: 0 0 3px; font-size: 14px; }
.lsc-import-results ul { display: flex; flex-direction: column; gap: 6px; margin: 12px 0 0; padding: 0; list-style: none; }
.lsc-import-results li {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 6px 10px;
  padding: 8px 10px;
  border: 1px solid var(--lsc-border-soft);
  border-radius: 8px;
  background: var(--dsw-alias-bg-layer-1);
  font-size: 12.5px;
}
.lsc-result-status { font-weight: 650; }
.lsc-result-imported .lsc-result-status { color: var(--lsc-green-text); }
.lsc-result-skipped .lsc-result-status { color: var(--lsc-amber-text); }
.lsc-result-failed .lsc-result-status { color: var(--lsc-error-text); }
.lsc-result-name { font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; }
.lsc-result-reason { flex-basis: 100%; color: var(--dsw-alias-label-secondary); }
.lsc-trash-list { display: flex; flex-direction: column; gap: 9px; }
.lsc-trash-row {
  display: flex;
  align-items: flex-start;
  gap: 16px;
  padding: 14px;
  border: 1px solid var(--lsc-border-card);
  border-radius: 12px;
  background: linear-gradient(145deg, color-mix(in srgb, var(--lsc-blue) 4%, var(--dsw-alias-bg-layer-1)), var(--dsw-alias-bg-layer-1) 58%);
}
.lsc-trash-main { flex: 1; min-width: 0; }
.lsc-trash-actions { display: flex; flex-direction: column; gap: 7px; }
.lsc-meta-list { display: flex; flex-direction: column; gap: 8px; margin: 12px 0; padding: 0; }
.lsc-meta-list > div { display: grid; grid-template-columns: 125px minmax(0, 1fr); gap: 11px; align-items: baseline; }
.lsc-meta-list dt { color: var(--dsw-alias-label-secondary); font-size: 11.5px; }
.lsc-meta-list dd { margin: 0; min-width: 0; font-size: 12px; line-height: 1.5; overflow-wrap: anywhere; }
.lsc-meta-compact { margin: 8px 0 0; }
.lsc-meta-compact > div { grid-template-columns: 82px minmax(0, 1fr); }
.lsc-break, .lsc-break code { overflow-wrap: anywhere; word-break: break-word; }
.lsc-drawer-scrim {
  position: fixed;
  top: var(--dsh-frame-chrome-top, 0px);
  right: 0;
  bottom: 0;
  left: 0;
  z-index: 900;
  background: var(--dsw-alias-bg-mask-1, color-mix(in srgb, var(--dsw-alias-label-primary) 22%, transparent));
  backdrop-filter: var(--dsw-mask-blur, blur(2px));
}
.lsc-drawer {
  position: fixed;
  top: var(--dsh-frame-chrome-top, 0px);
  right: 0;
  bottom: 0;
  z-index: 910;
  width: min(500px, 100vw);
  padding: 24px;
  overflow-y: auto;
  color: var(--dsw-alias-label-primary);
  border-left: 1px solid var(--lsc-border-card);
  background: linear-gradient(180deg, color-mix(in srgb, var(--lsc-blue) 7%, var(--dsw-alias-bg-layer-1)), var(--dsw-alias-bg-layer-1) 26%);
  box-shadow: -16px 0 50px color-mix(in srgb, var(--dsw-alias-label-primary) 18%, transparent);
  animation: lsc-slide-in 160ms ease-out;
}
@keyframes lsc-slide-in { from { transform: translateX(16px); opacity: 0.65; } to { transform: translateX(0); opacity: 1; } }
.lsc-drawer-head { display: flex; align-items: flex-start; justify-content: space-between; gap: 12px; }
.lsc-drawer-head h2 { margin: 4px 0 5px; font-size: 22px; line-height: 1.25; letter-spacing: -0.02em; }
.lsc-eyebrow { color: var(--dsw-alias-label-secondary); font-size: 11px; font-weight: 600; letter-spacing: 0.05em; text-transform: uppercase; }
.lsc-fullname { display: inline-block; color: var(--dsw-alias-label-secondary); font-size: 12px; overflow-wrap: anywhere; }
.lsc-drawer-tags { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 14px; }
.lsc-drawer-summary { margin: 16px 0 0; font-size: 14px; line-height: 1.65; }
.lsc-drawer-section { margin-top: 18px; padding-top: 15px; border-top: 1px solid var(--lsc-border-soft); }
.lsc-drawer-section h3 { margin: 0 0 6px; font-size: 12px; color: var(--dsw-alias-label-secondary); font-weight: 600; }
.lsc-drawer-section p { margin: 0; font-size: 13px; line-height: 1.65; white-space: pre-wrap; overflow-wrap: anywhere; }
.lsc-drawer-actions { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 20px; padding-top: 16px; border-top: 1px solid var(--lsc-border-soft); }
.lsc-modal-backdrop {
  position: fixed;
  top: var(--dsh-frame-chrome-top, 0px);
  right: 0;
  bottom: 0;
  left: 0;
  z-index: 980;
  display: flex;
  align-items: flex-start;
  justify-content: center;
  padding: max(20px, calc(var(--dsh-frame-overlay-top, 24px) - var(--dsh-frame-chrome-top, 0px))) 16px 28px;
  overflow-y: auto;
  background: var(--dsw-alias-bg-mask-1, color-mix(in srgb, var(--dsw-alias-label-primary) 22%, transparent));
  backdrop-filter: var(--dsw-mask-blur, blur(2px));
}
.lsc-modal {
  width: min(660px, 100%);
  max-height: calc(100vh - 64px);
  padding: 22px;
  overflow-y: auto;
  border: 1px solid var(--lsc-border-card);
  border-radius: 16px;
  color: var(--dsw-alias-label-primary);
  background: linear-gradient(155deg, color-mix(in srgb, var(--lsc-blue) 6%, var(--dsw-alias-bg-layer-1)), var(--dsw-alias-bg-layer-1) 45%);
  box-shadow: var(--lsc-shadow-2);
}
.lsc-modal-head { display: flex; align-items: flex-start; justify-content: space-between; gap: 12px; margin-bottom: 15px; }
.lsc-modal-head h2 { margin: 3px 0 0; font-size: 20px; letter-spacing: -0.02em; }
.lsc-modal-actions { display: flex; flex-wrap: wrap; justify-content: flex-end; gap: 8px; margin-top: 18px; }
.lsc-body-input, .lsc-source-editor { font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; }
.lsc-note { margin: 9px 0 13px; color: var(--dsw-alias-label-secondary); font-size: 12px; line-height: 1.6; }
.lsc-note-warn { padding: 9px 11px; border: 1px solid color-mix(in srgb, var(--lsc-amber) 52%, var(--lsc-border-soft)); border-radius: 8px; background: color-mix(in srgb, var(--lsc-amber) 7%, var(--dsw-alias-bg-layer-1)); }
.lsc-toast {
  position: fixed;
  right: 24px;
  bottom: 22px;
  z-index: 1100;
  display: flex;
  align-items: flex-start;
  gap: 12px;
  max-width: min(440px, calc(100vw - 32px));
  padding: 12px 12px 12px 15px;
  border: 1px solid var(--lsc-border-card);
  border-radius: 11px;
  color: var(--dsw-alias-label-primary);
  background: var(--dsw-alias-bg-overlay);
  box-shadow: var(--lsc-shadow-2);
  font-size: 13px;
  line-height: 1.55;
}
.lsc-toast > span { flex: 1; }
.lsc-toast-success { border-left: 3px solid var(--lsc-green); }
.lsc-toast-error { border-left: 3px solid var(--dsw-alias-state-error-primary); }
.lsc-toast-info { border-left: 3px solid var(--lsc-blue); }
.lsc-editor-backdrop {
  position: fixed;
  top: var(--dsh-frame-chrome-top, 0px);
  right: 0;
  bottom: 0;
  left: 0;
  z-index: 1000;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: max(20px, calc(var(--dsh-frame-overlay-top, 24px) - var(--dsh-frame-chrome-top, 0px))) clamp(14px, 2.5vw, 36px) max(24px, var(--dsh-frame-overlay-top, 24px));
  /* An opaque application-level surface: DSH's brand row sits in the top
     window strip, so a translucent editor backdrop would show it through the
     editor toolbar. The safe inset below the chrome keeps the titlebar usable. */
  background-color: var(--dsw-alias-bg-base);
  background-image: radial-gradient(900px 300px at 90% 0%, color-mix(in srgb, var(--lsc-blue) 8%, transparent), transparent 72%);
}
.lsc-editor-shell {
  display: flex;
  flex-direction: column;
  width: 100%;
  height: 100%;
  min-height: 0;
  overflow: hidden;
  border: 1px solid var(--lsc-border-card);
  border-radius: 16px;
  color: var(--dsw-alias-label-primary);
  background: var(--dsw-alias-bg-base);
  box-shadow: var(--lsc-shadow-2);
}
.lsc-editor-head { display: flex; align-items: center; justify-content: space-between; gap: 14px; padding: 11px 16px; border-bottom: 1px solid var(--lsc-border-soft); background: linear-gradient(90deg, color-mix(in srgb, var(--lsc-blue) 8%, var(--dsw-alias-bg-layer-1)), var(--dsw-alias-bg-layer-1) 40%); }
.lsc-editor-heading { display: flex; align-items: center; flex-wrap: wrap; gap: 10px; min-width: 0; }
.lsc-editor-name code { font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; font-size: 12px; color: var(--dsw-alias-label-secondary); }
.lsc-editor-head-actions { display: flex; gap: 8px; }
.lsc-back-btn { padding-left: 10px; padding-right: 10px; }
.lsc-editor-tabs { display: flex; gap: 6px; padding: 8px 16px; overflow-x: auto; border-bottom: 1px solid var(--lsc-border-soft); background: var(--dsw-alias-bg-layer-1); }
.lsc-segment {
  padding: 6px 12px;
  border: 1px solid var(--lsc-border-soft);
  border-radius: 8px;
  color: var(--dsw-alias-label-secondary);
  background: var(--dsw-alias-bg-base);
  cursor: pointer;
  font-size: 12.5px;
  line-height: 1.4;
  white-space: nowrap;
}
.lsc-segment:hover { color: var(--dsw-alias-label-primary); border-color: var(--lsc-border-control); background: color-mix(in srgb, var(--lsc-blue) 5%, var(--dsw-alias-bg-layer-1)); }
.lsc-segment-active {
  color: var(--dsw-alias-label-primary);
  border-color: color-mix(in srgb, var(--lsc-blue) 46%, var(--lsc-border-card));
  background: color-mix(in srgb, var(--lsc-blue) 10%, var(--dsw-alias-bg-layer-1));
  box-shadow: var(--lsc-shadow-1);
  font-weight: 600;
}
.lsc-editor-main { display: grid; grid-template-columns: minmax(0, 1fr) 340px; flex: 1; min-height: 0; }
.lsc-editor-canvas { min-width: 0; min-height: 0; background: var(--dsw-alias-bg-base); }
.lsc-editor-pane { height: 100%; min-height: 0; }
.lsc-source-editor {
  display: block;
  width: 100%;
  height: 100%;
  min-height: 0;
  padding: 22px 24px;
  resize: none;
  border: 0;
  border-radius: 0;
  color: var(--dsw-alias-label-primary);
  background: var(--dsw-alias-bg-base);
  box-shadow: none;
  font-size: 13.5px;
  line-height: 1.65;
  tab-size: 2;
  white-space: pre;
  overflow: auto;
}
.lsc-source-editor:hover:not(:disabled), .lsc-source-editor:focus-visible { border: 0; box-shadow: none; }
.lsc-source-editor:focus-visible { outline: 2px solid color-mix(in srgb, var(--lsc-blue) 46%, transparent); outline-offset: -2px; }
.lsc-source-editor[readonly] { color: var(--dsw-alias-label-secondary); }
.lsc-preview-scroll { height: 100%; padding: 20px 26px; overflow: auto; }
.lsc-translation-pane { display: flex; flex-direction: column; height: 100%; min-height: 0; }
.lsc-translation-pane > .lsc-preview-scroll { flex: 1; min-height: 0; }
.lsc-translation-banner {
  display: flex;
  justify-content: space-between;
  gap: 12px;
  padding: 8px 18px;
  border-bottom: 1px solid var(--lsc-border-soft);
  color: var(--dsw-alias-label-secondary);
  background: color-mix(in srgb, var(--lsc-blue) 7%, var(--dsw-alias-bg-layer-2));
  font-size: 11.5px;
}
.lsc-editor-side { min-height: 0; padding: 18px; overflow-y: auto; border-left: 1px solid var(--lsc-border-soft); background: linear-gradient(180deg, color-mix(in srgb, var(--lsc-blue) 4%, var(--dsw-alias-bg-layer-1)), var(--dsw-alias-bg-layer-1) 48%); }
.lsc-editor-side .lsc-meta-list { margin-bottom: 18px; }
.lsc-editor-translate-card {
  padding: 13px;
  border: 1px solid var(--lsc-border-card);
  border-radius: 11px;
  background: linear-gradient(145deg, color-mix(in srgb, var(--lsc-blue) 6%, var(--dsw-alias-bg-layer-1)), var(--dsw-alias-bg-layer-1) 56%);
}
.lsc-editor-translate-card h3 { margin: 0 0 5px; font-size: 13.5px; }
.lsc-editor-translate-card .lsc-field { margin-top: 10px; }
.lsc-editor-translate-card .lsc-btn { margin-top: 4px; }
.lsc-full-width { width: 100%; }
.lsc-muted { color: var(--dsw-alias-label-secondary); }
.lsc-pad { padding: 22px 24px; }
.lsc-markdown { color: var(--dsw-alias-label-primary); font-size: 14px; line-height: 1.7; overflow-wrap: anywhere; }
.lsc-markdown > :first-child { margin-top: 0; }
.lsc-markdown > :last-child { margin-bottom: 0; }
.lsc-markdown h1, .lsc-markdown h2, .lsc-markdown h3, .lsc-markdown h4 { margin: 1.25em 0 0.55em; line-height: 1.3; letter-spacing: -0.015em; }
.lsc-markdown h1 { font-size: 1.75em; }
.lsc-markdown h2 { font-size: 1.35em; padding-bottom: 0.25em; border-bottom: 1px solid var(--lsc-border-soft); }
.lsc-markdown h3 { font-size: 1.15em; }
.lsc-markdown p { margin: 0.7em 0; }
.lsc-markdown a { color: var(--dsw-alias-link, var(--lsc-blue-text)); text-underline-offset: 2px; }
.lsc-markdown code { padding: 0.15em 0.35em; border-radius: 4px; background: color-mix(in srgb, var(--lsc-blue) 6%, var(--dsw-alias-bg-layer-2)); font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; font-size: 0.9em; }
.lsc-markdown pre { margin: 0.9em 0; padding: 13px 15px; overflow-x: auto; border: 1px solid var(--lsc-border-card); border-radius: 9px; background: color-mix(in srgb, var(--lsc-blue) 4%, var(--dsw-alias-bg-layer-2)); }
.lsc-markdown pre code { padding: 0; background: transparent; font-size: 0.88em; }
.lsc-markdown ul, .lsc-markdown ol { margin: 0.65em 0; padding-left: 1.6em; }
.lsc-markdown li { margin: 0.25em 0; }
.lsc-markdown blockquote { margin: 0.9em 0; padding: 0.1em 0 0.1em 13px; border-left: 3px solid var(--lsc-border-control); color: var(--dsw-alias-label-secondary); }
.lsc-markdown table { width: 100%; margin: 0.9em 0; border-collapse: collapse; font-size: 0.94em; }
.lsc-markdown th, .lsc-markdown td { padding: 6px 9px; border: 1px solid var(--lsc-border-card); text-align: left; vertical-align: top; }
.lsc-markdown th { background: color-mix(in srgb, var(--lsc-blue) 6%, var(--dsw-alias-bg-layer-2)); }
.lsc-markdown img { max-width: 100%; height: auto; border-radius: 6px; }
.lsc-markdown hr { margin: 1.3em 0; border: 0; border-top: 1px solid var(--lsc-border-soft); }
@media (max-width: 900px) {
  .lsc-editor-backdrop { padding: max(20px, calc(var(--dsh-frame-overlay-top, 24px) - var(--dsh-frame-chrome-top, 0px))) 0 0; }
  .lsc-editor-shell { border-radius: 0; border-left: 0; border-right: 0; }
  .lsc-editor-main { grid-template-columns: minmax(0, 1fr); overflow-y: auto; }
  .lsc-editor-canvas { min-height: 55vh; }
  .lsc-editor-pane { min-height: 55vh; }
  .lsc-editor-side { border-left: 0; border-top: 1px solid var(--lsc-border-soft); overflow: visible; }
  .lsc-import-grid { grid-template-columns: 1fr; }
}
@media (max-width: 680px) {
  .lsc-page { padding: max(20px, var(--dsh-frame-top-clearance, 0px)) 14px 56px; }
  .lsc-header { flex-wrap: wrap; }
  .lsc-header-actions { width: 100%; padding-top: 0; }
  .lsc-header-actions .lsc-btn { width: 100%; }
  .lsc-nav { align-items: flex-start; }
  .lsc-nav-right { width: 100%; }
  .lsc-toolbar { align-items: stretch; }
  .lsc-search { max-width: none; flex-basis: 100%; }
  .lsc-filters label { flex: 1 1 120px; }
  .lsc-filters select { max-width: none; width: 100%; }
  .lsc-list { padding: 8px; gap: 7px; }
  .lsc-meta-list > div { grid-template-columns: 100px minmax(0, 1fr); }
  .lsc-trash-row { flex-direction: column; }
  .lsc-trash-actions { flex-direction: row; flex-wrap: wrap; }
  .lsc-toast { right: 12px; bottom: 12px; }
  .lsc-editor-head { align-items: flex-start; flex-direction: column; }
  .lsc-editor-head-actions { width: 100%; }
  .lsc-editor-head-actions .lsc-btn { width: 100%; }
  .lsc-editor-tabs { overflow-x: auto; }
  .lsc-source-editor { padding: 16px; font-size: 13px; }
  .lsc-preview-scroll { padding: 16px; }
  .lsc-modal-backdrop { padding: max(20px, calc(var(--dsh-frame-overlay-top, 24px) - var(--dsh-frame-chrome-top, 0px))) 12px 20px; }
  .lsc-modal { max-height: calc(100vh - 40px); padding: 18px; }
}
@media (prefers-reduced-motion: reduce) {
  .lsc-btn, .lsc-tab, .lsc-skill-row, .lsc-group-head, .lsc-segment { transition: none; }
  .lsc-drawer { animation: none; }
}
`
