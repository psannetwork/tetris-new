/**
 * Tetris Anywhere - Organized Codebase
 */

// --- 1. CONFIGURATION & CONSTANTS ---
const CONFIG = {
    COLS: 10,
    ROWS: 20,
    BLOCK_SIZE: 20,
    MINO_SCALE: 15, // Scale for Hold/Next
    DAS_DELAY: 150,
    ARR_INTERVAL: 30,
    SOFT_DROP_INTERVAL: 30,
    LOCK_DELAY_MAX: 500,
    LOCK_RESET_LIMIT: 8,
    CLEAR_DURATION: 500,
    COLORS: [
        null,
        '#A000F0', // T
        '#00F0F0', // I
        '#00F000', // S
        '#F00000', // Z
        '#F0A000', // L
        '#F0F000', // O
        '#0000F0', // J
    ],
    SRS_KICKS: {
        'JLSTZ': {
            '0-1': [[-1, 0], [-1, -1], [0, 2], [-1, 2]],
            '0-3': [[1, 0], [1, -1], [0, 2], [1, 2]],
            '1-0': [[1, 0], [1, 1], [0, -2], [1, -2]],
            '1-2': [[1, 0], [1, 1], [0, -2], [1, -2]],
            '2-1': [[-1, 0], [-1, -1], [0, 2], [-1, 2]],
            '2-3': [[1, 0], [1, -1], [0, 2], [1, 2]],
            '3-0': [[-1, 0], [-1, 1], [0, -2], [-1, -2]],
            '3-2': [[-1, 0], [-1, 1], [0, -2], [-1, -2]]
        },
        'I': {
            '0-1': [[-2, 0], [1, 0], [-2, 1], [1, -2]],
            '0-3': [[-1, 0], [2, 0], [-1, -2], [2, 1]],
            '1-0': [[2, 0], [-1, 0], [2, -1], [-1, 2]],
            '1-2': [[-1, 0], [2, 0], [-1, -2], [2, 1]],
            '2-1': [[1, 0], [-2, 0], [1, 2], [-2, -1]],
            '2-3': [[2, 0], [-1, 0], [2, -1], [-1, 2]],
            '3-2': [[1, 0], [-2, 0], [-2, 1], [1, -2]],
            '3-0': [[-2, 0], [1, 0], [1, 2], [-2, -1]]
        }
    }
};

class Tetris {
    constructor() {
        this.initCanvases();
        this.resetGame();
        this.initInputs();
        this.resize();
        window.addEventListener('resize', () => this.resize());
        this.lastTime = 0;
        this.dropCounter = 0;
        this.update();
    }

    // --- INITIALIZATION ---
    initCanvases() {
        this.canvas = document.getElementById('tetris');
        this.ctx = this.canvas.getContext('2d');
        this.ctx.scale(CONFIG.BLOCK_SIZE, CONFIG.BLOCK_SIZE);

        this.holdCanvas = document.getElementById('hold');
        this.holdCtx = this.holdCanvas.getContext('2d');
        this.holdCtx.scale(CONFIG.MINO_SCALE, CONFIG.MINO_SCALE);

        this.nextCanvas = document.getElementById('next');
        this.nextCtx = this.nextCanvas.getContext('2d');
        this.nextCtx.scale(CONFIG.MINO_SCALE, CONFIG.MINO_SCALE);

        this.msgDisplayMain = document.getElementById('message-display-main');
        this.msgDisplayCombo = document.getElementById('message-display-combo');
        this.gameOverOverlay = document.getElementById('game-over-overlay');
    }

    resetGame() {
        this.arena = this.createMatrix(CONFIG.COLS, CONFIG.ROWS);
        this.gameOverOverlay.style.display = 'none';
        this.isGameOver = false;
        this.player = {
            pos: {x: 0, y: 0},
            matrix: null,
            type: null,
            nextQueue: [],
            hold: null,
            score: 0,
            level: 1,
            lines: 0,
            canHold: true,
            combo: -1,
            lastMoveWasRotate: false,
            rotation: 0,
            b2b: false,
        };
        this.clearingLines = [];
        this.clearTimer = 0;
        this.messageTimer = 0;
        this.lockTimer = 0;
        this.lockResetCount = 0;
        this.bag = [];
        this.playerReset();
        this.updateScore();
    }

    // --- CORE LOGIC ---
    createMatrix(w, h) {
        const matrix = [];
        while (h--) matrix.push(new Array(w).fill(0));
        return matrix;
    }

