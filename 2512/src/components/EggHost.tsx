import { useEffect, useRef } from 'react';
import { AppState } from 'react-native';

import { daysBetween, dateKey } from '../lib/date';
import { dueMilestone, matchExtra, momentKeys } from '../lib/eggs';
import { popupsBusy } from '../lib/popups';
import { usePeople, useStore } from '../lib/store';
import { revealEgg, showEgg } from './EggOverlay';

/** schaut beim Öffnen und alle 20 s nach zeitabhängigen Geheimnissen */
export function EggHost() {
  const { data, findEgg } = useStore();
  const people = usePeople();
  const ref = useRef({ data, findEgg, people });
  useEffect(() => {
    ref.current = { data, findEgg, people };
  }, [data, findEgg, people]);
  const greeted = useRef(new Set<string>());

  useEffect(() => {
    const check = () => {
      const { data: d, findEgg: find, people: names } = ref.current;
      // der Willkommensbrief hat Vorrang – danach geht es weiter
      const w = d.welcome;
      if (w && w.text.trim() && !w.seenAt && d.settings.me !== w.from) return;
      // erst Post, Schatzsuche & Co. – in 20 s wird nochmal geschaut
      if (popupsBusy()) return;
      const me = d.settings.me ?? 'a';
      const partner = names[me === 'a' ? 'b' : 'a'];
      const now = new Date();
      const day = dateKey(now);
      const once = (key: string) => {
        if (greeted.current.has(key)) return false;
        greeted.current.add(key);
        return true;
      };
      // Meilenstein mit Brief vom anderen
      if (d.settings.togetherSince) {
        const days = daysBetween(d.settings.togetherSince, day);
        const due = dueMilestone(d, d.settings.me, days);
        if (due && once(`m:${due.m.days}`)) {
          find(me, `m:${due.m.days}`);
          showEgg({ kicker: `${due.m.days} TAGE ZUSAMMEN 🏆`, title: `${due.m.days} Tage!`, message: due.m.text ? `${due.m.text}\n\n— ${names[due.from]} ♥` : undefined, photo: due.m.photo, effect: 'konfetti' });
          return;
        }
        // runde Hunderter auch ohne Brief
        if (days > 0 && days % 100 === 0 && once(`r:${day}`)) {
          showEgg({ small: true, title: `🎉 ${days} Tage zusammen!`, message: 'Auf die nächsten hundert 💞' });
          return;
        }
      }
      // geheimer Moment – vom anderen festgelegt (Tag oder Stunde)
      const moment = matchExtra(d, d.settings.me, 'moment', momentKeys(now));
      if (moment && !d.eggsFound?.[`${me}:x:${moment.id}`] && once(`x:${moment.id}`)) {
        revealEgg(find, me, `x:${moment.id}`, moment.payload, 'Genau jetzt … ⏳');
        return;
      }
      // 12:25 – unsere Uhrzeit
      if (now.getHours() === 12 && now.getMinutes() === 25 && once(`t:${day}`)) {
        if (find(me, 'time1225')) showEgg({ title: '12:25', message: `Unsere Uhrzeit. Genau jetzt denkt bestimmt ${partner} an dich 💞`, effect: 'herzen' });
        else showEgg({ small: true, title: '🕛 12:25 – unsere Zeit', message: 'hab dich lieb' });
        return;
      }
      // Nachteule
      if (now.getHours() < 4 && once(`n:${day}`)) {
        if (find(me, 'night')) showEgg({ title: 'Nachteule 🌙', message: `Du solltest schlafen … aber schön, dass du hier bist. ${partner} träumt bestimmt gerade von dir.`, effect: 'sterne' });
        else showEgg({ small: true, title: '🌙 Schlaf schön', message: `${partner} denkt an dich` });
      }
    };
    const t0 = setTimeout(check, 3500);
    const iv = setInterval(() => {
      if (AppState.currentState === 'active') check();
    }, 20000);
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'active') setTimeout(check, 1500);
    });
    return () => {
      clearTimeout(t0);
      clearInterval(iv);
      sub.remove();
    };
  }, []);
  return null;
}
