"""Transcription notes for the 2026-12-10 binder photos (6 photos, 47 cards, 39 new).

Run: python3 scripts/cards/batch-2026-12-10.py  ->  writes scripts/cards/cards.batch-2026-12-10.json
Photos: chat uploads of 2026-12-10, called p1..p6 here (p1 = 15-card page, p2..p5 = 6-card pages, p6 = 8-card page sent later).
"""
import json, os

def card(id, printed, name, nameEs, kind, myth, era, traits, cost, effects, flavor, flavorEs, artist, photo,
         attack=None, maxPower=None, timing=None, verify=None):
    c = {"id": id, "printedCode": printed, "name": name, "nameEs": nameEs, "kind": kind, "mythology": myth,
         "era": era, "traits": traits, "cost": cost}
    if kind in ("character", "equipment", "summon"):
        c["attack"] = attack
        c["maxPower"] = maxPower
    if kind == "action":
        c["timing"] = timing
    c["effects"] = [{"timing": t, "text": tx, "original": o} for t, tx, o in effects]
    c.update({"flavor": flavor, "flavorOriginal": flavorEs, "artist": artist, "copies": None, "photo": photo})
    if verify:
        c["verify"] = verify
    c["art"] = None
    return c

I, C, S, R = "influence", "confrontation", "static", "reveal"

