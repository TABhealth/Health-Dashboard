import {
  Activity,
  Apple,
  Brain,
  ChartNoAxesCombined,
  HeartPulse,
  LayoutDashboard,
} from 'lucide-react'
export const navigationGroups = [
  {
    title: 'Übersicht',
    icon: LayoutDashboard,
    items: [
      ['Dashboard', '/'],
      ['Mein Tag', '/mein-tag'],
      ['Wochenplan', '/wochenplan'],
      ['Routinen', '/routinen'],
      ['Ziele & Fortschritt', '/ziele'],
    ],
  },
  {
    title: 'Körper & Performance',
    icon: Activity,
    items: [
      ['Vitalwerte', '/vitalwerte'],
      ['Körperzusammensetzung', '/koerper'],
      ['Krafttraining', '/krafttraining'],
      ['Ausdauer & Aktivität', '/aktivitaet'],
      ['Schlaf & Regeneration', '/schlaf'],
      ['Mobilität & Haltung', '/mobilitaet'],
    ],
  },
  {
    title: 'Ernährung',
    icon: Apple,
    items: [
      ['Ernährung', '/ernaehrung'],
      ['Supplements', '/supplements'],
    ],
  },
  {
    title: 'Geist & Wohlbefinden',
    icon: Brain,
    items: [
      ['Kognition & Gedächtnis', '/kognition'],
      ['Koordination & Reaktion', '/koordination'],
      ['Mentales Wohlbefinden', '/wohlbefinden'],
      ['Soziales & Lebensqualität', '/soziales'],
    ],
  },
  {
    title: 'Gesundheit & Prävention',
    icon: HeartPulse,
    items: [
      ['Medizin & Vorsorge', '/vorsorge'],
      ['Umwelt & Lebensstil', '/umwelt'],
      ['Körperpflege & Sinne', '/koerperpflege'],
    ],
  },
  {
    title: 'Analyse & System',
    icon: ChartNoAxesCombined,
    items: [
      ['Trends & Analysen', '/trends'],
      ['Experimente', '/experimente'],
      ['Journal', '/journal'],
      ['Berichte', '/berichte'],
      ['Datenquellen', '/datenquellen'],
      ['Einstellungen', '/einstellungen'],
    ],
  },
] as const
