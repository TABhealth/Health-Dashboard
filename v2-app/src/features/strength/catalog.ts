export const muscles = [
  'Brust',
  'Rücken',
  'Schultern',
  'Bizeps',
  'Trizeps',
  'Quadrizeps',
  'Beinbeuger',
  'Gesäß',
  'Waden',
  'Bauch',
  'Unterarme',
]
export const equipment = [
  'Maschine',
  'Kabelzug',
  'Kurzhantel',
  'Langhantel',
  'Körpergewicht',
  'Sonstige',
]
export const catalog = [
  ['Brustpresse', 'Brust', 'Trizeps', 'Maschine'],
  ['Butterfly', 'Brust', 'Schultern', 'Maschine'],
  ['Beinpresse', 'Quadrizeps', 'Gesäß', 'Maschine'],
  ['Beinbeugen liegend', 'Beinbeuger', 'Waden', 'Maschine'],
  ['Beinstrecken', 'Quadrizeps', '', 'Maschine'],
  ['Wadenheben sitzend', 'Waden', '', 'Maschine'],
  ['Latzug', 'Rücken', 'Bizeps', 'Kabelzug'],
  ['Rudern am Kabel', 'Rücken', 'Bizeps', 'Kabelzug'],
  ['Trizepsdrücken', 'Trizeps', '', 'Kabelzug'],
  ['Face Pulls', 'Schultern', 'Rücken', 'Kabelzug'],
  ['Seitheben', 'Schultern', '', 'Kurzhantel'],
  ['Kurzhantel-Bankdrücken', 'Brust', 'Trizeps', 'Kurzhantel'],
  ['Bizepscurls', 'Bizeps', 'Unterarme', 'Kurzhantel'],
  ['Split Squats', 'Quadrizeps', 'Gesäß', 'Kurzhantel'],
  ['Bankdrücken', 'Brust', 'Trizeps', 'Langhantel'],
  ['Kniebeugen', 'Quadrizeps', 'Gesäß', 'Langhantel'],
  ['Kreuzheben', 'Rücken', 'Beinbeuger', 'Langhantel'],
  ['Schulterdrücken', 'Schultern', 'Trizeps', 'Langhantel'],
  ['Liegestütze', 'Brust', 'Trizeps', 'Körpergewicht'],
  ['Klimmzüge', 'Rücken', 'Bizeps', 'Körpergewicht'],
  ['Dips', 'Trizeps', 'Brust', 'Körpergewicht'],
  ['Plank', 'Bauch', 'Schultern', 'Körpergewicht'],
  ['Seitstütz', 'Bauch', 'Schultern', 'Körpergewicht'],
].map(([name, primary_muscle, secondary_muscle, device]) => ({
  name,
  primary_muscle,
  secondary_muscle,
  device,
  modality:
    name === 'Plank' || name === 'Seitstütz'
      ? 'timed'
      : device === 'Körpergewicht'
        ? 'body'
        : 'external',
}))
