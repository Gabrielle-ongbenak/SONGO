# Rapport de Projet : Jeu de Songo (Awalé) Web

Ce rapport détaille la conception et l'implémentation du jeu traditionnel de Songo (variante de l'Awalé, très populaire au Cameroun et au Gabon) en deux versions : une version locale (sur le même écran) et une version distante (multijoueur en réseau via PHP/AJAX sous XAMPP).

---

## PARTIE 1 : VERSION 1 - MÊME SITE (LOCAL)

### 1. Principe
L'objectif de cette version est de permettre à deux joueurs de s'affronter sur le même appareil dans un esprit de jeu de plateau traditionnel.
**Choix technologiques :**
- **HTML5 sémantique** : Structure épurée avec deux rangées horizontales représentant le plateau en bois classique.
- **CSS3 moderne (Glassmorphism & Neumorphism)** : Le plateau est stylisé comme un bloc de verre dépoli posé sur une surface sombre avec des effets de lumière froide (reflets bleus et blancs). Les cases (coupelles) sont concaves (utilisant des ombres internes `inset` prononcées) pour donner l'impression de cavités creusées dans la matière. Les graines sont représentées comme des perles de verre tridimensionnelles irisées (Rubis pour le joueur 1 et Ambre pour le joueur 2) créées entièrement en CSS radial-gradient.
- **JavaScript ES6+ (POO)** : Utilisation de la programmation orientée objet avec une classe `Songo` pour encapsuler l'état et isoler les comportements graphiques et mathématiques.

### 2. Fonctionnement du jeu
- **Lancement** : Les cases du plateau sont générées avec **5 perles** chacune.
- **Déroulement** : Les joueurs choisissent une de leurs 7 cases (rangée du bas pour J1, rangée du haut pour J2) contenant des graines. Les perles de cette case sont retirées et distribuées une à une dans le sens anti-horaire sur le plateau.
- **Capture** : Si la dernière graine distribuée tombe chez l'adversaire et porte le nombre de graines de cette case à **2, 3 ou 4**, ces graines sont capturées et ajoutées au score du joueur. L'algorithme vérifie également les cases précédentes dans le sens inverse de la distribution et les capture si elles respectent la même condition.
- **Règle de Famine (anti-famine)** : Une capture n'est pas autorisée si elle prive l'adversaire de toutes ses graines. De plus, si un joueur n'a plus de graines, son adversaire est obligé de jouer un coup qui le "nourrit" si cela est possible.
- **Fin de partie** : La partie se termine si l'un des joueurs a capturé plus de 35 graines (soit la majorité des 70 graines de départ) ou s'il reste moins de 6 graines sur le plateau. Les graines restantes sont attribuées à leurs camps respectifs pour le décompte final.

### 3. Algorithme Principal (Pseudo-code)
L'algorithme clé est la distribution anti-horaire des graines avec vérification des captures successives.

```text
FONCTION JouerCoup(case_selectionnee, joueur_actif) :
    SI case_selectionnee n'appartient pas à joueur_actif OU est vide ALORS
        RETOURNER
        
    graines = ViderCase(case_selectionnee)
    chemin = [7, 8, 9, 10, 11, 12, 13, 6, 5, 4, 3, 2, 1, 0] // Sens anti-horaire
    index_courant = TrouverIndexDansChemin(case_selectionnee, chemin)
    
    TANT QUE graines > 0 :
        index_courant = (index_courant + 1) % 14
        case_cible = chemin[index_courant]
        
        // Sauter la case de départ si on fait un tour complet (règles de Songo)
        SI case_cible == case_selectionnee ALORS
            CONTINUER
            
        AjouterGraine(case_cible)
        graines = graines - 1
        
    derniere_case = chemin[index_courant]
    GererCapture(derniere_case, joueur_actif)
    ChangerDeJoueur()
```

