const fs = require('fs');
const file = 'game.js';
let content = fs.readFileSync(file, 'utf8');

// Replace unsafe prevState read in highestTile assignment
content = content.replace(/this\.highestTile = this\.prevState\.highestTile \|\| 0;/g, 'this.highestTile = this.prevState ? this.prevState.highestTile : 0;');

fs.writeFileSync(file, content);
