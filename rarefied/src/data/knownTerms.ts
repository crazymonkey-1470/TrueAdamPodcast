/**
 * Typo guard vocabulary: a guess equal to any of these is never corrected
 * into a different answer. Phase 1: every bird name/alias in the slice plus
 * extra bird names and common English words likely to sit one edit from a
 * bird. Phase 2 replaces this with the full master list + a licensed word list.
 */
import { compactKey, normalize } from '../game/normalize';
import { SLICE_PROMPTS } from './slice';

const EXTRA_BIRDS = `robin sparrow pigeon dove crow raven owl eagle hawk falcon duck goose swan chicken hen rooster
turkey quail pheasant grouse partridge peacock peafowl flamingo pelican stork heron egret crane ibis gull tern puffin
albatross petrel booby gannet cormorant penguin ostrich emu kiwi parrot macaw cockatoo budgie finch canary
starling blackbird thrush wren warbler swallow swift martin lark bunting cardinal oriole tanager jay magpie
woodpecker kingfisher hummingbird toucan hornbill vulture condor kite osprey buzzard kestrel harrier loon grebe
coot rail plover sandpiper snipe curlew godwit dodo moa nightingale mockingbird bluebird chickadee titmouse tit
nuthatch creeper sparrowhawk goshawk merlin hobby roadrunner cuckoo nightjar kookaburra lyrebird bowerbird
weaver sunbird honeyeater shrike vireo waxwing pipit wagtail dipper towhee junco grosbeak crossbill siskin
goldfinch linnet redstart chat stonechat wheatear flycatcher kinglet gnatcatcher bittern spoonbill limpkin
trumpeter seriema bustard sandgrouse tinamou rhea cassowary kakapo kea kaka tui weka takahe hoopoe bee eater
roller motmot trogon quetzal jacamar puffbird barbet honeyguide oilbird potoo frogmouth swiftlet treeswift
mousebird broadbill pitta manakin cotinga antbird ovenbird tyrant becard sapsucker flicker wryneck piculet
skua jaeger skimmer auk murre guillemot razorbill auklet murrelet shearwater fulmar frigatebird tropicbird
anhinga darter hamerkop shoebill secretarybird caracara turaco hoatzin`;

const COMMON_WORDS = `the and for are but not you all any can had her was one our out day get has him his how man new
now old see two way who boy did its let put say she too use owe owl own row low law raw saw jaw paw tow bow mow sow
dove love live give have hove move more mere mare care core cure crow grow glow flow blow slow show snow know
hawk walk talk balk wake make take lake rake cake bake duck luck buck tuck suck muck puck deck dock rock lock sock
gull pull full dull hull bull gill hill will bill till kill mill pill fill tern turn term torn tarn
swan swam swim scan span spin twin wren when then them than thin teal team tear tell tall toll heal real meal
deal seal sell bell belt kite site bite mite rite white write quite lark dark bark mark park lake like
robin rodin cobra crane crate grate brane brain train trail rail mail nail tail sail fail hail pail jail
wail coot coat boat goat moat cost most lost host post pose rose nose hose close owlet outlet emu emo ema
kiwi kiwis kea key keg ken kept tui tie toe tug rook look book cook hook nook took shook rock pigeon widgeon
finch pinch winch cinch inch flinch martin margin marlin merlin berlin raven haven maven seven eleven
eagle beagle bagel ego eager parrot carrot garret barrot ferret jay day bay hay lay may pay ray say way pray
quail quill quell snipe swipe stripe sniper night knight nightjar shrike strike shrine sparrow arrow narrow marrow
barrow harrow tit tot tat toucan touchan heron herod hero heroin hernia stork stock stark storm stoke`;

function keys(text: string): string[] {
  return text.split(/\s+/).filter(Boolean).map((w) => compactKey(normalize(w)));
}

export const KNOWN_TERMS: ReadonlySet<string> = new Set([
  ...keys(EXTRA_BIRDS),
  ...keys(COMMON_WORDS),
  ...SLICE_PROMPTS.flatMap((p) => p.answers.flatMap((a) => [a.name, ...a.aliases]).map((t) => compactKey(normalize(t)))),
]);
