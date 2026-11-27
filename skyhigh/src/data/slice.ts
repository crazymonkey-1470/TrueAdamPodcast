/**
 * PHASE 1 SLICE DATA. Seven hand-curated prompts so the game is playable
 * before the content pipeline exists. Familiarity numbers are HAND ESTIMATES
 * of monthly English Wikipedia pageviews, not fetched data. Phase 2 replaces
 * this file with pipeline output.
 *
 * Row format: [name, monthlyViews, ...aliases]. A leading "*" on the name
 * marks a generic group name (always scores low).
 */
import { pickMostFamiliar, pickRareAvis, scoreAnswers } from '../game/scoring';
import type { CurveConfig, Difficulty, Prompt } from '../game/types';

type Row = [string, number, ...string[]];

interface RawPrompt {
  id: string;
  text: string;
  difficulty: Difficulty;
  categoryWords: string[];
  curve?: Partial<CurveConfig>;
  rows: Row[];
}

const FLIGHTLESS: RawPrompt = {
  id: 'flightless',
  text: "Name a bird that can't fly",
  difficulty: 'easy',
  categoryWords: ['bird', 'flightless bird', 'ratite'],
  rows: [
    ['Ostrich', 160000, 'common ostrich'], ['Emu', 110000], ['*Penguin', 150000],
    ['*Kiwi', 70000], ['Dodo', 150000], ['*Cassowary', 95000], ['Southern Cassowary', 15000],
    ['Emperor Penguin', 60000], ['King Penguin', 25000], ['Kakapo', 45000, 'kakapo parrot', 'owl parrot'],
    ['*Rhea', 30000], ['Greater Rhea', 12000, 'american rhea'], ['Lesser Rhea', 5000, "darwin's rhea"],
    ['Takahe', 15000, 'south island takahe'], ['Weka', 8000], ['Great Auk', 40000],
    ['*Moa', 45000], ['Elephant Bird', 40000], ['Somali Ostrich', 6000],
    ['Adelie Penguin', 20000, 'adélie penguin'], ['Gentoo Penguin', 15000], ['Chinstrap Penguin', 12000],
    ['Macaroni Penguin', 9000], ['Little Penguin', 14000, 'fairy penguin', 'little blue penguin', 'blue penguin'],
    ['African Penguin', 15000, 'jackass penguin', 'cape penguin'], ['Humboldt Penguin', 8000],
    ['Magellanic Penguin', 7000], ['Galapagos Penguin', 9000], ['Yellow-eyed Penguin', 6000, 'hoiho'],
    ['Southern Rockhopper Penguin', 5000, 'rockhopper penguin', 'rockhopper'], ['Royal Penguin', 3000],
    ['Fiordland Penguin', 2500], ['Snares Penguin', 1500], ['Erect-crested Penguin', 1200],
    ['North Island Brown Kiwi', 5000], ['Great Spotted Kiwi', 2500, 'roroa'], ['Little Spotted Kiwi', 2500],
    ['Okarito Kiwi', 1200, 'rowi'], ['Southern Brown Kiwi', 1500, 'tokoeka'],
    ['Northern Cassowary', 2500], ['Dwarf Cassowary', 3000],
    ['Flightless Cormorant', 9000, 'galapagos cormorant'], ['Inaccessible Island Rail', 4000],
    ['Guam Rail', 3000, 'koko'], ['Lord Howe Woodhen', 1500, 'lord howe island woodhen'],
    ['Falkland Steamer Duck', 1000], ['Fuegian Steamer Duck', 600, 'magellanic steamer duck'],
    ['White-headed Steamer Duck', 500, 'chubut steamer duck'], ['Campbell Teal', 900],
    ['Auckland Teal', 700], ['Titicaca Grebe', 1500], ['Rodrigues Solitaire', 5000],
    ['Stephens Island Wren', 8000, "lyall's wren"]
  ],
};

