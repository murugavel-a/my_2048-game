const fs = require('fs');
const file = 'game.js';
let content = fs.readFileSync(file, 'utf8');

// Replace all prevState assignments to include highestTile and milestones
content = content.replace(/lastShuffleThreshold:\s*(?:this\.|savedThreshold)[^,}]*/g, match => {
    return `${match}, highestTile: this.highestTile, milestones: new Set(this.milestones)`;
});

// Update undo to restore them
content = content.replace(/this\.highestTile\s*=\s*0;/g, 'this.highestTile = this.prevState.highestTile || 0;');
content = content.replace(/this\.milestones\.clear\(\);/g, 'this.milestones = this.prevState.milestones ? new Set(this.prevState.milestones) : new Set();');

// Also update animateMove where it creates prevState
content = content.replace(/lastShuffleThreshold:\s*savedThreshold/g, 'lastShuffleThreshold: savedThreshold, highestTile: savedHighestTile, milestones: new Set(savedMilestones)');
content = content.replace(/const savedThreshold = this\.lastShuffleThreshold;/g, 'const savedThreshold = this.lastShuffleThreshold;\n      const savedHighestTile = this.highestTile;\n      const savedMilestones = new Set(this.milestones);');

fs.writeFileSync(file, content);
