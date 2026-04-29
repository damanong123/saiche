class RacingGame {
    constructor() {
        this.canvas = document.getElementById('gameCanvas');
        this.ctx = this.canvas.getContext('2d');
        this.width = this.canvas.width;
        this.height = this.canvas.height;
        
        this.gameState = 'menu';
        this.inventory = { nitro: 0, clearObstacle: 0 };
        
        this.initGame();
        this.setupEventListeners();
        this.loadInventory();
        this.gameLoop();
    }
    
    initGame() {
        this.track = this.createTrack();
        
        this.car = {
            x: 400,
            y: this.height - 100,
            width: 30,
            height: 20,
            angle: 0,
            speed: 0,
            maxSpeed: 5,
            nitroMaxSpeed: 8,
            acceleration: 0.15,
            deceleration: 0.1,
            turnSpeed: 0.05,
            nitroActive: false,
            nitroTimer: 0
        };
        
        this.obstacles = this.generateObstacles();
        
        this.keys = {
            w: false,
            s: false,
            a: false,
            d: false,
            q: false,
            space: false
        };
        
        this.roadOffset = 0;
        this.cameraY = -400;
        this.finishedTrack = null;
        this.startProtection = true;
        this.startProtectionDistance = 100;
    }
    
    createTrack() {
        const segments = [];
        
        segments.push({
            type: 'straight',
            startY: 0,
            endY: 200,
            leftBound: 300,
            rightBound: 500,
            width: 200
        });
        
        segments.push({
            type: 'curve',
            startY: 200,
            endY: 400,
            leftBound: 300,
            rightBound: 500,
            width: 200,
            curveDirection: 'left',
            curveIntensity: 50
        });
        
        segments.push({
            type: 'straight',
            startY: 400,
            endY: 600,
            leftBound: 200,
            rightBound: 400,
            width: 200
        });
        
        segments.push({
            type: 'junction',
            startY: 600,
            endY: 700,
            leftBound: 200,
            rightBound: 600,
            width: 400,
            splits: true
        });
        
        segments.push({
            type: 'split',
            startY: 700,
            endY: 900,
            tracks: [
                {
                    id: 'trackA',
                    leftBound: 100,
                    rightBound: 280,
                    width: 180,
                    reward: 'nitro',
                    finishColor: '#2ecc71'
                },
                {
                    id: 'trackB',
                    leftBound: 520,
                    rightBound: 700,
                    width: 180,
                    reward: 'clearObstacle',
                    finishColor: '#3498db'
                }
            ]
        });
        
        segments.push({
            type: 'finish',
            startY: 900,
            endY: 1000,
            tracks: [
                {
                    id: 'trackA',
                    leftBound: 100,
                    rightBound: 280,
                    width: 180,
                    reward: 'nitro',
                    finishColor: '#2ecc71'
                },
                {
                    id: 'trackB',
                    leftBound: 520,
                    rightBound: 700,
                    width: 180,
                    reward: 'clearObstacle',
                    finishColor: '#3498db'
                }
            ]
        });
        
        return segments;
    }
    
    generateObstacles() {
        const obstacles = [];
        
        obstacles.push({ x: 380, y: 150, width: 40, height: 40, type: 'rock' });
        obstacles.push({ x: 420, y: 300, width: 40, height: 40, type: 'rock' });
        obstacles.push({ x: 280, y: 450, width: 40, height: 40, type: 'rock' });
        obstacles.push({ x: 320, y: 500, width: 40, height: 40, type: 'rock' });
        
        obstacles.push({ x: 160, y: 750, width: 40, height: 40, type: 'rock' });
        obstacles.push({ x: 190, y: 820, width: 40, height: 40, type: 'rock' });
        
        obstacles.push({ x: 580, y: 750, width: 40, height: 40, type: 'rock' });
        obstacles.push({ x: 610, y: 820, width: 40, height: 40, type: 'rock' });
        
        return obstacles;
    }
    
    getTrackBoundsAtY(y) {
        for (const segment of this.track) {
            if (y >= segment.startY && y < segment.endY) {
                if (segment.type === 'split' || segment.type === 'finish') {
                    for (const track of segment.tracks) {
                        if (this.car.x >= track.leftBound && this.car.x <= track.rightBound) {
                            return {
                                leftBound: track.leftBound,
                                rightBound: track.rightBound,
                                width: track.width,
                                trackId: track.id,
                                reward: track.reward,
                                finishColor: track.finishColor,
                                isFinish: segment.type === 'finish'
                            };
                        }
                    }
                    return { offTrack: true };
                } else if (segment.type === 'curve') {
                    const progress = (y - segment.startY) / (segment.endY - segment.startY);
                    const curveOffset = Math.sin(progress * Math.PI) * segment.curveIntensity;
                    const leftBound = segment.curveDirection === 'left' 
                        ? segment.leftBound - curveOffset 
                        : segment.leftBound + curveOffset;
                    return {
                        leftBound: leftBound,
                        rightBound: leftBound + segment.width,
                        width: segment.width
                    };
                } else {
                    return {
                        leftBound: segment.leftBound,
                        rightBound: segment.rightBound,
                        width: segment.width
                    };
                }
            }
        }
        return { offTrack: true };
    }
    
    setupEventListeners() {
        document.addEventListener('keydown', (e) => {
            if (this.gameState !== 'playing') return;
            
            const key = e.key.toLowerCase();
            if (['w', 's', 'a', 'd', 'q'].includes(key)) {
                this.keys[key] = true;
            }
            if (e.key === ' ') {
                e.preventDefault();
                this.keys.space = true;
            }
            if (key === '1') {
                this.useNitro();
            }
            if (key === '2') {
                this.useClearObstacle();
            }
        });
        
        document.addEventListener('keyup', (e) => {
            const key = e.key.toLowerCase();
            if (['w', 's', 'a', 'd', 'q'].includes(key)) {
                this.keys[key] = false;
            }
            if (e.key === ' ') {
                this.keys.space = false;
            }
        });
        
        document.getElementById('startBtn').addEventListener('click', () => {
            this.startGame();
        });
        
        document.getElementById('restartBtn').addEventListener('click', () => {
            this.restartGame();
        });
        
        document.getElementById('nextBtn').addEventListener('click', () => {
            this.restartGame();
        });
    }
    
    async loadInventory() {
        try {
            const response = await fetch('/api/inventory');
            this.inventory = await response.json();
            this.updateInventoryUI();
        } catch (e) {
            console.log('本地运行，使用默认库存');
        }
    }
    
    async addItem(itemType) {
        try {
            const response = await fetch('/api/inventory/add', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ itemType })
            });
            this.inventory = await response.json();
            this.updateInventoryUI();
        } catch (e) {
            this.inventory[itemType]++;
            this.updateInventoryUI();
        }
    }
    
    async useItem(itemType) {
        try {
            const response = await fetch('/api/inventory/use', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ itemType })
            });
            const result = await response.json();
            if (result.success) {
                this.inventory = result.inventory;
                this.updateInventoryUI();
                return true;
            }
            return false;
        } catch (e) {
            if (this.inventory[itemType] > 0) {
                this.inventory[itemType]--;
                this.updateInventoryUI();
                return true;
            }
            return false;
        }
    }
    
    updateInventoryUI() {
        document.getElementById('nitro-count').textContent = this.inventory.nitro;
        document.getElementById('clear-count').textContent = this.inventory.clearObstacle;
    }
    
    useNitro() {
        if (this.inventory.nitro > 0 && !this.car.nitroActive) {
            this.useItem('nitro');
            this.car.nitroActive = true;
            this.car.nitroTimer = 180;
        }
    }
    
    useClearObstacle() {
        if (this.inventory.clearObstacle > 0) {
            this.useItem('clearObstacle');
            const carY = this.car.y + this.cameraY;
            const nearbyObstacles = this.obstacles.filter(obs => 
                Math.abs(obs.y - carY) < 200
            );
            nearbyObstacles.forEach(obs => {
                const index = this.obstacles.indexOf(obs);
                if (index > -1) {
                    this.obstacles.splice(index, 1);
                }
            });
        }
    }
    
    startGame() {
        this.gameState = 'playing';
        document.getElementById('startScreen').classList.add('hidden');
        this.initGame();
    }
    
    restartGame() {
        this.gameState = 'playing';
        document.getElementById('gameOverScreen').classList.add('hidden');
        document.getElementById('winScreen').classList.add('hidden');
        this.initGame();
    }
    
    gameOver() {
        this.gameState = 'gameOver';
        document.getElementById('gameOverTitle').textContent = '游戏失败';
        document.getElementById('gameOverMessage').textContent = '你撞到了障碍物或驶出了赛道！';
        document.getElementById('gameOverScreen').classList.remove('hidden');
    }
    
    win(reward) {
        this.gameState = 'win';
        this.addItem(reward);
        
        const rewardText = reward === 'nitro' ? '氮气加速' : '清除障碍';
        const rewardColor = reward === 'nitro' ? '#2ecc71' : '#3498db';
        
        document.getElementById('winMessage').textContent = '恭喜你完成了赛道！';
        document.getElementById('rewardDisplay').innerHTML = 
            `<span style="color: ${rewardColor};">获得奖励: ${rewardText} x1</span>`;
        document.getElementById('winScreen').classList.remove('hidden');
    }
    
    update() {
        if (this.gameState !== 'playing') return;
        
        const currentMaxSpeed = this.car.nitroActive ? this.car.nitroMaxSpeed : this.car.maxSpeed;
        
        if (this.keys.a) {
            this.car.angle -= this.car.turnSpeed;
        }
        if (this.keys.d) {
            this.car.angle += this.car.turnSpeed;
        }
        
        if (this.keys.w) {
            if (this.car.speed < currentMaxSpeed) {
                this.car.speed += this.car.acceleration;
            }
        }
        if (this.keys.s) {
            if (this.car.speed > -currentMaxSpeed * 0.3) {
                this.car.speed -= this.car.acceleration;
            }
        }
        
        if (this.keys.q) {
            if (this.car.speed < currentMaxSpeed) {
                this.car.speed += this.car.acceleration * 2;
            }
        }
        
        if (this.keys.space) {
            if (this.car.speed > 0) {
                this.car.speed -= this.car.acceleration * 2;
                if (this.car.speed < 0) this.car.speed = 0;
            } else if (this.car.speed < 0) {
                this.car.speed += this.car.acceleration * 2;
                if (this.car.speed > 0) this.car.speed = 0;
            }
        }
        
        if (!this.keys.w && !this.keys.s && !this.keys.q && !this.keys.space) {
            if (this.car.speed > 0) {
                this.car.speed -= this.car.deceleration;
                if (this.car.speed < 0) this.car.speed = 0;
            } else if (this.car.speed < 0) {
                this.car.speed += this.car.deceleration;
                if (this.car.speed > 0) this.car.speed = 0;
            }
        }
        
        if (this.car.speed > currentMaxSpeed) {
            this.car.speed = currentMaxSpeed;
        }
        
        if (this.car.nitroActive) {
            this.car.nitroTimer--;
            if (this.car.nitroTimer <= 0) {
                this.car.nitroActive = false;
            }
        }
        
        const moveX = Math.sin(this.car.angle) * this.car.speed;
        const moveY = Math.cos(this.car.angle) * this.car.speed;
        
        this.car.x += moveX;
        this.car.y -= moveY;
        
        if (this.car.y < this.height / 3) {
            this.cameraY += Math.abs(this.car.speed) * 0.5;
        }
        
        const worldY = this.car.y + this.cameraY;
        
        if (this.startProtection) {
            if (worldY > this.startProtectionDistance) {
                this.startProtection = false;
            }
        }
        
        const bounds = this.getTrackBoundsAtY(worldY);
        
        if (bounds.isFinish) {
            this.win(bounds.reward);
            return;
        }
        
        if (!this.startProtection) {
            if (bounds.offTrack) {
                this.gameOver();
                return;
            }
            
            if (this.car.x < bounds.leftBound + 15 || this.car.x > bounds.rightBound - 15) {
                this.gameOver();
                return;
            }
            
            const carCenterX = this.car.x;
            const carCenterY = this.car.y;
            const carWorldY = carCenterY + this.cameraY;
            
            for (const obs of this.obstacles) {
                const obsScreenY = obs.y - this.cameraY;
                
                if (obsScreenY < -50 || obsScreenY > this.height + 50) continue;
                
                const dx = Math.abs(carCenterX - obs.x);
                const dy = Math.abs(carWorldY - obs.y);
                
                if (dx < (this.car.width + obs.width) / 2 - 5 && 
                    dy < (this.car.height + obs.height) / 2 - 5) {
                    this.gameOver();
                    return;
                }
            }
        }
        
        document.getElementById('speed').textContent = Math.round(Math.abs(this.car.speed) * 20);
    }
    
    draw() {
        this.ctx.fillStyle = '#1a1a2e';
        this.ctx.fillRect(0, 0, this.width, this.height);
        
        this.drawTrack();
        this.drawObstacles();
        this.drawCar();
        
        if (this.car.nitroActive) {
            this.ctx.fillStyle = 'rgba(255, 165, 0, 0.3)';
            this.ctx.fillRect(0, 0, this.width, this.height);
            
            this.ctx.fillStyle = '#ff6b6b';
            this.ctx.font = 'bold 24px Arial';
            this.ctx.textAlign = 'center';
            this.ctx.fillText('氮气加速中!', this.width / 2, 80);
        }
    }
    
    drawTrack() {
        for (const segment of this.track) {
            const startScreenY = segment.startY - this.cameraY;
            const endScreenY = segment.endY - this.cameraY;
            
            if (startScreenY > this.height + 100 || endScreenY < -100) continue;
            
            if (segment.type === 'split' || segment.type === 'finish') {
                for (const track of segment.tracks) {
                    const trackStartY = Math.max(startScreenY, 0);
                    const trackEndY = Math.min(endScreenY, this.height);
                    
                    this.ctx.fillStyle = '#3d3d3d';
                    this.ctx.fillRect(
                        track.leftBound,
                        trackStartY,
                        track.rightBound - track.leftBound,
                        trackEndY - trackStartY
                    );
                    
                    this.ctx.strokeStyle = '#ffffff';
                    this.ctx.lineWidth = 3;
                    this.ctx.beginPath();
                    this.ctx.moveTo(track.leftBound, trackStartY);
                    this.ctx.lineTo(track.leftBound, trackEndY);
                    this.ctx.stroke();
                    this.ctx.beginPath();
                    this.ctx.moveTo(track.rightBound, trackStartY);
                    this.ctx.lineTo(track.rightBound, trackEndY);
                    this.ctx.stroke();
                    
                    if (segment.type === 'finish') {
                        this.ctx.fillStyle = track.finishColor;
                        this.ctx.globalAlpha = 0.7;
                        this.ctx.fillRect(
                            track.leftBound,
                            trackEndY - 60,
                            track.rightBound - track.leftBound,
                            60
                        );
                        this.ctx.globalAlpha = 1;
                        
                        this.ctx.fillStyle = '#ffffff';
                        this.ctx.font = 'bold 16px Arial';
                        this.ctx.textAlign = 'center';
                        const rewardText = track.reward === 'nitro' ? '氮气' : '清除';
                        this.ctx.fillText(rewardText, (track.leftBound + track.rightBound) / 2, trackEndY - 30);
                    }
                }
            } else if (segment.type === 'curve') {
                const segmentHeight = endScreenY - startScreenY;
                const steps = Math.ceil(segmentHeight / 2);
                
                for (let i = 0; i < steps; i++) {
                    const progress = i / steps;
                    const curveOffset = Math.sin(progress * Math.PI) * segment.curveIntensity;
                    const leftBound = segment.curveDirection === 'left' 
                        ? segment.leftBound - curveOffset 
                        : segment.leftBound + curveOffset;
                    
                    const y = startScreenY + i * 2;
                    
                    this.ctx.fillStyle = '#3d3d3d';
                    this.ctx.fillRect(leftBound, y, segment.width, 3);
                }
                
                for (let i = 0; i < steps; i++) {
                    const progress = i / steps;
                    const curveOffset = Math.sin(progress * Math.PI) * segment.curveIntensity;
                    const leftBound = segment.curveDirection === 'left' 
                        ? segment.leftBound - curveOffset 
                        : segment.leftBound + curveOffset;
                    
                    const y = startScreenY + i * 2;
                    
                    if (i % 10 === 0) {
                        this.ctx.fillStyle = '#ffffff';
                        this.ctx.fillRect(leftBound, y, 3, 10);
                        this.ctx.fillRect(leftBound + segment.width - 3, y, 3, 10);
                    }
                }
            } else {
                const drawStartY = Math.max(startScreenY, 0);
                const drawEndY = Math.min(endScreenY, this.height);
                
                this.ctx.fillStyle = '#3d3d3d';
                this.ctx.fillRect(
                    segment.leftBound,
                    drawStartY,
                    segment.rightBound - segment.leftBound,
                    drawEndY - drawStartY
                );
                
                this.ctx.strokeStyle = '#ffffff';
                this.ctx.lineWidth = 3;
                this.ctx.setLineDash([20, 20]);
                
                this.ctx.beginPath();
                this.ctx.moveTo(segment.leftBound, drawStartY);
                this.ctx.lineTo(segment.leftBound, drawEndY);
                this.ctx.stroke();
                
                this.ctx.beginPath();
                this.ctx.moveTo(segment.rightBound, drawStartY);
                this.ctx.lineTo(segment.rightBound, drawEndY);
                this.ctx.stroke();
                
                this.ctx.setLineDash([]);
                
                this.ctx.strokeStyle = '#ffe66d';
                this.ctx.lineWidth = 2;
                this.ctx.setLineDash([10, 10]);
                
                const centerX = (segment.leftBound + segment.rightBound) / 2;
                this.ctx.beginPath();
                this.ctx.moveTo(centerX, drawStartY);
                this.ctx.lineTo(centerX, drawEndY);
                this.ctx.stroke();
                
                this.ctx.setLineDash([]);
            }
        }
    }
    
    drawObstacles() {
        for (const obs of this.obstacles) {
            const screenY = obs.y - this.cameraY;
            
            if (screenY < -50 || screenY > this.height + 50) continue;
            
            this.ctx.fillStyle = '#7f8c8d';
            this.ctx.fillRect(
                obs.x - obs.width / 2,
                screenY - obs.height / 2,
                obs.width,
                obs.height
            );
            
            this.ctx.strokeStyle = '#95a5a6';
            this.ctx.lineWidth = 2;
            this.ctx.strokeRect(
                obs.x - obs.width / 2,
                screenY - obs.height / 2,
                obs.width,
                obs.height
            );
            
            this.ctx.fillStyle = '#e74c3c';
            this.ctx.font = 'bold 20px Arial';
            this.ctx.textAlign = 'center';
            this.ctx.fillText('⚠', obs.x, screenY + 7);
        }
    }
    
    drawCar() {
        this.ctx.save();
        this.ctx.translate(this.car.x, this.car.y);
        this.ctx.rotate(this.car.angle);
        
        this.ctx.fillStyle = this.car.nitroActive ? '#ff6b6b' : '#3498db';
        this.ctx.fillRect(
            -this.car.width / 2,
            -this.car.height / 2,
            this.car.width,
            this.car.height
        );
        
        this.ctx.strokeStyle = '#2980b9';
        this.ctx.lineWidth = 2;
        this.ctx.strokeRect(
            -this.car.width / 2,
            -this.car.height / 2,
            this.car.width,
            this.car.height
        );
        
        this.ctx.fillStyle = '#85c1e9';
        this.ctx.fillRect(
            -this.car.width / 4,
            -this.car.height / 3,
            this.car.width / 2,
            this.car.height / 3
        );
        
        if (this.car.nitroActive && this.car.speed > 0) {
            this.ctx.fillStyle = '#f39c12';
            this.ctx.fillRect(
                -this.car.width / 2 - 15,
                -this.car.height / 4,
                15,
                this.car.height / 2
            );
            
            this.ctx.fillStyle = '#e74c3c';
            this.ctx.fillRect(
                -this.car.width / 2 - 10,
                -this.car.height / 6,
                10,
                this.car.height / 3
            );
        }
        
        this.ctx.fillStyle = '#ffffff';
        this.ctx.font = 'bold 12px Arial';
        this.ctx.textAlign = 'center';
        this.ctx.fillText('▲', 0, 5);
        
        this.ctx.restore();
    }
    
    gameLoop() {
        this.update();
        this.draw();
        requestAnimationFrame(() => this.gameLoop());
    }
}

window.addEventListener('load', () => {
    new RacingGame();
});