### 4. Organisation du code
- **`index.html`** : Contient le squelette du jeu (scores, zones du plateau J1/J2 et boutons).
- **`style.css`** : Contient les jetons de design pour le néomorphisme et le glassmorphism, la gestion des perles de verre 3D et le responsive.
- **`app.js`** : Contient la classe `Songo` qui pilote la logique :
  - `init()` : Initialise le tableau de 14 cases à 5 et génère le DOM.
  - `handleCupClick(index)` : Gère les règles de tour, effectue la distribution et déclenche la capture.
  - `handleCapture(lastCup)` : Algorithme récursif de capture inverse (2, 3 ou 4 graines chez l'adversaire) avec vérification de la famine.
  - `renderBeads()` : Ajoute des éléments de perles en calculant des coordonnées semi-aléatoires à l'intérieur de la coupelle pour un effet réaliste.

---

## PARTIE 2 : VERSION 2 - SITES DISTANTS (PHP / AJAX)

### 1. Principe
Cette version déploie le jeu sur un réseau local (via XAMPP). Elle permet à deux personnes de s'affronter à distance à l'aide de requêtes HTTP asynchrones.
**Choix technologiques :**
- **Backend PHP (`server.php`)** : Remplace le serveur Node.js traditionnel. PHP reçoit les requêtes de l'API REST sous forme de JSON brut, traite la logique métier et stocke l'état du jeu dans un fichier `game_state.json`. Ce fichier sert de base de données persistante légère.
- **AJAX fetch (Short Polling)** : Le client JavaScript interroge toutes les secondes le serveur via `GET server.php` pour savoir si le plateau ou le tour a changé. Si la `version` du jeu côté serveur est supérieure à la `version` locale, l'interface graphique est redessinée sans rechargement de page.

### 2. Fonctionnement du jeu
- **Connexion** : L'utilisateur charge la page à l'adresse Apache (ex: `http://localhost/v2_distant/`). Une modale lui demande de choisir d'incarner le Joueur 1 (Rouge, rangée du bas), le Joueur 2 (Jaune, rangée du haut) ou d'être Spectateur.
- **Déroulement** : Si c'est le tour d'un joueur, les cases de son camp s'allument. Lorsqu'il clique sur une case, une requête `POST` JSON contenant `{ player: localPlayer, cupIndex: index }` est transmise au serveur.
- **Validation serveur** : Le serveur PHP charge `game_state.json`, vérifie que la requête est légitime (bon joueur, case valide, non vide), exécute la distribution et la capture, met à jour le fichier JSON et incrémente le numéro de `version`.
- **Synchronisation** : Grâce au polling automatique du second joueur, son navigateur reçoit l'état mis à jour, compare le numéro de version, et actualise visuellement son plateau de jeu.

### 3. Algorithme Principal (Pseudo-code)
La synchronisation et la validation de sécurité côté serveur en PHP.

```text
// Côté serveur (server.php)
SI MethodeRequete == 'GET' ALORS :
    RenvoyerEtatActuel() // Renvoie le JSON stocké dans game_state.json
    
SI MethodeRequete == 'POST' ALORS :
    donnees = LireEntreeJSON()
    SI donnees.action == 'reset' ALORS :
        ReinitialiserFichierJSON()
        RenvoyerEtatActuel()
        
    SI donnees.player == etat.currentPlayer ALORS :
        chargerEtatDepuisJSON()
        validerCoup(donnees.cupIndex)
        executerSemaillesEtCaptures()
        incrementerVersion()
        sauvegarderEtatDansJSON()
        RenvoyerEtatActuel()
    SINON :
        RenvoyerErreur(400, "Ce n'est pas votre tour")
```

### 4. Organisation du code
- **`server.php`** : Fichier unique côté serveur qui s'occupe de la persistance (`game_state.json`), de la validation stricte des coups (sécurité) et de la logique métier globale du Songo.
- **`game_state.json`** : Fichier plat de stockage de l'état du plateau, des scores, de la version et du statut de la partie.
- **`index.html`** et **`style.css`** : Adaptés de la version locale avec intégration de la modale de sélection de rôles au démarrage du site.
- **`app.js`** : Gère l'actualisation à intervalles réguliers (`setInterval`) et l'interaction réseau avec le serveur PHP via `fetch` pour transmettre les actions et recevoir le nouvel état du plateau.
