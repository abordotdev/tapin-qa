const version = new URL(import.meta.url).search;
const { el } = await import(`./dom.js${version}`);
const { priceItems, priceAmount } = await import(`./price.js${version}`);

export function createPriceEditor(source, onChange) {
  const items = priceItems(source);
  const descriptions = items.filter(
    (item) => item.kind === 'description' || (!item.amount && !item.kind)
  );
  const single = items.find(
    (item) =>
      item.kind === 'single' ||
      (!item.kind && (!item.label || /^(jedno|pojedyncze) wejście$/i.test(item.label)))
  );
  let passes = items
    .filter((item) => item !== single && !descriptions.includes(item))
    .map((item) => ({
      ...item,
      entries: item.entries || item.label.match(/^Karnet\s+(\d+)/i)?.[1] || '',
      legacy: !item.kind && !/^Karnet(?:\s+\d+\s+wejść)?$/i.test(item.label),
    }));
  if (!passes.length) passes = [{ entries: '', amount: '' }];
  const description = el(
    'textarea',
    { id: 'price-description', className: 'fld', maxLength: 1000, rows: 3 },
    descriptions.map((item) => item.label).join('\n')
  );
  description.addEventListener('input', onChange);
  const amountField = (id, value, label, update) => {
    const input = el('input', {
      id,
      className: 'fld',
      type: 'text',
      inputMode: 'decimal',
      pattern: '[0-9]+([.,][0-9]{1,2})?',
      maxLength: 40,
      value: value || '',
    });
    input.addEventListener('input', () => {
      update(input.value);
      onChange();
    });
    return {
      input,
      node: el(
        'div',
        {},
        el('label', { className: 'lbl', htmlFor: id }, label),
        el(
          'div',
          { className: 'price-field' },
          input,
          el('span', { className: 'price-suffix' }, 'zł')
        )
      ),
    };
  };
  let singleAmount = single?.amount || '';
  const entry = amountField('price-amount-0', singleAmount, 'Jedno wejście', (value) => {
    singleAmount = value;
  });
  const list = el('div', { className: 'price-list-editor' });
  const add = el(
    'button',
    {
      className: 'btn second',
      type: 'button',
      onClick: () => {
        passes.push({ entries: '', amount: '' });
        render();
        list.lastElementChild.querySelector('input').focus();
        onChange();
      },
    },
    'Dodaj karnet'
  );
  const render = () => {
    list.replaceChildren(
      ...passes.map((pass, index) => {
        const count = el('input', {
          id: `price-entries-${index}`,
          className: 'fld',
          type: 'number',
          min: 1,
          step: 1,
          inputMode: 'numeric',
          value: pass.entries,
        });
        count.addEventListener('input', () => {
          pass.entries = count.value;
          onChange();
        });
        const label = el('input', {
          id: `price-legacy-${index}`,
          className: 'fld',
          type: 'text',
          maxLength: 100,
          value: pass.label || '',
        });
        label.addEventListener('input', () => {
          pass.label = label.value;
          onChange();
        });
        return el(
          'fieldset',
          { className: 'price-row' },
          el('legend', {}, pass.legacy ? 'Zapisana pozycja cennika' : `Karnet ${index + 1}`),
          ...(pass.legacy
            ? [
                el('label', { className: 'lbl', htmlFor: label.id }, 'Opis zapisanej pozycji'),
                label,
              ]
            : [el('label', { className: 'lbl', htmlFor: count.id }, 'Liczba wejść'), count]),
          amountField(`price-amount-${index + 1}`, pass.amount, 'Cena karnetu', (value) => {
            pass.amount = value;
          }).node,
          el(
            'button',
            {
              className: 'btn third',
              type: 'button',
              onClick: () => {
                passes.splice(index, 1);
                render();
                onChange();
              },
            },
            'Usuń karnet'
          )
        );
      })
    );
    add.disabled = passes.length >= 18;
  };
  render();
  return {
    node: el(
      'div',
      {},
      el('label', { className: 'lbl', htmlFor: description.id }, 'Opis ceny'),
      description,
      entry.node,
      list,
      add
    ),
    read() {
      const items = [];
      if (description.value.trim())
        items.push({ kind: 'description', label: description.value.trim(), amount: '' });
      if (priceAmount(singleAmount))
        items.push({ kind: 'single', label: 'Jedno wejście', amount: priceAmount(singleAmount) });
      for (const pass of passes) {
        if (pass.legacy) {
          if (pass.label || pass.amount)
            items.push({ label: pass.label, amount: priceAmount(pass.amount) });
        } else if (pass.entries || pass.amount)
          items.push({
            kind: 'pass',
            entries: pass.entries,
            label: pass.entries ? `Karnet ${pass.entries} wejść` : 'Karnet',
            amount: priceAmount(pass.amount),
          });
      }
      return {
        price: items.length === 1 ? items[0].amount : '',
        priceItems: JSON.stringify(items),
      };
    },
  };
}
