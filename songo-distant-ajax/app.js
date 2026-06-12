class SongoClient {
    constructor() {
        this.numCups = 14;
        this.localPlayer = 0; // 0 = spectateur, 1 = J1, 2 = J2
        this.lastVersion = -1;
        this.pollingInterval = null;
        this.board = Array(this.numCups).fill(0);
        this.isSubmitting = false;


        this.rowTop = document.getElementById('row-top');
        this.rowBottom = document.getElementById('row-bottom');
        this.p1Indicator = document.getElementById('p1-indicator');
        this.p2Indicator = document.getElementById('p2-indicator');
        this.p1Score = document.getElementById('p1-score');
        this.p2Score = document.getElementById('p2-score');
        this.winnerMessage = document.getElementById('winner-message');
        this.winnerText = document.getElementById('winner-text');
        this.restartBtn = document.getElementById('restart-btn');
        this.localPlayerInfo = document.getElementById('local-player-info');
        this.modal = document.getElementById('role-selection');

        this.initBoard();
        this.setupEvents();
    }

    initBoard() {
        this.rowTop.innerHTML = '';
        this.rowBottom.innerHTML = '';

        for (let i = 0; i <= 6; i++) {
            this.createCup(this.rowTop, i);
        }

        for (let i = 7; i <= 13; i++) {
            this.createCup(this.rowBottom, i);
        }
    }

    createCup(parent, index) {
        const cup = document.createElement('div');
        cup.classList.add('cup');
        cup.dataset.index = index;
        cup.addEventListener('click', () => this.handleCupClick(index));
        parent.appendChild(cup);
    }

    setupEvents() {
        document.querySelectorAll('.role-btn').forEach(btn => {
            btn.addEventListener('click', (e) => {
                this.localPlayer = parseInt(e.target.dataset.player);
                this.modal.classList.add('hidden');
                
                if (this.localPlayer === 1) this.localPlayerInfo.innerText = "Rôle : Joueur 1 (Rouge - Bas)";
                else if (this.localPlayer === 2) this.localPlayerInfo.innerText = "Rôle : Joueur 2 (Jaune - Haut)";
                else this.localPlayerInfo.innerText = "Rôle : Spectateur";

                this.startPolling();
            });
        });

        this.restartBtn.addEventListener('click', () => this.resetServerGame());
    }

    startPolling() {
        this.fetchGameState();
        this.pollingInterval = setInterval(() => this.fetchGameState(), 1000);
    }

    async fetchGameState() {
        try {
            const response = await fetch('server.php');
            const state = await response.json();
            
            if (state.version !== this.lastVersion) {
                this.lastVersion = state.version;
                this.board = state.board;
                this.updateUI(state);
            }
        } catch (err) {
            console.error("Erreur de synchronisation :", err);
        }
    }

    updateUI(state) {
        // Mettre à jour l'indicateur visuel du tour et les scores
        if (state.currentPlayer === 1) {
            this.p1Indicator.classList.add('active');
            this.p2Indicator.classList.remove('active');
        } else {
            this.p2Indicator.classList.add('active');
            this.p1Indicator.classList.remove('active');
        }

        this.p1Score.innerText = state.scores[1];
        this.p2Score.innerText = state.scores[2];

        // Mettre à jour les coupelles et y placer les graines
        for (let i = 0; i < this.numCups; i++) {
            const cupElement = document.querySelector(`.cup[data-index="${i}"]`);
            cupElement.setAttribute('data-count', state.board[i]);
            
            // Marquer les coupelles cliquables pour le joueur actif
            const isMyTurn = state.currentPlayer === this.localPlayer;
            const isMyCup = (this.localPlayer === 1 && i >= 7 && i <= 13) || 
                             (this.localPlayer === 2 && i >= 0 && i <= 6);
            
            const isPlayable = state.gameActive && isMyTurn && isMyCup && state.board[i] > 0;
            
            if (isPlayable) {
                cupElement.classList.add('playable');
            } else {
                cupElement.classList.remove('playable');
            }

            this.renderBeads(cupElement, state.board[i], i);
        }

        // Fin de partie
        if (!state.gameActive) {
            this.winnerMessage.classList.remove('hidden');
            if (state.winner === 'draw') {
                this.winnerText.innerText = "Match Nul !";
                this.winnerText.style.color = '#f1f5f9';
            } else {
                this.winnerText.innerText = `Le Joueur ${state.winner} a gagné la partie !`;
                this.winnerText.style.color = state.winner === 1 ? 'var(--p1-color)' : 'var(--p2-color)';
            }
        } else {
            this.winnerMessage.classList.add('hidden');
        }
    }

    renderBeads(cupElement, count, cupIndex) {
        const currentBeads = cupElement.querySelectorAll('.bead');
        if (currentBeads.length === count) return;

        cupElement.innerHTML = '';
        const isJ1Side = cupIndex >= 7 && cupIndex <= 13;
        const beadClass = isJ1Side ? 'bead-ruby' : 'bead-amber';

        for (let k = 0; k < count; k++) {
            const bead = document.createElement('span');
            bead.classList.add('bead', beadClass);
            
            const angle = Math.random() * Math.PI * 2;
            const radius = Math.random() * 20;
            const x = Math.cos(angle) * radius + 35.5;
            const y = Math.sin(angle) * radius + 35.5;

            bead.style.left = `${x}px`;
            bead.style.top = `${y}px`;
            cupElement.appendChild(bead);
        }
    }

    async handleCupClick(index) {
        if (this.isSubmitting) return;
        if (this.localPlayer === 0) {
            alert("Vous êtes spectateur ! Vous ne pouvez pas jouer.");
            return;
        }

        this.isSubmitting = true;
        document.body.classList.add('loading');
        try {
            const response = await fetch('server.php', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ player: this.localPlayer, cupIndex: index })
            });

            if (!response.ok) {
                const data = await response.json();
                alert(data.error);
            } else {
                await this.fetchGameState();
            }
        } catch (err) {
            console.error("Erreur d'envoi du coup :", err);
        } finally {
            this.isSubmitting = false;
            document.body.classList.remove('loading');
        }
    }

    async resetServerGame() {
        if (this.isSubmitting) return;
        this.isSubmitting = true;
        document.body.classList.add('loading');
        try {
            await fetch('server.php', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ action: 'reset' })
            });
            await this.fetchGameState();
        } catch (err) {
            console.error("Erreur de réinitialisation :", err);
        } finally {
            this.isSubmitting = false;
            document.body.classList.remove('loading');
        }
    }
}

document.addEventListener('DOMContentLoaded', () => {
    new SongoClient();
});
