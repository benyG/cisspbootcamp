/**
 * The product scenes (CTFFactory pilot, validated by Ben on 15/12): scenes
 * that show a cyber exercise product at work — exercise cards, the AI's
 * scenario graph, a live topology, a terminal, a live scoreboard, a story
 * layer, a lesson, a verified badge, difficulty levels, a category grid,
 * the organizer/player split and a closing card. Drawn with the brand's
 * kit only; offered to a brand whose kit lists them (motion.scenes), never
 * to CISSP Bootcamp or Bâtisseur IA. Pure.
 */
export const PRODUCT_SCENE_TYPES = ["fan", "graph", "topology", "terminal", "scoreboard", "story", "lesson", "badge", "levels", "categories", "split", "outro"] as const;
export type ProductSceneType = (typeof PRODUCT_SCENE_TYPES)[number];

/** The grounds a scene of another brand can stand on: its dark product stage, its light shell, its night, its story stage. */
export const GROUNDS = ["dark", "light", "night", "story"] as const;
export type Ground = (typeof GROUNDS)[number];

export const PRODUCT_SCENE_LABELS: Record<ProductSceneType, string> = {
  fan: "Éventail : un titre et 2 ou 3 cartes d'exercice (items = titres, rows = une ligne chacune, label = le genre de la première)",
  graph: "Graphe du scénario : un titre, le nœud central (label) et 3 ou 4 nœuds reliés (items), une légende (caption)",
  topology: "Topologie : un titre, 4 ou 5 machines (items, la première est l'attaquant), le chemin d'attaque se trace jusqu'au drapeau (label)",
  terminal: "Terminal : un titre, 3 à 5 commandes (items) et leurs réponses (rows), le drapeau capturé (label)",
  scoreboard: "Classement en direct : un titre et 3 ou 4 équipes fictives (items) qui se réordonnent",
  story: "Couche scénario : un titre, le récit (text), 2 ou 3 rôles (items) et 2 ou 3 étapes du chemin d'attaque (rows)",
  lesson: "Fiche d'apprentissage : un titre, le parcours (heading), un repère (label) et 3 objectifs qui se cochent (items)",
  badge: "Badge vérifié : le nom du badge (title), son niveau (label) et une légende (caption)",
  levels: "Niveaux : un titre, 3 ou 4 niveaux (items) et celui qui est choisi (answer, à partir de 1)",
  categories: "Catégories : un titre et 4 à 8 catégories (items) en damier",
  split: "Deux vues : un titre à gauche (title) et à droite (text), leurs étiquettes (label, heading) et une ou deux lignes de chaque côté (items, rows)",
  outro: "Clôture : la devise de la marque (text), avec son logo, sa mascotte et son site ; peut précéder l'appel à l'action",
};