const BIRD_OF_PREY: RawPrompt = {
  id: 'raptor',
  text: 'Name a bird of prey',
  difficulty: 'easy',
  categoryWords: ['bird of prey', 'raptor', 'bird'],
  rows: [
    ['*Eagle', 90000], ['*Hawk', 60000], ['*Falcon', 40000], ['*Owl', 120000], ['*Vulture', 50000],
    ['*Kite', 15000], ['*Harrier', 8000], ['*Buzzard', 20000], ['*Condor', 15000], ['*Kestrel', 15000],
    ['*Caracara', 6000], ['*Goshawk', 5000], ['*Sea Eagle', 4000], ['*Eagle-owl', 4000],
    ['Bald Eagle', 140000], ['Golden Eagle', 60000], ['Peregrine Falcon', 90000, 'peregrine'],
    ['Osprey', 55000, 'fish hawk', 'sea hawk'], ['Red-tailed Hawk', 35000], ['Harpy Eagle', 60000],
    ['Philippine Eagle', 40000, 'monkey-eating eagle'], ["Steller's Sea Eagle", 30000],
    ['Snowy Owl', 50000], ['Barn Owl', 50000], ['Great Horned Owl', 40000],
    ['Andean Condor', 30000], ['California Condor', 30000], ['Turkey Vulture', 30000, 'turkey buzzard'],
    ['Black Vulture', 15000, 'american black vulture'], ['King Vulture', 12000],
    ['Bearded Vulture', 25000, 'lammergeier', 'lammergeyer', 'ossifrage'], ['Secretarybird', 30000, 'secretary bird'],
    ['Gyrfalcon', 20000], ['Merlin', 12000], ['American Kestrel', 15000, 'sparrow hawk'],
    ['Common Kestrel', 12000, 'eurasian kestrel'], ['Red Kite', 15000], ['Black Kite', 7000],
    ['White-tailed Eagle', 15000, 'white-tailed sea eagle', 'erne'], ['Martial Eagle', 12000],
    ['Crowned Eagle', 12000, 'african crowned eagle'], ['Bateleur', 6000],
    ["Cooper's Hawk", 15000], ['Northern Goshawk', 12000, 'eurasian goshawk'],
    ['Eurasian Sparrowhawk', 10000, 'sparrowhawk'], ["Harris's Hawk", 15000, 'harris hawk'],
    ['Red-shouldered Hawk', 10000], ['Ferruginous Hawk', 5000], ['Rough-legged Buzzard', 4000, 'rough-legged hawk'],
    ['Common Buzzard', 8000], ["Swainson's Hawk", 5000], ['Broad-winged Hawk', 5000],
    ['Sharp-shinned Hawk', 7000], ['Prairie Falcon', 4000], ['Lanner Falcon', 4000], ['Saker Falcon', 6000],
    ['Eurasian Hobby', 3500, 'hobby'], ["Eleonora's Falcon", 2000], ['Aplomado Falcon', 2000], ['Bat Falcon', 1500],
    ['Mauritius Kestrel', 2000], ['Laughing Falcon', 2000], ['Crested Caracara', 9000],
    ['Northern Harrier', 7000], ['Hen Harrier', 6000], ["Montagu's Harrier", 2500], ['Pallid Harrier', 1200],
    ['Snail Kite', 4000], ['Swallow-tailed Kite', 5000], ['Mississippi Kite', 3500], ['Brahminy Kite', 4000],
    ['Black-winged Kite', 2500, 'black-shouldered kite'], ['Wedge-tailed Eagle', 12000],
    ['African Fish Eagle', 12000], ['White-bellied Sea Eagle', 5000], ["Verreaux's Eagle", 4000, 'black eagle'],
    ['Tawny Eagle', 3500], ['Booted Eagle', 2000], ["Bonelli's Eagle", 2000], ['Spanish Imperial Eagle', 3000],
    ['Eastern Imperial Eagle', 3000], ['Ornate Hawk-eagle', 2500], ['Black-chested Buzzard-eagle', 1200],
    ['Cinereous Vulture', 6000, 'monk vulture', 'black vulture eurasian'], ['Griffon Vulture', 8000, 'eurasian griffon'],
    ["Ruppell's Vulture", 9000, "rüppell's griffon"], ['Egyptian Vulture', 8000], ['Lappet-faced Vulture', 4000],
    ['Hooded Vulture', 2000], ['Palm-nut Vulture', 2000], ['Cape Vulture', 2500],
    ['Galapagos Hawk', 2000], ['Hawaiian Hawk', 1500, 'io'], ['Zone-tailed Hawk', 1500],
    ['European Honey Buzzard', 3000, 'honey buzzard'], ['Crane Hawk', 600], ['Madagascar Fish Eagle', 1500],
    ['Eurasian Eagle-owl', 15000], ['Great Grey Owl', 15000], ['Burrowing Owl', 20000], ['Tawny Owl', 9000],
  ],
};