    createPiece(type) {
        if (type === 'I') return [[0,0,0,0],[2,2,2,2],[0,0,0,0],[0,0,0,0]];
        if (type === 'L') return [[0,0,5],[5,5,5],[0,0,0]];
        if (type === 'J') return [[7,0,0],[7,7,7],[0,0,0]];
        if (type === 'O') return [[6,6],[6,6]];
        if (type === 'Z') return [[4,4,0],[0,4,4],[0,0,0]];
        if (type === 'S') return [[0,3,3],[3,3,0],[0,0,0]];
        if (type === 'T') return [[0,1,0],[1,1,1],[0,0,0]];
    }

    getNextPiece() {
        if (this.bag.length === 0) {
            this.bag = 'ILJOTSZ'.split('').sort(() => Math.random() - 0.5);
        }
        return this.bag.pop();
    }

    playerReset() {
        while (this.player.nextQueue.length < 6) {
            this.player.nextQueue.push(this.getNextPiece());
        }
        this.player.type = this.player.nextQueue.shift();
        this.player.matrix = this.createPiece(this.player.type);
        this.player.pos.y = 0;
        this.player.pos.x = (this.arena[0].length / 2 | 0) - (this.player.matrix[0].length / 2 | 0);
        this.player.canHold = true;
        this.player.lastMoveWasRotate = false;
        this.player.rotation = 0;
        this.lockTimer = 0;
        this.lockResetCount = 0;

        if (this.collide(this.arena, this.player)) {
            document.getElementById('final-score').innerText = this.player.score;
            this.gameOverOverlay.style.display = 'flex';
            this.clearingLines = [];
            this.isGameOver = true;
        }
    }

    collide(arena, player) {
        const [m, o] = [player.matrix, player.pos];
        for (let y = 0; y < m.length; ++y) {
            for (let x = 0; x < m[y].length; ++x) {
                if (m[y][x] !== 0 && (arena[y + o.y] === undefined || arena[y + o.y][x + o.x] !== 0)) return true;
            }
        }
        return false;
    }

    merge(arena, player) {
        player.matrix.forEach((row, y) => {
            row.forEach((value, x) => {
                if (value !== 0) arena[y + player.pos.y][x + player.pos.x] = value;
            });
        });
    }

    rotateMatrix(matrix, dir) {
        for (let y = 0; y < matrix.length; ++y) {
            for (let x = 0; x < y; ++x) [matrix[x][y], matrix[y][x]] = [matrix[y][x], matrix[x][y]];
        }
        if (dir > 0) matrix.forEach(row => row.reverse());
        else matrix.reverse();
    }

    playerRotate(dir) {
        if (this.clearingLines.length > 0 || this.player.type === 'O') return;
        const oldMatrix = this.player.matrix.map(row => [...row]);
        const oldPos = {...this.player.pos};
        const oldRotation = this.player.rotation;

        this.rotateMatrix(this.player.matrix, dir);
        this.player.rotation = (this.player.rotation + dir + 4) % 4;

        const kickKey = `${oldRotation}-${this.player.rotation}`;
        const pieceKicks = (this.player.type === 'I' ? CONFIG.SRS_KICKS.I[kickKey] : CONFIG.SRS_KICKS.JLSTZ[kickKey]) || [];
        const attempts = [[0, 0], ...pieceKicks];

        let kicked = false;
        for (let [kx, ky] of attempts) {
            this.player.pos.x += kx; this.player.pos.y += ky;
            if (!this.collide(this.arena, this.player)) { kicked = true; break; }
            this.player.pos.x -= kx; this.player.pos.y -= ky;
        }

        if (!kicked) {
            this.player.matrix = oldMatrix; this.player.pos = oldPos; this.player.rotation = oldRotation;
            return;
        }
        this.player.lastMoveWasRotate = true;
        this.resetLockDelay();
    }

    playerMove(dir) {
        if (this.clearingLines.length > 0) return;
        this.player.pos.x += dir;
        if (this.collide(this.arena, this.player)) {
            this.player.pos.x -= dir;
            return false;
        }
        this.player.lastMoveWasRotate = false;
        this.resetLockDelay();
        return true;
    }

    playerDrop() {
        if (this.clearingLines.length > 0) return;
        this.player.pos.y++;
        if (this.collide(this.arena, this.player)) {
            this.player.pos.y--;
        } else {
            this.player.lastMoveWasRotate = false;
            this.dropCounter = 0;
            this.lockTimer = 0;
        }
    }

