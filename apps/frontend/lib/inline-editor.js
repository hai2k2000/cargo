const { esc } = require('./utils');

function renderInlineEditHint() {
  return '<span class="custom-cell-edit">Edit</span>';
}

function renderInlineBoardEditor({ bookingId, returnTo, field, display, input, helper = '', startOpen = false, compactAutosave = false }) {
  return `<details class="custom-cell inline-board-editor ${compactAutosave ? 'inline-board-editor-autosave' : ''}" ${compactAutosave ? `data-inline-editor data-inline-field="${esc(field)}"` : ''} ${startOpen ? 'open' : ''}><summary class="custom-cell-summary">${display}${renderInlineEditHint()}</summary><form method="POST" action="/board/inline-update" class="custom-cell-form ${compactAutosave ? 'inline-form-compact' : ''}"><input type="hidden" name="bookingJobId" value="${esc(bookingId)}" /><input type="hidden" name="field" value="${esc(field)}" /><input type="hidden" name="returnTo" value="${esc(returnTo)}" />${input}${compactAutosave ? '' : '<button type="submit">Save</button>'}</form>${helper}</details>`;
}

function buildInlineEditorScript() {
  return `
  const inlineEditHintHtml = '<span class="custom-cell-edit">Edit</span>';
  const inlineEditors = Array.from(document.querySelectorAll('[data-inline-editor]'));
  const inlineToastRoot = document.createElement('div');
  inlineToastRoot.className = 'inline-toast-stack';
  document.body.appendChild(inlineToastRoot);
  const showInlineToast = (message, kind = 'success') => {
    const toast = document.createElement('div');
    toast.className = 'inline-toast ' + kind;
    toast.textContent = message;
    inlineToastRoot.appendChild(toast);
    setTimeout(() => { toast.remove(); }, 2200);
  };
  const markInlineState = (editor, kind) => {
    editor.classList.remove('inline-save-ok', 'inline-save-error');
    if (!kind) return;
    editor.classList.add(kind === 'success' ? 'inline-save-ok' : 'inline-save-error');
    setTimeout(() => editor.classList.remove('inline-save-ok', 'inline-save-error'), 1400);
  };
  const closeOtherInlineEditors = (active) => {
    inlineEditors.forEach((editor) => {
      if (editor !== active) editor.removeAttribute('open');
    });
  };
  inlineEditors.forEach((editor) => {
    const summaryEl = editor.querySelector(':scope > summary');
    if (summaryEl) {
      summaryEl.addEventListener('click', () => {
        if (!editor.hasAttribute('open')) closeOtherInlineEditors(editor);
      });
    }
    const partnerSelect = editor.querySelector('[data-inline-partner-select]');
    const locationSelect = editor.querySelector('[data-inline-location-select]');
    const locationHelp = editor.querySelector('[data-inline-location-help]');
    const summary = editor.querySelector('[data-inline-summary]');
    const refreshLocationOptions = () => {
      if (!locationSelect) return;
      let options = [];
      try { options = JSON.parse(locationSelect.getAttribute('data-location-options') || '[]'); } catch {}
      const selectedPartner = partnerSelect?.value || '';
      const currentValue = locationSelect.getAttribute('data-current-value') || '';
      const filtered = options.filter((item) => !selectedPartner || !item.partnerId || item.partnerId === selectedPartner);
      const optionHtml = filtered.map((item) => '<option value="' + item.id + '">' + item.label + '</option>').join('');
      locationSelect.innerHTML = '<option value="">No linked location</option>' + optionHtml;
      if (filtered.some((item) => item.id === currentValue)) locationSelect.value = currentValue;
      if (locationHelp) locationHelp.textContent = filtered.length ? 'Location list auto-filters by linked supplier.' : 'No active location matched this client/supplier yet.';
    };
    if (partnerSelect && locationSelect) {
      partnerSelect.addEventListener('change', refreshLocationOptions);
      refreshLocationOptions();
    }
    const renderAssignmentSummary = () => {
      if (!summary) return;
      const owner = summary.getAttribute('data-summary-owner') || '';
      const ownerUrl = summary.getAttribute('data-summary-owner-url') || '';
      const nextAction = summary.getAttribute('data-summary-next-action') || '—';
      const ownerLink = ownerUrl ? '<a href="' + ownerUrl + '" class="text-title-link">' + owner + '</a>' : owner;
      const ownerHtml = owner
        ? '<div class="stack-md min-w-180"><div><div class="text-strong-sm">' + ownerLink + '</div><div class="muted text-meta-xs">Current owner</div></div></div><div class="muted text-meta-xs">' + nextAction + '</div>'
        : '<div class="stack-md min-w-180"><div class="action-pill">' + nextAction + '</div></div>';
      summary.innerHTML = ownerHtml + inlineEditHintHtml;
    };
    const renderSupplierSummary = () => {
      if (!summary) return;
      const supplier = summary.getAttribute('data-summary-supplier') || '—';
      const location = summary.getAttribute('data-summary-location') || '—';
      const locationType = summary.getAttribute('data-summary-location-type') || '';
      const secondary = location && location !== '—' ? location + (locationType && locationType !== '—' ? ' · ' + locationType : '') : '';
      const secondaryHtml = secondary ? '<div class="muted text-meta-xs">' + secondary + '</div>' : '';
      summary.innerHTML = '<div><div class="text-strong-sm">' + supplier + '</div>' + secondaryHtml + '</div>' + inlineEditHintHtml;
    };
    const renderGenericSummary = (field, form) => {
      const select = form.querySelector('select[name="value"]');
      const input = form.querySelector('input[name="value"]');
      const textarea = form.querySelector('textarea[name="value"]');
      const value = select?.selectedOptions?.[0]?.textContent?.trim() || input?.value?.trim() || textarea?.value?.trim() || '—';
      const personFields = {
        coordinatorUserId: 'Coordinator',
        leadInspectorId: 'Inspector',
        raPtOwnerUserId: 'PT Owner',
      };
      const toneMap = {
        findingStatus: { YES: 'amber', PENDING: 'blue', NO: 'slate' },
        poStatus: { DONE: 'green', 'IN PROCESS': 'blue', 'ON HOLD': 'red', 'NEW ASSIGNMENT': 'amber' },
        containerStatus: { Loaded: 'green', Delivered: 'green', 'In Transit': 'blue', 'Pending Loading': 'amber' },
        inspectionDateLast: { __default: 'blue' },
        country: { __default: 'slate' },
      };
      if (!summaryEl) return;
      if (personFields[field]) {
        summaryEl.innerHTML = '<div><div class="text-strong-sm">' + value + '</div><div class="muted text-meta-xs">' + personFields[field] + '</div></div>' + inlineEditHintHtml;
        return;
      }
      if (toneMap[field]) {
        const tone = toneMap[field][value] || toneMap[field].__default || 'slate';
        summaryEl.innerHTML = (value && value !== '—' ? '<span class="signal ' + tone + '">' + value + '</span>' : '<span class="muted">—</span>') + inlineEditHintHtml;
        return;
      }
      summaryEl.innerHTML = (value && value !== '—' ? value : '<span class="muted">—</span>') + inlineEditHintHtml;
    };
    const refreshSummary = (field, form) => {
      if (!summary) {
        renderGenericSummary(field, form);
        return;
      }
      if (summary.hasAttribute('data-summary-owner') || summary.hasAttribute('data-summary-next-action')) {
        if (field === 'currentOwnerUserId') {
          const select = form.querySelector('select[name="value"]');
          const text = select?.selectedOptions?.[0]?.textContent?.trim() || '';
          const value = select?.value || '';
          summary.setAttribute('data-summary-owner', value ? text : '');
          summary.setAttribute('data-summary-owner-url', value ? '/?section=operations&page=users&userId=' + encodeURIComponent(value) : '');
        }
        if (field === 'nextAction') {
          const input = form.querySelector('input[name="value"]');
          summary.setAttribute('data-summary-next-action', (input?.value || '—').trim() || '—');
        }
        renderAssignmentSummary();
      } else if (summary.hasAttribute('data-summary-supplier') || summary.hasAttribute('data-summary-location')) {
        if (field === 'supplierName') {
          const input = form.querySelector('input[name="value"]');
          summary.setAttribute('data-summary-supplier', (input?.value || '—').trim() || '—');
        }
        if (field === 'partnerId') {
          const select = form.querySelector('select[name="value"]');
          const text = select?.selectedOptions?.[0]?.textContent?.trim() || '';
          if (select?.value) summary.setAttribute('data-summary-supplier', text || '—');
        }
        if (field === 'locationId') {
          const select = form.querySelector('select[name="value"]');
          const text = select?.selectedOptions?.[0]?.textContent?.trim() || '—';
          summary.setAttribute('data-summary-location', text || '—');
        }
        renderSupplierSummary();
      }
    };
    const submitInlineForm = async (form) => {
      const submitButton = form.querySelector('button[type="submit"]') || form.querySelector('button');
      const field = form.querySelector('input[name="field"]')?.value || '';
      editor.classList.add('inline-saving');
      if (submitButton) submitButton.disabled = true;
      try {
        const formData = new URLSearchParams(new FormData(form));
        const res = await fetch('/board/inline-update', {
          method: 'POST',
          headers: { accept: 'application/json', 'x-requested-with': 'fetch', 'content-type': 'application/x-www-form-urlencoded;charset=UTF-8' },
          body: formData.toString(),
        });
        const payload = await res.json().catch(() => ({}));
        if (!res.ok || !payload?.ok) throw new Error(payload?.error || 'Save failed');
        refreshSummary(field, form);
        showInlineToast(payload.message || 'Saved', 'success');
        markInlineState(editor, 'success');
      } catch (err) {
        showInlineToast(err.message || 'Save failed', 'error');
        markInlineState(editor, 'error');
      } finally {
        editor.classList.remove('inline-saving');
        if (submitButton) submitButton.disabled = false;
      }
    };
    const forms = Array.from(editor.querySelectorAll('form[action="/board/inline-update"]'));
    const focusables = forms.flatMap((form) => Array.from(form.querySelectorAll('input:not([type="hidden"]), textarea, select, button'))).filter((el) => !el.disabled);
    forms.forEach((form) => {
      form.addEventListener('submit', (event) => {
        event.preventDefault();
        submitInlineForm(form);
      });
      const primaryInput = form.querySelector('input:not([type="hidden"]), textarea, select');
      if (!primaryInput) return;
      let blurTimer = null;
      const triggerBlurSave = () => {
        if (document.activeElement && editor.contains(document.activeElement)) return;
        if (primaryInput.tagName === 'SELECT') return;
        submitInlineForm(form);
      };
      primaryInput.addEventListener('keydown', (event) => {
        if (event.key === 'Escape') {
          event.preventDefault();
          editor.removeAttribute('open');
          return;
        }
        if (event.key === 'Enter') {
          event.preventDefault();
          submitInlineForm(form);
          return;
        }
        if (event.key === 'Tab') {
          const idx = focusables.indexOf(event.target);
          if (idx !== -1) {
            event.preventDefault();
            const nextIdx = event.shiftKey ? (idx - 1 + focusables.length) % focusables.length : (idx + 1) % focusables.length;
            focusables[nextIdx]?.focus();
          }
        }
      });
      if (primaryInput.tagName === 'SELECT') {
        primaryInput.addEventListener('change', () => {
          submitInlineForm(form);
          editor.removeAttribute('open');
        });
      } else {
        primaryInput.addEventListener('blur', () => {
          clearTimeout(blurTimer);
          blurTimer = setTimeout(triggerBlurSave, 120);
        });
      }
    });
  });
  document.addEventListener('click', (event) => {
    inlineEditors.forEach((editor) => {
      if (!editor.hasAttribute('open')) return;
      if (!editor.contains(event.target)) editor.removeAttribute('open');
    });
  });`;
}

module.exports = {
  renderInlineEditHint,
  renderInlineBoardEditor,
  buildInlineEditorScript,
};