const OWL: RawPrompt = {
  id: 'owl',
  text: 'Name an owl',
  difficulty: 'medium',
  categoryWords: ['owl'],
  rows: [
    ['*Screech Owl', 8000], ['*Scops Owl', 3000], ['*Pygmy Owl', 3000], ['*Fish Owl', 2000],
    ['*Eagle-owl', 4000], ['*Owlet', 2500], ['*Wood Owl', 1500], ['*Boobook', 1000],
    ['Barn Owl', 50000, 'western barn owl', 'common barn owl'], ['Snowy Owl', 50000], ['Great Horned Owl', 40000],
    ['Barred Owl', 25000], ['Burrowing Owl', 20000], ['Eurasian Eagle-owl', 15000, 'eagle owl'],
    ['Great Grey Owl', 15000], ['Tawny Owl', 9000, 'brown owl'], ['Little Owl', 7000],
    ['Short-eared Owl', 6000], ['Long-eared Owl', 6000], ['Northern Saw-whet Owl', 7000, 'saw-whet owl', 'sawwhet owl'],
    ['Eastern Screech Owl', 8000], ['Western Screech Owl', 3000], ['Elf Owl', 7000], ['Spotted Owl', 6000],
    ['Boreal Owl', 3000, "tengmalm's owl"], ['Northern Hawk-owl', 3000, 'hawk owl'], ['Flammulated Owl', 2500],
    ['Northern Pygmy Owl', 2500], ['Ferruginous Pygmy Owl', 2000], ["Blakiston's Fish Owl", 9000],
    ['Ural Owl', 3000], ["Verreaux's Eagle-owl", 2500, 'milky eagle-owl', 'giant eagle owl'],
    ['Spotted Eagle-owl', 2500], ['Eurasian Pygmy Owl', 2000], ["Pel's Fishing Owl", 2500],
    ['Morepork', 3000, 'ruru'], ['Southern Boobook', 1500], ['Powerful Owl', 3500], ['Barking Owl', 2500],
    ['Masked Owl', 1000, 'australian masked owl'], ['Sooty Owl', 900, 'greater sooty owl'],
    ['Spectacled Owl', 4000], ['Crested Owl', 1500], ['Stygian Owl', 1200], ['Striped Owl', 700],
    ['Buffy Fish Owl', 800], ['Brown Fish Owl', 900], ['Philippine Eagle-owl', 600],
    ['Oriental Bay Owl', 700, 'bay owl'], ['Collared Scops Owl', 500], ['Eurasian Scops Owl', 1500],
    ['Whiskered Screech Owl', 500], ['Laughing Owl', 3000, 'whekau'], ['Long-whiskered Owlet', 2500],
    ['Forest Owlet', 1200], ['Spotted Owlet', 1500], ['Jungle Owlet', 500], ['African Wood Owl', 600],
    ['Mottled Owl', 500], ['Rufous-legged Owl', 300], ['Puerto Rican Screech Owl', 300],
    ['Christmas Island Boobook', 250, 'christmas island hawk-owl'], ['Seychelles Scops Owl', 300],
    ['Bare-legged Owl', 250, 'cuban screech owl'],
  ],
};

