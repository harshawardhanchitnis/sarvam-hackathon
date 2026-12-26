// Jokes written by hand, for the guesses people are most likely to make. One of them goes in among Sarvam's own tries, and Prism chooses.
// They follow the word “No.”, so each one takes the guess as if it were real. None of them may point at what is being made.
// [words in the guess, in English, and the jokes]
export const LIKELY = [
  ['flowers?|roses?|lotus|marigolds?|petals?|garland', 'The goat next door has already seen it.', 'My aunt would ask whose garden it came from.'],
  ['peacocks?', 'It would want to be filmed from the other side.', 'It came, saw our balcony, and left.'],
  ['maze|labyrinth|puzzle', 'The milkman went in this morning. We are still waiting.', 'My father would refuse to ask anyone the way.'],
  ['maps?|atlas', 'It would never fold back the same way.', 'My uncle has already corrected it with a pen.'],
  ['snakes?|cobra', 'The whole lane would come, to give advice.', 'It would ask for milk once, and after that for tea.'],
  ['fish|aquarium|whale|shark', 'The cat has asked to see the plan.', 'It would need water in exactly the hour we get none.'],
  ['butterfl(y|ies)|moth', 'It would sit on everybody except the one with the camera.'],
  ['parrots?', 'It would learn the one word we asked it not to.'],
  ['pigeons?|crows?|sparrows?|birds?|birdhouse|nest', 'The pigeons have objected in writing.', 'It would be up at four, and so would we.'],
  ['elephants?', 'The lift here takes six people.', 'It would remember who forgot its birthday.'],
  ['cows?|bull|buffaloe?s?', 'It would stand in the middle of the road and think.'],
  ['tigers?|lions?|leopard', 'The street dogs have already spoken to it.'],
  ['cats?|kitten', 'It looked at us once and moved in next door.'],
  ['dogs?|puppy|kennel|doghouse', 'The dog has already chosen the sofa.'],
  ['horses?|camels?|donkeys?', 'It would still ask what we are paying.'],
  ['gardens?|plants?|saplings?|vegetable patch', 'The cow has already heard about it.', 'My aunt has already taken a cutting, and then two more.'],
  ['trees?', 'All its mangoes would fall on the neighbour’s side.', 'My mother has already cut it back, for its own good.'],
  ['roads?|paths?|way|highway|street', 'It would be dug up again the morning it was finished.', 'An uncle is already standing on it, giving directions.'],
  ['bridges?|tunnel', 'Somebody would open a tea stall on it before it was finished.'],
  ['tree ?house', 'The crows have refused permission.'],
  ['shops?|stores?|restaurants?|cafes?|business|start-?up|bakery', 'I would be its best customer, and its biggest loss.', 'My uncle has already asked for the family rate.'],
  ['kitchens?', 'The biscuits have already been hidden in it.'],
  ['gym', 'It opened in January. It closed in January.'],
  ['swimming pool|pool', 'It would have one uncle in it, up to the knees, all day.'],
  ['wedding|marriage|bride|groom', 'Nobody has told the groom yet.', 'The food is ready. The families are still talking.'],
  ['birthday|party|surprise|celebration', 'My uncle has already told everyone.', 'We blew up one balloon and sat down.'],
  ['cakes?|pastry', 'There was one. There are also children here.', 'Somebody has already tasted it from the back.'],
  ['rotis?|chapatis?|parathas?|naan|bread', 'It came out as a map of Australia.', 'My grandmother has already called it a papad.'],
  ['dosas?|idlis?|uttapams?|vadas?', 'The first one stuck. The second was eaten standing up.'],
  ['biryani|pulao', 'The whole building would remember that we are friends.', 'Somebody would ask if there is also plain rice.'],
  ['samosas?|pakoras?|pakodas?|vada pav|chaat|snacks?', 'There were six this morning. We are not discussing it.'],
  ['jalebis?|laddus?|laddoos?|ladoos?|halwa|barfi|mithai|sweets?|dessert|gulab jamuns?|chocolates?|ice cream', 'It is for the guests. We are not allowed to know more.', 'There would be twelve at night and nine in the morning.'],
  ['pickles?|achaar|papads?', 'My grandmother lets nobody near the jar.'],
  ['tea|chai|coffee', 'Somebody would want no sugar, and then ask for sugar.'],
  ['pizza|burgers?|noodles|pasta|sandwich|food|dish|dinner|lunch|breakfast|recipe|curry', 'My mother has already added something to it.', 'It was dinner. Then somebody lifted the lid.'],
  ['ai|chatbot|artificial intelligence', 'It has met my uncle. It has no further questions.', 'My mother already knows everything, and faster.'],
  ['robots?', 'It has already been sent out for coriander.', 'It swept half the room and asked for leave.'],
  ['drones?', 'The pigeons made it land.'],
  ['websites?|web page|webpage|portal', 'My uncle would ask which shop it is in.', 'It would ask if I am a robot. My mother has wondered too.'],
  ['games?|video ?games?', 'The children finished it before it was finished.', 'My mother would say five more minutes, and mean now.'],
  ['apps?|software', 'It would want my location before it says hello.', 'My mother would ask if it also comes on television.'],
  ['phones?|mobiles?', 'It would live at three percent.'],
  ['computers?|laptops?|tv|television', 'The cat has already sat on it, and sent something.'],
  ['songs?|music|tune|album|band', 'The neighbours already know all the words.', 'My aunt would clap, only not at the same time.'],
  ['dance|dancing', 'My uncle has already joined in.'],
  ['films?|movies?|cinema|serial|web series|videos?|reels?', 'Everybody here wants to be the hero. Nobody will hold the light.', 'My aunt has already told everyone the ending.'],
  ['school projects?|homework|science projects?|projects?', 'That is always made at eleven, the night before.', 'My mother already got full marks for it.'],
  ['books?|novels?|story|stories|poems?|diary|comics?', 'Everybody would ask whether they are in it.', 'My father would start with the last page.'],
  ['rockets?|spaceships?|spacecraft|satellites?|planes?|aeroplanes?|airplanes?|helicopters?', 'We cannot even get an auto to come this far.', 'My mother would pack food for it.'],
  ['time machine', 'We would still reach the wedding late.'],
  ['cars?|jeep|trucks?|bus|buses', 'The neighbour has already parked in its place.', 'It would still have the plastic on its seats after ten years.'],
  ['bikes?|bicycles?|cycles?|scooters?|scooty|motorcycles?', 'Three of us would already be sitting on it.'],
  ['autos?|auto ?rickshaws?|rickshaws?|taxi|cab', 'It would still ask for double the fare.'],
  ['trains?|metro|railway', 'It would be announced for the other platform.'],
  ['boats?|ships?', 'There is nowhere to park it.'],
  ['clocks?|watch|watches|alarm', 'It would run ten minutes fast, and we would still be late.'],
  ['chairs?|stools?|sofas?', 'It would have clothes on it by evening.'],
  ['tables?|desks?', 'Nobody in this house has ever seen the top of a table.'],
  ['beds?|quilts?|blankets?|razai', 'One person would have all of it by midnight.'],
  ['cupboards?|almirah|wardrobes?|shelf|shelves', 'It would hold everything except the thing we are looking for.'],
  ['dress|dresses|clothes|saris?|sarees?|kurtas?|shirts?|suit|lehenga|sweaters?|scarf', 'The tailor has promised it for last week.', 'My sister is already wearing it.'],
  ['shoes?|slippers?|chappals?|sandals?', 'It would go home from a wedding on somebody else.'],
  ['jewell?ery|necklace|rings?|earrings?|bangles?|gold', 'My aunt would ask the weight before the occasion.'],
  ['umbrellas?', 'It would be on a bus by evening, without us.'],
  ['bags?|purse', 'Somebody has already put a dabba in it.'],
  ['toys?|dolls?|teddy', 'It would lose one shoe before lunch.'],
  ['kites?', 'The boys next door have already cut it.'],
  ['cricket|bat|ball|football', 'The ball is in the neighbour’s house. We do not speak of it.'],
  ['ghosts?|bhoot|haunted|monster|dragons?', 'It left when my aunt arrived.'],
  ['portrait|face|faces|selfie', 'Everybody would say it takes after the other side of the family.'],
  ['statues?|sculptures?', 'The pigeons are looking forward to it.'],
  ['hearts?|love', 'My aunt would want to meet the family first.'],
  ['stars?|constellation', 'The neighbours have asked us to switch it off.', 'My mother would say the old one was brighter.'],
  ['sun|sunrise|sunflower', 'My mother would dry the papad under it.'],
  ['moon', 'Everybody would say it looks bigger from their terrace.'],
  ['lights?|lanterns?|decorations?', 'One bulb would be out, and that is the one we would look at.'],
  ['spiders?( ?webs?)?|cobweb|insects?|mosquito(es)?', 'The mosquitoes already know where the hole is.'],
  ['machines?|engine|gadget|device|inventions?', 'My father opened it to have a look. There were two screws left over.'],
  ['curtains?', 'The cat has already climbed one.'],
  ['carpets?|rugs?|doormats?', 'Everybody would be asked to walk around it.'],
  ['mirrors?', 'Nobody would leave the house on time again.'],
  ['lifts?|elevators?', 'My father would still take the stairs, and tell us about it.'],
  ['paintings?', 'Everybody would tilt their head and say it is nice.'],
  ['houses?|homes?|buildings?|palace|flats?|rooms?|castle|hut', 'The neighbours have only just forgiven the last drilling.', 'Four uncles have already moved the kitchen.'],
  ['mess|garbage|rubbish|trash', 'My mother has already said so.'],
  ['nothing', 'That was finished last week.'],
  ['no idea|don’?\'?t know|not sure|can’?\'?t say|something', 'My father says the same, and he has seen it.'],
].map(([words, ...jokes]) => [new RegExp(`\\b(${words})\\b`, 'gi'), jokes]);

