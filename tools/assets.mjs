// Every V2Fun asset the worlds use: prompt for V2Fun AI Image → Image→3D (→ auto-rig → motions).
const VG = "painted in the style of Vincent van Gogh's 1890 paintings: thick impasto brushstrokes, swirling strokes, cobalt blue, ochre and chrome yellow";
const HK = "in the style of Katsushika Hokusai's ukiyo-e woodblock print The Great Wave: flat Prussian blue and indigo, cream paper tones, bold black outlines";
const SE = "in the style of Georges Seurat's pointillism in A Sunday on La Grande Jatte: tiny dots of pure colour, soft greens, warm afternoon sunlight";

const person = (subject, style) =>
  `${subject}, ${style}, full body, standing in a T-pose with both arms straight out to the sides at shoulder height, palms down, legs slightly apart, front view facing the camera, plain light grey background, no shadow`;
const thing = (subject, style) =>
  `${subject}, ${style}, a single object, the whole object visible, three-quarter view, centered, plain light grey background, no ground, no shadow`;

/** @type {{world:string,name:string,image:string,character?:boolean,motions?:string[]}[]} */
export const ASSETS = [
  { world: 'gallery', name: 'bench', image: thing('a museum gallery bench of dark walnut wood with a deep green leather cushion', 'realistic, softly lit') },

  { world: 'vangogh', name: 'walker1', character: true, motions: ['walk', 'wave'],
    image: person('a 19th-century French peasant man in a blue work jacket, flat cap and brown trousers', VG) },
  { world: 'vangogh', name: 'walker2', character: true, motions: ['walk', 'wave'],
    image: person('a 19th-century Provençal farm worker in a yellow straw hat, white shirt and blue trousers', VG) },
  { world: 'vangogh', name: 'cypress', image: thing('a tall flame-shaped Italian cypress tree with dense, solid, dark green and black foliage twisting upward like a flame, a narrow closed silhouette with no gaps', VG) },
  { world: 'vangogh', name: 'inn', image: thing('a small Provençal country inn with a red tile roof and warmly lit yellow windows at night', VG) },
  { world: 'vangogh', name: 'cart', image: thing('a two-wheeled wooden farm cart', VG) },
  { world: 'vangogh', name: 'horse', image: thing('a calm white farm horse standing in profile, wearing a harness', VG) },

  { world: 'hokusai', name: 'boat', image: thing('a long narrow Edo-period Japanese oshiokuri-bune fast cargo boat, wooden hull, empty', HK) },
  { world: 'hokusai', name: 'rower1', character: true, motions: ['row', 'brace'],
    image: person('an Edo-period Japanese oarsman in an indigo short kimono and white headband', HK) },
  { world: 'hokusai', name: 'rower2', character: true, motions: ['row', 'brace'],
    image: person('an Edo-period Japanese boatman in a pale blue short kimono and dark trousers, bare feet', HK) },
  { world: 'hokusai', name: 'rower3', character: true, motions: ['row', 'brace'],
    image: person('an Edo-period Japanese fisherman in a striped indigo jacket with a straw hat on his back', HK) },

  { world: 'seurat', name: 'parasol_lady', character: true, motions: ['stroll', 'wave', 'idle'],
    image: person('an 1880s Parisian woman in a long dark bustle dress and small hat', SE) },
  { world: 'seurat', name: 'tophat_man', character: true, motions: ['stroll', 'wave', 'sit', 'idle'],
    image: person('an 1880s Parisian gentleman in a black top hat and dark frock coat with a cane', SE) },
  { world: 'seurat', name: 'fisher', character: true, motions: ['fish', 'idle'],
    image: person('an 1880s French woman in an orange-brown dress and bonnet', SE) },
  { world: 'seurat', name: 'girl', character: true, motions: ['skip', 'wave', 'idle'],
    image: person('a young girl in a white summer dress, 1880s Paris', SE) },
  // the rest of La Grande Jatte's crowd (parasols and props are added in code: hand-held objects break T-pose meshes)
  { world: 'seurat', name: 'reclining_man', character: true, motions: ['recline'],
    image: person('a young 1880s French boatman in a sleeveless white vest, dark trousers and a flat cap', SE) },
  { world: 'seurat', name: 'seated_lady', character: true, motions: ['sit'],
    image: person('an 1880s Parisian woman in a lilac dress with a fitted bodice and a straw boater hat', SE) },
  { world: 'seurat', name: 'nurse', character: true, motions: ['sit'],
    image: person('an 1880s French nursemaid in a red-orange shawl, a dark skirt and a white headscarf', SE) },
  { world: 'seurat', name: 'old_lady', character: true, motions: ['sit'],
    image: person('an elderly 1880s Parisian woman in a black dress and a black bonnet', SE) },
  { world: 'seurat', name: 'soldier', character: true, motions: ['idle', 'stroll'],
    image: person('an 1880s French infantry soldier in a dark blue tunic, red trousers and a red kepi cap', SE) },
  { world: 'seurat', name: 'horn_player', character: true, motions: ['horn'],
    image: person('an 1880s Parisian man in a dark jacket, light trousers and a bowler hat', SE) },
  { world: 'seurat', name: 'mother', character: true, motions: ['idle', 'stroll'],
    image: person('an 1880s Parisian woman in a pale blue dress and a white straw hat', SE) },
  { world: 'seurat', name: 'reader', character: true, motions: ['sit'],
    image: person('a young 1880s Parisian woman in a peach-pink dress and a small flowered hat', SE) },
  { world: 'seurat', name: 'tree1', v: 2, image: thing('a tall riverbank tree with a slender dark trunk and a dense, solid crown of foliage sculpted into a few large rounded leafy masses, no gaps between the masses, no sky showing through, like a stylized topiary', SE) },
  { world: 'seurat', name: 'tree2', v: 2, image: thing('a broad park tree with a short dark trunk and one dense, solid, dome-shaped crown of foliage, like a stylized topiary with soft rounded leafy clumps, no gaps, no sky showing through', SE) },
  { world: 'seurat', name: 'dog', image: thing('a small black pug dog standing, side view', SE) },
  { world: 'seurat', name: 'monkey', image: thing('a small capuchin monkey on all fours, side view', SE) },
  { world: 'seurat', name: 'sailboat', image: thing('a small white sailboat with one triangular sail', SE) },
];

