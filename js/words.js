// Everything the game says after a guess, including coaching.
import { PLACES, MAPS } from './places.js';

export const said = id => (id === 'NT' ? 'the Northwest Territories' : PLACES[id].name);
const start = text => text[0].toUpperCase() + text.slice(1);
export const count = (n, one, many = one + 's') => `${n} ${n === 1 ? one : many}`;

export function clock(ms) {
  const tenths = Math.floor(ms / 100), m = Math.floor(tenths / 600), s = Math.floor(tenths / 10) % 60;
  return `${m}:${String(s).padStart(2, '0')}.${tenths % 10}`;
}

// Why a capital someone picked is wrong.
function wrongCapital(other, trap) {
  const p = PLACES[other];
  if (!trap) return `${p.capital} is the capital of ${said(other)}.`;
  if (other === 'ON') return 'Ottawa is the capital of Canada, but Toronto is the capital of Ontario.';
  return p.trapIsBiggest ? `${p.trap} is the biggest city in ${said(other)}, but ${p.capital} is the capital.`
    : `${p.trap} is in ${said(other)} too, but ${p.capital} is the capital.`;
}

// Place It and Race It. `guess` is the place the name was dropped on.
export function afterDrop(g, result, target, guess) {
  const { mode, coach, ask } = g.setup, capitals = ask === 'capitals';
  const hit = coach && guess ? `That's ${said(guess)}${capitals ? `, and its capital is ${PLACES[guess].capital}` : ''}.` : 'Not there.';
  switch (result.kind) {
    case 'nothing': return "That didn't land on a place, so it doesn't count.";
    case 'finished': return "That one's already finished, so it doesn't count.";
    case 'repeat': return "You've already tried that one, so it doesn't count.";
    case 'right':
      if (mode === 'race') return 'Right.';
      return ['Right. 3 points.', 'Right on the second guess. 2 points.', 'Right on the third guess. 1 point.'][result.tries - 1];
    case 'missed': return `${hit} ${capitals ? `${PLACES[target].capital} is in ${said(target)}, shown in yellow.` : `${start(said(target))} is shown in yellow.`}`;
    default: return mode === 'race' ? (coach ? hit : 'Not there. Keep going.') : `${hit} ${count(result.left, 'guess', 'guesses')} left.`;
  }
}

// A typed answer that didn't use up the guess, in Name It and both quizzes.
export const notCounted = last => `Type the full name. ${last.short ? 'Strict spelling doesn\'t take short forms' : 'Postal codes don\'t count'}, but that didn't use up your guess.`;

// Name It. `last` is what rules.answer returned.
export function afterNaming(g, last, id) {
  const p = PLACES[id], capitals = g.setup.ask === 'capitals';
  if (last.right) return last.typo ? `Right. It's spelled ${capitals ? p.capital : p.name}.` : 'Right.';
  if (last.misspelled) return `Close, but it's spelled ${capitals ? p.capital : p.name}.`;
  const lines = [capitals ? `This is ${said(id)}, and its capital is ${p.capital}.` : `This is ${said(id)}.`];
  if (g.setup.coach && last.other) {
    const shown = MAPS[g.setup.map].ids.includes(last.other);
    if (capitals && last.trap && last.other === id) lines.push(id === 'ON' ? 'Ottawa is the capital of Canada.' : p.trapIsBiggest ? `${p.trap} is its biggest city.` : `${p.trap} is another city there.`);
    else if (capitals) lines.push(`${last.trap ? `${PLACES[last.other].trap} is in ${said(last.other)}` : `${PLACES[last.other].capital} is the capital of ${said(last.other)}`}${shown ? ', shown in red' : ''}.`);
    else lines.push(shown ? `${start(said(last.other))} is shown in red.` : `${start(said(last.other))} is in ${PLACES[last.other].country === 'ca' ? 'Canada' : 'the US'}.`);
  }
  return lines.join(' ');
}