cards = [
    # ---------------- Hindu ----------------
    card("HA009", None, "RISHIS", "RISHIS", "action", "hindu", 2, [], 0,
         [(I, "Tire your SEER: cancel an ability of a card.", "INFLUENCIA: Cansa tu vidente; elimina una habilidad de una carta.")],
         "The sages who kept the sun shining.", "Los sabios que hicieron que el sol siguiera brillando", None, "p1", timing=I,
         verify="Code and artist cut off in the photo."),
    card("HA010", None, "RUDRA'S ATTACK", "ATAQUE DE RUDRA", "action", "hindu", 2, [], 1,
         [(I, "The player who wins the next confrontation draws two cards.", "INFLUENCIA: El jugador que gane el próximo enfrentamiento roba dos cartas.")],
         "The mightiest of the mighty, the attack of the fierce God.", "El más poderoso de los poderosos, el ataque del Dios feroz.", None, "p1", timing=I,
         verify="Code and artist cut off in the photo."),
    card("HA011", None, "VANARAS", "VÁNARAS", "action", "hindu", 2, [], 0,
         [(C, "Give +2 ATTACK to your unopposed character.", "ENFRENTAMIENTO: Da +2F a tu personaje no enfrentado.")],
         "Fun-loving, childish, annoying, irritable, adventurous, brave… with a long monkey tail.",
         "Divertidos, infantiles, fastidiosos, irritables, aventureros, valientes... con una larga cola de mono.", "Miguel Vico", "p1", timing=C,
         verify="Printed code blurred (looks like HA013)."),
    card("HA012", None, "HOLI", "HOLY", "action", "hindu", 2, ["PORTAL", "UNIQUE"], 1,
         [(S, "Your characters in play belong to your mythology.", "Tus personajes en juego pertenecen a tu mitología."),
          (I, "Put this card into play permanently in your pantheon.", "INFLUENCIA: Pon esta carta en juego permanente en tu panteón.")],
         "Victory of good over evil. Fire, water and colour.", "Victoria del bien contra el mal. Fuego agua y color.", "Sara Valenzuela", "p1", timing=I,
         verify="Printed code blurred (looks like HA007). The card prints HOLY; English name uses the festival's spelling, Holi."),
    card("HA013", "HA004", "NIRVANA", "NIRVANA", "action", "hindu", 2, ["ENVIRONMENT"], 20,
         [(C, "Gain 20 POWER.", "ENFRENTAMIENTO: Gana 20P")],
         "Liberation from material desires.", "Liberación de los deseos materiales.", "Miguel Vico", "p1", timing=C),
    card("HR006", "HR005", "TAMIL NADU", "TAMIL NADU", "resource", "hindu", 2, [], 0,
         [(I, "Tire your SEER: draw a card.", "INFLUENCIA: Cansa tu vidente: roba una carta.")],
         "Tamil Nadu dresses up in celebration of the destruction of Surapadma.",
         "Tamil se viste de fiesta para celebrar la destrucción de Surapadma.", "Ramón Romero", "p1"),

    # ---------------- Sumerian (Mesopotamian); printed codes use S ----------------
    card("MQ004", "SX004", "MARDUK'S BOW", "ARCO DE MARDUK", "equipment", "sumerian", 2, ["WEAPON"], 2,
         [(I, "Move this character to the battlefield.", "INFLUENCIA: Mueve este personaje al campo de batalla.")],
         "…And he armed himself with a bow and a thundering chariot to go in search of Tiamat.",
         "...Y se armó con un arco y un carro atronador para ir en busca de Tiamat", "Javier Santamaría Carpio", "p1",
         attack=1, maxPower=0),
    card("MQ005", "SX002", "MARDUK'S SERRATED DAGGER", "DAGA SERRADA DE MARDUK", "equipment", "sumerian", 2, ["WEAPON"], 2,
         [(C, "Give this character +1 ATTACK permanently.", "ENFRENTAMIENTO: Da +1F permanente a este personaje.")],
         "The dagger he carries on his belt is his help in keeping order in the heavens.",
         "La daga que sostiene en su correa es la ayuda para mantener el orden en los cielos", "Javier Santamaría Carpio", "p1",
         attack=1, maxPower=0),
    card("MA011", "SA001", "THE CREATION OF MAN", "LA CREACIÓN DEL HOMBRE", "action", "sumerian", 2, ["PORTAL", "UNIQUE"], 1,
         [(S, "Your CONFRONTATION actions can be paid from your reserve.", "Tus acciones de enfrentamiento pueden pagarse de tu reserva."),
          (I, "Put this card into play permanently in your pantheon.", "INFLUENCIA: Pon esta carta en juego permanente en tu panteón.")],
         "Marduk creates the cereals and the plants, the animals and, last of all, man.",
         "Marduk crea los cereales y las plantas, a los animales y por último al hombre.", "Marc Selva", "p1", timing=I),
    card("MA012", "SA009", "LAHAMU AND LAHMU", "LAHAMU Y LAHMU", "action", "sumerian", 2, [], 1,
         [(I, "All players can play at most two more actions this phase.", "INFLUENCIA: Todos los jugadores pueden jugar un máximo de dos acciones más en esta fase.")],
         "They joined Tiamat's hosts, eager to defeat Enki.", "Se unieron a las huestes de Tiamat con deseo de derrotar a Enki.", "Germán Gallego Lorén", "p1", timing=I),
    card("MA013", "SA011", "LILITH'S DECEPTION", "EL ENGAÑO DE LILITH", "action", "sumerian", 2, [], 0,
         [(I, "Permanently change a resource's ability from INFLUENCE to CONFRONTATION.", "INFLUENCIA: Cambia permanentemente la habilidad de un recurso de INFLUENCIA a ENFRENTAMIENTO.")],
         "Gilgamesh tricked her into leaving the tree and sent her to the desert.",
         "Gilgamesh consiguió engañarla para que abandonara el árbol y la envió al desierto.", "Ramón Romero", "p1", timing=I),

    # ---------------- Celtic; printed codes use C ----------------
    card("KQ008", "CX002", "SWORD OF THE MOON", "ESPADA DE LA LUNA", "equipment", "celtic", 2, ["UNIQUE", "WEAPON", "ORICHALCUM"], 2,
         [(S, "Can only be equipped to a GOD or a KING.", "Solo se puede equipar a un dios o rey."),
          (I, "Reduce this character's assignment cost by 1 POWER.", "INFLUENCIA: Reduce en 1P el coste de asignación de este personaje.")],
         "Wielded by great kings; some call it Excalibur.", "Empuñada por grandes reyes, algunos la llaman Excalibur", "Abraham Giménez", "p1",
         attack=1, maxPower=1),
    card("KA027", "CA013", "FOMORIAN TYRANNY", "TIRANÍA FOMORE", "action", "celtic", 2, [], 1,
         [(I, "The player who wins the next confrontation gains 2 POWER and removes 2 POWER from their opponent.",
           "INFLUENCIA: El jugador que gane el próximo enfrentamiento gana 2P y elimina 2P de su oponente.")],
         "The descendants of Nemed were victims of the tyranny of the kings Morc and Conann.",
         "Los descendientes de Nemed fueron víctimas de la tiranía de los reyes Morc y Conann", "Emma Messina", "p1", timing=I),
    card("KA028", "CA015", "ADDANC", "ADDANC", "action", "celtic", 2, [], 1,
         [(C, "Remove 1 POWER from an opponent's reserve; put 1 POWER on your face-up oracle card.",
           "ENFRENTAMIENTO: Elimina 1P de la reserva de un enemigo; gana 1P en tu oráculo revelado.")],
         "It woke up in a rage and crushed the maiden.", "Se despertó encolerizado y aplastó a la doncella", "Azul", "p1", timing=C),
    card("KA029", None, "JACK", "JACK", "action", "celtic", 1, [], 0,
         [(I, "Permanently copy a trait onto one of your characters, or permanently remove a trait from a character in play.",
           "INFLUENCIA: Copia en uno de tus personajes o elimina de un personaje en juego permanentemente, una clave.")],
         "Trick or treat.", "Truco o trato", "Javier Santamaría", "p2", timing=I),
    card("KE003", "CE001", "IMBOLC", "IMBOLC", "event", "celtic", 2, ["FESTIVAL"], None,
         [(R, "Draw a card.", "Roba una carta.")],
         "Bless us, Brigit, may the Wheel keep turning.", "Bendícenos Brigit, que la Rueda siga girando", "Miguel Vico", "p2"),
    card("KE004", "CE004", "SAMHAIN", "SAMHAIN", "event", "celtic", 2, ["FESTIVAL"], None,
         [(R, "Move a mortal with cost less than 5 from your discard pile to your pantheon.", "Mueve un mortal de coste menor de 5 de tu descarte a tu panteón.")],
         "Light the bonfires. Let the fire light up the night.", "Encended las hogueras. Que el fuego ilumine la noche.", "Sara Valenzuela", "p2"),

    # ---------------- Cthulhu (P-coded set) ----------------
    card("CA025", "PA018", "CUNNING FORTUNE", "LADINA FORTUNA", "action", "cthulhu", 1, [], 1,
         [(C, "Discard a card; draw two cards.", "ENFRENTAMIENTO: Descarta una carta; roba dos cartas.")],
         "Illusion and deceit are the weapons of the cunning, and you have proven a master of their use.",
         "La ilusión y el engaño son las armas del astuto y tu has demostrado ser maestro en su uso", "Alba Aragón", "p2", timing=C),

    # ---------------- Greek ----------------
    card("GS006", "GI005", "URANIA", "URANIA", "summon", "greek", 1, ["MUSE", "UNIQUE"], 0,
         [(C, "Remove 1 POWER from your summoner: gain 2 POWER.", "ENFRENTAMIENTO: Elimina 1P en tu invocador; gana 2P.")],
         "The youngest of all the muses, devoted to astronomy, mathematics and all the exact sciences.",
         "La menor de todas las musas, dedicada a la astronomía, las matemáticas y todas las ciencias exactas", "Dramian Corvus", "p3",
         attack=None, maxPower=-1,
         verify="Printed code GI005 is also on Euterpe (GS005) in the catalog: one of the two was misread."),
    card("GA020", "GA004", "PANDORA'S BOX", "LA CAJA DE PANDORA", "action", "greek", 1, [], 0,
         [(I, "Shuffle the cards left in your oracles, make 5 new oracles and deal the cards face down, one at a time, from left to right.",
           "INFLUENCIA: Baraja las cartas restantes en tus oráculos, crea 5 oráculos nuevos y colócalas cartas boca abajo de una en una de izquierda a derecha.")],
         "Never accept a gift from Zeus.", "Nunca aceptes un regalo de Zeus", "Marina Polo", "p3", timing=I),
    card("GA021", "GA018", "ODYSSEY", "ODISEA", "action", "greek", 2, [], 0,
         [(C, "Each player must tire a character on the battlefield.", "ENFRENTAMIENTO: Cada jugador debe cansar un personaje en el campo de batalla.")],
         "Polyphemus, son of Poseidon, swallowed several of his companions.", "Polifemo hijo de Poseidón, engulló a varios de sus compañeros", "Sara Valenzuela", "p3", timing=C),
    card("GA022", "GA017", "SCROLL OF THE TITANS", "PERGAMINO DE LOS TITANES", "action", "greek", 2, [], 1,
         [(C, "Increase or reduce the battle margin by 2.", "ENFRENTAMIENTO: Aumenta o reduce en 2 el diferencial de batalla.")],
         "\"It's a scroll. A scroll about the Titans,\" she said hoarsely, her still-red eyes fixed on Eros. \"Someone wants them back, and now they know how.\"",
         "Es un pergamino. Un pergamino sobre los Titanes —aclaró ella con voz ronca, sus ojos todavía rojos clavados en Eros—. Alguien los quiere de vuelta y ahora sabe cómo",
         "Ramsés Bosque", "p3", timing=C,
         verify="Printed code GA017 is also on Jason's Ships (GA008) in the catalog: one of the two was misread."),
    card("GQ012", "GX010", "ATHENA'S OWL", "EL MOCHUELO DE ATENEA", "equipment", "greek", 2, ["UNIQUE"], 2,
         [(S, "This character has the trait SEER.", "Da la clave Vidente a este personaje."),
          (I, "Cancel a pantheon's ability.", "INFLUENCIA: Elimina la habilidad de un panteón.")],
         "The owl tended to Athena with a goatskin breastplate; the Goddess was brought to safety.",
         "La lechuza atendió a Atenea con una coraza de piel de cabra, la Diosa fue puesta a salvo.", "Sara Valenzuela", "p3",
         attack=0, maxPower=2),

    # ---------------- Aztec ----------------
    card("AA016", "AA005", "THE WARRIOR'S OFFERING", "OFRENDA DEL GUERRERO", "action", "aztec", 1, [], 1,
         [(C, "Tire an enemy character.", "ENFRENTAMIENTO: Cansa a un personaje enemigo.")],
         "The right thigh and the torso went to the young man who had fought most heroically; the left thigh to the second bravest; the right arm to the third, and so on until no portion was left.",
         "El muslo derecho y el torso correspondían al joven que se había comportado más heroicamente; el muslo izquierdo iba al segundo joven más valiente; el brazo derecho al tercero, y así sucesivamente hasta que no quedaba ninguna porción.",
         "Marina Polo", "p3", timing=C),

    # ---------------- Japanese ----------------
    card("JS008", "JI004", "AMIKIRI", "AMIKIRI", "summon", "japanese", 1, ["SPIRIT", "UNIQUE"], 0,
         [(I, "Tire your summoner: choose an enemy character; it can't be assigned to the battlefield this turn.",
           "INFLUENCIA: Cansa tu invocador; elige a un enemigo que no puede asignarse este turno al campo de batalla.")],
         "Swift swimmers and net cutters.", "Rápidos nadadores y cortadores de redes", "Alba Aragón", "p4",
         attack=None, maxPower=-1,
         verify="Printed code JI004 is also on Aosaginoghi (JS004) in the catalog: one of the two was misread."),
    card("JQ011", "JX009", "YATA NO KAGAMI", "YATA NO KAGAMI", "equipment", "japanese", 1, ["UNIQUE", "ORICHALCUM"], 2,
         [(S, "Can only be equipped to a GOD.", "Solo puede equiparse a un Dios"),
          (I, "Remove up to 3 POWER from your ready characters; gain as much POWER as you removed.",
           "INFLUENCIA: Elimina hasta 3P de tus personajes preparados, gana tanto P como has eliminado.")],
         "What once gave the light back to the world.", "Lo que una vez devolvió la luz al mundo.", "Jonathan Pérez", "p4",
         attack=0, maxPower=2,
         verify="Printed code JX009 is also on Tanabata Cloak (JQ005) in the catalog: one of the two was misread."),
    card("JQ012", None, "KEIKO", "KEIKO", "equipment", "japanese", 2, ["ARMOR"], 1,
         [(C, "Gain 1 POWER for each armor equipped on your characters.", "ENFRENTAMIENTO: Gana 1P por cada armadura equipada en tus personajes.")],
         "Light armour for stealthy attacks and ambushes in battle.", "Una armadura ligera para ataques sigilosos y emboscadas en la batalla.", "Amelia S.", "p4",
         attack=0, maxPower=0,
         verify="Code and artist blurred (looks like 'JX011 AMELLAS'; Amelia S. drew Creation XA002)."),
    card("JA021", "JA002", "EXPULSION", "EXPULSIÓN", "action", "japanese", 1, [], 1,
         [(C, "Move an enemy character to its pantheon.", "ENFRENTAMIENTO: Mueve a un personaje enemigo a su panteón.")],
         "When the enemy is stronger: retreat or die.", "Cuando el enemigo es superior: retirarse o morir", "Rip Studio", "p4", timing=C),
    card("JA022", "JA010", "OPEN GATES", "PUERTAS ABIERTAS", "action", "japanese", 1, [], 1,
         [(C, "Move your character to your pantheon; your opponent may move one of their characters to their pantheon; if they don't, you gain 4 POWER.",
           "ENFRENTAMIENTO: Mueve a tu personaje a tu panteón; el oponente puede mover uno de sus personajes a su panteón, si no lo mueve ganas 4P.")],
         "Go in peace if you do not wish to fight.", "Ve en paz si no deseas luchar", "Rip Studio", "p4", timing=C),
    card("JA023", "JA013", "RETURN TO THE ORIGIN", "VUELTA AL ORIGEN", "action", "japanese", 1, [], 1,
         [(C, "Choose your mortal, discard its equipment and make a new oracle with it; your opponent must do the same.",
           "ENFRENTAMIENTO: Elige a tu mortal, descarta sus equipos y crea un oráculo nuevo con él, tu oponente debe hacer lo mismo.")],
         "Focus on your one goal.", "Concentraos en vuestro único objetivo", "Asier del Rosal", "p4", timing=C),

    # ---------------- Norse ----------------
    card("NA016", "NA007", "MUSPELHEIM", "MÚSPEL", "action", "norse", 1, ["ENVIRONMENT"], 2,
         [(C, "Give -1 ATTACK to two of your characters; give -3 ATTACK to two enemy characters.",
           "ENFRENTAMIENTO: Da -1F a dos de tus personajes; da -3F a dos personajes enemigos.")],
         "The home of fire.", "El hogar del fuego", "Aisha Ullah", "p5", timing=C),
    card("NA017", "NA004", "FREYA'S SPELL", "EMBRUJO DE FREYA", "action", "norse", 1, [], 0,
         [(C, "Choose an enemy character; take control of it until you play your next action, or return it before the CONFRONTATION resolves. You can't destroy it.",
           "ENFRENTAMIENTO: Elige a un personaje enemigo; toma control sobre él hasta que juegues tu siguiente acción o devuélvelo antes de la resolución del ENFRENTAMIENTO. No puedes destruirlo.")],
         "Freya stole Frey's powers, but after she used them Frey took them back.",
         "Freya robó sus poderes a Frey, pero después de utilizarlos Frey los recuperó.", "Marina Polo", "p5", timing=C),
    # ---------------- p6 (sent later the same day): Hindu, Aztec, Egyptian; all ERA II ----------------
    card("HC016", "HP016", "INDRA", "INDRA", "character", "hindu", 2, ["SUMMONER", "SEER"], 2,
         [(I, "Give the GOD trait to a character.", "INFLUENCIA: Da la clave Dios a un personaje.")],
         "He who gave himself to the morning sun, he who leads the waters.",
         "El que se entregó al sol de la mañana, el que conduce las aguas", "Jessica Soria Gázquez", "p6", attack=1, maxPower=2),
    card("HC017", "HP014", "NARADA", "NARADA", "character", "hindu", 2, ["SUMMONER", "SAGE"], 3,
         [(I, "Look at the top card of a design deck; put it on the top or the bottom of that deck.",
           "INFLUENCIA: Mira la primera carta de un mazo de designios; colócala arriba o abajo de ese mazo.")],
         "I have travelled to places beyond imagination.", "Yo he viajado a lugares que están más allá de la imaginación.",
         "Miguel Vico", "p6", attack=1, maxPower=5),
    card("HC018", "HP015", "AGASTYA", "AGASTYA", "character", "hindu", 2, ["SUMMONER", "SEER"], 3,
         [(I, "Look at 3 cards of a design deck and put them back in any order.", "INFLUENCIA: Mira 3 cartas de un mazo de designios y reordénalas.")],
         "Once I met the Saptarshis, and there he was, talking with the gods.",
         "En una ocasión conocí a los Saptarshis, y allí estaba él hablando con los dioses.", "Ernesto Gomis", "p6", attack=1, maxPower=5),
    card("HC019", "HP018", "DURVASAS", "DURVASAS", "character", "hindu", 2, ["SUMMONER", "SEER", "SCHOLAR"], 1,
         [(I, "Destroy a PORTAL.", "INFLUENCIA: Destruye un portal.")],
         "Once upon a time there was a place that never was.", "Había una vez un lugar que no fue.", "Astor Iglesias", "p6",
         attack=0, maxPower=2, verify="Prints 'Erudito' as a third trait: SCHOLAR (new trait; SAGE is 'Sabio')."),
    card("HC020", "HP019", "APSARA", "APSARA", "character", "hindu", 2, ["SUMMONER", "SEER"], 0, [],
         "They seduced mortals, kings and sages on Vishnu's orders.", "Sedujeron a mortales, reyes y sabios bajo las instrucciones de Vishnu.",
         "Susana Conde", "p6", attack=0, maxPower=2),
    card("AC024", "AP023", "TONATIUH", "TONATIUH", "character", "aztec", 2, ["GOD", "WARRIOR"], 5,
         [(I, "Give +1 ATTACK to your Aztec WARRIORS.", "INFLUENCIA: Da +1 F a tus Guerreros aztecas.")],
         "The fifth Sun gave strength and warmth to the whole kingdom.", "El quinto Sol, proporcionó fuerza y calidez a todo el reino.",
         "Evelt Yanait", "p6", attack=2, maxPower=7, verify="© 2015."),
    card("EC024", "EP019", "APOP", "APOP", "character", "egyptian", 2, ["CREATURE", "GOD"], 3,
         [(I, "Tire Apop: cancel a character's ability.", "INFLUENCIA: Cansa Apop: elimina la habilidad de un personaje.")],
         "Its venom dyed the sky red.", "Su veneno tiñó el cielo de rojo.", "Amelia S.", "p6", attack=1, maxPower=5,
         verify="A different card from Apophis (EC020); the user confirmed both stay (2026-12-10)."),
]

