const SUITS = ['C', 'D', 'S', 'H'];
const RANKS = ['2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A'];

class GameRoom {
    constructor(id, name, hostId) {
        this.id = id;
        this.name = name;
        this.hostId = hostId;
        this.players = [null, null, null, null]; // Fixed 4 seats
        this.status = 'waiting'; // waiting, playing, finished
        
        // Game State
        this.deck = [];
        this.currentTrick = [];
        this.trickStarter = -1;
        this.currentTurn = -1;
        this.gamePhase = 'waiting';
        this.passDirection = 0;
        this.heartsBroken = false;
        this.roundNumber = 0;
    }

    addPlayer(player, seatIndex) {
        if (seatIndex < 0 || seatIndex >= 4) return false;
        if (this.players[seatIndex] !== null) return false;
        this.players[seatIndex] = player;
        return true;
    }

    removePlayer(socketId) {
        const index = this.players.findIndex(p => p && p.socketId === socketId);
        if (index !== -1) {
            this.players[index] = null;
            return true;
        }
        return false;
    }

    // ... Copy helper methods like createDeck, etc. or make them static/utils
}

module.exports = GameRoom;