// Words that say nothing about the thing itself. A guess with more to it than its name gets Sarvam's jokes only, which are about all of it.
const SMALL = /\b(is|it[’']s|it|this|that|you[’']re|you|i[’']m|i|me|think|guess|maybe|perhaps|probably|must|be|are|being|made|making|make|building|build|a|an|the|some|sort|kind|type|of|new|big|huge|large|small|little|giant|nice|good|beautiful|really|just|like|looks|will|going|to|your|my|our|or|us|there|here|what|else|obviously|honestly|so)\b/gi;
const tidy = guess => guess.replace(/[^\p{L}\p{M}’'\s-]/gu, ' ');
const REST = /\b(of|for|that|which|who|with|about|to|from|on|in|where)\b/i, NOT = /^(no|not|isn[’']t|never)$/i;
export function ours(guess, roll = Math.random()) {
  const said = tidy(guess).replace(/\b(for|at|in) (the |my |our |your )?(house|home)\b/gi, ' ').replace(/^.*\bsomething (with|about|for)\b/i, ' ');
  const all = LIKELY.flatMap(([words, jokes]) => [...said.matchAll(words)].map(m => ({ words, jokes, at: m.index, end: m.index + m[0].length })));
  const found = all.filter(a => !all.some(b => b.at <= a.at && b.end >= a.end && b.end - b.at > a.end - a.at)).sort((a, b) => a.at - b.at); if (!found.length) return '';          // a tree house is neither a tree nor a house
  const rest = said.slice(found[0].end).search(REST), named = rest < 0 ? found : found.filter(f => f.at < found[0].end + rest); if (named.length < found.length) return '';          // a house for birds
  const { words, jokes } = named.at(-1), more = said.replace(words, ' ').replace(REST, ' ').replace(SMALL, ' ').split(/[\s-]+/).filter(w => w.length > 1);          // in English the thing itself comes last: a robot dog is a dog
  return more.length > 1 || more.some(w => NOT.test(w)) ? '' : jokes[Math.floor(roll * jokes.length)];
}

// What everybody can see on the page anyway, and what may stand around it. Whoever names only that is told that it's true, and asked again.
const THERE = /\b(rangolis?|kolams?|muggu(lu)?|alpanas?|alponas?|jhoti|chita|aripan|mandanas?|mandalas?|rice (flour|powder)|flour|powder|lines?|dots?|patterns?|designs?|motifs?|shapes?|drawings?|pictures?|images?|paintings?|art|artwork|decorations?|animations?|web ?sites?|web ?pages?|pages?)\b/gi;
const AROUND = /\b(and|by|something|right|they[’']re|they|draw|drawing|drawn|diwali|deepavali|pongal|onam|sankranti|ugadi|navratri|festivals?|festive|festival’?'?s|new year(’s|'s)?|welcome|traditional|colou?rful|colou?rs?|white|rice|flowers?|floral|doorstep|door|entrance|threshold|floor|ground|courtyard|front|morning|house|home)\b/gi;
// 'yes': a rangoli. 'maybe': that very same rangoli, so the judge is asked first. 'no': anything else
export function seen(guess) {
  const said = tidy(guess).replace(/\b(this|that|it)( is|’s|'s| looks| must be| seems)\b/gi, ' '), left = said.replace(THERE, ' '), one = /\b(this|these|same|very|itself)\b/gi;
  if (left === said || left.replace(one, ' ').replace(new RegExp(REST, 'gi'), ' ').replace(AROUND, ' ').replace(SMALL, ' ').replace(/[-’'\s]/g, '')) return 'no';
  return one.test(said) ? 'maybe' : 'yes';
}
