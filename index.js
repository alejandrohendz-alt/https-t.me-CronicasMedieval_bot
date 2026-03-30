const express = require('express');
const TelegramBot = require('node-telegram-bot-api');
const cors = require('cors');
const path = require('path');

// --- CONFIGURACIÓN ---
const TOKEN = '8571388653:AAHDq1Tiv8Dw4qDq8togsZRme7jBm3eGhpM'; // <--- CAMBIA ESTO
const PORT = process.env.PORT || 3000;

const app = express();
const bot = new TelegramBot(TOKEN, { polling: true });

app.use(cors());
app.use(express.json());
app.use(express.static('public'));

bot.onText(/\/start/, (msg) => {
    const chatId = msg.chat.id;
    const opts = {
        reply_markup: {
            inline_keyboard: [[
                { text: "🎮 Jugar", web_app: { url: process.env.WEB_APP_URL || "https://google.com" } }
            ]]
        }
    };
    bot.sendMessage(chatId, "¡Bienvenido! Pulsa el botón para jugar.", opts);
});

let waitingPlayer = null;
let games = {};

app.post('/api/find-match', (req, res) => {
    const { userId, username } = req.body;
    if (waitingPlayer && waitingPlayer.userId !== userId) {
        const roomId = `room_${Date.now()}`;
        games[roomId] = {
            player1: waitingPlayer,
            player2: { userId, username },
            moves: {}
        };
        waitingPlayer = null;
        res.json({ status: 'found', roomId, player: 'player2' });
    } else {
        waitingPlayer = { userId, username };
        res.json({ status: 'waiting', message: 'Esperando oponente...' });
    }
});

app.post('/api/move', (req, res) => {
    const { roomId, userId, move } = req.body;
    const game = games[roomId];
    if (!game) return res.status(404).json({ error: 'Partida no encontrada' });

    if (game.player1.userId === userId) game.moves.p1 = move;
    if (game.player2.userId === userId) game.moves.p2 = move;

    if (game.moves.p1 && game.moves.p2) {
        const result = resolveGame(game.moves.p1, game.moves.p2);
        res.json({ status: 'finished', result, p1Move: game.moves.p1, p2Move: game.moves.p2 });
        setTimeout(() => delete games[roomId], 10000);
    } else {
        res.json({ status: 'waiting_opponent' });
    }
});

function resolveGame(m1, m2) {
    if (m1 === m2) return 'Empate';
    if ((m1 === 'piedra' && m2 === 'tijera') ||
        (m1 === 'papel' && m2 === 'piedra') ||
        (m1 === 'tijera' && m2 === 'papel')) {
        return 'Ganaste';
    }
    return 'Perdiste';
}

app.listen(PORT, () => {
    console.log(`Servidor corriendo en puerto ${PORT}`);
});