const PARROT: RawPrompt = {
  id: 'parrot',
  text: 'Name a parrot',
  difficulty: 'medium',
  categoryWords: ['parrot', 'psittacine'],
  rows: [
    ['*Macaw', 45000], ['*Cockatoo', 40000], ['*Lovebird', 20000], ['*Conure', 9000], ['*Lorikeet', 6000],
    ['*Lory', 3000], ['*Amazon', 4000, 'amazon parrot'], ['*Rosella', 5000], ['*Parakeet', 15000],
    ['*Corella', 2000], ['*Caique', 2000], ['*Parrotlet', 1500], ['*Hanging Parrot', 600],
    ['Budgerigar', 60000, 'budgie', 'budgies', 'shell parakeet'], ['Cockatiel', 50000],
    ['African Grey Parrot', 40000, 'african grey', 'grey parrot', 'congo grey'],
    ['Scarlet Macaw', 30000], ['Blue-and-yellow Macaw', 25000, 'blue and gold macaw', 'blue-and-gold macaw'],
    ['Hyacinth Macaw', 25000], ["Spix's Macaw", 25000, 'little blue macaw'], ['Kea', 30000], ['Kakapo', 45000],
    ['Kaka', 6000], ['Sulphur-crested Cockatoo', 12000], ['Galah', 12000, 'rose-breasted cockatoo', 'pink and grey'],
    ['Palm Cockatoo', 10000], ["Major Mitchell's Cockatoo", 5000, 'pink cockatoo', 'leadbeaters cockatoo'],
    ['Red-tailed Black Cockatoo', 3500], ['Gang-gang Cockatoo', 3000], ['White Cockatoo', 5000, 'umbrella cockatoo'],
    ['Salmon-crested Cockatoo', 3000, 'moluccan cockatoo'], ['Rainbow Lorikeet', 15000],
    ['Military Macaw', 6000], ['Green-winged Macaw', 7000, 'red-and-green macaw'], ['Great Green Macaw', 4000],
    ["Lear's Macaw", 3000, 'indigo macaw'], ['Carolina Parakeet', 30000], ['Monk Parakeet', 15000, 'quaker parrot', 'quaker parakeet'],
    ['Rose-ringed Parakeet', 15000, 'ring-necked parakeet', 'ringneck parakeet'], ['Alexandrine Parakeet', 6000],
    ['Sun Parakeet', 8000, 'sun conure'], ['Rosy-faced Lovebird', 6000, 'peach-faced lovebird'],
    ["Fischer's Lovebird", 2000], ['Eclectus Parrot', 9000, 'eclectus'], ['Yellow-headed Amazon', 3000],
    ['Turquoise-fronted Amazon', 2500, 'blue-fronted amazon'], ['Puerto Rican Amazon', 3000, 'iguaca', 'puerto rican parrot'],
    ['Crimson Rosella', 4000], ['Eastern Rosella', 3000], ["Pesquet's Parrot", 4000, 'vulturine parrot', 'dracula parrot'],
    ['Night Parrot', 5000], ['Ground Parrot', 1500, 'eastern ground parrot'], ['Orange-bellied Parrot', 3000],
    ['Swift Parrot', 2500], ['Superb Parrot', 1500], ['Regent Parrot', 1000], ['Australian King Parrot', 3000, 'king parrot'],
    ['Princess Parrot', 1500], ['Black-headed Caique', 1200], ['Pacific Parrotlet', 2000],
    ['Senegal Parrot', 3000], ["Meyer's Parrot", 1200, 'brown parrot'], ['Thick-billed Parrot', 2500],
    ['Red-crowned Parakeet', 1500, 'kakariki'], ['Echo Parakeet', 1200, 'mauritius parakeet'],
    ['Plum-headed Parakeet', 1200], ["Bourke's Parrot", 2000], ['Turquoise Parrot', 900], ['Red-rumped Parrot', 1200],
    ['Golden-shouldered Parrot', 700], ['Vernal Hanging Parrot', 500], ['Cuban Macaw', 4000],
    ['Hispaniolan Amazon', 600], ['Golden Parakeet', 3000, 'golden conure'], ['Red-fan Parrot', 1200, 'hawk-headed parrot'],
  ],
};

