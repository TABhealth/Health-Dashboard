import { Activity, LayoutDashboard, Settings } from 'lucide-react'
export const navigationGroups = [
  {
    title: 'Übersicht & Planung',
    icon: LayoutDashboard,
    items: [
      ['Dashboard', '/'],
      ['Mein Tag', '/mein-tag'],
      ['Wochenplan', '/wochenplan'],
      ['Routinen', '/routinen'],
      ['Aktivitätstracker', '/aktivitaetstracker'],
    ],
  },
  {
    title: 'Gesundheit & Fitness',
    icon: Activity,
    items: [
      ['Körperentwicklung', '/koerper'],
      ['Ernährung', '/ernaehrung'],
      ['Krafttraining', '/krafttraining'],
      ['Ausdauer & Aktivität', '/aktivitaet'],
      ['Vitalwerte', '/vitalwerte'],
      ['Schlaf', '/schlaf'],
      ['Supplements', '/supplements'],
      ['Mobilität & Haltung', '/mobilitaet'],
    ],
  },
  { title: 'System', icon: Settings, items: [['Einstellungen', '/einstellungen']] },
] as const
