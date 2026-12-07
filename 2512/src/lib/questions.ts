import { parseKey } from './date';

export const QUESTIONS = [
  'Was war unser lustigster Moment zusammen?',
  'Wann hast du gemerkt, dass du mich magst?',
  'Was war dein erster Eindruck von mir?',
  'Welches Date würdest du gerne nochmal erleben?',
  'Was ist deine Lieblingserinnerung an uns?',
  'Wohin sollen wir unbedingt mal zusammen reisen?',
  'Was bringt dich an mir immer zum Lachen?',
  'Welcher Song erinnert dich an uns?',
  'Was ist eine kleine Sache, die ich mache und die du liebst?',
  'Was möchtest du nächstes Jahr mit mir erleben?',
  'Was war das beste Essen, das wir zusammen hatten?',
  'Welche Eigenschaft bewunderst du an mir?',
  'Was würdest du an einem perfekten gemeinsamen Sonntag machen?',
  'Welcher Film beschreibt uns am besten?',
  'Was war unser peinlichster Moment?',
  'Wofür bist du heute dankbar?',
  'Was ist dein Traum für uns in 5 Jahren?',
  'Welches Geschenk von mir hat dich am meisten gefreut?',
  'Was ist dein liebster Spitzname für mich?',
  'Wann hast du dich mir am nächsten gefühlt?',
  'Welche gemeinsame Tradition sollen wir anfangen?',
  'Was würdest du gern mal von mir lernen?',
  'Was war dein schönster Tag in diesem Monat?',
  'Wenn wir einen Tag lang tauschen würden – was würdest du als Erstes machen?',
  'Welches Abenteuer wollen wir noch erleben?',
  'Was war der beste Rat, den ich dir je gegeben habe?',
  'Welche Kleinigkeit macht dich sofort glücklich?',
  'Was ist dein Lieblingsfoto von uns und warum?',
  'Was würdest du deinem Ich vor unserem ersten Treffen sagen?',
  'Was ist unser Lied?',
  'Welcher Ort fühlt sich für dich wie „wir“ an?',
  'Was war unser bestes spontanes Erlebnis?',
  'Was hast du durch mich Neues entdeckt?',
  'Was ist dein Lieblingsessen, das ich mache – oder machen sollte?',
  'Wie sieht für dich ein perfektes Date aus?',
  'Wann hast du zuletzt an mich gedacht und gelächelt?',
  'Welche drei Wörter beschreiben uns?',
  'Was möchtest du öfter mit mir zusammen machen?',
  'Was war das Mutigste, das wir zusammen gemacht haben?',
  'Was ist dein Lieblingsmoment des Tages mit mir?',
  'Welches Tier wären wir als Paar?',
  'Was war die schönste Überraschung, die du erlebt hast?',
  'Was soll auf jeden Fall auf unsere Bucketlist?',
  'Woran erkennst du, dass ich gute Laune habe?',
  'Welche Jahreszeit passt am besten zu uns – und warum?',
  'Was würdest du mit mir machen, wenn Geld keine Rolle spielt?',
  'Was hat dich heute zum Lachen gebracht?',
  'Was ist dein liebster Ort in unserer Stadt?',
  'Welche Gewohnheit von mir findest du süß?',
  'Was möchtest du mir schon lange mal sagen?',
  'Welches Erlebnis mit uns würdest du einem Freund zuerst erzählen?',
  'Was war unser gemütlichster Abend?',
  'Welche Serie sollten wir zusammen schauen?',
  'Was ist dein liebster Duft, der dich an mich erinnert?',
  'Welche Stadt würdest du gern mit mir für einen Tag erkunden?',
  'Was war der romantischste Moment bisher?',
  'Welches Spiel würdest du gerne mit mir spielen?',
  'Was ist ein Kompliment, das du nie vergessen hast?',
  'Wie hat sich dein Leben verändert, seit wir uns kennen?',
  'Was ist unser Insider-Witz?',
];

/** deterministic question for a day */
export function questionFor(date: string): string {
  const day = Math.floor(parseKey(date).getTime() / 86_400_000);
  return QUESTIONS[((day % QUESTIONS.length) + QUESTIONS.length) % QUESTIONS.length];
}

export function randomQuestion(except: string[]): string {
  const pool = QUESTIONS.filter((q) => !except.includes(q));
  const list = pool.length ? pool : QUESTIONS;
  return list[Math.floor(Math.random() * list.length)];
}