const HUMMINGBIRD: RawPrompt = {
  id: 'hummingbird',
  text: 'Name a hummingbird',
  difficulty: 'medium',
  categoryWords: ['hummingbird', 'hummer'],
  rows: [
    ['*Hermit', 1500], ['*Sylph', 600], ['*Coquette', 800], ['*Mango', 600], ['*Emerald', 500], ['*Woodstar', 400],
    ['*Sunangel', 300], ['*Violetear', 500], ['*Topaz', 500], ['*Inca', 300], ['*Hillstar', 300],
    ['Ruby-throated Hummingbird', 30000, 'ruby throated'], ["Anna's Hummingbird", 15000], ['Rufous Hummingbird', 10000],
    ['Bee Hummingbird', 30000], ['Giant Hummingbird', 12000], ['Sword-billed Hummingbird', 12000, 'swordbill'],
    ["Allen's Hummingbird", 5000], ['Black-chinned Hummingbird', 5000], ['Broad-tailed Hummingbird', 4000],
    ['Calliope Hummingbird', 4000], ["Costa's Hummingbird", 4000], ['Broad-billed Hummingbird', 3000],
    ["Rivoli's Hummingbird", 2500, 'magnificent hummingbird'], ['Blue-throated Mountaingem', 1200, 'blue-throated hummingbird'],
    ['Buff-bellied Hummingbird', 1500], ['Violet-crowned Hummingbird', 1000], ['White-eared Hummingbird', 800],
    ['Lucifer Hummingbird', 1500], ['Marvelous Spatuletail', 6000, 'marvellous spatuletail'],
    ['Sparkling Violetear', 1500], ['Mexican Violetear', 1500, 'green violetear'], ['Long-tailed Sylph', 1500],
    ['Violet-tailed Sylph', 800], ['Black-tailed Trainbearer', 600], ['Booted Racket-tail', 1200, 'booted racquet-tail'],
    ['Ruby-topaz Hummingbird', 1200], ['Crimson Topaz', 1500], ['Fiery Topaz', 500], ['Tufted Coquette', 1500],
    ['Frilled Coquette', 500], ['Green-crowned Brilliant', 800], ['Purple-throated Carib', 800],
    ['Green-throated Carib', 500], ['Antillean Crested Hummingbird', 600], ['Vervain Hummingbird', 1200],
    ['Red-billed Streamertail', 1500, 'doctor bird', 'doctorbird', 'streamertail'], ['Juan Fernandez Firecrown', 800],
    ['Green Hermit', 500], ['Long-billed Hermit', 400], ['White-necked Jacobin', 900], ['Andean Hillstar', 500],
    ['Ecuadorian Hillstar', 400], ['Shining Sunbeam', 400], ['Great Sapphirewing', 500], ['Horned Sungem', 400],
    ['Velvet-purple Coronet', 500], ['Collared Inca', 400], ['Bronzy Inca', 250], ['Tourmaline Sunangel', 300],
    ['Black-throated Mango', 400], ['Green-breasted Mango', 500], ['Rufous-tailed Hummingbird', 800],
    ['Scintillant Hummingbird', 600], ['Volcano Hummingbird', 600], ['Fiery-throated Hummingbird', 800],
  ],
};

const CORVID: RawPrompt = {
  id: 'corvid',
  text: 'Name a member of the crow family',
  difficulty: 'hard',
  categoryWords: ['crow', 'corvid', 'crow family', 'corvidae'],
  rows: [
    ['*Magpie', 40000], ['*Jay', 15000], ['*Chough', 3000], ['*Treepie', 1000], ['*Nutcracker', 3000],
    ['*Scrub Jay', 3000],
    ['Common Raven', 60000, 'raven', 'northern raven'], ['American Crow', 25000], ['Carrion Crow', 15000],
    ['Hooded Crow', 12000], ['Fish Crow', 5000], ['House Crow', 6000, 'indian house crow'],
    ['New Caledonian Crow', 15000], ['Hawaiian Crow', 6000, 'alala'], ['Pied Crow', 4000],
    ['Large-billed Crow', 5000, 'jungle crow'], ['Rook', 15000], ['Western Jackdaw', 20000, 'jackdaw', 'eurasian jackdaw'],
    ['Daurian Jackdaw', 1500], ['Chihuahuan Raven', 2500], ['White-necked Raven', 2000], ['Thick-billed Raven', 2500],
    ['Fan-tailed Raven', 1500], ['Australian Raven', 3000], ['Little Raven', 1200], ['Forest Raven', 800],
    ['Brown-necked Raven', 1200], ['Eurasian Magpie', 20000, 'common magpie', 'european magpie'],
    ['Black-billed Magpie', 6000, 'american magpie'], ['Yellow-billed Magpie', 3000], ['Oriental Magpie', 2500, 'korean magpie'],
    ['Red-billed Blue Magpie', 3000], ['Taiwan Blue Magpie', 2500, 'formosan blue magpie'],
    ['Azure-winged Magpie', 3000], ['Iberian Magpie', 1200], ['Common Green Magpie', 1500, 'green magpie'],
    ['Rufous Treepie', 1500], ['Blue Jay', 45000], ["Steller's Jay", 12000], ['Eurasian Jay', 12000],
    ['Canada Jay', 9000, 'gray jay', 'whiskey jack', 'whisky jack', 'camp robber'], ['California Scrub Jay', 4000],
    ['Florida Scrub Jay', 5000], ["Woodhouse's Scrub Jay", 2000], ['Pinyon Jay', 2500], ['Green Jay', 4000],
    ['Brown Jay', 1000], ['Plush-crested Jay', 800], ['Siberian Jay', 1500], ["Lidth's Jay", 900],
    ["Clark's Nutcracker", 5000], ['Spotted Nutcracker', 2500, 'eurasian nutcracker'],
    ['Red-billed Chough', 5000, 'cornish chough'], ['Alpine Chough', 3000, 'yellow-billed chough'],
    ['Mongolian Ground Jay', 400, "henderson's ground jay"], ['Crested Jay', 300], ['Collared Crow', 600],
    ['Tamaulipas Crow', 400], ['Cuban Crow', 500], ['Banggai Crow', 600], ['Mariana Crow', 900, 'aga'],
  ],
};

