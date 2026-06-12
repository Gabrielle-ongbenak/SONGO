class Songo {
    constructor() {
        this.numCups = 14;
        this.initialSeeds = 5;
        this.board = Array(this.numCups).fill(this.initialSeeds);
        this.scores = { 1: 0, 2: 0 };
        this.currentPlayer = 1; // 1 = Bas (J1), 2 = Haut (J2)
        this.gameActive = true;

        // Ordre circulaire anti-horaire :
        // Rangée du bas (J1) de gauche à droite (indices 7 à 13)
        // Rangée du haut (J2) de droite à gauche (indices 6 à 0)
        this.path = [7, 8, 9, 10, 11, 12, 13, 6, 5, 4, 3, 2, 1, 0];

        this.rowTop = document.getElementById('row-top');
        this.rowBottom = document.getElementById('row-bottom');
        this.p1Indicator = document.getElementById('p1-indicator');
        this.p2Indicator = document.getElementById('p2-indicator');
        this.p1Score = document.getElementById('p1-score');
        this.p2Score = document.getElementById('p2-score');
        this.winnerMessage = document.getElementById('winner-message');
        this.winnerText = document.getElementById('winner-text');
        this.restartBtn = document.getElementById('restart-btn');

        this.init();
    }

    init() {
        this.rowTop.innerHTML = '';
        this.rowBottom.innerHTML = '';

        // Générer la rangée du haut (J2, indices 0 à 6)
        for (let i = 0; i <= 6; i++) {
            this.createCup(this.rowTop, i);
        }

        // Générer la rangée du bas (J1, indices 7 à 13)
        for (let i = 7; i <= 13; i++) {
            this.createCup(this.rowBottom, i);
        }

        this.restartBtn.addEventListener('click', () => this.resetGame());
        this.updateUI();
    }

    createCup(parent, index) {
        const cup = document.createElement('div');
        cup.classList.add('cup');
        cup.dataset.index = index;
        cup.addEventListener('click', () => this.handleCupClick(index));
        parent.appendChild(cup);
    }

    handleCupClick(index) {
        if (!this.gameActive) return;

        // Validation du tour et de la case choisie
        const isJ1Cup = index >= 7 && index <= 13;
        const isJ2Cup = index >= 0 && index <= 6;

        if (this.currentPlayer === 1 && !isJ1Cup) return;
        if (this.currentPlayer === 2 && !isJ2Cup) return;

        const numSeeds = this.board[index];
        if (numSeeds === 0) return;

        // Logique de semis (distribution)
        this.board[index] = 0;
        let remaining = numSeeds;
        let currentIdxInPath = this.path.indexOf(index);

        while (remaining > 0) {
            currentIdxInPath = (currentIdxInPath + 1) % this.numCups;
            const targetCup = this.path[currentIdxInPath];
            
            // Règle classique : sauter la case de départ si on fait un tour complet
            if (targetCup === index) continue;

            this.board[targetCup]++;
            remaining--;
        }

        const lastCup = this.path[currentIdxInPath];
        this.handleCapture(lastCup);

        // Vérifier si la partie est terminée
        if (this.checkGameOver()) {
            this.endGame();
            return;
        }

        // Changer de joueur
        this.currentPlayer = this.currentPlayer === 1 ? 2 : 1;
        
        // Si l'adversaire n'a plus de graines, on vérifie s'il y a famine
        if (this.mustFeedOpponent()) {
            // S'il n'y a aucun coup valide pour nourrir l'adversaire, fin du jeu
            if (!this.hasValidFeedingMoves()) {
                this.endGame();
                return;
            }
        }

        this.updateUI();
    }

    // Gestion de la capture (2, 3 ou 4 graines sur le côté adverse)
    handleCapture(lastCup) {
        const isOpponentCup = this.currentPlayer === 1 
            ? (lastCup >= 0 && lastCup <= 6) 
            : (lastCup >= 7 && lastCup <= 13);

        if (!isOpponentCup) return;

        let currentIdxInPath = this.path.indexOf(lastCup);
        let capturedSeeds = 0;
        let cupsToCapture = [];

        // Remonter le chemin à l'envers pour capturer en cascade
        while (true) {
            const cup = this.path[currentIdxInPath];
            const isStillOpponent = this.currentPlayer === 1 
                ? (cup >= 0 && cup <= 6) 
                : (cup >= 7 && cup <= 13);

            if (!isStillOpponent) break;

            const seeds = this.board[cup];
            if (seeds === 2 || seeds === 3 || seeds === 4) {
                cupsToCapture.push(cup);
                capturedSeeds += seeds;
                
                // Décrémenter l'index du chemin (sens inverse de la distribution)
                currentIdxInPath = (currentIdxInPath - 1 + this.numCups) % this.numCups;
            } else {
                break;
            }
        }

        if (capturedSeeds > 0) {
            // Règle de famine : Interdit de capturer toutes les graines de l'adversaire
            const opponentCups = this.currentPlayer === 1 
                ? this.board.slice(0, 7) 
                : this.board.slice(7, 14);
                
            const totalOpponentSeeds = opponentCups.reduce((sum, s) => sum + s, 0);

            if (capturedSeeds < totalOpponentSeeds) {
                // Effectuer la capture
                cupsToCapture.forEach(cup => {
                    this.board[cup] = 0;
                });
                this.scores[this.currentPlayer] += capturedSeeds;
            }
        }
    }

    mustFeedOpponent() {
        const opponent = this.currentPlayer; // Le joueur actif vient de changer
        const start = opponent === 1 ? 7 : 0;
        const end = opponent === 1 ? 13 : 6;
        for (let i = start; i <= end; i++) {
            if (this.board[i] > 0) return false;
        }
        return true;
    }

    hasValidFeedingMoves() {
        // Le joueur actuel doit nourrir l'adversaire
        const player = this.currentPlayer;
        const start = player === 1 ? 7 : 0;
        const end = player === 1 ? 13 : 6;

        for (let i = start; i <= end; i++) {
            if (this.board[i] > 0) {
                // Simuler le coup pour voir s'il atteint le côté adverse
                if (this.canFeedWithMove(i)) {
                    return true;
                }
            }
        }
        return false;
    }

    canFeedWithMove(cupIndex) {
        const seeds = this.board[cupIndex];
        let currentIdxInPath = this.path.indexOf(cupIndex);
        let remaining = seeds;

        while (remaining > 0) {
            currentIdxInPath = (currentIdxInPath + 1) % this.numCups;
            const targetCup = this.path[currentIdxInPath];
            if (targetCup === cupIndex) continue;

            const isOpponentCup = this.currentPlayer === 1
                ? (targetCup >= 0 && targetCup <= 6)
                : (targetCup >= 7 && targetCup <= 13);

            if (isOpponentCup) return true; // Ce coup nourrit l'adversaire
            remaining--;
        }
        return false;
    }

    checkGameOver() {
        // Plus de la moitié des graines capturées par un joueur (70 graines au total, donc > 35)
        if (this.scores[1] > 35 || this.scores[2] > 35) return true;

        // S'il reste moins de 10 graines sur le plateau et que ça tourne en boucle sans fin possible
        const remainingOnBoard = this.board.reduce((sum, s) => sum + s, 0);
        if (remainingOnBoard < 6) return true;

        return false;
    }

    endGame() {
        this.gameActive = false;
        
        // Ramasser les graines restantes sur son propre côté
        const p1Remaining = this.board.slice(7, 14).reduce((sum, s) => sum + s, 0);
        const p2Remaining = this.board.slice(0, 7).reduce((sum, s) => sum + s, 0);
        this.scores[1] += p1Remaining;
        this.scores[2] += p2Remaining;

        // Vider le plateau
        this.board = Array(this.numCups).fill(0);
        this.updateUI();

        this.winnerMessage.classList.remove('hidden');
        if (this.scores[1] === this.scores[2]) {
            this.winnerText.innerText = "Match Nul !";
            this.winnerText.style.color = '#f1f5f9';
        } else {
            const winner = this.scores[1] > this.scores[2] ? 1 : 2;
            this.winnerText.innerText = `Le Joueur ${winner} a gagné la partie !`;
            this.winnerText.style.color = winner === 1 ? 'var(--p1-color)' : 'var(--p2-color)';
        }
    }

    updateUI() {
        // Mettre à jour l'indicateur visuel du tour et les scores
        if (this.currentPlayer === 1) {
            this.p1Indicator.classList.add('active');
            this.p2Indicator.classList.remove('active');
        } else {
            this.p2Indicator.classList.add('active');
            this.p1Indicator.classList.remove('active');
        }

        this.p1Score.innerText = this.scores[1];
        this.p2Score.innerText = this.scores[2];

        // Mettre à jour les coupelles et y placer les graines
        for (let i = 0; i < this.numCups; i++) {
            const cupElement = document.querySelector(`.cup[data-index="${i}"]`);
            cupElement.setAttribute('data-count', this.board[i]);
            
            // Marquer les coupelles cliquables pour le joueur actif
            const isPlayable = this.gameActive && this.board[i] > 0 && 
                ((this.currentPlayer === 1 && i >= 7 && i <= 13) || 
                 (this.currentPlayer === 2 && i >= 0 && i <= 6));
            
            if (isPlayable) {
                cupElement.classList.add('playable');
            } else {
                cupElement.classList.remove('playable');
            }

            // Générer les perles de verre irisées
            this.renderBeads(cupElement, this.board[i], i);
        }
    }

    renderBeads(cupElement, count, cupIndex) {
        // On récupère les perles actuelles pour éviter de tout recréer si le nombre n'a pas changé
        const currentBeads = cupElement.querySelectorAll('.bead');
        if (currentBeads.length === count) return;

        cupElement.innerHTML = '';
        const isJ1Side = cupIndex >= 7 && cupIndex <= 13;
        const beadClass = isJ1Side ? 'bead-ruby' : 'bead-amber';

        for (let k = 0; k < count; k++) {
            const bead = document.createElement('span');
            bead.classList.add('bead', beadClass);
            
            // Placement semi-aléatoire pour simuler un tas réaliste au centre de la coupelle
            const angle = Math.random() * Math.PI * 2;
            const radius = Math.random() * 20; // Dispersion max de 20px
            // La coupelle fait 85px de large, la perle fait 14px. Centre = (85 - 14)/2 = 35.5px
            const x = Math.cos(angle) * radius + 35.5;
            const y = Math.sin(angle) * radius + 35.5;

            bead.style.left = `${x}px`;
            bead.style.top = `${y}px`;
            cupElement.appendChild(bead);
        }
    }

    resetGame() {
        this.board = Array(this.numCups).fill(this.initialSeeds);
        this.scores = { 1: 0, 2: 0 };
        this.currentPlayer = 1;
        this.gameActive = true;
        this.winnerMessage.classList.add('hidden');
        this.init();
    }
}

document.addEventListener('DOMContentLoaded', () => {
    new Songo();
});
