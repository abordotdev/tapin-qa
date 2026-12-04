// Ready-made drafts for “Nowe ogłoszenie”. Polish labels are what the owner sees.

export const ANNOUNCEMENT_TEMPLATES = [
  {
    id: 'poranne',
    label: 'Poranne maty',
    title: 'Poranne maty',
    body: 'Spokojna praktyka na start dnia.',
    price: '80',
    slots: [{ day: 'sobota', time: '09:00', minutes: '60' }],
    layout: 'plants',
    colour: 'turkus',
  },
  {
    id: 'warsztat',
    label: 'Warsztat',
    title: 'Warsztat',
    body: 'Dłuższe zajęcia z tematem przewodnim.',
    price: '120',
    slots: [{ day: 'niedziela', time: '11:00', minutes: '90' }],
    layout: 'mat',
    colour: 'szałwia',
  },
  {
    id: 'wieczorne',
    label: 'Wieczorne',
    title: 'Wieczorne zajęcia',
    body: 'Rozluźnienie po całym dniu.',
    price: '80',
    slots: [{ day: 'sroda', time: '18:30', minutes: '60' }],
    layout: 'night',
    colour: 'granat',
  },
];