    holdPiece() {
        if (!this.player.canHold || this.clearingLines.length > 0) return;
        if (this.player.hold === null) {
            this.player.hold = this.player.type;
            this.playerReset();
        } else {
            const tmp = this.player.type;
            this.player.type = this.player.hold;
            this.player.hold = tmp;
            this.player.matrix = this.createPiece(this.player.type);
            this.player.pos.y = 0;
            this.player.pos.x = (this.arena[0].length / 2 | 0) - (this.player.matrix[0].length / 2 | 0);
            this.player.rotation = 0;
        }
        this.player.canHold = false;
    }

    hardDrop() {
        if (this.clearingLines.length > 0) return;
        this.player.pos.y = this.getGhostPosition().y;
        this.player.lastMoveWasRotate = false;
        this.merge(this.arena, this.player);
        this.arenaSweep();
        if (this.clearingLines.length === 0) this.playerReset();
        this.updateScore();
    }

    resetLockDelay() {
        if (this.collide(this.arena, {matrix: this.player.matrix, pos: {x: this.player.pos.x, y: this.player.pos.y + 1}})) {
            if (this.lockResetCount < CONFIG.LOCK_RESET_LIMIT) {
                this.lockTimer = 0;
                this.lockResetCount++;
            }
        }
    }

    checkTSpin() {
        if (this.player.type !== 'T' || !this.player.lastMoveWasRotate) return false;
        let corners = 0;
        const {x, y} = this.player.pos;
        const checkPoints = [{dx:0,dy:0},{dx:2,dy:0},{dx:0,dy:2},{dx:2,dy:2}];
        checkPoints.forEach(p => {
            if (this.arena[y + p.dy] === undefined || this.arena[y + p.dy][x + p.dx] !== 0) corners++;
        });
        return corners >= 3;
    }

    arenaSweep() {
        this.clearingLines = [];
        outer: for (let y = this.arena.length - 1; y >= 0; --y) {
            for (let x = 0; x < this.arena[y].length; ++x) {
                if (this.arena[y][x] === 0) continue outer;
            }
            this.clearingLines.push(y);
        }

        if (this.clearingLines.length > 0) {
            this.clearingLines.forEach(y => this.arena[y].fill(0));
            this.clearTimer = CONFIG.CLEAR_DURATION;
            this.player.combo++;

            const isTSpin = this.checkTSpin();
            const lines = this.clearingLines.length;
            let msgMain = "";
            let msgCombo = "";
            let baseScore = 0;
            let isDifficult = false;

            if (isTSpin) {
                isDifficult = true;
                msgMain = "T-SPIN " + (lines === 1 ? "SINGLE" : lines === 2 ? "DOUBLE" : "TRIPLE");
                baseScore = lines === 1 ? 800 : lines === 2 ? 1200 : 1600;
            } else {
                if (lines === 1) { msgMain = "SINGLE"; baseScore = 100; }
                else if (lines === 2) { msgMain = "DOUBLE"; baseScore = 300; }
                else if (lines === 3) { msgMain = "TRIPLE"; baseScore = 500; }
                else if (lines === 4) { msgMain = "TETRIS!"; baseScore = 800; isDifficult = true; }
            }

            if (isDifficult && this.player.b2b) { baseScore *= 1.5; msgMain = "B2B " + msgMain; }
            this.player.b2b = isDifficult;
            if (this.player.combo > 0) { baseScore += 50 * this.player.combo * this.player.level; msgCombo = `${this.player.combo} REN!`; }

            this.player.score += baseScore * this.player.level;
            const avgY = this.clearingLines.reduce((a, b) => a + b, 0) / this.clearingLines.length;
            this.showMsg(msgMain, msgCombo, avgY * CONFIG.BLOCK_SIZE);
        } else {
            this.player.combo = -1;
            if (this.player.lastMoveWasRotate && this.checkTSpin()) {
                this.showMsg("T-SPIN", "", this.player.pos.y * CONFIG.BLOCK_SIZE);
                this.player.score += 100 * this.player.level;
            }
        }
    }

    finishClear() {
        const sortedLines = [...this.clearingLines].sort((a, b) => a - b);
        sortedLines.forEach(y => {
            this.arena.splice(y, 1);
            this.arena.unshift(new Array(CONFIG.COLS).fill(0));
            this.player.lines++;
        });

        if (!this.arena.some(row => row.some(v => v !== 0))) {
            this.showMsg("PERFECT CLEAR!", "", 200, 1500);
            this.player.score += 1000 * this.player.level;
        }

        if (this.player.lines >= this.player.level * 10) this.player.level++;
        this.clearingLines = [];
        this.playerReset();
        this.updateScore();
    }