const EXTINCT: RawPrompt = {
  id: 'extinct',
  text: 'Name an extinct bird',
  difficulty: 'hard',
  categoryWords: ['bird', 'extinct bird'],
  rows: [
    ['*Moa', 45000], ['*Oo', 1500, 'ʻōʻō'],
    ['Dodo', 150000], ['Passenger Pigeon', 60000], ['Great Auk', 40000], ['Carolina Parakeet', 30000],
    ['Elephant Bird', 40000], ["Haast's Eagle", 50000, 'harpagornis'], ['South Island Giant Moa', 8000, 'giant moa'],
    ['Labrador Duck', 6000], ['Heath Hen', 4000], ['Huia', 8000], ['Laughing Owl', 3000, 'whekau'],
    ['Stephens Island Wren', 8000, "lyall's wren"], ['Rodrigues Solitaire', 5000], ['Reunion Ibis', 1500, 'reunion solitaire'],
    ['Kauai Oo', 10000, "kaua'i 'o'o"], ['Hawaii Mamo', 2000], ['Guadalupe Caracara', 3000], ['Cuban Macaw', 4000],
    ["Bachman's Warbler", 4000], ['Poouli', 5000, "po'ouli", 'black-faced honeycreeper'], ['Alaotra Grebe', 1000],
    ['Atitlan Grebe', 1500, 'giant pied-billed grebe'], ['Paradise Parrot', 3000], ['Norfolk Kaka', 1500],
    ['Bonin Grosbeak', 1000], ['King Island Emu', 2000], ['Kangaroo Island Emu', 1500], ['Mauritius Blue Pigeon', 1200],
    ['Red Rail', 2500, 'mauritius red rail'], ['Spectacled Cormorant', 2000, "pallas's cormorant"],
    ['Liverpool Pigeon', 1500, 'spotted green pigeon'], ['Tahiti Sandpiper', 1000], ['Choiseul Pigeon', 1000],
    ['Lanai Hookbill', 600], ['Black Mamo', 600], ['Greater Koa Finch', 600], ['Kioea', 400], ['Oahu Oo', 600],
    ["Bishop's Oo", 600, 'molokai oo'], ['Hawaii Oo', 800], ['Chatham Bellbird', 500], ['New Zealand Quail', 700],
    ['Raiatea Parakeet', 400], ['Seychelles Parakeet', 500], ['St Helena Hoopoe', 600], ['Kosrae Crake', 400],
    ['Mysterious Starling', 800], ['Great Elephant Bird', 3000, 'aepyornis maximus'], ['Vorombe', 3000, 'vorombe titan'],
    ['Dusky Seaside Sparrow', 4000],
  ],
};

function slug(s: string): string {
  return s.toLowerCase().normalize('NFD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}

function build(raw: RawPrompt): Prompt {
  const scorable = raw.rows.map(([name, fam, ...aliases]) => {
    const generic = name.startsWith('*');
    const clean = generic ? name.slice(1) : name;
    return { id: `${raw.id}:${slug(clean)}`, name: clean, aliases, familiarity: fam, generic };
  });
  const answers = scoreAnswers(scorable, raw.curve);
  return {
    id: raw.id,
    text: raw.text,
    difficulty: raw.difficulty,
    categoryWords: raw.categoryWords,
    answers,
    rareAvisId: pickRareAvis(answers),
    mostFamiliarId: pickMostFamiliar(answers),
  };
}

/** Easy → hard: 2 easy, 3 medium, 2 hard. */
export const SLICE_PROMPTS: Prompt[] = [FLIGHTLESS, BIRD_OF_PREY, OWL, PARROT, HUMMINGBIRD, CORVID, EXTINCT].map(build);
