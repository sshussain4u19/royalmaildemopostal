export type ItemRestrictionLevel = 'prohibited' | 'restricted';

export interface ProhibitedItemRule {
  category: string;
  level: ItemRestrictionLevel;
  keywords: string[];
  description: string;
  /** Only for restricted items: what conditions/documents are needed */
  conditions?: string;
}

/**
 * Royal Mail Prohibited & Restricted items data — INTERNATIONAL rules.
 *
 * Sources:
 *   - Royal Mail personal customer leaflet (RMDG19, Nov 2018)
 *   - Royal Mail Wholesale "Prohibited and Restricted items – Access Customers" document
 *   - https://help.royalmail.com/personal/s/article/Prohibited-and-restricted-items-personal-customer-guidelines
 *
 * Because this application is for international shipping (UK → abroad),
 * items marked "International – Not allowed in the mail" are classified
 * as PROHIBITED (red).  Items allowed internationally with conditions
 * are RESTRICTED (yellow).
 */
export const ROYAL_MAIL_ITEM_RULES: ProhibitedItemRule[] = [

  // ════════════════════════════════════════════════════════════════════
  //  PROHIBITED — Cannot be sent internationally (red)
  // ════════════════════════════════════════════════════════════════════

  // --- Universally prohibited (UK & International) ---

  {
    category: 'Poisons & Toxic Substances',
    level: 'prohibited',
    keywords: ['poison', 'toxic', 'arsenic', 'cyanide', 'fluorine', 'rat poison', 'toxic liquid', 'toxic gas', 'toxic solid', 'beryllium'],
    description: 'Toxic liquids, solids and gases including arsenic, cyanide, fluorine and rat poison.',
  },
  {
    category: 'Radioactive Materials',
    level: 'prohibited',
    keywords: ['radioactive', 'uranium', 'plutonium', 'luminous dial', 'nuclear', 'radium', 'thorium', 'fissile'],
    description: 'Radioactive materials and samples, including luminous dials from aircraft and fissile material.',
  },
  {
    category: 'Weapons',
    level: 'prohibited',
    keywords: ['weapon', 'firearm', 'gun', 'pistol', 'rifle', 'shotgun', 'cs gas', 'pepper spray', 'flick knife', 'switchblade', 'taser', 'stun gun', 'baton', 'knuckle duster', 'crossbow', 'sword', 'nunchaku'],
    description: 'Section 5 firearms, CS gas, pepper sprays, flick knives, tasers, stun guns and other banned weapons.',
  },
  {
    category: 'Controlled Drugs & Narcotics',
    level: 'prohibited',
    keywords: ['cannabis', 'marijuana', 'cocaine', 'heroin', 'lsd', 'opium', 'amyl nitrate', 'mdma', 'ecstasy', 'methamphetamine', 'narcotics', 'controlled drug', 'ketamine'],
    description: 'Controlled drugs and narcotics such as cannabis, cocaine, heroin, LSD, opium and amyl nitrate.',
  },
  {
    category: 'Explosives',
    level: 'prohibited',
    keywords: ['explosive', 'firework', 'flare', 'blasting cap', 'party popper', 'detonator', 'dynamite', 'grenade', 'pyrotechnic', 'fuse', 'igniter', 'nitro-glycerine', 'nitroglycerin'],
    description: 'Explosives including fireworks, flares, blasting caps, party poppers, fuses and igniters.',
  },
  {
    category: 'Flammable Liquids',
    level: 'prohibited',
    keywords: ['petroleum', 'lighter fluid', 'acetone', 'nail varnish remover', 'nail polish remover', 'solvent', 'turpentine', 'kerosene', 'gasoline', 'petrol', 'benzene', 'paint thinner', 'paint remover'],
    description: 'Flammable liquids including petroleum, lighter fluid, acetone, benzene, paint thinners and solvents.',
  },
  {
    category: 'Flammable Solids',
    level: 'prohibited',
    keywords: ['magnesium', 'phosphorous', 'potassium metal', 'sodium metal', 'zinc powder', 'fire lighter', 'firelighter', 'calcium carbide', 'cellulose nitrate', 'sodium hydride', 'zirconium'],
    description: 'Flammable solids including magnesium, phosphorous, potassium, sodium, zinc powder and fire lighters.',
  },
  {
    category: 'Compressed & Toxic Gases',
    level: 'prohibited',
    keywords: ['gas cylinder', 'gas canister', 'butane', 'propane', 'ethane', 'fire extinguisher', 'scuba tank', 'co2 canister', 'carbon dioxide canister', 'nitrogen dioxide', 'soda stream', 'compressed gas', 'blowlamp', 'blow lamp', 'methane', 'hydrogen gas', 'air bag', 'life jacket inflator', 'neon gas'],
    description: 'All compressed, liquefied, dissolved, flammable, toxic and non-flammable gases including cylinders, butane and fire extinguishers.',
  },
  {
    category: 'Corrosives',
    level: 'prohibited',
    keywords: ['corrosive', 'acid', 'caustic soda', 'mercury', 'gallium', 'rust remover', 'drain cleaner', 'hydrochloric', 'sulphuric', 'sulfuric', 'aluminium chloride', 'corrosive cleaning'],
    description: 'Corrosives including acids, caustic soda, mercury, gallium metal and corrosive paint removers.',
  },
  {
    category: 'Oxidising Materials',
    level: 'prohibited',
    keywords: ['oxidising', 'oxidizing', 'organic peroxide', 'peroxide', 'nitrate', 'disinfectant', 'bleach', 'hair dye peroxide', 'hydrogen peroxide', 'bromate', 'chlorate', 'permanganate', 'perchlorate'],
    description: 'Oxidising materials or organic peroxides including disinfectants, nitrates, chlorates and hair dyes containing peroxide.',
  },
  {
    category: 'Solvent-Based Paints & Varnishes',
    level: 'prohibited',
    keywords: ['solvent paint', 'solvent-based paint', 'wood varnish', 'enamel paint', 'lacquer', 'shellac', 'gloss paint'],
    description: 'Solvent-based paints, wood varnishes, lacquers and enamels including gloss paint.',
  },
  {
    category: 'Ammunition',
    level: 'prohibited',
    keywords: ['ammunition', 'ammo', 'bullet', 'cartridge', 'shell casing', 'gunpowder'],
    description: 'Ammunition — excluding lead pellets and other airgun/airsoft projectiles.',
  },
  {
    category: 'Infectious Substances',
    level: 'prohibited',
    keywords: ['infectious substance', 'pathogen', 'biohazard', 'un2814', 'un2900', 'virus sample', 'bacteria culture', 'ebola', 'anthrax'],
    description: 'Infectious substances and pathogens (UN2814/UN2900) as classified under ICAO regulations.',
  },
  {
    category: 'Clinical & Medical Waste',
    level: 'prohibited',
    keywords: ['clinical waste', 'medical waste', 'contaminated dressing', 'contaminated bandage', 'used needle', 'sharps waste', 'syringe waste'],
    description: 'Clinical and medical waste including contaminated dressings, bandages and needles.',
  },
  {
    category: 'Lighters & Refills',
    level: 'prohibited',
    keywords: ['lighter', 'lighter refill', 'butane lighter', 'petrol lighter', 'zippo', 'cigar lighter', 'cigarette lighter'],
    description: 'Lighters and refills containing flammable liquid or gas.',
  },
  {
    category: 'Matches',
    level: 'prohibited',
    keywords: ['match', 'safety match', 'matchbox', 'matchbook', 'windproof match'],
    description: 'Matches of any kind including safety matches and windproof matches.',
  },
  {
    category: 'Hoverboards & Electric Vehicles',
    level: 'prohibited',
    keywords: ['hoverboard', 'self-balancing scooter', 'self balancing scooter', 'electric skateboard', 'mono-wheel', 'monowheel', 'electric scooter', 'electric bicycle', 'e-scooter', 'e-bike', 'balance board'],
    description: 'Battery-powered vehicles including hoverboards, electric scooters, e-bikes and self-balancing boards.',
  },
  {
    category: 'Pesticides',
    level: 'prohibited',
    keywords: ['pesticide', 'weed killer', 'herbicide', 'insecticide', 'fly spray', 'bug spray', 'rodenticide', 'fungicide'],
    description: 'Pesticides including weed killer, fly sprays and any chemical used to kill pests.',
  },
  {
    category: 'Waste, Dirt & Refuse',
    level: 'prohibited',
    keywords: ['household waste', 'refuse', 'filth', 'rubbish', 'garbage'],
    description: 'Waste, dirt, filth or refuse including household waste.',
  },
  {
    category: 'Dangerous Batteries',
    level: 'prohibited',
    keywords: ['car battery', 'lead acid battery', 'sealed lead acid', 'wet battery', 'spillable battery', 'damaged battery', 'solo lithium battery', 'loose lithium'],
    description: 'Dangerous-goods batteries including car batteries, lead acid batteries, solo lithium batteries and damaged batteries of any type.',
  },
  {
    category: 'Environmental Waste',
    level: 'prohibited',
    keywords: ['environmental waste', 'used engine oil', 'engine oil', 'used battery', 'waste oil'],
    description: 'Environmental waste including used batteries and used engine oil.',
  },
  {
    category: 'Dry Ice & Frozen Water',
    level: 'prohibited',
    keywords: ['dry ice', 'frozen water', 'ice pack', 'liquid nitrogen'],
    description: 'Dry ice, frozen water (packs of ice) and liquid nitrogen.',
  },
  {
    category: 'Asbestos',
    level: 'prohibited',
    keywords: ['asbestos'],
    description: 'Asbestos — not allowed in the mail except when sent as a sample fixed in resin, plastic or glass matrix.',
  },
  {
    category: 'Counterfeit Currency & Stamps',
    level: 'prohibited',
    keywords: ['counterfeit', 'fake currency', 'fake banknote', 'forged note', 'forged stamp', 'counterfeit stamp'],
    description: 'Counterfeit currency, banknotes and postage stamps. False instruments under the Forgery and Counterfeiting Act 1981.',
  },

  // --- Prohibited INTERNATIONALLY (allowed UK-only with restrictions) ---

  {
    category: 'Aerosols (All Types)',
    level: 'prohibited',
    keywords: ['aerosol', 'spray paint', 'air freshener', 'aerosol paint', 'deodorant', 'body spray', 'hair spray', 'hairspray', 'shaving cream', 'hair removal cream', 'flea spray', 'medicinal aerosol', 'oven cleaner', 'lacquer spray'],
    description: 'ALL aerosols are prohibited in international mail — including toiletry and medicinal aerosols (deodorants, body sprays, hair sprays). Only inhalers ≤50ml are exempt.',
  },
  {
    category: 'Alcoholic Beverages (>24% ABV)',
    level: 'prohibited',
    keywords: ['gin', 'rum', 'vodka', 'whisky', 'whiskey', 'brandy', 'tequila', 'bourbon', 'cognac', 'liquor', 'absinthe', 'overproof spirit', 'everclear', 'rectified spirit', 'spirit', 'mezcal', 'grappa', 'schnapps', 'sambuca', 'limoncello'],
    description: 'All alcoholic beverages >24% ABV are prohibited in international mail — including spirits (gin, rum, vodka, whisky, brandy, tequila, etc.).',
  },
  {
    category: 'Lithium Batteries & Electronics',
    level: 'prohibited',
    keywords: [
      'lithium battery', 'lithium cell', 'lithium ion', 'lithium polymer', 'li-ion', 'lipo',
      'power bank', 'portable charger',
      'laptop', 'mobile phone', 'smartphone', 'tablet computer', 'digital camera',
      'e-reader', 'kindle', 'ipad', 'iphone', 'android phone', 'macbook', 'chromebook',
      'nintendo switch', 'playstation portable', 'gaming handheld',
      'drone', 'smartwatch', 'airpods', 'earbuds', 'bluetooth speaker',
      'vape', 'e-cigarette', 'electronic cigarette',
    ],
    description: 'ALL lithium batteries are prohibited in international mail — whether isolated, with or contained in electronic devices (phones, laptops, cameras, etc.). Power banks are also prohibited.',
  },
  {
    category: 'Perfumes & Aftershaves',
    level: 'prohibited',
    keywords: ['perfume', 'aftershave', 'eau de parfum', 'eau de toilette', 'cologne', 'fragrance', 'body mist'],
    description: 'ALL perfumes and aftershaves are prohibited in international mail — of any kind, volume or quantity. Classified as flammable liquids.',
  },
  {
    category: 'Nail Varnish, Polish or Gel',
    level: 'prohibited',
    keywords: ['nail varnish', 'nail polish', 'nail gel', 'gel polish', 'shellac nail', 'nail lacquer'],
    description: 'ALL nail varnish, polish or gel is prohibited in international mail — of any kind, volume or quantity. Classified as flammable liquids.',
  },
  {
    category: 'Knives & Bladed Products',
    level: 'prohibited',
    keywords: ['knife', 'knives', 'blade', 'bladed', 'scissors', 'axe', 'machete', 'cleaver', 'scalpel', 'box cutter', 'stanley knife', 'craft knife', 'razor', 'dagger'],
    description: 'ALL bladed products are prohibited in international mail — any article with a blade capable of causing serious injury by cutting.',
  },
  {
    category: 'Sporting Firearms',
    level: 'prohibited',
    keywords: ['sporting gun', 'shotgun cartridge', 'air rifle', 'air pistol', 'airgun', 'airsoft', 'bb gun', 'pellet gun', 'hunting rifle', 'sporting firearm', 'air weapon', 'deactivated firearm', 'imitation firearm'],
    description: 'Sporting firearms (Section 1 & 2), air weapons and component parts are prohibited in international mail. UK domestic only with firearms licence.',
  },
  {
    category: 'Magnetised Material',
    level: 'prohibited',
    keywords: ['magnet', 'neodymium magnet', 'rare earth magnet', 'magnetised', 'magnetized', 'magnetic material', 'speaker magnet', 'pa system magnet'],
    description: 'Magnetised material with field strength ≥0.418 A/m at 4.6m from package is prohibited. Includes certain PA systems.',
  },
  {
    category: 'Biological Substances',
    level: 'prohibited',
    keywords: ['biological specimen', 'diagnostic specimen', 'urine sample', 'urine', 'blood sample', 'faeces sample', 'faeces', 'animal remains', 'biological substance', 'livestock', 'semen collection', 'equine semen', 'semen', 'blood spot', 'hair sample', 'excreta', 'secreta', 'tissue fluid'],
    description: 'Biological substances (Category B) — diagnostic specimens including urine, blood, faeces, tissue fluids and animal remains. Not allowed in international mail.',
  },
  {
    category: 'Human or Animal Samples',
    level: 'prohibited',
    keywords: ['human sample', 'animal sample', 'tissue sample', 'biopsy', 'pathology sample', 'lab specimen', 'patient specimen'],
    description: 'Human or animal samples — not allowed in international mail. UK domestic only with qualified medical practitioner request.',
  },
  {
    category: 'Live Creatures & Animals',
    level: 'prohibited',
    keywords: ['live animal', 'live creature', 'live insect', 'bee', 'bees', 'spider', 'coral', 'live invertebrate', 'caterpillar', 'worm', 'larvae', 'reptile', 'snake', 'mouse', 'rodent', 'live fish', 'maggot', 'mealworm', 'silkworm', 'leech'],
    description: 'Live animals, reptiles, creatures, insects and invertebrates — not allowed in international mail.',
  },
  {
    category: 'Perishable Items',
    level: 'prohibited',
    keywords: ['perishable', 'fresh fruit', 'fresh vegetable', 'frozen food', 'chilled food', 'flowers', 'fresh flowers', 'fresh meat', 'fresh fish'],
    description: 'Perishable items including flowers, fresh fruit, vegetables and frozen/chilled foodstuffs — not allowed in international mail.',
  },
  {
    category: 'Human or Animal Ashes',
    level: 'prohibited',
    keywords: ['ashes', 'cremation ashes', 'human ashes', 'animal ashes', 'cremated remains', 'human remains'],
    description: 'Human or animal remains including ashes — not allowed in international mail.',
  },
  {
    category: 'Car Parts (International)',
    level: 'prohibited',
    keywords: [
      'car part', 'car parts', 'auto part', 'auto parts', 'vehicle part', 'vehicle parts',
      'car panel', 'car door', 'car bumper', 'car bonnet', 'car hood', 'car fender',
      'bumper', 'bonnet', 'fender', 'car wing', 'car grille',
      'engine part', 'engine block', 'cylinder head', 'crankshaft', 'camshaft',
      'gearbox', 'transmission part', 'differential', 'driveshaft', 'drive shaft',
      'exhaust', 'exhaust manifold', 'catalytic converter', 'muffler', 'silencer',
      'radiator', 'alternator', 'starter motor', 'turbocharger', 'supercharger',
      'brake disc', 'brake pad', 'brake caliper', 'brake rotor', 'brake drum',
      'shock absorber', 'strut', 'suspension', 'control arm', 'tie rod', 'ball joint',
      'clutch', 'clutch plate', 'flywheel', 'piston', 'piston ring', 'connecting rod',
      'valve cover', 'oil pump', 'water pump', 'fuel pump', 'fuel injector',
      'spark plug', 'ignition coil', 'distributor',
      'windscreen', 'windshield', 'headlight', 'tail light', 'headlamp',
      'car mirror', 'wing mirror', 'side mirror', 'rear view mirror',
      'car seat', 'steering wheel', 'dashboard', 'instrument cluster',
      'axle', 'wheel hub', 'wheel bearing', 'cv joint',
      'timing belt', 'timing chain', 'serpentine belt', 'fan belt',
    ],
    description: 'Car parts are not allowed in international mail. Body panels, doors, bumpers and bonnets are prohibited even within the UK.',
  },

  // ════════════════════════════════════════════════════════════════════
  //  RESTRICTED — Allowed internationally with conditions (yellow)
  // ════════════════════════════════════════════════════════════════════

  {
    category: 'Alcoholic Beverages (≤24% ABV)',
    level: 'restricted',
    keywords: ['beer', 'wine', 'champagne', 'prosecco', 'cider', 'lager', 'ale', 'stout', 'mead', 'port', 'sherry', 'vermouth'],
    description: 'Alcoholic beverages ≤24% ABV (beer, wine, champagne) may be sent with conditions.',
    conditions: 'Max 1 litre per item. Wrap in polythene and seal with tape. Cushion to prevent breakage. Mark glass bottles as "FRAGILE". Sender\'s address visible.',
  },
  {
    category: 'Prescription Medicines (Non-Toxic/Non-Flammable)',
    level: 'restricted',
    keywords: ['prescription medicine', 'prescription drug', 'pharmaceutical', 'medication', 'medicine', 'tablet', 'capsule', 'inhaler', 'asthma inhaler', 'insulin'],
    description: 'Prescription medicines (non-toxic, non-flammable) sent for scientific or medical purposes. Toxic/flammable medicines are prohibited.',
    conditions: 'May only be sent by or at request of a qualified medical practitioner. Max 50ml/50g per inner pack, max 1L/1kg per parcel. Sealed polythene bag (liquids) or sift-proof container (solids). Strong outer packaging. Sender\'s address visible.',
  },
  {
    category: 'New Consumer Batteries (Alkaline/NiMH/NiCd)',
    level: 'restricted',
    keywords: ['battery', 'batteries', 'aa battery', 'aaa battery', 'alkaline battery', 'nimh', 'nicad', 'nickel cadmium', 'zinc battery', 'rechargeable battery'],
    description: 'New alkaline, NiMH, NiCd, zinc-air and zinc chloride batteries. Lithium batteries are prohibited.',
    conditions: 'Must be new, unopened and in original retail packaging. Surround with cushioning material (bubble wrap). Sender\'s address visible.',
  },
  {
    category: 'Non-Dangerous Liquids',
    level: 'restricted',
    keywords: ['liquid', 'bottle', 'jar', 'sauce', 'syrup', 'honey', 'olive oil', 'cooking oil', 'vinegar', 'shampoo', 'conditioner', 'lotion', 'moisturiser', 'moisturizer', 'serum', 'body wash', 'shower gel', 'hand soap', 'cleaning liquid'],
    description: 'Liquids not classified as dangerous goods (sauces, syrups, shampoo, lotions, etc.).',
    conditions: 'Must be securely closed in a leak-proof inner liner (sealed polythene bag) and leak-proof outer. Mark glass bottles as "FRAGILE". Sender\'s address visible.',
  },
  {
    category: 'Perishable Food (Shelf-Stable)',
    level: 'restricted',
    keywords: ['cheese', 'chocolate', 'biscuit', 'cake', 'fudge', 'jam', 'marmalade', 'pickle', 'chutney', 'tea', 'coffee', 'dried fruit', 'nuts', 'confectionery', 'sweets', 'candy'],
    description: 'Shelf-stable food items (cheese, chocolate, biscuits, jams, etc.) — may be sent if properly packaged.',
    conditions: 'Must withstand up to 48 hours transit. Sealed to prevent leakage or tainting. Strong outer packaging. Label "PERISHABLE" if temperature-sensitive.',
  },
];

export interface ItemCheckResult {
  level: ItemRestrictionLevel;
  category: string;
  description: string;
  conditions?: string;
}

/**
 * Check an item description against Royal Mail prohibited/restricted rules.
 * Returns all matching rules, sorted with prohibited first, then restricted.
 */
export function checkItemAgainstRules(itemDescription: string): ItemCheckResult[] {
  if (!itemDescription || itemDescription.trim().length < 2) return [];

  const desc = itemDescription.toLowerCase();
  const matches: ItemCheckResult[] = [];
  const seenCategories = new Set<string>();

  for (const rule of ROYAL_MAIL_ITEM_RULES) {
    if (seenCategories.has(rule.category)) continue;

    const hit = rule.keywords.some(kw => {
      if (kw.length <= 3) {
        const regex = new RegExp(`\\b${kw.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i');
        return regex.test(desc);
      }
      return desc.includes(kw);
    });

    if (hit) {
      seenCategories.add(rule.category);
      matches.push({
        level: rule.level,
        category: rule.category,
        description: rule.description,
        conditions: rule.conditions,
      });
    }
  }

  matches.sort((a, b) => {
    if (a.level === b.level) return 0;
    return a.level === 'prohibited' ? -1 : 1;
  });

  return matches;
}