    showMsg(mainText, comboText, top, duration = 1000) {
        this.msgDisplayMain.innerText = mainText;
        this.msgDisplayCombo.innerText = comboText;
        this.msgDisplayMain.style.top = `${top}px`;
        this.msgDisplayCombo.style.top = `${top + 25}px`;
        this.messageTimer = duration;
    }

    updateScore() {
        document.getElementById('score').innerText = this.player.score;
        document.getElementById('level').innerText = this.player.level;
    }

    // --- RENDERING ---
    getGhostPosition() {
        const pos = {...this.player.pos};
        while (!this.collide(this.arena, {matrix: this.player.matrix, pos: pos})) pos.y++;
        pos.y--;
        return pos;
    }

    draw() {
        this.ctx.fillStyle = '#000';
        this.ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
        this.drawMatrix(this.arena, {x: 0, y: 0}, this.ctx);
        
        if (this.clearingLines.length === 0) {
            this.drawMatrix(this.player.matrix, this.getGhostPosition(), this.ctx, true);
            this.drawMatrix(this.player.matrix, this.player.pos, this.ctx);
        } else {
            const opacity = this.clearTimer / CONFIG.CLEAR_DURATION;
            this.ctx.fillStyle = `rgba(255, 255, 255, ${opacity})`;
            this.clearingLines.forEach(y => this.ctx.fillRect(0, y, CONFIG.COLS, 1));
        }

        this.msgDisplayMain.style.opacity = this.messageTimer > 0 ? '1' : '0';
        this.msgDisplayCombo.style.opacity = this.messageTimer > 0 ? '1' : '0';

        this.drawHold();
        this.drawNext();
    }

    drawMatrix(matrix, offset, ctx, isGhost = false) {
        matrix.forEach((row, y) => {
            row.forEach((value, x) => {
                if (value !== 0) {
                    if (isGhost) {
                        ctx.fillStyle = 'rgba(255, 255, 255, 0.15)';
                        ctx.fillRect(x + offset.x, y + offset.y, 1, 1);
                        ctx.strokeStyle = 'rgba(255, 255, 255, 0.3)';
                        ctx.lineWidth = 0.05;
                        ctx.strokeRect(x + offset.x, y + offset.y, 1, 1);
                    } else {
                        ctx.fillStyle = CONFIG.COLORS[value];
                        ctx.fillRect(x + offset.x, y + offset.y, 1, 1);
                        ctx.lineWidth = 0.05;
                        ctx.strokeStyle = 'white';
                        ctx.strokeRect(x + offset.x, y + offset.y, 1, 1);
                    }
                }
            });
        });
    }

    drawHold() {
        this.holdCtx.fillStyle = '#000';
        this.holdCtx.fillRect(0, 0, this.holdCanvas.width, this.holdCanvas.height);
        if (this.player.hold) {
            const m = this.createPiece(this.player.hold);
            const offsetX = (4 - m[0].length) / 2;
            const offsetY = (4 - m.length) / 2;
            this.drawMatrix(m, {x: offsetX, y: offsetY}, this.holdCtx);
        }
    }

    drawNext() {
        this.nextCtx.fillStyle = '#000';
        this.nextCtx.fillRect(0, 0, this.nextCanvas.width, this.nextCanvas.height);
        this.player.nextQueue.forEach((type, index) => {
            const m = this.createPiece(type);
            const offsetX = (4 - m[0].length) / 2;
            const offsetY = index * 3.2 + (3.2 - m.length) / 2;
            this.drawMatrix(m, {x: offsetX, y: offsetY}, this.nextCtx);
        });
    }