skipped = [
    {"photo": "p1", "nameEs": "NAMMU", "existing": "MR007", "note": "same card; photo shows printed code HR004 (Marina Polo)"},
    {"photo": "p2", "nameEs": "AURIGA", "existing": "GQ006", "note": "printed code EX001 (Irene Medina, © 2013): Egyptian, catalog says Greek"},
    {"photo": "p2", "nameEs": "DAMA DE LA OSCURIDAD", "existing": "EA015", "note": "printed code PA026, artist Alba Aragón (catalog has no artist)"},
    {"photo": "p5", "nameEs": "THOREY", "existing": "XC006", "note": "English printing, code NP017 (© 2015), Norse-style frame; catalog has PP016 / gray"},
    {"photo": "p5", "nameEs": "DVERGER", "existing": "NC016", "note": "first printing ('no se puede ser movido'), NP016"},
    {"photo": "p5", "nameEs": "ANIQUILACIÓN", "existing": "UA002", "note": "printed code NA002 (Rip Studio): Norse, catalog says neutral"},
    {"photo": "p6", "nameEs": "AMOSIS", "existing": "EC023", "note": "printed code EP020 (Javier Santamaría Carpio); ATTACK is 1, the catalog had 2 (the user: as printed)"},
    {"photo": "p5", "nameEs": "INCENDIO", "existing": "UA004", "note": "printed code NA005 (Rip Studio): Norse, catalog says neutral"},
]

out = {
    "version": 4,
    "generated": "2026-12-10",
    "source": "6 binder photos sent in chat on 2026-12-10 (p1 = 15 cards, p2..p5 = 6 cards each, p6 = 8 cards)",
    "idScheme": "<mythology><type><3-digit number>; variant printings append B",
    "skipped": skipped,
    "cards": cards,
}
assert len(cards) == 39 and len({c["id"] for c in cards}) == 39
path = os.path.join(os.path.dirname(os.path.abspath(__file__)), "cards.batch-2026-12-10.json")
with open(path, "w", encoding="utf-8") as f:
    json.dump(out, f, ensure_ascii=False, indent=1)
    f.write("\n")
print(f"wrote {len(cards)} cards to {path}")
