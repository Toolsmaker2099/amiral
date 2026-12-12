// Mots de « Dessiné c'est gagné » : trois niveaux de difficulté (facile, moyen, difficile).
const L = s => s.trim().split(/\s*,\s*/);

export const MOTS = [
  L(`chat, chien, maison, soleil, lune, étoile, arbre, fleur, voiture, vélo, bateau, avion, poisson, oiseau, cheval, vache, cochon, lapin, souris, serpent,
     pomme, banane, fraise, gâteau, pizza, glace, pain, fromage, œuf, carotte, table, chaise, lit, porte, fenêtre, clé, livre, crayon, ballon, chapeau,
     chaussure, lunettes, montre, téléphone, parapluie, nuage, pluie, neige, montagne, plage, tortue, grenouille, escargot, abeille, papillon, canard, éléphant, girafe, singe, lion,
     cœur, main, pied, nez, bouche, dent, bougie, cadeau, drapeau, tente, fusée, robot, clown, fantôme, bonhomme de neige, sapin, cloche, balai, horloge, ciseaux`),
  L(`pirate, sorcière, dragon, château, pont, phare, moulin, volcan, désert, île, cascade, arc-en-ciel, tempête, éclair, tornade, igloo, cabane, échelle, escalier, ascenseur,
     guitare, piano, tambour, trompette, violon, micro, appareil photo, télévision, ordinateur, aspirateur, frigo, four, machine à laver, fer à repasser, brosse à dents, savon, peigne, miroir, valise, sac à dos,
     boulanger, pompier, médecin, facteur, cuisinier, astronaute, magicien, jongleur, danseur, détective, requin, baleine, pieuvre, crabe, hérisson, chauve-souris, flamant rose, pingouin, kangourou, crocodile,
     tracteur, camion, train, hélicoptère, montgolfière, sous-marin, trottinette, moto, skateboard, patins à glace, ski, raquette, filet de pêche, canne à pêche, hamac, balançoire, toboggan, manège, feu d'artifice, piscine`),
  L(`gravité, anniversaire, déménagement, embouteillage, vacances, insomnie, jalousie, silence, vitesse, équilibre, mensonge, surprise, fatigue, tentation, courage, secret, souvenir, hasard, rêve, cauchemar,
     marathon, tour Eiffel, pyramide, Père Noël, Cendrillon, Pinocchio, Robin des Bois, Blanche-Neige, Peter Pan, Tarzan, sirène, licorne, vampire, momie, zombie, extraterrestre, soucoupe volante, trou noir, comète, éclipse,
     télescope, microscope, boussole, sablier, thermomètre, stéthoscope, parachute, scaphandre, catapulte, guillotine, labyrinthe, puzzle, échecs, domino, karaoké, bowling, escalade, plongée, surf, tir à l'arc,
     pique-nique, barbecue, camping, randonnée, lessive, bricolage, jardinage, déguisement, carnaval, mariage, enterrement, élection, révolution, invention, découverte, évasion, naufrage, avalanche, tremblement de terre`),
];