// The museum outside the gallery, and the visitor's avatar (a stand-in until the user's own photo and clips arrive).
const REAL = 'realistic, natural colours, softly lit';
ASSETS.push(
  { world: 'museum', name: 'statue', image: thing('a classical white marble statue of a Greek muse holding a lyre, standing on a square marble plinth', REAL) },
  { world: 'museum', name: 'lamp', image: thing('an ornate black cast-iron Parisian street lamp post with a single glass lantern on top', REAL) },
  { world: 'museum', name: 'urn', image: thing('a large carved stone garden urn planter holding a clipped round boxwood shrub', REAL) },
  { world: 'museum', name: 'visitor', character: true, motions: ['walk', 'look'],
    image: person('a modern young woman museum visitor in a cream knit sweater, dark jeans and white sneakers', REAL) },
  { world: 'avatar', name: 'standin', character: true, mocap: true, motions: ['walk', 'idle', 'land', 'wave', 'brace', 'sit'],
    image: person('a modern young man in a navy t-shirt, light grey trousers and white sneakers, short dark hair', REAL) },
);

/** Motion name → the user's clip number in mocap/ (preferred) and a V2Fun library search (fallback). */
export const MOTIONS = {
  // pinned: the first search's pick walked hunched, head bowed ~50° at the floor; this one was the most natural of 29
  // library walks measured with tools/bvh-lean.mjs and tried on the museum visitor (2026-12-11)
  walk:   { clip: 'walk', search: 'a man walks forward naturally with an upright posture, looking straight ahead', asset: 'motions/h3d/bvh/00034338_000.bvh' },
  wave:   { clip: 'wave', search: 'a person stands and waves hello with one hand' },
  row:    { clip: 'row', search: 'kneeling and rowing a boat with an oar' },
  brace:  { clip: 'brace', search: 'crouch down and look up in fear' },
  stroll: { clip: 'stroll', search: 'a woman strolls slowly and elegantly' },
  fish:   { clip: 'fish', search: 'standing and casting a fishing rod' },
  skip:   { clip: 'skip', search: 'a child skips happily forward' },
  idle:   { clip: 'idle', search: 'standing idle breathing' },
  sit:    { clip: 'sit', search: 'a person sits on the ground relaxed with legs bent to one side' },
  recline:{ search: 'a man lies on his side on the grass propped up on one elbow, relaxing' },
  horn:   { search: 'a man stands and plays a trumpet' },
  land:   { clip: 'land', search: 'a superhero landing crouched on one knee with a hand on the ground, then stands up and looks around' },
  look:   { search: 'a person stands and looks around curiously' },
};
