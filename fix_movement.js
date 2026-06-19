const fs = require('fs');

function fixMovement() {
    let content = fs.readFileSync('f:/2048 gaming/game.js', 'utf8');

    // Remove logMoveCheck method
    content = content.replace(/    logMoveCheck\(source, target, decision, from, to\) \{[\s\S]*?\}\n\n/g, '');

    // Remove logMoveCheck invocation
    const invocation = `        this.logMoveCheck(
          next ? next.tile : current.tile,
          next ? current.tile : null,
          decision,
          next ? { r: next.fromR, c: next.fromC } : { r: current.fromR, c: current.fromC },
          next ? { r: current.fromR, c: current.fromC } : null
        );\n\n`;

    content = content.replace(invocation, '');

    fs.writeFileSync('f:/2048 gaming/game.js', content);
    console.log('Fixed movement bug!');
}

fixMovement();