    // --- INPUTS ---
    initInputs() {
        this.keyState = {};
        this.dasTimer = 0;
        this.arrTimer = 0;
        this.softDropTimer = 0;
        this.lastMoveDir = 0;

        document.addEventListener('keydown', e => {
            if (this.keyState[e.code]) return;
            this.keyState[e.code] = true;
            if (this.clearingLines.length > 0 || this.isGameOver) return;

            switch(e.code) {
                case 'ArrowLeft': this.playerMove(-1); this.dasTimer = 0; break;
                case 'ArrowRight': this.playerMove(1); this.dasTimer = 0; break;
                case 'ArrowDown': this.playerDrop(); this.softDropTimer = 0; this.player.lastMoveWasRotate = false; break;
                case 'KeyZ': this.playerRotate(-1); break;
                case 'KeyX': this.playerRotate(1); break;
                case 'KeyC': this.holdPiece(); break;
                case 'Space': this.hardDrop(); break;
            }
        });

        document.addEventListener('keyup', e => this.keyState[e.code] = false);

        // Mobile Linking
        const mobileMap = {
            'btn-left': 'ArrowLeft', 'btn-right': 'ArrowRight', 'btn-down': 'ArrowDown',
            'btn-rotate-l': 'KeyZ', 'btn-rotate-r': 'KeyX', 'btn-hold': 'KeyC', 'btn-hard-drop': 'Space'
        };
        Object.entries(mobileMap).forEach(([id, code]) => {
            const btn = document.getElementById(id);
            btn.addEventListener('touchstart', (e) => {
                if (e.cancelable) e.preventDefault();
                if (!this.keyState[code]) {
                    this.keyState[code] = true;
                    if (this.clearingLines.length === 0 && !this.isGameOver) {
                        switch(code) {
                            case 'ArrowLeft': this.playerMove(-1); this.dasTimer = 0; break;
                            case 'ArrowRight': this.playerMove(1); this.dasTimer = 0; break;
                            case 'ArrowDown': this.playerDrop(); this.softDropTimer = 0; this.player.lastMoveWasRotate = false; break;
                            case 'KeyZ': this.playerRotate(-1); break;
                            case 'KeyX': this.playerRotate(1); break;
                            case 'KeyC': this.holdPiece(); break;
                            case 'Space': this.hardDrop(); break;
                        }
                    }
                }
            });
            btn.addEventListener('touchend', (e) => { e.preventDefault(); this.keyState[code] = false; });
        });
    }

    handleInput(dt) {
        if (this.keyState['ArrowLeft']) this.lastMoveDir = -1;
        else if (this.keyState['ArrowRight']) this.lastMoveDir = 1;
        else this.lastMoveDir = 0;

        if (this.clearingLines.length > 0) return;

        if (this.lastMoveDir !== 0) {
            this.dasTimer += dt;
            if (this.dasTimer >= CONFIG.DAS_DELAY) {
                this.arrTimer += dt;
                if (this.arrTimer >= CONFIG.ARR_INTERVAL) { this.playerMove(this.lastMoveDir); this.arrTimer = 0; }
            }
        } else { this.dasTimer = this.arrTimer = 0; }

        if (this.keyState['ArrowDown']) {
            this.softDropTimer += dt;
            if (this.softDropTimer >= CONFIG.SOFT_DROP_INTERVAL) { this.playerDrop(); this.softDropTimer = 0; }
        } else this.softDropTimer = 0;
    }

    // --- GAME LOOP ---
    update(time = 0) {
        const dt = time - this.lastTime;
        this.lastTime = time;

        if (!this.isGameOver) {
            this.handleInput(dt);
            if (this.messageTimer > 0) this.messageTimer -= dt;

            if (this.clearTimer > 0) {
                this.clearTimer -= dt;
                if (this.clearTimer <= 0) this.finishClear();
            } else {
                const dropInterval = Math.max(50, 1000 - (this.player.level - 1) * 100);
                if (this.collide(this.arena, {matrix: this.player.matrix, pos: {x: this.player.pos.x, y: this.player.pos.y + 1}})) {
                    this.lockTimer += dt;
                    if (this.lockTimer >= CONFIG.LOCK_DELAY_MAX) {
                        this.merge(this.arena, this.player);
                        this.arenaSweep();
                        if (this.clearingLines.length === 0) this.playerReset();
                        this.updateScore();
                    }
                } else {
                    this.dropCounter += dt;
                    if (this.dropCounter > dropInterval) this.playerDrop();
                }
            }
        }

        this.draw();
        requestAnimationFrame((t) => this.update(t));
    }

    resize() {
        const container = document.getElementById('ui-container');
        const isMobile = window.innerWidth <= 600 || 'ontouchstart' in window;
        
        if (isMobile) {
            const safeBottom = parseInt(getComputedStyle(document.documentElement).getPropertyValue('padding-bottom') || 0);
            const reservedHeight = 160 + safeBottom; 
            const availableWidth = window.innerWidth * 0.95;
            const availableHeight = window.innerHeight - reservedHeight;
            const scale = Math.min(availableWidth / 340, availableHeight / 450);
            
            container.style.transform = `scale(${scale})`;
            container.style.transformOrigin = 'center top';
            container.style.marginTop = `${(availableHeight - (450 * scale)) / 2 + 10}px`;
        } else {
            container.style.transform = 'none';
            container.style.marginTop = '0';
        }
    }
}

// Start the game
new Tetris();
