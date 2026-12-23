// The 63 places in the game. DC and US territories are left out on purpose.
// [id, name, type, capital, trap city, is the trap the place's biggest city?]
const ROWS = [
  ['BC', 'British Columbia', 'province', 'Victoria', 'Vancouver', true],
  ['AB', 'Alberta', 'province', 'Edmonton', 'Calgary', true],
  ['SK', 'Saskatchewan', 'province', 'Regina', 'Saskatoon', true],
  ['MB', 'Manitoba', 'province', 'Winnipeg', 'Brandon', false],
  ['ON', 'Ontario', 'province', 'Toronto', 'Ottawa', false],
  ['QC', 'Quebec', 'province', 'Quebec City', 'Montreal', true],
  ['NB', 'New Brunswick', 'province', 'Fredericton', 'Moncton', true],
  ['NS', 'Nova Scotia', 'province', 'Halifax', 'Sydney', false],
  ['PE', 'Prince Edward Island', 'province', 'Charlottetown', 'Summerside', false],
  ['NL', 'Newfoundland and Labrador', 'province', "St. John's", 'Corner Brook', false],
  ['YT', 'Yukon', 'territory', 'Whitehorse', 'Dawson City', false],
  ['NT', 'Northwest Territories', 'territory', 'Yellowknife', 'Hay River', false],
  ['NU', 'Nunavut', 'territory', 'Iqaluit', 'Rankin Inlet', false],
  ['AL', 'Alabama', 'state', 'Montgomery', 'Birmingham', false],
  ['AK', 'Alaska', 'state', 'Juneau', 'Anchorage', true],
  ['AZ', 'Arizona', 'state', 'Phoenix', 'Tucson', false],
  ['AR', 'Arkansas', 'state', 'Little Rock', 'Fayetteville', false],
  ['CA', 'California', 'state', 'Sacramento', 'Los Angeles', true],
  ['CO', 'Colorado', 'state', 'Denver', 'Colorado Springs', false],
  ['CT', 'Connecticut', 'state', 'Hartford', 'Bridgeport', true],
  ['DE', 'Delaware', 'state', 'Dover', 'Wilmington', true],
  ['FL', 'Florida', 'state', 'Tallahassee', 'Miami', false],
  ['GA', 'Georgia', 'state', 'Atlanta', 'Savannah', false],
  ['HI', 'Hawaii', 'state', 'Honolulu', 'Hilo', false],
  ['ID', 'Idaho', 'state', 'Boise', 'Idaho Falls', false],
  ['IL', 'Illinois', 'state', 'Springfield', 'Chicago', true],
  ['IN', 'Indiana', 'state', 'Indianapolis', 'Fort Wayne', false],
  ['IA', 'Iowa', 'state', 'Des Moines', 'Cedar Rapids', false],
  ['KS', 'Kansas', 'state', 'Topeka', 'Wichita', true],
  ['KY', 'Kentucky', 'state', 'Frankfort', 'Louisville', true],
  ['LA', 'Louisiana', 'state', 'Baton Rouge', 'New Orleans', true],
  ['ME', 'Maine', 'state', 'Augusta', 'Portland', true],
  ['MD', 'Maryland', 'state', 'Annapolis', 'Baltimore', true],
  ['MA', 'Massachusetts', 'state', 'Boston', 'Worcester', false],
  ['MI', 'Michigan', 'state', 'Lansing', 'Detroit', true],
  ['MN', 'Minnesota', 'state', 'Saint Paul', 'Minneapolis', true],
  ['MS', 'Mississippi', 'state', 'Jackson', 'Gulfport', false],
  ['MO', 'Missouri', 'state', 'Jefferson City', 'St. Louis', false],
  ['MT', 'Montana', 'state', 'Helena', 'Billings', true],
  ['NE', 'Nebraska', 'state', 'Lincoln', 'Omaha', true],
  ['NV', 'Nevada', 'state', 'Carson City', 'Las Vegas', true],
  ['NH', 'New Hampshire', 'state', 'Concord', 'Manchester', true],
  ['NJ', 'New Jersey', 'state', 'Trenton', 'Newark', true],
  ['NM', 'New Mexico', 'state', 'Santa Fe', 'Albuquerque', true],
  ['NY', 'New York', 'state', 'Albany', 'New York City', true],
  ['NC', 'North Carolina', 'state', 'Raleigh', 'Charlotte', true],
  ['ND', 'North Dakota', 'state', 'Bismarck', 'Fargo', true],
  ['OH', 'Ohio', 'state', 'Columbus', 'Cleveland', false],
  ['OK', 'Oklahoma', 'state', 'Oklahoma City', 'Tulsa', false],
  ['OR', 'Oregon', 'state', 'Salem', 'Portland', true],
  ['PA', 'Pennsylvania', 'state', 'Harrisburg', 'Philadelphia', true],
  ['RI', 'Rhode Island', 'state', 'Providence', 'Warwick', false],
  ['SC', 'South Carolina', 'state', 'Columbia', 'Charleston', true],
  ['SD', 'South Dakota', 'state', 'Pierre', 'Sioux Falls', true],
  ['TN', 'Tennessee', 'state', 'Nashville', 'Memphis', false],
  ['TX', 'Texas', 'state', 'Austin', 'Houston', true],
  ['UT', 'Utah', 'state', 'Salt Lake City', 'Provo', false],
  ['VT', 'Vermont', 'state', 'Montpelier', 'Burlington', true],
  ['VA', 'Virginia', 'state', 'Richmond', 'Virginia Beach', true],
  ['WA', 'Washington', 'state', 'Olympia', 'Seattle', true],
  ['WV', 'West Virginia', 'state', 'Charleston', 'Huntington', false],
  ['WI', 'Wisconsin', 'state', 'Madison', 'Milwaukee', true],
  ['WY', 'Wyoming', 'state', 'Cheyenne', 'Casper', false],
];

export const PLACES = Object.fromEntries(ROWS.map(([id, name, type, capital, trap, trapIsBiggest]) =>
  [id, { id, name, type, capital, trap, trapIsBiggest, country: type === 'state' ? 'us' : 'ca' }]));

export const CANADA = ROWS.filter(r => r[2] !== 'state').map(r => r[0]);
export const STATES = ROWS.filter(r => r[2] === 'state').map(r => r[0]);

// The three maps players choose from.
export const MAPS = {
  ca: { name: 'Canada', ids: CANADA, boxes: ['mar'], types: ['province', 'territory'], what: 'provinces and territories' },
  us: { name: 'United States', ids: STATES, boxes: ['ne'], types: ['state'], what: 'states' },
  na: { name: 'Canada + US', ids: [...CANADA, ...STATES], boxes: ['ne', 'mar'], types: ['state', 'province', 'territory'], what: 'places' },
};

// Short label for the map when the full name doesn't fit.
export const shortName = id => (id === 'PE' ? 'PEI' : id);
