const version = new URL(import.meta.url).search;
const { el } = await import(`./dom.js${version}`);
const { closePearlSelect } = await import(`./pearl-selects.js${version}`);
const { closePearlCalendar } = await import(`./pearl-calendar.js${version}`);

// Keep the original controls mounted so changing pages never discards edits.
export function createCreatorSteps({ form, steps, title, onPreview, onStepSave, initialStep = 0 }) {
  let current = 0;
  let saving = false;
  let disabledBeforeSave = [];
  const saveStatus = el('p', { className: 'note creator-autosave', role: 'status', hidden: true });
  const heading = el('h2', { id: 'creator-step-title', tabIndex: -1 });
  const count = el('p', { className: 'creator-step-count' });
  const progress = el('nav', { className: 'creator-progress', 'aria-label': 'Kroki kreatora' });
  const panels = steps.map((step, index) =>
    el(
      'section',
      {
        id: `creator-step-${index + 1}`,
        className: 'creator-step pearl-section',
        'aria-label': step.title,
        hidden: index !== 0,
      },
      step.nodes
    )
  );
  const buttons = steps.map((step, index) =>
    el(
      'button',
      {
        className: 'btn second',
        type: 'button',
        'aria-label': `${index + 1}. ${step.title}`,
        'aria-controls': panels[index].id,
        onClick: () => navigate(index),
      },
      String(index + 1)
    )
  );
  progress.append(...buttons);
  progress.style.setProperty('--creator-step-count', String(steps.length));
  const back = el(
    'button',
    { className: 'btn second', type: 'button', onClick: () => navigate(current - 1) },
    'Wstecz'
  );
  const next = el('button', { className: 'btn main', type: 'button', onClick: advance }, 'Dalej');
  form.classList.add('creator-wizard');
  // Validation must reveal a hidden step before the browser focuses its field.
  form.noValidate = true;
  form.append(
    el('header', { className: 'creator-heading' }, el('h1', {}, title), progress, count, heading),
    el('div', { className: 'creator-pages' }, panels),
    saveStatus,
    el('div', { className: 'creator-navigation' }, back, next)
  );
  function show(index, focus = true) {
    closePearlSelect();
    closePearlCalendar();
    current = Math.max(0, Math.min(index, steps.length - 1));
    form.classList.toggle('creator-flow', steps[current].flow === true);
    panels.forEach((panel, item) => {
      panel.hidden = item !== current;
    });
    buttons.forEach((button, item) => {
      if (item === current) button.setAttribute('aria-current', 'step');
      else button.removeAttribute('aria-current');
    });
    count.textContent = `Krok ${current + 1} z ${steps.length}`;
    heading.textContent = steps[current].title;
    back.disabled = current === 0;
    next.hidden = current === steps.length - 1;
    panels[current].scrollTop = 0;
    if (form.isConnected) window.scrollTo({ top: 0, behavior: 'instant' });
    if (steps[current].preview) onPreview();
    if (focus) heading.focus({ preventScroll: true });
  }
  function validate(root) {
    const invalid = [...root.querySelectorAll('input, select, textarea')].find(
      (input) => input.willValidate && !input.validity.valid
    );
    if (!invalid) return true;
    show(
      panels.findIndex((panel) => panel.contains(invalid)),
      false
    );
    invalid.dispatchEvent(new CustomEvent('creator-reveal', { bubbles: true }));
    const details = invalid.closest('details');
    if (details) details.open = true;
    invalid.reportValidity();
    invalid.focus({ preventScroll: true });
    return false;
  }
  function advance() {
    return navigate(current + 1);
  }
  async function navigate(index) {
    if (saving || index === current) return;
    if (!validate(panels[current]) || steps[current].validate?.() === false) return;
    const destination = Math.max(0, Math.min(index, steps.length - 1));
    setBusy(true);
    try {
      if (onStepSave) {
        saveStatus.hidden = false;
        saveStatus.className = 'note creator-autosave';
        saveStatus.textContent = 'Zapisuję szkic…';
        await onStepSave(destination);
        saveStatus.textContent =
          'Szkic zapisany. Kliknij Zapisz w ostatnim kroku, aby zmienić stronę.';
      }
      show(destination);
    } catch (error) {
      console.error(error);
      saveStatus.className = 'note bad creator-autosave';
      saveStatus.hidden = false;
      saveStatus.textContent =
        'Nie udało się zapisać szkicu. Dane zostały w formularzu. Spróbuj przejść dalej ponownie.';
    } finally {
      setBusy(false);
    }
  }
  function setBusy(busy) {
    saving = busy;
    if (busy) {
      disabledBeforeSave = [...form.querySelectorAll('input, select, textarea, button')].map(
        (node) => [node, node.disabled]
      );
      disabledBeforeSave.forEach(([node]) => (node.disabled = true));
    } else {
      disabledBeforeSave.forEach(([node, disabled]) => (node.disabled = disabled));
      back.disabled = current === 0;
    }
  }
  form.addEventListener('input', () => {
    if (!onStepSave || saving) return;
    saveStatus.hidden = false;
    saveStatus.className = 'note creator-autosave';
    saveStatus.textContent = 'Autozapis zapisze te zmiany po przejściu do innego kroku.';
  });
  show(initialStep, false);
  return {
    show,
    validate: () => validate(form),
    advance,
    isLast: () => current === steps.length - 1,
    current: () => current,
    isSaving: () => saving,
    setBusy,
  };
}
