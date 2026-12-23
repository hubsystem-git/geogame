// The hints in List It. A clue never mentions any of the 63 names, since that would hand over an answer.
import { PLACES } from './places.js';
import { REGIONS } from './lessons.js';
import { said } from './words.js';

export const CLUES = {
  BC: 'The only province with a Pacific coast. Vancouver is its biggest city.',
  AB: 'Calgary is here, and so are the Rocky Mountain towns of Banff and Jasper.',
  SK: 'The middle one of the three Prairie provinces, with straight lines for borders.',
  MB: 'The farthest east of the three Prairie provinces. Polar bears gather here, beside Hudson Bay.',
  ON: 'More people live here than in any other province. Niagara Falls is on its border.',
  QC: 'The biggest province, where most people speak French. Montreal is its largest city.',
  NB: 'The only province where English and French are both official languages.',
  NS: 'Nearly an island, and shaped a bit like a lobster. Its name is Latin.',
  PE: 'The smallest province, known for red soil, potatoes and Anne of Green Gables.',
  NL: 'The last province to join Canada, in 1949. It has two parts, an island and a piece of the mainland.',
  YT: 'The farthest west of the three territories, where the Klondike gold rush happened.',
  NT: 'The middle one of the three territories. Great Bear Lake and Great Slave Lake are here.',
  NU: 'The biggest and newest of the three territories, created in 1999.',
  AL: 'Civil rights marchers set out from Selma, here, in 1965.',
  AK: 'The biggest state, bought from Russia in 1867.',
  AZ: 'The Grand Canyon is here.',
  AR: 'Walmart started here, and Bill Clinton was its governor before he was president.',
  CA: 'Hollywood and the Golden Gate Bridge are here.',
  CO: 'A rectangle full of ski towns, such as Aspen and Vail.',
  CT: 'Yale University is here. It\'s the farthest south of the New England states.',
  DE: 'The first state to approve the Constitution, and the second-smallest.',
  FL: 'Disney World and the Everglades are on this sunny peninsula.',
  GA: 'Known for peaches, and for hosting the 1996 Summer Olympics.',
  HI: 'The only state made entirely of islands, and the last to join, in 1959.',
  ID: 'Known for potatoes, and shaped like a house with a tall, skinny chimney.',
  IL: 'Chicago is here.',
  IN: 'Known for a 500-mile car race. It\'s the narrow one between two bigger neighbors.',
  IA: 'Corn country, known for its presidential caucuses.',
  KS: 'Dorothy and Toto lived here in The Wizard of Oz.',
  KY: 'Known for bourbon, bluegrass and a famous horse race.',
  LA: 'Shaped like a boot, and home to New Orleans and Mardi Gras.',
  ME: 'The big one in the far northeast, known for lobster.',
  MD: 'It wraps around Chesapeake Bay and is known for crabs. Baltimore is its biggest city.',
  MA: 'The Pilgrims landed here in 1620. Its coast ends in the bent arm of Cape Cod.',
  MI: 'The mitten, where Detroit and its car factories are.',
  MN: 'Known as the Land of 10,000 Lakes.',
  MS: 'Spelling it takes four S\'s, four I\'s and two P\'s.',
  MO: 'The Gateway Arch is here, in St. Louis.',
  MT: 'Big Sky Country, with Glacier National Park.',
  NE: 'Omaha is its biggest city.',
  NV: 'Las Vegas is here.',
  NH: 'Its motto is "Live Free or Die", and the White Mountains are here.',
  NJ: 'The Garden State, with the boardwalk and casinos of Atlantic City.',
  NM: 'Roswell is here, where people say a flying saucer crashed in 1947.',
  NY: 'The Statue of Liberty and the Empire State Building are here.',
  NC: 'The Wright brothers made the first airplane flight here, near Kitty Hawk.',
  ND: 'Fargo is its biggest city.',
  OH: 'The Rock & Roll Hall of Fame is here, in Cleveland.',
  OK: 'Shaped like a frying pan, and hit hard by the Dust Bowl.',
  OR: 'A famous wagon trail ended here. Portland is its biggest city.',
  PA: 'The Declaration of Independence was signed here, in Philadelphia.',
  RI: 'The smallest state, and not really an island.',
  SC: 'The Civil War began here, at Fort Sumter.',
  SD: 'Mount Rushmore is here.',
  TN: 'Elvis Presley lived here, at Graceland in Memphis.',
  TX: 'The Lone Star State, home of the Alamo.',
  UT: 'The 2002 Winter Olympics were held here, beside a very salty lake.',
  VT: 'Known for maple syrup. It\'s wide at the top, like its first letter.',
  VA: 'Jamestown, the first lasting English settlement in America, was here.',
  WA: 'Seattle and the volcano Mount St. Helens are here.',
  WV: 'The Mountain State, which broke away from its neighbor during the Civil War.',
  WI: 'Known for cheese, and for the Green Bay Packers.',
  WY: 'It has the fewest people of any state, and most of Yellowstone National Park.',
};

const NUMBER = ['', 'one', 'two', 'three', 'four'];
function spelling(text) {
  const words = text.split(' '), first = words.map(w => w[0].toUpperCase());
  if (words.length === 1) return `It has ${text.length} letters and starts with ${first[0]}.`;
  return `It's ${NUMBER[words.length]} words, starting with ${first.slice(0, -1).join(', ')} and ${first.at(-1)}.`;
}
// Everything a hint can say about a place, from the first clue to the answer itself.
export function cluesFor(id, ask) {
  const p = PLACES[id], region = REGIONS.find(r => r.ids.includes(id));
  if (ask === 'capitals') return [`It's the capital of ${said(id)}.`, spelling(p.capital), `It's ${p.capital}.`];
  // Oklahoma City and Quebec City would give the game away.
  const capital = p.capital === `${p.name} City` ? 'Its capital has the same name, with "City" added.' : `Its capital is ${p.capital}.`;
  return [`It's in ${region.said || region.name}. ${CLUES[id]}`, capital, spelling(p.name), `It's ${said(id)}.`];
}