// List It. What's on this list, in a sentence.
const LISTS = {
  names: { us: 'US states', ca: 'Canada\'s provinces and territories', na: 'states, provinces and territories' },
  capitals: { us: 'US state capitals', ca: 'Canada\'s provincial and territorial capitals', na: 'state, provincial and territorial capitals' },
};
// `found` is what answers.findAnswer made of the typed text, and `result` is what happened to it.
export function afterListing(g, found, result) {
  const { ask, map } = g.setup, capitals = ask === 'capitals', list = `This list is ${LISTS[ask][map]}.`;
  if (result === 'refused') return found.short ? 'Type the full name. Strict spelling doesn\'t take short forms.' : 'Almost. Check the spelling.';
  if (found.id) {
    const text = capitals ? PLACES[found.id].capital : start(said(found.id));
    if (result === 'added') return found.typo ? `Added. It's spelled ${capitals ? text : PLACES[found.id].name}.` : `Added ${capitals ? text : said(found.id)}.`;
    if (result === 'already') return `${text} is already on the list.`;
    if (g.replay && MAPS[map].ids.includes(found.id)) return `${text} isn't one of the ones you missed.`;
    return `${text} is in ${PLACES[found.id].country === 'ca' ? 'Canada' : 'the US'}. ${list}`;
  }
  if (found.city === 'Ottawa' && capitals) return 'Ottawa is the capital of Canada, but not of a province.';
  if (found.outside === 'Washington, DC' && capitals) return 'Washington, DC is the capital of the US, but not of a state.';
  if (found.outside) return `${found.outside} isn't a state, so it isn't on the list.`;
  if (found.city) return capitals ? `${found.city} is a big city, but not a capital.` : `${found.city} is a city. ${list}`;
  if (found.place) return `${start(said(found.place))} is a ${PLACES[found.place].type}. ${list}`;
  if (found.code) return 'Type the full name. Postal codes don\'t count.';
  return 'That doesn\'t match anything on the list. Check the spelling.';
}

// Capital Quiz and Reverse Quiz.
export function afterQuiz(g, last, id) {
  const p = PLACES[id], capitalQuiz = g.setup.mode === 'capital';
  if (last.right) return last.typo ? `Right. It's spelled ${capitalQuiz ? p.capital : p.name}.` : 'Right.';
  if (last.misspelled) {
    const spelled = `it's spelled ${capitalQuiz ? p.capital : p.name}`;
    return !last.typeAsked ? `Close, but ${spelled}.` : last.typeRight ? `${start(p.type)} is right, but ${spelled}.` : `Close, but ${spelled}, and ${capitalQuiz ? said(id) : 'it'}${capitalQuiz ? ' is' : '\'s'} a ${p.type}.`;
  }
  const lines = [];
  if (!last.typeAsked) lines.push(`The capital of ${said(id)} is ${p.capital}.`);
  else if (last.blankRight) lines.push(`${capitalQuiz ? p.capital : start(said(id))} is right, but ${capitalQuiz ? said(id) : 'it'}'s a ${p.type}.`.replace(`${said(id)}'s a`, `${said(id)} is a`));
  else if (last.typeRight) lines.push(`${start(p.type)} is right, but ${capitalQuiz ? `the capital is ${p.capital}` : `${p.capital} is the capital of ${said(id)}`}.`);
  else lines.push(capitalQuiz ? `${start(said(id))} is a ${p.type}, and its capital is ${p.capital}.` : `${p.capital} is the capital of ${said(id)}, a ${p.type}.`);
  if (g.setup.coach && last.other && !last.blankRight) {
    if (!capitalQuiz) lines.push(`The capital of ${said(last.other)} is ${PLACES[last.other].capital}.`);
    else if (last.trap && last.other === id) lines.push(id === 'ON' ? 'Ottawa is the capital of Canada.' : p.trapIsBiggest ? `${p.trap} is its biggest city.` : `${p.trap} is another city there.`);
    else lines.push(wrongCapital(last.other, last.trap));
  }
  return lines.join(' ');
}
