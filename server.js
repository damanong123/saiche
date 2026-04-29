const express = require('express');
const cors = require('cors');
const path = require('path');

const app = express();
const PORT = 3000;

app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

let playerInventory = {
  nitro: 0,
  clearObstacle: 0
};

app.get('/api/inventory', (req, res) => {
  res.json(playerInventory);
});

app.post('/api/inventory/add', (req, res) => {
  const { itemType } = req.body;
  if (itemType === 'nitro') {
    playerInventory.nitro++;
  } else if (itemType === 'clearObstacle') {
    playerInventory.clearObstacle++;
  }
  res.json(playerInventory);
});

app.post('/api/inventory/use', (req, res) => {
  const { itemType } = req.body;
  let success = false;
  if (itemType === 'nitro' && playerInventory.nitro > 0) {
    playerInventory.nitro--;
    success = true;
  } else if (itemType === 'clearObstacle' && playerInventory.clearObstacle > 0) {
    playerInventory.clearObstacle--;
    success = true;
  }
  res.json({ success, inventory: playerInventory });
});

app.get('/api/inventory/reset', (req, res) => {
  playerInventory = {
    nitro: 0,
    clearObstacle: 0
  };
  res.json(playerInventory);
});

app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

app.listen(PORT, () => {
  console.log(`赛车游戏服务器运行在 http://localhost:${PORT}`);
});
