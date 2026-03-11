// Scene setup
const scene = new THREE.Scene();
let skyColor = new THREE.Color(0x87CEEB); // Sky blue (will change with day/night cycle)
scene.background = skyColor;

const camera = new THREE.PerspectiveCamera(
    75,
    window.innerWidth / window.innerHeight,
    0.1,
    1000
);

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
document.getElementById('gameContainer').appendChild(renderer.domElement);

// Camera position (first person view)
const baseHeight = 1.6; // Eye level height
camera.position.set(0, baseHeight, 0);

// Viewbob effect
let bobTime = 0;
const bobSpeed = 0.1; // Slower bobbing
const bobAmount = 0.03; // Less intense bobbing
const sprintBobAmount = 0.06; // More intense bobbing when sprinting

// House dimensions
const houseWidth = 20;
const houseDepth = 20;
const houseWallHeight = 4;
const roomSize = 8;

// FOV settings
const normalFOV = 75;
const sprintFOV = 85; // Wider FOV when sprinting
let isSprinting = false;

// Stamina system
let stamina = 100; // Max stamina
const maxStamina = 100;
const staminaDrainRate = 20; // Stamina drained per second when sprinting
const staminaRegenRate = 15; // Stamina regenerated per second when not sprinting
let staminaCooldown = 0; // Cooldown timer in seconds (prevents sprinting when empty)
const staminaCooldownDuration = 3; // 3 seconds cooldown after stamina is depleted

// Game over state
let isGameOver = false;
let gameOverStartTime = 0; // Timestamp when game over started
const gameOverRespawnDelay = 5; // Seconds before auto-respawn after game over

// Survival state
let isSurvived = false;
let survivedStartTime = 0; // Timestamp when player survived
const survivedReturnToMenuDelay = 5; // Seconds before returning to main menu after survival

// Menu state
let isGameStarted = false;
let isPaused = false;

// Music timer system
let musicTimer = null;
let musicStartTime = 0;
let musicPausedTime = 0; // Total accumulated paused time
let pauseStartTime = 0; // When pause started
let musicHasPlayed = false; // Track if music has already played once
const musicDuration = 97; // 1 minute 37 seconds in seconds
const musicMinPlaybackRate = 1.0; // Starting playback rate
const musicMaxPlaybackRate = 2.0; // Maximum playback rate (2x speed)
const musicSpeedUpDuration = musicDuration; // Speed up over the entire audio duration

// Chase audio system
let chaseAudio = null;
let chaseHasPlayed = false; // Track if chase audio has already played once

// Camera stays at base height

// Outside grass ground
const grassSize = 100;
const grassGeometry = new THREE.PlaneGeometry(grassSize, grassSize);
const grassMaterial = new THREE.MeshStandardMaterial({ 
    color: 0x4a7c3f, // Green grass
    roughness: 0.9,
    metalness: 0.1
});
const grass = new THREE.Mesh(grassGeometry, grassMaterial);
grass.rotation.x = -Math.PI / 2;
grass.position.y = -0.01; // Slightly below floor
grass.receiveShadow = true;
scene.add(grass);

// Floor (inside house)
const floorGeometry = new THREE.PlaneGeometry(houseWidth, houseDepth);
const floorMaterial = new THREE.MeshStandardMaterial({ 
    color: 0x8B7355, // Brown wooden floor
    roughness: 0.8,
    metalness: 0.2
});
const floor = new THREE.Mesh(floorGeometry, floorMaterial);
floor.rotation.x = -Math.PI / 2;
floor.position.y = 0;
floor.receiveShadow = true;
scene.add(floor);

// Wall material
const wallMaterial = new THREE.MeshStandardMaterial({ 
    color: 0xF5F5DC, // Beige walls
    roughness: 0.9,
    metalness: 0.1
});

// Create outer walls for single open room
const wallThickness = 0.2;
const doorwayWidth = 2.5; // Width of doorway opening

// Window dimensions (defined early for use in wall creation)
// Window dimensions (defined early for use in wall creation)
const windowWidth = 2;
const windowHeight = 1.5;

// North wall (with doorway) - split into two segments
const northWallLeft = new THREE.Mesh(
    new THREE.BoxGeometry((houseWidth - doorwayWidth)/2, houseWallHeight, wallThickness),
    wallMaterial
);
northWallLeft.position.set(-(houseWidth + doorwayWidth)/4, houseWallHeight/2, houseDepth/2);
northWallLeft.castShadow = true;
northWallLeft.receiveShadow = true;
scene.add(northWallLeft);

const northWallRight = new THREE.Mesh(
    new THREE.BoxGeometry((houseWidth - doorwayWidth)/2, houseWallHeight, wallThickness),
    wallMaterial
);
northWallRight.position.set((houseWidth + doorwayWidth)/4, houseWallHeight/2, houseDepth/2);
northWallRight.castShadow = true;
northWallRight.receiveShadow = true;
scene.add(northWallRight);

// Door frame (top of doorway)
const doorFrameTop = new THREE.Mesh(
    new THREE.BoxGeometry(doorwayWidth, 0.3, wallThickness),
    wallMaterial
);
doorFrameTop.position.set(0, houseWallHeight - 0.15, houseDepth/2);
doorFrameTop.castShadow = true;
doorFrameTop.receiveShadow = true;
scene.add(doorFrameTop);

// South wall
const southWall = new THREE.Mesh(
    new THREE.BoxGeometry(houseWidth, houseWallHeight, wallThickness),
    wallMaterial
);
southWall.position.set(0, houseWallHeight/2, -houseDepth/2);
southWall.castShadow = true;
southWall.receiveShadow = true;
scene.add(southWall);

// East wall (with window opening)
// Window is at Z=3, height 1.5, Y=2, width 2, so it spans Y=1.25 to Y=2.75, Z=2 to Z=4
const windowBottomY = 2 - windowHeight/2; // 1.25
const windowTopY = 2 + windowHeight/2; // 2.75
const windowZ = 3;
const windowLeftZ = windowZ - windowWidth/2; // 2
const windowRightZ = windowZ + windowWidth/2; // 4

// Top section above window (full width)
const eastWallTop = new THREE.Mesh(
    new THREE.BoxGeometry(wallThickness, houseWallHeight - windowTopY, houseDepth),
    wallMaterial
);
eastWallTop.position.set(houseWidth/2, (houseWallHeight + windowTopY)/2, 0);
eastWallTop.castShadow = true;
eastWallTop.receiveShadow = true;
scene.add(eastWallTop);

// Bottom section below window (full width)
const eastWallBottom = new THREE.Mesh(
    new THREE.BoxGeometry(wallThickness, windowBottomY, houseDepth),
    wallMaterial
);
eastWallBottom.position.set(houseWidth/2, windowBottomY/2, 0);
eastWallBottom.castShadow = true;
eastWallBottom.receiveShadow = true;
scene.add(eastWallBottom);

// Middle section - split into left and right parts around window
// Left part (covers area left of window at window height level)
const eastWallMiddleLeft = new THREE.Mesh(
    new THREE.BoxGeometry(wallThickness, windowHeight, windowLeftZ - (-houseDepth/2)),
    wallMaterial
);
eastWallMiddleLeft.position.set(houseWidth/2, 2, (windowLeftZ + (-houseDepth/2))/2);
eastWallMiddleLeft.castShadow = true;
eastWallMiddleLeft.receiveShadow = true;
scene.add(eastWallMiddleLeft);

// Right part (covers area right of window at window height level)
const eastWallMiddleRight = new THREE.Mesh(
    new THREE.BoxGeometry(wallThickness, windowHeight, houseDepth/2 - windowRightZ),
    wallMaterial
);
eastWallMiddleRight.position.set(houseWidth/2, 2, (windowRightZ + houseDepth/2)/2);
eastWallMiddleRight.castShadow = true;
eastWallMiddleRight.receiveShadow = true;
scene.add(eastWallMiddleRight);

// West wall (with window opening)
// Window is at Z=-3, height 1.5, Y=2, width 2, so it spans Y=1.25 to Y=2.75, Z=-4 to Z=-2
const westWindowZ = -3;
const westWindowLeftZ = westWindowZ - windowWidth/2; // -4
const westWindowRightZ = westWindowZ + windowWidth/2; // -2

// Top section above window (full width)
const westWallTop = new THREE.Mesh(
    new THREE.BoxGeometry(wallThickness, houseWallHeight - windowTopY, houseDepth),
    wallMaterial
);
westWallTop.position.set(-houseWidth/2, (houseWallHeight + windowTopY)/2, 0);
westWallTop.castShadow = true;
westWallTop.receiveShadow = true;
scene.add(westWallTop);

// Bottom section below window (full width)
const westWallBottom = new THREE.Mesh(
    new THREE.BoxGeometry(wallThickness, windowBottomY, houseDepth),
    wallMaterial
);
westWallBottom.position.set(-houseWidth/2, windowBottomY/2, 0);
westWallBottom.castShadow = true;
westWallBottom.receiveShadow = true;
scene.add(westWallBottom);

// Middle section - split into left and right parts around window
// Left part (covers area left of window at window height level)
// From south edge (Z=-10) to left edge of window (Z=-4)
const westWallMiddleLeftDepth = westWindowLeftZ - (-houseDepth/2); // -4 - (-10) = 6
const westWallMiddleLeft = new THREE.Mesh(
    new THREE.BoxGeometry(wallThickness, windowHeight, westWallMiddleLeftDepth),
    wallMaterial
);
westWallMiddleLeft.position.set(-houseWidth/2, 2, (westWindowLeftZ + (-houseDepth/2))/2);
westWallMiddleLeft.castShadow = true;
westWallMiddleLeft.receiveShadow = true;
scene.add(westWallMiddleLeft);

// Right part (covers area right of window at window height level)
// From right edge of window (Z=-2) to north edge (Z=10)
const westWallMiddleRightDepth = houseDepth/2 - westWindowRightZ; // 10 - (-2) = 12
const westWallMiddleRight = new THREE.Mesh(
    new THREE.BoxGeometry(wallThickness, windowHeight, westWallMiddleRightDepth),
    wallMaterial
);
westWallMiddleRight.position.set(-houseWidth/2, 2, (westWindowRightZ + houseDepth/2)/2);
westWallMiddleRight.castShadow = true;
westWallMiddleRight.receiveShadow = true;
scene.add(westWallMiddleRight);

// Triangle roof - single solid piece
const roofHeight = 3;
const roofMaterial = new THREE.MeshStandardMaterial({ 
    color: 0x8B4513, // Brown roof
    roughness: 0.7,
    metalness: 0.2,
    flatShading: false // Smooth shading for uniform appearance
});

// Create roof as a single triangular prism - create directly in correct orientation
// Triangle in XZ plane with peak pointing up in Y, spanning houseWidth in X and houseDepth in Z
const roofGeometry = new THREE.BufferGeometry();
const vertices = new Float32Array([
    // Front face (facing -Z) - triangle
    -houseWidth/2, houseWallHeight, -houseDepth/2,           // 0: bottom left front
    0, houseWallHeight + roofHeight, -houseDepth/2,          // 1: peak front
    houseWidth/2, houseWallHeight, -houseDepth/2,             // 2: bottom right front
    
    // Back face (facing +Z) - triangle
    -houseWidth/2, houseWallHeight, houseDepth/2,             // 3: bottom left back
    0, houseWallHeight + roofHeight, houseDepth/2,            // 4: peak back
    houseWidth/2, houseWallHeight, houseDepth/2,              // 5: bottom right back
]);

const indices = [
    // Front triangular face
    0, 1, 2,
    // Back triangular face
    3, 5, 4,
    // Left side (two triangles)
    0, 3, 4,
    0, 4, 1,
    // Right side (two triangles)
    2, 1, 4,
    2, 4, 5,
    // Bottom face (two triangles)
    0, 2, 5,
    0, 5, 3
];

roofGeometry.setAttribute('position', new THREE.BufferAttribute(vertices, 3));
roofGeometry.setIndex(indices);
roofGeometry.computeVertexNormals();

// Create the mesh
const roof = new THREE.Mesh(roofGeometry, roofMaterial);
// Position is already set in vertices, so no need to translate

roof.castShadow = true;
roof.receiveShadow = true;
scene.add(roof);

// ========== HOUSE INTERIOR DETAILS ==========

// Interior materials
const furnitureMaterial = new THREE.MeshStandardMaterial({ 
    color: 0x6B4423, // Dark brown wood
    roughness: 0.8,
    metalness: 0.1
});

const fabricMaterial = new THREE.MeshStandardMaterial({ 
    color: 0x654321, // Brown fabric
    roughness: 0.9,
    metalness: 0.05
});

const couchMaterial = new THREE.MeshStandardMaterial({ 
    color: 0xB8846F, // Faded red/coral
    roughness: 0.9,
    metalness: 0.05
});

const metalMaterial = new THREE.MeshStandardMaterial({ 
    color: 0xC0C0C0, // Silver metal
    roughness: 0.3,
    metalness: 0.8
});

const rugMaterial = new THREE.MeshStandardMaterial({ 
    color: 0x8B4513, // Brown rug
    roughness: 0.7,
    metalness: 0.1
});

const rugBaseMaterial = new THREE.MeshStandardMaterial({ 
    color: 0x654321, // Dark brown base
    roughness: 0.7,
    metalness: 0.1
});

const rugPattern1Material = new THREE.MeshStandardMaterial({ 
    color: 0xD2691E, // Sandy brown
    roughness: 0.7,
    metalness: 0.1
});

const rugPattern2Material = new THREE.MeshStandardMaterial({ 
    color: 0xCD853F, // Peru/tan
    roughness: 0.7,
    metalness: 0.1
});

const rugPattern3Material = new THREE.MeshStandardMaterial({ 
    color: 0xDEB887, // Burlywood
    roughness: 0.7,
    metalness: 0.1
});

const rugAccentMaterial = new THREE.MeshStandardMaterial({ 
    color: 0x8B4513, // Dark brown accent
    roughness: 0.7,
    metalness: 0.1
});

const pictureFrameMaterial = new THREE.MeshStandardMaterial({ 
    color: 0x3D2817, // Dark brown frame
    roughness: 0.7,
    metalness: 0.2
});

const pictureMaterial = new THREE.MeshStandardMaterial({ 
    color: 0xD4D4D4, // Light gray picture
    roughness: 0.6,
    metalness: 0.1
});

// Function to create a picture texture
function createPictureTexture(width, height, colors, patternType = 'abstract') {
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    
    if (patternType === 'abstract') {
        // Create abstract art-like pattern
        // Base gradient background
        const gradient = ctx.createLinearGradient(0, 0, width, height);
        gradient.addColorStop(0, colors[0]);
        gradient.addColorStop(0.5, colors[1]);
        gradient.addColorStop(1, colors[2]);
        ctx.fillStyle = gradient;
        ctx.fillRect(0, 0, width, height);
        
        // Add some shapes
        ctx.fillStyle = colors[3];
        ctx.beginPath();
        ctx.arc(width * 0.3, height * 0.3, width * 0.15, 0, Math.PI * 2);
        ctx.fill();
        
        ctx.fillStyle = colors[4];
        ctx.fillRect(width * 0.6, height * 0.2, width * 0.2, height * 0.4);
        
        ctx.fillStyle = colors[5];
        ctx.beginPath();
        ctx.moveTo(width * 0.2, height * 0.7);
        ctx.lineTo(width * 0.5, height * 0.6);
        ctx.lineTo(width * 0.8, height * 0.8);
        ctx.closePath();
        ctx.fill();
        
        // Add some texture lines
        ctx.strokeStyle = colors[6];
        ctx.lineWidth = 2;
        for (let i = 0; i < 5; i++) {
            ctx.beginPath();
            ctx.moveTo(0, (height / 6) * (i + 1));
            ctx.lineTo(width, (height / 6) * (i + 1) + Math.sin(i) * 20);
            ctx.stroke();
        }
    } else if (patternType === 'landscape') {
        // Create landscape-like picture
        // Sky gradient
        const skyGradient = ctx.createLinearGradient(0, 0, 0, height * 0.6);
        skyGradient.addColorStop(0, '#87CEEB');
        skyGradient.addColorStop(1, '#E0F6FF');
        ctx.fillStyle = skyGradient;
        ctx.fillRect(0, 0, width, height * 0.6);
        
        // Ground/hills
        ctx.fillStyle = '#90EE90';
        ctx.beginPath();
        ctx.moveTo(0, height * 0.6);
        ctx.quadraticCurveTo(width * 0.3, height * 0.5, width * 0.5, height * 0.6);
        ctx.quadraticCurveTo(width * 0.7, height * 0.7, width, height * 0.6);
        ctx.lineTo(width, height);
        ctx.lineTo(0, height);
        ctx.closePath();
        ctx.fill();
        
        // Simple tree
        ctx.fillStyle = '#8B4513';
        ctx.fillRect(width * 0.4, height * 0.6, width * 0.05, height * 0.2);
        ctx.fillStyle = '#228B22';
        ctx.beginPath();
        ctx.arc(width * 0.425, height * 0.6, width * 0.12, 0, Math.PI * 2);
        ctx.fill();
        
        // Sun
        ctx.fillStyle = '#FFD700';
        ctx.beginPath();
        ctx.arc(width * 0.8, height * 0.2, width * 0.08, 0, Math.PI * 2);
        ctx.fill();
    }
    
    return new THREE.CanvasTexture(canvas);
}

// Create picture textures
const eastPictureTexture = createPictureTexture(256, 256, 
    ['#E8D5C4', '#D4B896', '#C19A6B', '#8B6F47', '#6B4423', '#5C4033', '#4A3428'], 
    'abstract'
);
eastPictureTexture.needsUpdate = true;

const southPictureTexture = createPictureTexture(256, 256, 
    ['#E8F4F8', '#C8E0E8', '#A8CCD8', '#4A90A0', '#2D5F6B', '#1A3F47', '#0F2A33'], 
    'landscape'
);
southPictureTexture.needsUpdate = true;

const doorMaterial = new THREE.MeshStandardMaterial({ 
    color: 0x5C4033, // Brown door
    roughness: 0.8,
    metalness: 0.1
});

// Door in doorway
const doorThickness = 0.05;
// Door height: doorway goes from floor (0) to bottom of door frame top (houseWallHeight - 0.15 - 0.15 = 3.7)
const doorHeight = houseWallHeight - 0.15 - 0.15; // 3.7 - fits perfectly under door frame
const doorWidth = doorwayWidth - 0.02; // Slightly narrower than opening (2.5) for clearance

// Create door group for rotation (door rotates around right edge/hinge, opens inward)
const doorGroup = new THREE.Group();
const door = new THREE.Mesh(
    new THREE.BoxGeometry(doorWidth, doorHeight, doorThickness),
    doorMaterial
);
// Position door in group: right edge at origin, door extends in -X and +Z
door.position.set(-doorWidth/2, doorHeight/2, doorThickness/2);
door.castShadow = true;
door.receiveShadow = true;
doorGroup.add(door);

// Position door group: right edge (hinge) aligned with right side of doorway, at floor level, centered in wall
doorGroup.position.set(doorwayWidth/2 - 0.01, 0, houseDepth/2 - doorThickness/2);
doorGroup.castShadow = true;
doorGroup.receiveShadow = true;
scene.add(doorGroup);

// Door animation state
let doorRotation = 0; // Current rotation in radians
let targetDoorRotation = 0; // Target rotation (0 = closed, -Math.PI/2 = open 90 degrees inward)
const doorRotationSpeed = 3.0; // How fast door opens/closes (radians per second)
const doorProximityDistance = 2.0; // Distance from door to trigger open

// Rug in center of room with pattern
const rugWidth = 6;
const rugDepth = 4;
const rugThickness = 0.02;

// Create rug group
const rugGroup = new THREE.Group();

// Base rug plane
const rugBase = new THREE.Mesh(
    new THREE.PlaneGeometry(rugWidth, rugDepth),
    rugBaseMaterial
);
rugBase.rotation.x = -Math.PI / 2;
rugBase.position.y = rugThickness;
rugBase.receiveShadow = true;
rugGroup.add(rugBase);

// Border stripe
const borderThickness = 0.3;
const borderGeometry = new THREE.PlaneGeometry(rugWidth - borderThickness * 2, rugDepth - borderThickness * 2);
const rugBorder = new THREE.Mesh(borderGeometry, rugPattern1Material);
rugBorder.rotation.x = -Math.PI / 2;
rugBorder.position.y = rugThickness + 0.001;
rugGroup.add(rugBorder);

// Inner border stripe
const innerBorderThickness = 0.25;
const innerBorderGeometry = new THREE.PlaneGeometry(rugWidth - borderThickness * 2 - innerBorderThickness * 2, rugDepth - borderThickness * 2 - innerBorderThickness * 2);
const rugInnerBorder = new THREE.Mesh(innerBorderGeometry, rugBaseMaterial);
rugInnerBorder.rotation.x = -Math.PI / 2;
rugInnerBorder.position.y = rugThickness + 0.002;
rugGroup.add(rugInnerBorder);

// Pattern squares in corners
const cornerSquareSize = 0.8;
const cornerOffset = rugWidth/2 - borderThickness - innerBorderThickness - cornerSquareSize/2 - 0.3;
const cornerSquareGeometry = new THREE.PlaneGeometry(cornerSquareSize, cornerSquareSize);

// Top-left corner
const topLeftSquare = new THREE.Mesh(cornerSquareGeometry, rugPattern2Material);
topLeftSquare.rotation.x = -Math.PI / 2;
topLeftSquare.position.set(-cornerOffset, rugThickness + 0.003, cornerOffset);
rugGroup.add(topLeftSquare);

// Top-right corner
const topRightSquare = new THREE.Mesh(cornerSquareGeometry, rugPattern2Material);
topRightSquare.rotation.x = -Math.PI / 2;
topRightSquare.position.set(cornerOffset, rugThickness + 0.003, cornerOffset);
rugGroup.add(topRightSquare);

// Bottom-left corner
const bottomLeftSquare = new THREE.Mesh(cornerSquareGeometry, rugPattern3Material);
bottomLeftSquare.rotation.x = -Math.PI / 2;
bottomLeftSquare.position.set(-cornerOffset, rugThickness + 0.003, -cornerOffset);
rugGroup.add(bottomLeftSquare);

// Bottom-right corner
const bottomRightSquare = new THREE.Mesh(cornerSquareGeometry, rugPattern3Material);
bottomRightSquare.rotation.x = -Math.PI / 2;
bottomRightSquare.position.set(cornerOffset, rugThickness + 0.003, -cornerOffset);
rugGroup.add(bottomRightSquare);

// Center decorative elements
const centerCircleRadius = 0.3;
const centerCircleGeometry = new THREE.CircleGeometry(centerCircleRadius, 16);
const centerCircle1 = new THREE.Mesh(centerCircleGeometry, rugAccentMaterial);
centerCircle1.rotation.x = -Math.PI / 2;
centerCircle1.position.set(-1, rugThickness + 0.004, 0);
rugGroup.add(centerCircle1);

const centerCircle2 = new THREE.Mesh(centerCircleGeometry, rugAccentMaterial);
centerCircle2.rotation.x = -Math.PI / 2;
centerCircle2.position.set(1, rugThickness + 0.004, 0);
rugGroup.add(centerCircle2);

// Side decorative rectangles
const sideRectWidth = 0.4;
const sideRectHeight = 1.2;
const sideRectGeometry = new THREE.PlaneGeometry(sideRectWidth, sideRectHeight);

// Left side rectangles
const leftRect1 = new THREE.Mesh(sideRectGeometry, rugPattern2Material);
leftRect1.rotation.x = -Math.PI / 2;
leftRect1.position.set(-rugWidth/2 + borderThickness + innerBorderThickness + 0.5, rugThickness + 0.003, 1);
rugGroup.add(leftRect1);

const leftRect2 = new THREE.Mesh(sideRectGeometry, rugPattern3Material);
leftRect2.rotation.x = -Math.PI / 2;
leftRect2.position.set(-rugWidth/2 + borderThickness + innerBorderThickness + 0.5, rugThickness + 0.003, -1);
rugGroup.add(leftRect2);

// Right side rectangles
const rightRect1 = new THREE.Mesh(sideRectGeometry, rugPattern2Material);
rightRect1.rotation.x = -Math.PI / 2;
rightRect1.position.set(rugWidth/2 - borderThickness - innerBorderThickness - 0.5, rugThickness + 0.003, 1);
rugGroup.add(rightRect1);

const rightRect2 = new THREE.Mesh(sideRectGeometry, rugPattern3Material);
rightRect2.rotation.x = -Math.PI / 2;
rightRect2.position.set(rugWidth/2 - borderThickness - innerBorderThickness - 0.5, rugThickness + 0.003, -1);
rugGroup.add(rightRect2);

// Position rug group
rugGroup.position.set(0, 0, 0);
rugGroup.receiveShadow = true;
scene.add(rugGroup);

// Table in center
const tableTopSize = 1.5;
const tableHeight = 0.75;
const tableTopThickness = 0.1;
const tableTop = new THREE.Mesh(
    new THREE.BoxGeometry(tableTopSize, tableTopThickness, tableTopSize),
    furnitureMaterial
);
tableTop.position.set(0, tableHeight + tableTopThickness/2, 0);
tableTop.castShadow = true;
tableTop.receiveShadow = true;
scene.add(tableTop);

// Table legs
const legThickness = 0.08;
const legHeight = tableHeight;
const legPositions = [
    [tableTopSize/2 - legThickness/2, tableHeight/2, tableTopSize/2 - legThickness/2],
    [-tableTopSize/2 + legThickness/2, tableHeight/2, tableTopSize/2 - legThickness/2],
    [tableTopSize/2 - legThickness/2, tableHeight/2, -tableTopSize/2 + legThickness/2],
    [-tableTopSize/2 + legThickness/2, tableHeight/2, -tableTopSize/2 + legThickness/2]
];

legPositions.forEach(pos => {
    const leg = new THREE.Mesh(
        new THREE.BoxGeometry(legThickness, legHeight, legThickness),
        furnitureMaterial
    );
    leg.position.set(pos[0], pos[1], pos[2]);
    leg.castShadow = true;
    leg.receiveShadow = true;
    scene.add(leg);
});

// Chairs around table
const chairSeatHeight = 0.4;
const chairSeatSize = 0.5;
const chairBackHeight = 0.5;
const chairPositions = [
    [0, 0, 1.2],   // North
    [0, 0, -1.2],  // South
    [1.2, 0, 0],   // East
    [-1.2, 0, 0]   // West
];

chairPositions.forEach((pos, index) => {
    const chairGroup = new THREE.Group();
    
    // Chair seat
    const seat = new THREE.Mesh(
        new THREE.BoxGeometry(chairSeatSize, 0.05, chairSeatSize),
        furnitureMaterial
    );
    seat.position.y = chairSeatHeight;
    seat.castShadow = true;
    seat.receiveShadow = true;
    chairGroup.add(seat);
    
    // Chair back
    const back = new THREE.Mesh(
        new THREE.BoxGeometry(chairSeatSize, chairBackHeight, 0.05),
        furnitureMaterial
    );
    back.position.set(0, chairSeatHeight + chairBackHeight/2 + 0.025, -chairSeatSize/2);
    back.castShadow = true;
    back.receiveShadow = true;
    chairGroup.add(back);
    
    // Chair legs (4)
    const chairLegThickness = 0.04;
    const chairLegPositions = [
        [chairSeatSize/2 - chairLegThickness/2, chairSeatHeight/2, chairSeatSize/2 - chairLegThickness/2],
        [-chairSeatSize/2 + chairLegThickness/2, chairSeatHeight/2, chairSeatSize/2 - chairLegThickness/2],
        [chairSeatSize/2 - chairLegThickness/2, chairSeatHeight/2, -chairSeatSize/2 + chairLegThickness/2],
        [-chairSeatSize/2 + chairLegThickness/2, chairSeatHeight/2, -chairSeatSize/2 + chairLegThickness/2]
    ];
    
    chairLegPositions.forEach(legPos => {
        const leg = new THREE.Mesh(
            new THREE.BoxGeometry(chairLegThickness, chairSeatHeight, chairLegThickness),
            furnitureMaterial
        );
        leg.position.set(legPos[0], legPos[1], legPos[2]);
        leg.castShadow = true;
        leg.receiveShadow = true;
        chairGroup.add(leg);
    });
    
    // Rotate chairs to face table
    if (index === 0) chairGroup.rotation.y = Math.PI; // North - face south
    if (index === 2) chairGroup.rotation.y = -Math.PI / 2; // East - face west
    if (index === 3) chairGroup.rotation.y = Math.PI / 2; // West - face east
    
    chairGroup.position.set(pos[0], 0, pos[2]);
    scene.add(chairGroup);
});

// Couch on south wall
const couchWidth = 4;
const couchDepth = 1.2;
const couchSeatHeight = 0.4;
const couchBaseThickness = 0.25;
const couchBackHeight = 1.0;
const couchBackDepth = 0.25;
const armrestHeight = 0.7;
const armrestWidth = 0.25;
const armrestDepth = couchDepth;

// Create couch group
const couchGroup = new THREE.Group();

// Couch seat (base) - position so bottom sits on ground (Y=0)
const couchSeat = new THREE.Mesh(
    new THREE.BoxGeometry(couchWidth, couchBaseThickness, couchDepth),
    couchMaterial
);
couchSeat.position.set(0, couchBaseThickness/2, 0);
couchSeat.castShadow = true;
couchSeat.receiveShadow = true;
couchGroup.add(couchSeat);

// Couch back (vertical backrest) - aligned with seat base
const couchBack = new THREE.Mesh(
    new THREE.BoxGeometry(couchWidth, couchBackHeight, couchBackDepth),
    couchMaterial
);
couchBack.position.set(0, couchBaseThickness + couchBackHeight/2, -couchDepth/2 + couchBackDepth/2);
couchBack.castShadow = true;
couchBack.receiveShadow = true;
couchGroup.add(couchBack);

// Left armrest - aligned with seat base
const leftArmrest = new THREE.Mesh(
    new THREE.BoxGeometry(armrestWidth, armrestHeight, armrestDepth),
    couchMaterial
);
leftArmrest.position.set(-couchWidth/2 + armrestWidth/2, couchBaseThickness + armrestHeight/2, 0);
leftArmrest.castShadow = true;
leftArmrest.receiveShadow = true;
couchGroup.add(leftArmrest);

// Right armrest - aligned with seat base
const rightArmrest = new THREE.Mesh(
    new THREE.BoxGeometry(armrestWidth, armrestHeight, armrestDepth),
    couchMaterial
);
rightArmrest.position.set(couchWidth/2 - armrestWidth/2, couchBaseThickness + armrestHeight/2, 0);
rightArmrest.castShadow = true;
rightArmrest.receiveShadow = true;
couchGroup.add(rightArmrest);

// Position couch group: centered horizontally, flush against south wall's inner surface
couchGroup.position.set(0, 0, -houseDepth/2 + wallThickness/2 + couchDepth/2);
couchGroup.castShadow = true;
couchGroup.receiveShadow = true;
scene.add(couchGroup);

// Bookshelf on west wall
const bookshelfWidth = 2.5;
const bookshelfHeight = 3;
const bookshelfDepth = 0.4;
const sidePanelThickness = 0.08;
const topBottomThickness = 0.06;
const shelfThickness = 0.05;

// Create bookshelf group
const bookshelfGroup = new THREE.Group();

// Left side panel
const leftSide = new THREE.Mesh(
    new THREE.BoxGeometry(sidePanelThickness, bookshelfHeight, bookshelfDepth),
    furnitureMaterial
);
leftSide.position.set(-bookshelfWidth/2 + sidePanelThickness/2, bookshelfHeight/2, 0);
leftSide.castShadow = true;
leftSide.receiveShadow = true;
bookshelfGroup.add(leftSide);

// Right side panel
const rightSide = new THREE.Mesh(
    new THREE.BoxGeometry(sidePanelThickness, bookshelfHeight, bookshelfDepth),
    furnitureMaterial
);
rightSide.position.set(bookshelfWidth/2 - sidePanelThickness/2, bookshelfHeight/2, 0);
rightSide.castShadow = true;
rightSide.receiveShadow = true;
bookshelfGroup.add(rightSide);

// Top panel
const topPanel = new THREE.Mesh(
    new THREE.BoxGeometry(bookshelfWidth, topBottomThickness, bookshelfDepth),
    furnitureMaterial
);
topPanel.position.set(0, bookshelfHeight - topBottomThickness/2, 0);
topPanel.castShadow = true;
topPanel.receiveShadow = true;
bookshelfGroup.add(topPanel);

// Bottom panel
const bottomPanel = new THREE.Mesh(
    new THREE.BoxGeometry(bookshelfWidth, topBottomThickness, bookshelfDepth),
    furnitureMaterial
);
bottomPanel.position.set(0, topBottomThickness/2, 0);
bottomPanel.castShadow = true;
bottomPanel.receiveShadow = true;
bookshelfGroup.add(bottomPanel);

// Back panel
const backPanel = new THREE.Mesh(
    new THREE.BoxGeometry(bookshelfWidth - sidePanelThickness * 2, bookshelfHeight - topBottomThickness * 2, 0.02),
    furnitureMaterial
);
backPanel.position.set(0, bookshelfHeight/2, -bookshelfDepth/2 + 0.01);
backPanel.castShadow = true;
backPanel.receiveShadow = true;
bookshelfGroup.add(backPanel);

// Shelves (horizontal dividers)
for (let i = 1; i <= 3; i++) {
    const shelf = new THREE.Mesh(
        new THREE.BoxGeometry(bookshelfWidth - sidePanelThickness * 2, shelfThickness, bookshelfDepth),
        furnitureMaterial
    );
    shelf.position.set(0, (bookshelfHeight / 4) * i, 0);
    shelf.castShadow = true;
    shelf.receiveShadow = true;
    bookshelfGroup.add(shelf);
    
    // Add some books on each shelf
    for (let j = 0; j < 5; j++) {
        const bookWidth = 0.35 + Math.random() * 0.1;
        const bookHeight = 0.22;
        const bookDepth = 0.3 + Math.random() * 0.05;
        const book = new THREE.Mesh(
            new THREE.BoxGeometry(bookWidth, bookHeight, bookDepth),
            new THREE.MeshStandardMaterial({ 
                color: new THREE.Color().setHSL(Math.random(), 0.6, 0.5),
                roughness: 0.7,
                metalness: 0.1
            })
        );
        const shelfY = (bookshelfHeight / 4) * i;
        const shelfSpaceWidth = bookshelfWidth - sidePanelThickness * 2;
        const bookX = -shelfSpaceWidth/2 + (j + 0.5) * (shelfSpaceWidth / 5) + (Math.random() - 0.5) * 0.05;
        book.position.set(
            bookX,
            shelfY + bookHeight/2 + shelfThickness/2,
            -bookshelfDepth/2 + bookDepth/2 + 0.01
        );
        book.castShadow = true;
        book.receiveShadow = true;
        bookshelfGroup.add(book);
    }
}

// Position bookshelf group: flush against west wall's inner surface, rotated to face room
// West wall inner surface is at X = -houseWidth/2 + wallThickness/2 = -10 + 0.1 = -9.9
// Bookshelf back should be flush with wall, so center at -9.9 + bookshelfDepth/2 = -9.7
bookshelfGroup.position.set(-houseWidth/2 + wallThickness/2 + bookshelfDepth/2, 0, -houseDepth/2 + 1.5);
bookshelfGroup.rotation.y = Math.PI / 2; // Rotate 90 degrees to face room
bookshelfGroup.castShadow = true;
bookshelfGroup.receiveShadow = true;
scene.add(bookshelfGroup);

// Picture frames on walls
const pictureSize = 1;
const pictureFrameThickness = 0.05;
const pictureFrameDepth = 0.03;

// Picture on east wall
const eastPictureFrame = new THREE.Group();
const frameBack = new THREE.Mesh(
    new THREE.BoxGeometry(pictureSize, pictureSize, pictureFrameDepth),
    pictureFrameMaterial
);
frameBack.position.z = pictureFrameDepth/2;
eastPictureFrame.add(frameBack);

const frameInner = new THREE.Mesh(
    new THREE.BoxGeometry(pictureSize - 0.1, pictureSize - 0.1, pictureFrameDepth),
    new THREE.MeshStandardMaterial({ 
        map: eastPictureTexture,
        roughness: 0.7,
        metalness: 0.05
    })
);
frameInner.position.z = pictureFrameDepth/2 + 0.01;
eastPictureFrame.add(frameInner);

eastPictureFrame.rotation.y = -Math.PI / 2; // Rotate 90 degrees to face room
eastPictureFrame.position.set(houseWidth/2 - wallThickness/2 - pictureFrameDepth/2, 2, 0.5); // Moved left to avoid window
eastPictureFrame.castShadow = true;
eastPictureFrame.receiveShadow = true;
scene.add(eastPictureFrame);

// Picture on south wall
const southPictureFrame = new THREE.Group();
const southFrameBack = new THREE.Mesh(
    new THREE.BoxGeometry(pictureSize, pictureSize, pictureFrameDepth),
    pictureFrameMaterial
);
southFrameBack.position.z = pictureFrameDepth/2;
southPictureFrame.add(southFrameBack);

const southFrameInner = new THREE.Mesh(
    new THREE.BoxGeometry(pictureSize - 0.1, pictureSize - 0.1, pictureFrameDepth),
    new THREE.MeshStandardMaterial({ 
        map: southPictureTexture,
        roughness: 0.7,
        metalness: 0.05
    })
);
southFrameInner.position.z = pictureFrameDepth/2 + 0.01;
southPictureFrame.add(southFrameInner);

southPictureFrame.rotation.y = 0; // Face north (into room)
southPictureFrame.position.set(-3, 2, -houseDepth/2 + wallThickness/2 + pictureFrameDepth/2);
southPictureFrame.castShadow = true;
southPictureFrame.receiveShadow = true;
scene.add(southPictureFrame);

// Ceiling light
const lightSize = 0.5;
const ceilingLight = new THREE.Mesh(
    new THREE.CylinderGeometry(lightSize, lightSize * 1.2, 0.3, 16),
    metalMaterial
);
ceilingLight.position.set(0, houseWallHeight - 0.15, 0);
ceilingLight.rotation.x = Math.PI;
ceilingLight.castShadow = true;
ceilingLight.receiveShadow = true;
scene.add(ceilingLight);

// Light bulb (glowing)
const bulbGeometry = new THREE.SphereGeometry(lightSize * 0.4, 16, 16);
const bulbMaterial = new THREE.MeshStandardMaterial({ 
    color: 0xFFFFAA,
    emissive: 0xFFFFAA,
    emissiveIntensity: 0.8
});
const bulb = new THREE.Mesh(bulbGeometry, bulbMaterial);
bulb.position.set(0, houseWallHeight - 0.3, 0);
scene.add(bulb);

// Add point light from ceiling
const interiorLight = new THREE.PointLight(0xFFFFAA, 0.8, 10);
interiorLight.position.set(0, houseWallHeight - 0.5, 0);
interiorLight.castShadow = true;
scene.add(interiorLight);

// Window frames on east and west walls
const windowFrameDepth = 0.15;
const windowFrameThickness = 0.08;
const windowSillThickness = 0.05;
const windowSillDepth = 0.2;
const windowPaneThickness = 0.02;

const windowGlassMaterial = new THREE.MeshStandardMaterial({ 
    color: 0xE0F6FF,
    transparent: true,
    opacity: 0.4,
    roughness: 0.1,
    metalness: 0.1
});

// Function to create a proper window
function createWindow(width, height, positionX, positionY, positionZ, rotationY) {
    const windowGroup = new THREE.Group();
    
    // Outer frame - top
    const frameTop = new THREE.Mesh(
        new THREE.BoxGeometry(width, windowFrameThickness, windowFrameDepth),
        furnitureMaterial
    );
    frameTop.position.set(0, height/2 - windowFrameThickness/2, 0);
    frameTop.castShadow = true;
    frameTop.receiveShadow = true;
    windowGroup.add(frameTop);
    
    // Outer frame - bottom
    const frameBottom = new THREE.Mesh(
        new THREE.BoxGeometry(width, windowFrameThickness, windowFrameDepth),
        furnitureMaterial
    );
    frameBottom.position.set(0, -height/2 + windowFrameThickness/2, 0);
    frameBottom.castShadow = true;
    frameBottom.receiveShadow = true;
    windowGroup.add(frameBottom);
    
    // Outer frame - left
    const frameLeft = new THREE.Mesh(
        new THREE.BoxGeometry(windowFrameThickness, height - windowFrameThickness * 2, windowFrameDepth),
        furnitureMaterial
    );
    frameLeft.position.set(-width/2 + windowFrameThickness/2, 0, 0);
    frameLeft.castShadow = true;
    frameLeft.receiveShadow = true;
    windowGroup.add(frameLeft);
    
    // Outer frame - right
    const frameRight = new THREE.Mesh(
        new THREE.BoxGeometry(windowFrameThickness, height - windowFrameThickness * 2, windowFrameDepth),
        furnitureMaterial
    );
    frameRight.position.set(width/2 - windowFrameThickness/2, 0, 0);
    frameRight.castShadow = true;
    frameRight.receiveShadow = true;
    windowGroup.add(frameRight);
    
    // Vertical divider (middle mullion)
    const verticalDivider = new THREE.Mesh(
        new THREE.BoxGeometry(windowFrameThickness, height - windowFrameThickness * 2, windowFrameDepth),
        furnitureMaterial
    );
    verticalDivider.position.set(0, 0, 0);
    verticalDivider.castShadow = true;
    verticalDivider.receiveShadow = true;
    windowGroup.add(verticalDivider);
    
    // Horizontal divider (middle transom)
    const horizontalDivider = new THREE.Mesh(
        new THREE.BoxGeometry(width - windowFrameThickness * 2, windowFrameThickness, windowFrameDepth),
        furnitureMaterial
    );
    horizontalDivider.position.set(0, 0, 0);
    horizontalDivider.castShadow = true;
    horizontalDivider.receiveShadow = true;
    windowGroup.add(horizontalDivider);
    
    // Window panes (4 panes - 2x2 grid)
    const paneWidth = (width - windowFrameThickness * 3) / 2;
    const paneHeight = (height - windowFrameThickness * 3) / 2;
    
    // Top-left pane - glass needs proper rotation
    const paneTL = new THREE.Mesh(
        new THREE.PlaneGeometry(paneWidth, paneHeight),
        windowGlassMaterial
    );
    // Don't rotate the pane itself - the group rotation handles orientation
    paneTL.position.set(-paneWidth/2 - windowFrameThickness/2, paneHeight/2 + windowFrameThickness/2, windowFrameDepth/2 + 0.01);
    windowGroup.add(paneTL);
    
    // Top-right pane
    const paneTR = new THREE.Mesh(
        new THREE.PlaneGeometry(paneWidth, paneHeight),
        windowGlassMaterial
    );
    paneTR.position.set(paneWidth/2 + windowFrameThickness/2, paneHeight/2 + windowFrameThickness/2, windowFrameDepth/2 + 0.01);
    windowGroup.add(paneTR);
    
    // Bottom-left pane
    const paneBL = new THREE.Mesh(
        new THREE.PlaneGeometry(paneWidth, paneHeight),
        windowGlassMaterial
    );
    paneBL.position.set(-paneWidth/2 - windowFrameThickness/2, -paneHeight/2 - windowFrameThickness/2, windowFrameDepth/2 + 0.01);
    windowGroup.add(paneBL);
    
    // Bottom-right pane
    const paneBR = new THREE.Mesh(
        new THREE.PlaneGeometry(paneWidth, paneHeight),
        windowGlassMaterial
    );
    paneBR.position.set(paneWidth/2 + windowFrameThickness/2, -paneHeight/2 - windowFrameThickness/2, windowFrameDepth/2 + 0.01);
    windowGroup.add(paneBR);
    
    // Window sill (exterior)
    const windowSill = new THREE.Mesh(
        new THREE.BoxGeometry(width + 0.2, windowSillThickness, windowSillDepth),
        furnitureMaterial
    );
    windowSill.position.set(0, -height/2 - windowSillThickness/2, windowSillDepth/2);
    windowSill.castShadow = true;
    windowSill.receiveShadow = true;
    windowGroup.add(windowSill);
    
    // Position and rotate window group - push forward into wall slightly
    // For east wall (rotationY = PI/2): move outward (more X, away from center)
    // For west wall (rotationY = -PI/2): move outward (less X, away from center, more negative)
    let adjustedX = positionX;
    if (Math.abs(rotationY - Math.PI / 2) < 0.01) {
        // East wall - move outward (away from center, more positive X)
        adjustedX = positionX + windowFrameDepth * 0.3;
    } else if (Math.abs(rotationY + Math.PI / 2) < 0.01) {
        // West wall - move outward (away from center, more negative X)
        adjustedX = positionX - windowFrameDepth * 0.3;
    }
    windowGroup.position.set(adjustedX, positionY, positionZ);
    windowGroup.rotation.y = rotationY;
    windowGroup.castShadow = true;
    windowGroup.receiveShadow = true;
    
    return windowGroup;
}

// East wall window
const eastWindow = createWindow(
    windowWidth, 
    windowHeight, 
    houseWidth/2 - wallThickness/2 - windowFrameDepth/2, 
    2, 
    3, 
    Math.PI / 2
);
scene.add(eastWindow);

// West wall window
const westWindow = createWindow(
    windowWidth, 
    windowHeight, 
    -houseWidth/2 + wallThickness/2 + windowFrameDepth/2, 
    2, 
    -3, 
    -Math.PI / 2
);
scene.add(westWindow);

// ========== END HOUSE INTERIOR DETAILS ==========

// Fence around the house
const fenceDistance = 8; // Distance from house walls
const fenceHeight = 1.5;
const fencePostSize = 0.15;
const fencePostHeight = 2;
const fenceRailThickness = 0.1;
const fencePostSpacing = 2.5; // Space between posts

// Fence material
const fenceMaterial = new THREE.MeshStandardMaterial({ 
    color: 0x8B4513, // Brown wood
    roughness: 0.8,
    metalness: 0.1
});

// Calculate fence boundaries
const fenceNorthZ = houseDepth/2 + fenceDistance;
const fenceSouthZ = -houseDepth/2 - fenceDistance;
const fenceEastX = houseWidth/2 + fenceDistance;
const fenceWestX = -houseWidth/2 - fenceDistance;

// Create fence posts and rails
// North side fence - with open gate
const northFenceLength = houseWidth + 2 * fenceDistance;
const gateWidth = doorwayWidth + 2; // Gate opening width
const gateLeftX = -gateWidth/2;
const gateRightX = gateWidth/2;

// Left side of gate
const leftFenceStartX = -houseWidth/2 - fenceDistance;
const leftFenceEndX = gateLeftX;
const leftPostCount = Math.floor((leftFenceEndX - leftFenceStartX) / fencePostSpacing) + 1;
for (let i = 0; i < leftPostCount; i++) {
    const x = leftFenceStartX + (i * (leftFenceEndX - leftFenceStartX) / Math.max(1, leftPostCount - 1));
    
    // Post
    const post = new THREE.Mesh(
        new THREE.BoxGeometry(fencePostSize, fencePostHeight, fencePostSize),
        fenceMaterial
    );
    post.position.set(x, fencePostHeight/2, fenceNorthZ);
    post.castShadow = true;
    post.receiveShadow = true;
    scene.add(post);
    
    // Top rail
    if (i < leftPostCount - 1) {
        const nextX = leftFenceStartX + ((i + 1) * (leftFenceEndX - leftFenceStartX) / Math.max(1, leftPostCount - 1));
        const railLength = Math.abs(nextX - x);
        const topRail = new THREE.Mesh(
            new THREE.BoxGeometry(railLength, fenceRailThickness, fenceRailThickness),
            fenceMaterial
        );
        topRail.position.set((x + nextX) / 2, fencePostHeight - 0.3, fenceNorthZ);
        topRail.castShadow = true;
        topRail.receiveShadow = true;
        scene.add(topRail);
    }
}

// Right side of gate
const rightFenceStartX = gateRightX;
const rightFenceEndX = houseWidth/2 + fenceDistance;
const rightPostCount = Math.floor((rightFenceEndX - rightFenceStartX) / fencePostSpacing) + 1;
for (let i = 0; i < rightPostCount; i++) {
    const x = rightFenceStartX + (i * (rightFenceEndX - rightFenceStartX) / Math.max(1, rightPostCount - 1));
    
    // Post
    const post = new THREE.Mesh(
        new THREE.BoxGeometry(fencePostSize, fencePostHeight, fencePostSize),
        fenceMaterial
    );
    post.position.set(x, fencePostHeight/2, fenceNorthZ);
    post.castShadow = true;
    post.receiveShadow = true;
    scene.add(post);
    
    // Top rail
    if (i < rightPostCount - 1) {
        const nextX = rightFenceStartX + ((i + 1) * (rightFenceEndX - rightFenceStartX) / Math.max(1, rightPostCount - 1));
        const railLength = Math.abs(nextX - x);
        const topRail = new THREE.Mesh(
            new THREE.BoxGeometry(railLength, fenceRailThickness, fenceRailThickness),
            fenceMaterial
        );
        topRail.position.set((x + nextX) / 2, fencePostHeight - 0.3, fenceNorthZ);
        topRail.castShadow = true;
        topRail.receiveShadow = true;
        scene.add(topRail);
    }
}

// South side fence
const southFenceLength = houseWidth + 2 * fenceDistance;
const southPostCount = Math.floor(southFenceLength / fencePostSpacing) + 1;
for (let i = 0; i < southPostCount; i++) {
    const x = -houseWidth/2 - fenceDistance + (i * southFenceLength / (southPostCount - 1));
    
    // Post
    const post = new THREE.Mesh(
        new THREE.BoxGeometry(fencePostSize, fencePostHeight, fencePostSize),
        fenceMaterial
    );
    post.position.set(x, fencePostHeight/2, fenceSouthZ);
    post.castShadow = true;
    post.receiveShadow = true;
    scene.add(post);
    
    // Top rail
    if (i < southPostCount - 1) {
        const nextX = -houseWidth/2 - fenceDistance + ((i + 1) * southFenceLength / (southPostCount - 1));
        const railLength = Math.abs(nextX - x);
        const topRail = new THREE.Mesh(
            new THREE.BoxGeometry(railLength, fenceRailThickness, fenceRailThickness),
            fenceMaterial
        );
        topRail.position.set((x + nextX) / 2, fencePostHeight - 0.3, fenceSouthZ);
        topRail.castShadow = true;
        topRail.receiveShadow = true;
        scene.add(topRail);
    }
}

// East side fence
const eastFenceLength = houseDepth + 2 * fenceDistance;
const eastPostCount = Math.floor(eastFenceLength / fencePostSpacing) + 1;
for (let i = 0; i < eastPostCount; i++) {
    const z = -houseDepth/2 - fenceDistance + (i * eastFenceLength / (eastPostCount - 1));
    
    // Post
    const post = new THREE.Mesh(
        new THREE.BoxGeometry(fencePostSize, fencePostHeight, fencePostSize),
        fenceMaterial
    );
    post.position.set(fenceEastX, fencePostHeight/2, z);
    post.castShadow = true;
    post.receiveShadow = true;
    scene.add(post);
    
    // Top rail
    if (i < eastPostCount - 1) {
        const nextZ = -houseDepth/2 - fenceDistance + ((i + 1) * eastFenceLength / (eastPostCount - 1));
        const railLength = Math.abs(nextZ - z);
        const topRail = new THREE.Mesh(
            new THREE.BoxGeometry(fenceRailThickness, fenceRailThickness, railLength),
            fenceMaterial
        );
        topRail.position.set(fenceEastX, fencePostHeight - 0.3, (z + nextZ) / 2);
        topRail.castShadow = true;
        topRail.receiveShadow = true;
        scene.add(topRail);
    }
}

// West side fence
const westFenceLength = houseDepth + 2 * fenceDistance;
const westPostCount = Math.floor(westFenceLength / fencePostSpacing) + 1;
for (let i = 0; i < westPostCount; i++) {
    const z = -houseDepth/2 - fenceDistance + (i * westFenceLength / (westPostCount - 1));
    
    // Post
    const post = new THREE.Mesh(
        new THREE.BoxGeometry(fencePostSize, fencePostHeight, fencePostSize),
        fenceMaterial
    );
    post.position.set(fenceWestX, fencePostHeight/2, z);
    post.castShadow = true;
    post.receiveShadow = true;
    scene.add(post);
    
    // Top rail
    if (i < westPostCount - 1) {
        const nextZ = -houseDepth/2 - fenceDistance + ((i + 1) * westFenceLength / (westPostCount - 1));
        const railLength = Math.abs(nextZ - z);
        const topRail = new THREE.Mesh(
            new THREE.BoxGeometry(fenceRailThickness, fenceRailThickness, railLength),
            fenceMaterial
        );
        topRail.position.set(fenceWestX, fencePostHeight - 0.3, (z + nextZ) / 2);
        topRail.castShadow = true;
        topRail.receiveShadow = true;
        scene.add(topRail);
    }
}

// Gate posts at north side (marking the gate opening)
const gatePostLeft = new THREE.Mesh(
    new THREE.BoxGeometry(fencePostSize, fencePostHeight, fencePostSize),
    fenceMaterial
);
gatePostLeft.position.set(gateLeftX, fencePostHeight/2, fenceNorthZ);
gatePostLeft.castShadow = true;
gatePostLeft.receiveShadow = true;
scene.add(gatePostLeft);

const gatePostRight = new THREE.Mesh(
    new THREE.BoxGeometry(fencePostSize, fencePostHeight, fencePostSize),
    fenceMaterial
);
gatePostRight.position.set(gateRightX, fencePostHeight/2, fenceNorthZ);
gatePostRight.castShadow = true;
gatePostRight.receiveShadow = true;
scene.add(gatePostRight);

// Gate opening is completely clear - no rails or posts blocking it

// Road and sidewalk in front of the house (sideways/east-west)
const roadWidth = 6; // Width of the road (north-south dimension)
const roadLength = grassSize; // Length of the road (east-west dimension) - extends to ground edges
const sidewalkWidth = 2; // Width of each sidewalk
const roadThickness = 0.05; // Slight elevation above grass
const sidewalkThickness = 0.03;
const roadDistance = 15; // Distance from house to road (past the fence)

// Road material (asphalt)
const roadMaterial = new THREE.MeshStandardMaterial({ 
    color: 0x2a2a2a, // Dark gray/black asphalt
    roughness: 0.9,
    metalness: 0.1
});

// Sidewalk material (concrete)
const sidewalkMaterial = new THREE.MeshStandardMaterial({ 
    color: 0xD3D3D3, // Light gray concrete
    roughness: 0.8,
    metalness: 0.1
});

// Road - positioned sideways in front of the house (north side, running east-west)
const road = new THREE.Mesh(
    new THREE.PlaneGeometry(roadLength, roadWidth), // Length (X) x Width (Z)
    roadMaterial
);
road.rotation.x = -Math.PI / 2;
road.position.set(0, roadThickness, houseDepth/2 + roadDistance + roadWidth/2); // Centered on X, positioned north of house
road.receiveShadow = true;
scene.add(road);

// North sidewalk (north side of road)
const northSidewalk = new THREE.Mesh(
    new THREE.PlaneGeometry(roadLength, sidewalkWidth),
    sidewalkMaterial
);
northSidewalk.rotation.x = -Math.PI / 2;
northSidewalk.position.set(0, sidewalkThickness, houseDepth/2 + roadDistance + roadWidth + sidewalkWidth/2);
northSidewalk.receiveShadow = true;
scene.add(northSidewalk);

// South sidewalk (south side of road, closer to house)
const southSidewalk = new THREE.Mesh(
    new THREE.PlaneGeometry(roadLength, sidewalkWidth),
    sidewalkMaterial
);
southSidewalk.rotation.x = -Math.PI / 2;
southSidewalk.position.set(0, sidewalkThickness, houseDepth/2 + roadDistance - sidewalkWidth/2);
southSidewalk.receiveShadow = true;
scene.add(southSidewalk);

// Trees, bushes, and rocks around the house
// Tree material
const treeTrunkMaterial = new THREE.MeshStandardMaterial({ 
    color: 0x8B4513, // Brown trunk
    roughness: 0.9,
    metalness: 0.1
});

const treeTopMaterial = new THREE.MeshStandardMaterial({ 
    color: 0x228B22, // Forest green
    roughness: 0.8,
    metalness: 0.1
});

// Bush material
const bushMaterial = new THREE.MeshStandardMaterial({ 
    color: 0x2d5016, // Dark green
    roughness: 0.9,
    metalness: 0.1
});

// Rock material
const rockMaterial = new THREE.MeshStandardMaterial({ 
    color: 0x696969, // Gray
    roughness: 0.9,
    metalness: 0.2
});

// Function to create a tree
function createTree(x, z) {
    const treeGroup = new THREE.Group();
    
    // Trunk (taller)
    const trunkHeight = 3.5;
    const trunkGeometry = new THREE.CylinderGeometry(0.2, 0.25, trunkHeight, 8);
    const trunk = new THREE.Mesh(trunkGeometry, treeTrunkMaterial);
    trunk.position.y = trunkHeight / 2;
    trunk.castShadow = true;
    trunk.receiveShadow = true;
    treeGroup.add(trunk);
    
    // Top (green sphere, larger)
    const topSize = 1.5;
    const topGeometry = new THREE.SphereGeometry(topSize, 8, 8);
    const top = new THREE.Mesh(topGeometry, treeTopMaterial);
    top.position.y = trunkHeight + topSize * 0.6;
    top.castShadow = true;
    top.receiveShadow = true;
    treeGroup.add(top);
    
    // Store reference to tree top for weather effects
    treeTops.push(top);
    
    // Position slightly below ground so it doesn't float
    treeGroup.position.set(x, -0.1, z);
    return treeGroup;
}

// Function to create a bush
function createBush(x, z) {
    const bushGroup = new THREE.Group();
    
    // Main bush body
    const bushGeometry = new THREE.SphereGeometry(0.6, 6, 6);
    const mainBush = new THREE.Mesh(bushGeometry, bushMaterial);
    mainBush.position.y = 0.4;
    mainBush.castShadow = true;
    mainBush.receiveShadow = true;
    bushGroup.add(mainBush);
    
    // Additional smaller spheres for more natural look
    const smallBush1 = new THREE.Mesh(new THREE.SphereGeometry(0.4, 6, 6), bushMaterial);
    smallBush1.position.set(0.3, 0.3, 0.2);
    bushGroup.add(smallBush1);
    
    const smallBush2 = new THREE.Mesh(new THREE.SphereGeometry(0.35, 6, 6), bushMaterial);
    smallBush2.position.set(-0.25, 0.35, -0.15);
    bushGroup.add(smallBush2);
    
    // Store references to all bush parts for weather effects
    bushes.push(mainBush, smallBush1, smallBush2);
    
    // Position slightly below ground so it doesn't float
    bushGroup.position.set(x, -0.15, z);
    return bushGroup;
}

// Function to create a rock
function createRock(x, z) {
    const rockGroup = new THREE.Group();
    
    // Main rock body (irregular shape)
    const rockGeometry = new THREE.DodecahedronGeometry(0.3, 0);
    const rock = new THREE.Mesh(rockGeometry, rockMaterial);
    rock.position.y = 0.15;
    rock.rotation.set(
        Math.random() * Math.PI,
        Math.random() * Math.PI,
        Math.random() * Math.PI
    );
    rock.scale.set(
        1 + Math.random() * 0.5,
        0.6 + Math.random() * 0.4,
        1 + Math.random() * 0.5
    );
    rock.castShadow = true;
    rock.receiveShadow = true;
    rockGroup.add(rock);
    
    // Position slightly below ground so it doesn't float
    rockGroup.position.set(x, -0.1, z);
    return rockGroup;
}

// Store placed props positions for collision checking
const placedProps = [];
// Store tree positions for collision detection
const treePositions = [];
// Store references to objects that need color changes during snow
const treeTops = [];
const bushes = [];

// Function to check if position is valid for props (outside fence, not on road/sidewalk, within bounds, no collisions)
function isValidPropPosition(x, z, propRadius = 1.5) {
    const groundHalfSize = grassSize / 2;
    
    // Check if outside game space boundaries
    if (x + propRadius > groundHalfSize || 
        x - propRadius < -groundHalfSize ||
        z + propRadius > groundHalfSize || 
        z - propRadius < -groundHalfSize) {
        return false;
    }
    
    // Must be outside the fence
    const fenceNorthZ = houseDepth/2 + fenceDistance;
    const fenceSouthZ = -houseDepth/2 - fenceDistance;
    const fenceEastX = houseWidth/2 + fenceDistance;
    const fenceWestX = -houseWidth/2 - fenceDistance;
    
    // Check if inside fence area (with buffer)
    if (x > fenceWestX + propRadius && x < fenceEastX - propRadius &&
        z > fenceSouthZ + propRadius && z < fenceNorthZ - propRadius) {
        return false; // Inside fence, don't place here
    }
    
    // Check if too close to fence (collision with fence)
    const fenceBuffer = propRadius + 0.5; // Extra buffer for fence
    if (x > fenceWestX - fenceBuffer && x < fenceEastX + fenceBuffer &&
        z > fenceSouthZ - fenceBuffer && z < fenceNorthZ + fenceBuffer) {
        // Check if we're actually colliding with fence boundaries
        if ((x > fenceWestX - fenceBuffer && x < fenceWestX + fenceBuffer) ||
            (x > fenceEastX - fenceBuffer && x < fenceEastX + fenceBuffer) ||
            (z > fenceSouthZ - fenceBuffer && z < fenceSouthZ + fenceBuffer) ||
            (z > fenceNorthZ - fenceBuffer && z < fenceNorthZ + fenceBuffer)) {
            return false; // Too close to fence
        }
    }
    
    // Check if on road or sidewalk
    const roadZ = houseDepth/2 + roadDistance + roadWidth/2;
    const roadHalfWidth = roadWidth / 2;
    const sidewalkHalfWidth = sidewalkWidth / 2;
    
    // Check road
    if (Math.abs(z - roadZ) < roadHalfWidth + propRadius) {
        return false;
    }
    
    // Check north sidewalk
    const northSidewalkZ = houseDepth/2 + roadDistance + roadWidth + sidewalkWidth/2;
    if (Math.abs(z - northSidewalkZ) < sidewalkHalfWidth + propRadius) {
        return false;
    }
    
    // Check south sidewalk
    const southSidewalkZ = houseDepth/2 + roadDistance - sidewalkWidth/2;
    if (Math.abs(z - southSidewalkZ) < sidewalkHalfWidth + propRadius) {
        return false;
    }
    
    // Check collision with other props
    for (const prop of placedProps) {
        const dx = x - prop.x;
        const dz = z - prop.z;
        const distance = Math.sqrt(dx * dx + dz * dz);
        if (distance < propRadius + prop.radius) {
            return false; // Collision with another prop
        }
    }
    
    return true;
}

// Place trees, bushes, and rocks outside the fence, covering all ground
const numTrees = 80;
const numBushes = 120;
const numRocks = 150;
const placementAttempts = 2000; // Max attempts to find valid positions
const gridSpacing = 3; // Spacing between props for coverage

// Place trees - use grid pattern for better coverage
const treeRadius = 0.8; // Collision radius for trees (reduced from 1.5)
for (let i = 0; i < numTrees; i++) {
    let attempts = 0;
    let x, z;
    do {
        // Use grid-based placement with some randomness for natural look
        const gridX = Math.floor((Math.random() - 0.5) * (grassSize / gridSpacing));
        const gridZ = Math.floor((Math.random() - 0.5) * (grassSize / gridSpacing));
        x = gridX * gridSpacing + (Math.random() - 0.5) * gridSpacing * 0.5;
        z = gridZ * gridSpacing + (Math.random() - 0.5) * gridSpacing * 0.5;
        attempts++;
    } while (!isValidPropPosition(x, z, treeRadius) && attempts < placementAttempts);
    
    if (attempts < placementAttempts) {
        const tree = createTree(x, z);
        scene.add(tree);
        placedProps.push({ x, z, radius: treeRadius });
        treePositions.push({ x, z, radius: treeRadius });
    }
}

// Place bushes
const bushRadius = 0.8; // Collision radius for bushes
for (let i = 0; i < numBushes; i++) {
    let attempts = 0;
    let x, z;
    do {
        const gridX = Math.floor((Math.random() - 0.5) * (grassSize / gridSpacing));
        const gridZ = Math.floor((Math.random() - 0.5) * (grassSize / gridSpacing));
        x = gridX * gridSpacing + (Math.random() - 0.5) * gridSpacing * 0.5;
        z = gridZ * gridSpacing + (Math.random() - 0.5) * gridSpacing * 0.5;
        attempts++;
    } while (!isValidPropPosition(x, z, bushRadius) && attempts < placementAttempts);
    
    if (attempts < placementAttempts) {
        const bush = createBush(x, z);
        scene.add(bush);
        placedProps.push({ x, z, radius: bushRadius });
    }
}

// Place rocks
const rockRadius = 0.5; // Collision radius for rocks
for (let i = 0; i < numRocks; i++) {
    let attempts = 0;
    let x, z;
    do {
        const gridX = Math.floor((Math.random() - 0.5) * (grassSize / gridSpacing));
        const gridZ = Math.floor((Math.random() - 0.5) * (grassSize / gridSpacing));
        x = gridX * gridSpacing + (Math.random() - 0.5) * gridSpacing * 0.5;
        z = gridZ * gridSpacing + (Math.random() - 0.5) * gridSpacing * 0.5;
        attempts++;
    } while (!isValidPropPosition(x, z, rockRadius) && attempts < placementAttempts);
    
    if (attempts < placementAttempts) {
        const rock = createRock(x, z);
        scene.add(rock);
        placedProps.push({ x, z, radius: rockRadius });
    }
}

// Deer NPCs
let deer = []; // Array to store multiple deer
let carriedDeer = null; // Deer currently being carried by player
let deerInHouse = []; // Array to store deer permanently placed in house
const deerPickupRadius = 1.5; // Distance at which player can pick up deer
// Blood particles system
let bloodParticleSystems = []; // Array to store active blood particle systems

// Blood particle material
const bloodMaterial = new THREE.PointsMaterial({
    color: 0x8B0000, // Dark red blood color
    size: 0.15,
    transparent: true,
    opacity: 1.0,
    blending: THREE.AdditiveBlending
});

// Function to create blood particles
function createBloodParticles(x, z) {
    const bloodGeometry = new THREE.BufferGeometry();
    const bloodCount = 50; // Number of blood particles
    const positions = new Float32Array(bloodCount * 3);
    const velocities = new Float32Array(bloodCount * 3);
    const lifetimes = new Float32Array(bloodCount); // Track lifetime of each particle
    
    // Initialize particles
    for (let i = 0; i < bloodCount * 3; i += 3) {
        // Random position around impact point
        positions[i] = x + (Math.random() - 0.5) * 1.5; // X
        positions[i + 1] = 0.5 + Math.random() * 0.5; // Y (slightly above ground)
        positions[i + 2] = z + (Math.random() - 0.5) * 1.5; // Z
        
        // Random velocity (spread outward)
        const angle = Math.random() * Math.PI * 2;
        const speed = 0.2 + Math.random() * 0.3;
        velocities[i] = Math.cos(angle) * speed; // X velocity
        velocities[i + 1] = 0.3 + Math.random() * 0.4; // Y velocity (upward)
        velocities[i + 2] = Math.sin(angle) * speed; // Z velocity
        
        lifetimes[i / 3] = 0; // Start at 0
    }
    
    bloodGeometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    
    const bloodParticles = new THREE.Points(bloodGeometry, bloodMaterial);
    
    // Store velocities and lifetime in userData
    bloodParticles.userData = {
        velocities: velocities,
        lifetimes: lifetimes,
        maxLifetime: 3.0, // Particles last 3 seconds
        positions: positions
    };
    
    scene.add(bloodParticles);
    return bloodParticles;
}

// Function to update blood particles
function updateBloodParticles(deltaTime) {
    for (let i = bloodParticleSystems.length - 1; i >= 0; i--) {
        const bloodSystem = bloodParticleSystems[i];
        if (!bloodSystem || !bloodSystem.userData) {
            bloodParticleSystems.splice(i, 1);
            continue;
        }
        
        const positions = bloodSystem.geometry.attributes.position.array;
        const velocities = bloodSystem.userData.velocities;
        const lifetimes = bloodSystem.userData.lifetimes;
        const maxLifetime = bloodSystem.userData.maxLifetime;
        
        let allDead = true;
        
        // Update each particle
        for (let j = 0; j < positions.length; j += 3) {
            const particleIndex = j / 3;
            lifetimes[particleIndex] += deltaTime;
            
            // If particle is still alive
            if (lifetimes[particleIndex] < maxLifetime) {
                allDead = false;
                
                // Update position based on velocity
                positions[j] += velocities[j] * deltaTime; // X
                positions[j + 1] += velocities[j + 1] * deltaTime; // Y
                positions[j + 2] += velocities[j + 2] * deltaTime; // Z
                
                // Apply gravity
                velocities[j + 1] -= 9.8 * deltaTime; // Gravity
                
                // If particle hits ground, stop it
                if (positions[j + 1] < 0.1) {
                    positions[j + 1] = 0.1;
                    velocities[j + 1] = 0;
                    velocities[j] *= 0.5; // Friction
                    velocities[j + 2] *= 0.5; // Friction
                }
                
                // Fade out over time
                const lifeRatio = lifetimes[particleIndex] / maxLifetime;
                // Update opacity (not directly modifiable, but particles will be removed)
            }
        }
        
        // Mark geometry as needing update
        bloodSystem.geometry.attributes.position.needsUpdate = true;
        
        // Remove system if all particles are dead
        if (allDead) {
            scene.remove(bloodSystem);
            bloodSystem.geometry.dispose();
            bloodSystem.material.dispose();
            bloodParticleSystems.splice(i, 1);
        }
    }
}

// Deer material
const deerBodyMaterial = new THREE.MeshStandardMaterial({ 
    color: 0x8B6F47, // Brown/tan deer color
    roughness: 0.8,
    metalness: 0.1
});

const deerAntlerMaterial = new THREE.MeshStandardMaterial({ 
    color: 0x654321, // Dark brown antlers
    roughness: 0.9,
    metalness: 0.1
});

// Function to create a deer
function createDeer(x, z) {
    const deerGroup = new THREE.Group();
    
    // Body (refined proportions, smoother)
    const bodyGeometry = new THREE.SphereGeometry(0.38, 16, 16);
    // More realistic deer body proportions - slightly more elongated
    bodyGeometry.scale(1.9, 1.15, 1.4);
    const body = new THREE.Mesh(bodyGeometry, deerBodyMaterial);
    body.position.set(0, 0.68, 0);
    body.castShadow = true;
    body.receiveShadow = true;
    deerGroup.add(body);
    
    // Chest/belly area (slightly lighter tone for realism)
    const chestMaterial = new THREE.MeshStandardMaterial({ 
        color: 0x9B7F57, // Slightly lighter brown
        roughness: 0.8,
        metalness: 0.1
    });
    const chestGeometry = new THREE.SphereGeometry(0.35, 16, 16);
    chestGeometry.scale(1.7, 1.0, 1.3);
    const chest = new THREE.Mesh(chestGeometry, chestMaterial);
    chest.position.set(0.15, 0.5, 0);
    chest.castShadow = true;
    chest.receiveShadow = true;
    deerGroup.add(chest);
    
    // Neck (better proportions, more natural curve)
    const neckGeometry = new THREE.CylinderGeometry(0.14, 0.19, 0.55, 12);
    const neck = new THREE.Mesh(neckGeometry, deerBodyMaterial);
    neck.position.set(0.55, 0.88, 0);
    neck.rotation.z = -0.25; // More natural angle
    neck.castShadow = true;
    neck.receiveShadow = true;
    deerGroup.add(neck);
    
    // Head (more refined shape)
    const headGeometry = new THREE.SphereGeometry(0.24, 14, 14);
    headGeometry.scale(1.25, 1.05, 0.95); // Better proportions
    const head = new THREE.Mesh(headGeometry, deerBodyMaterial);
    head.position.set(0.88, 1.08, 0);
    head.castShadow = true;
    head.receiveShadow = true;
    deerGroup.add(head);
    
    // Snout (more rounded, natural shape)
    const snoutGeometry = new THREE.SphereGeometry(0.12, 10, 10);
    snoutGeometry.scale(1.2, 0.6, 0.7); // More rounded
    const snout = new THREE.Mesh(snoutGeometry, deerBodyMaterial);
    snout.position.set(1.08, 1.0, 0);
    snout.castShadow = true;
    snout.receiveShadow = true;
    deerGroup.add(snout);
    
    // Nose (dark tip)
    const noseMaterial = new THREE.MeshStandardMaterial({ 
        color: 0x654321, // Dark brown/black nose
        roughness: 0.9,
        metalness: 0.05
    });
    const noseGeometry = new THREE.SphereGeometry(0.04, 8, 8);
    const nose = new THREE.Mesh(noseGeometry, noseMaterial);
    nose.position.set(1.12, 0.98, 0);
    nose.castShadow = true;
    deerGroup.add(nose);
    
    // Eyes (two dark eyes for expression)
    const eyeMaterial = new THREE.MeshStandardMaterial({ 
        color: 0x000000, // Black eyes
        roughness: 0.3,
        metalness: 0.1
    });
    const eyeGeometry = new THREE.SphereGeometry(0.03, 8, 8);
    
    const leftEye = new THREE.Mesh(eyeGeometry, eyeMaterial);
    leftEye.position.set(0.92, 1.1, 0.12);
    leftEye.castShadow = true;
    deerGroup.add(leftEye);
    
    const rightEye = new THREE.Mesh(eyeGeometry, eyeMaterial);
    rightEye.position.set(0.92, 1.1, -0.12);
    rightEye.castShadow = true;
    deerGroup.add(rightEye);
    
    // Ears (more realistic shape and positioning)
    const earGeometry = new THREE.ConeGeometry(0.09, 0.18, 8);
    const leftEar = new THREE.Mesh(earGeometry, deerBodyMaterial);
    leftEar.position.set(0.82, 1.18, 0.16);
    leftEar.rotation.z = -0.4;
    leftEar.rotation.y = 0.4;
    leftEar.rotation.x = -0.1;
    leftEar.castShadow = true;
    deerGroup.add(leftEar);
    
    const rightEar = new THREE.Mesh(earGeometry, deerBodyMaterial);
    rightEar.position.set(0.82, 1.18, -0.16);
    rightEar.rotation.z = -0.4;
    rightEar.rotation.y = -0.4;
    rightEar.rotation.x = -0.1;
    rightEar.castShadow = true;
    deerGroup.add(rightEar);
    
    // Antlers (more detailed with multiple branches)
    // Left antler main branch
    const antlerMain1 = new THREE.CylinderGeometry(0.028, 0.032, 0.4, 8);
    const leftAntlerMain = new THREE.Mesh(antlerMain1, deerAntlerMaterial);
    leftAntlerMain.position.set(0.78, 1.28, 0.13);
    leftAntlerMain.rotation.z = -0.35;
    leftAntlerMain.rotation.y = 0.1;
    leftAntlerMain.castShadow = true;
    deerGroup.add(leftAntlerMain);
    
    // Left antler branch 1 (forward)
    const antlerBranch1 = new THREE.CylinderGeometry(0.022, 0.026, 0.22, 6);
    const leftAntlerBranch1 = new THREE.Mesh(antlerBranch1, deerAntlerMaterial);
    leftAntlerBranch1.position.set(0.88, 1.38, 0.2);
    leftAntlerBranch1.rotation.z = -0.5;
    leftAntlerBranch1.rotation.y = 0.15;
    leftAntlerBranch1.castShadow = true;
    deerGroup.add(leftAntlerBranch1);
    
    // Left antler branch 2 (backward)
    const antlerBranch2 = new THREE.CylinderGeometry(0.018, 0.022, 0.18, 6);
    const leftAntlerBranch2 = new THREE.Mesh(antlerBranch2, deerAntlerMaterial);
    leftAntlerBranch2.position.set(0.72, 1.32, 0.14);
    leftAntlerBranch2.rotation.z = -0.25;
    leftAntlerBranch2.rotation.y = -0.1;
    leftAntlerBranch2.castShadow = true;
    deerGroup.add(leftAntlerBranch2);
    
    // Right antler main branch
    const antlerMain2 = new THREE.CylinderGeometry(0.028, 0.032, 0.4, 8);
    const rightAntlerMain = new THREE.Mesh(antlerMain2, deerAntlerMaterial);
    rightAntlerMain.position.set(0.78, 1.28, -0.13);
    rightAntlerMain.rotation.z = 0.35;
    rightAntlerMain.rotation.y = -0.1;
    rightAntlerMain.castShadow = true;
    deerGroup.add(rightAntlerMain);
    
    // Right antler branch 1 (forward)
    const antlerBranch3 = new THREE.CylinderGeometry(0.022, 0.026, 0.22, 6);
    const rightAntlerBranch1 = new THREE.Mesh(antlerBranch3, deerAntlerMaterial);
    rightAntlerBranch1.position.set(0.88, 1.38, -0.2);
    rightAntlerBranch1.rotation.z = 0.5;
    rightAntlerBranch1.rotation.y = -0.15;
    rightAntlerBranch1.castShadow = true;
    deerGroup.add(rightAntlerBranch1);
    
    // Right antler branch 2 (backward)
    const antlerBranch4 = new THREE.CylinderGeometry(0.018, 0.022, 0.18, 6);
    const rightAntlerBranch2 = new THREE.Mesh(antlerBranch4, deerAntlerMaterial);
    rightAntlerBranch2.position.set(0.72, 1.32, -0.14);
    rightAntlerBranch2.rotation.z = 0.25;
    rightAntlerBranch2.rotation.y = 0.1;
    rightAntlerBranch2.castShadow = true;
    deerGroup.add(rightAntlerBranch2);
    
    // Front legs (more realistic proportions and stance)
    const legGeometry = new THREE.CylinderGeometry(0.048, 0.068, 0.9, 12);
    const frontLeftLeg = new THREE.Mesh(legGeometry, deerBodyMaterial);
    frontLeftLeg.position.set(0.38, 0.45, 0.29);
    frontLeftLeg.rotation.z = 0.05; // Slight backward lean
    frontLeftLeg.castShadow = true;
    frontLeftLeg.receiveShadow = true;
    deerGroup.add(frontLeftLeg);
    
    const frontRightLeg = new THREE.Mesh(legGeometry, deerBodyMaterial);
    frontRightLeg.position.set(0.38, 0.45, -0.29);
    frontRightLeg.rotation.z = 0.05;
    frontRightLeg.castShadow = true;
    frontRightLeg.receiveShadow = true;
    deerGroup.add(frontRightLeg);
    
    // Back legs (better positioning, slightly angled)
    const backLeftLeg = new THREE.Mesh(legGeometry, deerBodyMaterial);
    backLeftLeg.position.set(-0.38, 0.45, 0.29);
    backLeftLeg.rotation.z = -0.05; // Slight forward lean
    backLeftLeg.castShadow = true;
    backLeftLeg.receiveShadow = true;
    deerGroup.add(backLeftLeg);
    
    const backRightLeg = new THREE.Mesh(legGeometry, deerBodyMaterial);
    backRightLeg.position.set(-0.38, 0.45, -0.29);
    backRightLeg.rotation.z = -0.05;
    backRightLeg.castShadow = true;
    backRightLeg.receiveShadow = true;
    deerGroup.add(backRightLeg);
    
    // Hooves (dark tips on legs)
    const hoofMaterial = new THREE.MeshStandardMaterial({ 
        color: 0x4a3428, // Dark brown/black hooves
        roughness: 0.9,
        metalness: 0.1
    });
    const hoofGeometry = new THREE.CylinderGeometry(0.052, 0.052, 0.08, 8);
    
    const frontLeftHoof = new THREE.Mesh(hoofGeometry, hoofMaterial);
    frontLeftHoof.position.set(0.38, 0.0, 0.29);
    frontLeftHoof.castShadow = true;
    frontLeftHoof.receiveShadow = true;
    deerGroup.add(frontLeftHoof);
    
    const frontRightHoof = new THREE.Mesh(hoofGeometry, hoofMaterial);
    frontRightHoof.position.set(0.38, 0.0, -0.29);
    frontRightHoof.castShadow = true;
    frontRightHoof.receiveShadow = true;
    deerGroup.add(frontRightHoof);
    
    const backLeftHoof = new THREE.Mesh(hoofGeometry, hoofMaterial);
    backLeftHoof.position.set(-0.38, 0.0, 0.29);
    backLeftHoof.castShadow = true;
    backLeftHoof.receiveShadow = true;
    deerGroup.add(backLeftHoof);
    
    const backRightHoof = new THREE.Mesh(hoofGeometry, hoofMaterial);
    backRightHoof.position.set(-0.38, 0.0, -0.29);
    backRightHoof.castShadow = true;
    backRightHoof.receiveShadow = true;
    deerGroup.add(backRightHoof);
    
    // Tail (better shape, more natural)
    const tailGeometry = new THREE.SphereGeometry(0.13, 10, 10);
    tailGeometry.scale(0.75, 1.6, 0.65);
    const tail = new THREE.Mesh(tailGeometry, deerBodyMaterial);
    tail.position.set(-0.68, 0.88, 0);
    tail.castShadow = true;
    tail.receiveShadow = true;
    deerGroup.add(tail);
    
    // White patch on tail (deer have white underside of tail)
    const tailPatchGeometry = new THREE.SphereGeometry(0.11, 10, 10);
    tailPatchGeometry.scale(0.65, 1.4, 0.55);
    const tailPatchMaterial = new THREE.MeshStandardMaterial({ 
        color: 0xFFFFFF, // White
        roughness: 0.8,
        metalness: 0.1
    });
    const tailPatch = new THREE.Mesh(tailPatchGeometry, tailPatchMaterial);
    tailPatch.position.set(-0.72, 0.88, 0);
    tailPatch.castShadow = true;
    tailPatch.receiveShadow = true;
    deerGroup.add(tailPatch);
    
    // Position deer (legs touch ground at Y=0)
    // Deer model is built with front facing +X direction in local coordinates
    // We'll set rotation when the deer starts moving
    deerGroup.rotation.y = 0; // Default: faces +X in world space
    deerGroup.position.set(x, 0, z);
    deerGroup.castShadow = true;
    deerGroup.receiveShadow = true;
    
    return deerGroup;
}

// Deer AI - roaming behavior (per deer)
const deerSpeed = 0.03; // Normal movement speed
const deerFleeSpeed = 0.08; // Speed when running away from player
const deerDetectionRadius = 8; // Distance at which deer detects and runs from player
const deerFleeDistance = 15; // Distance at which deer stops fleeing
const deerWaitDuration = 2; // Seconds to wait at destination
const deerRoamRadius = 40; // Maximum distance from spawn to roam

// Function to get a random waypoint for deer
function getDeerWaypoint(spawnX, spawnZ) {
    // Get random position within roam radius, avoiding obstacles
    let attempts = 0;
    let x, z;
    do {
        const angle = Math.random() * Math.PI * 2;
        const distance = Math.random() * deerRoamRadius;
        x = spawnX + Math.cos(angle) * distance;
        z = spawnZ + Math.sin(angle) * distance;
        attempts++;
    } while (!isValidDeerPosition(x, z) && attempts < 50);
    
    // If no valid position found, use spawn point
    if (attempts >= 50) {
        x = spawnX;
        z = spawnZ;
    }
    
    return { x, z };
}

// Function to check if deer position is valid (not colliding with obstacles or other deer)
function isValidDeerPosition(x, z, excludeDeer = null) {
    const deerRadius = 0.5;
    const groundHalfSize = grassSize / 2;
    
    // Check boundaries
    if (x + deerRadius > groundHalfSize || 
        x - deerRadius < -groundHalfSize ||
        z + deerRadius > groundHalfSize || 
        z - deerRadius < -groundHalfSize) {
        return false;
    }
    
    // Check house collision
    if (x + deerRadius > -houseWidth/2 && x - deerRadius < houseWidth/2 &&
        z + deerRadius > -houseDepth/2 && z - deerRadius < houseDepth/2) {
        return false;
    }
    
    // Check fence collision (can't be inside fence area)
    const fenceNorthZ = houseDepth/2 + fenceDistance;
    const fenceSouthZ = -houseDepth/2 - fenceDistance;
    const fenceEastX = houseWidth/2 + fenceDistance;
    const fenceWestX = -houseWidth/2 - fenceDistance;
    
    if (x > fenceWestX - deerRadius && x < fenceEastX + deerRadius &&
        z > fenceSouthZ - deerRadius && z < fenceNorthZ + deerRadius) {
        return false;
    }
    
    // Check tree collision
    for (const tree of treePositions) {
        const dx = x - tree.x;
        const dz = z - tree.z;
        const distance = Math.sqrt(dx * dx + dz * dz);
        if (distance < deerRadius + tree.radius) {
            return false;
        }
    }
    
    // Check collision with other deer
    for (const otherDeer of deer) {
        if (otherDeer === excludeDeer) continue; // Skip the deer we're checking for
        const dx = x - otherDeer.position.x;
        const dz = z - otherDeer.position.z;
        const distance = Math.sqrt(dx * dx + dz * dz);
        if (distance < deerRadius * 2) { // Need at least 2 deer radii between deer
            return false;
        }
    }
    
    return true;
}

// Function to check if player is near a deer (to pick it up)
function checkPlayerDeerProximity() {
    if (carriedDeer !== null) return null; // Already carrying a deer
    
    const playerX = camera.position.x;
    const playerZ = camera.position.z;
    
    for (const deerObj of deer) {
        if (!deerObj) continue;
        
        const deerX = deerObj.position.x;
        const deerZ = deerObj.position.z;
        const dx = playerX - deerX;
        const dz = playerZ - deerZ;
        const distance = Math.sqrt(dx * dx + dz * dz);
        
        if (distance < deerPickupRadius) {
            return deerObj; // Player is close enough to pick up this deer
        }
    }
    
    return null;
}

// Function to pick up a deer
function pickUpDeer(deerObj) {
    if (carriedDeer !== null) return; // Already carrying a deer
    
    // Remove deer from active deer array (but keep it in scene)
    const deerIndex = deer.indexOf(deerObj);
    if (deerIndex !== -1) {
        deer.splice(deerIndex, 1);
    }
    
    // Set as carried deer
    carriedDeer = deerObj;
    
    // Disable deer AI updates by clearing userData movement flags
    if (carriedDeer.userData) {
        carriedDeer.userData.isWaiting = true; // Stop movement
        carriedDeer.userData.isFleeing = false;
    }
}

// Function to place deer in house
function placeDeerInHouse() {
    if (carriedDeer === null) return;
    
    // Position deer in house (sitting position)
    // Place each deer at a different position based on how many are already in house
    const deerCount = deerInHouse.length;
    const positions = [
        { x: 2, z: houseDepth/2 - 3, rotY: Math.PI }, // Near north wall, facing south
        { x: -2, z: houseDepth/2 - 3, rotY: Math.PI }, // Near north wall left, facing south
        { x: 2, z: -houseDepth/2 + 3, rotY: 0 }, // Near south wall, facing north
        { x: -2, z: -houseDepth/2 + 3, rotY: 0 }, // Near south wall left, facing north
        { x: houseWidth/2 - 3, z: 2, rotY: -Math.PI / 2 }, // Near east wall, facing west
        { x: houseWidth/2 - 3, z: -2, rotY: -Math.PI / 2 }, // Near east wall bottom, facing west
        { x: -houseWidth/2 + 3, z: 2, rotY: Math.PI / 2 }, // Near west wall, facing east
        { x: -houseWidth/2 + 3, z: -2, rotY: Math.PI / 2 }, // Near west wall bottom, facing east
        { x: 0, z: houseDepth/2 - 3, rotY: Math.PI }, // Center north, facing south
        { x: 0, z: -houseDepth/2 + 3, rotY: 0 } // Center south, facing north
    ];
    
    const pos = positions[deerCount % positions.length];
    carriedDeer.position.set(pos.x, 0, pos.z);
    carriedDeer.rotation.y = pos.rotY; // Face center of room
    carriedDeer.rotation.x = -0.3; // Slight tilt down (sitting pose)
    
    // Scale down slightly to look like it's sitting
    carriedDeer.scale.set(0.8, 0.8, 0.8);
    
    // Remove from carried and add to deer in house (permanent)
    deerInHouse.push(carriedDeer);
    carriedDeer = null;
}

// Function to update deer AI (handles all deer)
function updateDeer(deltaTime) {
    // Get player position
    const playerX = camera.position.x;
    const playerZ = camera.position.z;
    
    // Check if player can pick up a deer
    if (carriedDeer === null) {
        const nearbyDeer = checkPlayerDeerProximity();
        if (nearbyDeer) {
            pickUpDeer(nearbyDeer);
        }
    }
    
    // Update carried deer position to follow player/camera
    if (carriedDeer !== null) {
        // Position deer down and to the left of player
        const forward = new THREE.Vector3();
        camera.getWorldDirection(forward);
        const right = new THREE.Vector3();
        right.crossVectors(forward, camera.up).normalize();
        
        // Position deer down and slightly to the left (like carrying it), forward from face
        const offset = new THREE.Vector3();
        offset.addScaledVector(forward, 0.8); // Forward from camera (more forward)
        offset.addScaledVector(right, -0.2); // To the left (negative right), slightly
        offset.y = -1.3; // Down below camera (even more down)
        
        carriedDeer.position.copy(camera.position).add(offset);
        
        // Rotate deer to face forward (with slight tilt, rotated to the left)
        carriedDeer.rotation.y = Math.atan2(forward.x, forward.z) - Math.PI / 2 - Math.PI / 2; // Rotate 90 degrees to the left
        carriedDeer.rotation.x = -0.3; // Slight tilt
        
        // Check if player is in house while carrying deer
        if (isPlayerInHouse()) {
            placeDeerInHouse();
        }
    }
    
    for (const deerObj of deer) {
        if (!deerObj) continue;
        
        // Get deer state from userData
        if (!deerObj.userData) {
            deerObj.userData = {
                targetX: 0,
                targetZ: 0,
                waitTimer: 0,
                isWaiting: false,
                spawnX: deerObj.position.x,
                spawnZ: deerObj.position.z,
                isFleeing: false // Track if deer is fleeing from player
            };
        }
        
        const currentX = deerObj.position.x;
        const currentZ = deerObj.position.z;
        const state = deerObj.userData;
        
        // Check distance to player
        const dxToPlayer = playerX - currentX;
        const dzToPlayer = playerZ - currentZ;
        const distanceToPlayer = Math.sqrt(dxToPlayer * dxToPlayer + dzToPlayer * dzToPlayer);
        
        // Check if player is near enough to trigger fleeing
        if (distanceToPlayer < deerDetectionRadius) {
            state.isFleeing = true;
            // Set flee target away from player
            // Calculate direction away from player
            const fleeAngle = Math.atan2(-dxToPlayer, -dzToPlayer);
            const fleeDistance = deerFleeDistance;
            state.targetX = currentX + Math.cos(fleeAngle) * fleeDistance;
            state.targetZ = currentZ + Math.sin(fleeAngle) * fleeDistance;
            state.isWaiting = false;
            state.waitTimer = 0;
        } else if (distanceToPlayer >= deerFleeDistance && state.isFleeing) {
            // Player is far enough away, stop fleeing
            state.isFleeing = false;
            // Get new normal waypoint
            const waypoint = getDeerWaypoint(state.spawnX, state.spawnZ);
            state.targetX = waypoint.x;
            state.targetZ = waypoint.z;
            state.isWaiting = false;
            state.waitTimer = 0;
        }
        
        if (state.isWaiting && !state.isFleeing) {
            // Wait at current location (only when not fleeing)
            state.waitTimer += deltaTime;
            if (state.waitTimer >= deerWaitDuration) {
                state.isWaiting = false;
                state.waitTimer = 0;
                // Get new waypoint
                const waypoint = getDeerWaypoint(state.spawnX, state.spawnZ);
                state.targetX = waypoint.x;
                state.targetZ = waypoint.z;
            }
        } else {
            // Move toward target (either waypoint or flee destination)
            const dx = state.targetX - currentX;
            const dz = state.targetZ - currentZ;
            const distance = Math.sqrt(dx * dx + dz * dz);
            
            if (distance < 0.5) {
                // Reached target
                if (state.isFleeing) {
                    // Still fleeing but reached flee target, set new flee target
                    const fleeAngle = Math.atan2(-dxToPlayer, -dzToPlayer);
                    const fleeDistance = deerFleeDistance;
                    state.targetX = currentX + Math.cos(fleeAngle) * fleeDistance;
                    state.targetZ = currentZ + Math.sin(fleeAngle) * fleeDistance;
                } else {
                    // Reached normal waypoint, wait
                    state.isWaiting = true;
                    state.waitTimer = 0;
                }
            } else {
                // Move toward target (use flee speed if fleeing)
                const currentSpeed = state.isFleeing ? deerFleeSpeed : deerSpeed;
                const moveX = (dx / distance) * currentSpeed;
                const moveZ = (dz / distance) * currentSpeed;
                
                const newX = currentX + moveX;
                const newZ = currentZ + moveZ;
                
                // Check if new position is valid (exclude this deer from collision check)
                if (isValidDeerPosition(newX, newZ, deerObj)) {
                    deerObj.position.x = newX;
                    deerObj.position.z = newZ;
                    
                    // Rotate deer to face direction of movement
                    // Deer model front faces +X in local coordinates (head at positive X)
                    // In Three.js, rotation.y rotates around Y axis:
                    //   rotation.y = 0 → local +X maps to world +X (facing east)
                    //   rotation.y = Math.PI/2 → local +X maps to world -Z (facing south)
                    //   rotation.y = Math.PI → local +X maps to world -X (facing west)
                    //   rotation.y = -Math.PI/2 → local +X maps to world +Z (facing north)
                    // To face direction (dx, dz), we calculate: atan2(dx, dz)
                    // But since our model faces +X locally, we need: atan2(dx, dz) - Math.PI/2
                    // This maps: atan2(1, 0) - PI/2 = PI/2 - PI/2 = 0 (faces +X) ✓
                    //           atan2(0, 1) - PI/2 = 0 - PI/2 = -PI/2 (faces +Z) ✓
                    //           atan2(-1, 0) - PI/2 = -PI/2 - PI/2 = -PI (faces -X) ✓
                    //           atan2(0, -1) - PI/2 = PI - PI/2 = PI/2 (faces -Z) ✓
                    const movementAngle = Math.atan2(dx, dz);
                    deerObj.rotation.y = movementAngle - Math.PI / 2;
                } else {
                    // Hit obstacle, pick new waypoint
                    const waypoint = getDeerWaypoint(currentX, currentZ);
                    state.targetX = waypoint.x;
                    state.targetZ = waypoint.z;
                }
            }
        }
    }
}

// Spawn multiple deer NPCs in the forest (6 total)
const numDeer = 6;
const deerSpawnAttempts = [
    { x: 15, z: 15 },
    { x: -15, z: 15 },
    { x: 15, z: -15 },
    { x: -15, z: -15 },
    { x: 0, z: 25 },
    { x: 25, z: 0 },
    { x: -25, z: 0 },
    { x: 20, z: 20 },
    { x: -20, z: 20 },
    { x: 20, z: -20 },
    { x: -20, z: -20 },
    { x: 10, z: 30 },
    { x: -10, z: 30 }
];

for (let i = 0; i < numDeer; i++) {
    let deerSpawnX = deerSpawnAttempts[i % deerSpawnAttempts.length].x;
    let deerSpawnZ = deerSpawnAttempts[i % deerSpawnAttempts.length].z;
    
    // Try to find a valid spawn position
    if (!isValidDeerPosition(deerSpawnX, deerSpawnZ)) {
        // Try different positions until we find a valid one
        let foundPosition = false;
        for (const attempt of deerSpawnAttempts) {
            if (isValidDeerPosition(attempt.x, attempt.z)) {
                deerSpawnX = attempt.x;
                deerSpawnZ = attempt.z;
                foundPosition = true;
                break;
            }
        }
        
        // If still no valid position, try random positions
        if (!foundPosition) {
            let attempts = 0;
            while (!foundPosition && attempts < 50) {
                const angle = Math.random() * Math.PI * 2;
                const distance = 15 + Math.random() * 25; // Spawn 15-40 units from center
                deerSpawnX = Math.cos(angle) * distance;
                deerSpawnZ = Math.sin(angle) * distance;
                if (isValidDeerPosition(deerSpawnX, deerSpawnZ)) {
                    foundPosition = true;
                }
                attempts++;
            }
        }
    }
    
    // Create and spawn the deer
    const deerObj = createDeer(deerSpawnX, deerSpawnZ);
    scene.add(deerObj);
    
    // Initialize deer state in userData
    deerObj.userData = {
        targetX: 0,
        targetZ: 0,
        waitTimer: 0,
        isWaiting: false,
        spawnX: deerSpawnX,
        spawnZ: deerSpawnZ
    };
    
    // Set initial waypoint
    const initialWaypoint = getDeerWaypoint(deerSpawnX, deerSpawnZ);
    deerObj.userData.targetX = initialWaypoint.x;
    deerObj.userData.targetZ = initialWaypoint.z;
    
    deer.push(deerObj);
}

// Cars on the road
let currentCar = null;
let carSpawnTimer = 0;
let nextCarSpawnTime = 0;

// Car colors array for randomization
const carColors = [
    0xFF0000, // Red
    0x0000FF, // Blue
    0x00FF00, // Green
    0xFFFF00, // Yellow
    0xFF00FF, // Magenta
    0x00FFFF, // Cyan
    0xFFA500, // Orange
    0x800080, // Purple
    0x000000, // Black
    0xFFFFFF, // White
    0x808080, // Gray
    0xFF1493, // Deep Pink
    0x00CED1, // Dark Turquoise
    0xFFD700, // Gold
    0xC0C0C0  // Silver
];

const carWindowMaterial = new THREE.MeshStandardMaterial({ 
    color: 0x87CEEB, // Sky blue windows
    roughness: 0.1,
    metalness: 0.1,
    transparent: true,
    opacity: 0.7
});

const carWheelMaterial = new THREE.MeshStandardMaterial({ 
    color: 0x1a1a1a, // Black wheels
    roughness: 0.9,
    metalness: 0.1
});

// Function to create a car
function createCar() {
    const carGroup = new THREE.Group();
    
    // Random car color
    const randomColor = carColors[Math.floor(Math.random() * carColors.length)];
    const carBodyMaterial = new THREE.MeshStandardMaterial({ 
        color: randomColor,
        roughness: 0.7,
        metalness: 0.3
    });
    
    // Car body (main chassis - lower and longer)
    const bodyGeometry = new THREE.BoxGeometry(2.2, 0.6, 4.5);
    const carBody = new THREE.Mesh(bodyGeometry, carBodyMaterial);
    carBody.position.set(0, 0.3, 0);
    carBody.castShadow = true;
    carBody.receiveShadow = true;
    carGroup.add(carBody);
    
    // Car hood (front section)
    const hoodGeometry = new THREE.BoxGeometry(2, 0.5, 1.5);
    const carHood = new THREE.Mesh(hoodGeometry, carBodyMaterial);
    carHood.position.set(0, 0.55, 1.5);
    carHood.castShadow = true;
    carHood.receiveShadow = true;
    carGroup.add(carHood);
    
    // Car trunk (rear section)
    const trunkGeometry = new THREE.BoxGeometry(2, 0.5, 1.2);
    const carTrunk = new THREE.Mesh(trunkGeometry, carBodyMaterial);
    carTrunk.position.set(0, 0.55, -1.65);
    carTrunk.castShadow = true;
    carTrunk.receiveShadow = true;
    carGroup.add(carTrunk);
    
    // Car roof (cab section)
    const roofGeometry = new THREE.BoxGeometry(1.9, 0.9, 2);
    const carRoof = new THREE.Mesh(roofGeometry, carBodyMaterial);
    carRoof.position.set(0, 1.2, -0.1);
    carRoof.castShadow = true;
    carRoof.receiveShadow = true;
    carGroup.add(carRoof);
    
    // Windshield (front window)
    const windshieldGeometry = new THREE.BoxGeometry(1.8, 0.7, 0.1);
    const windshield = new THREE.Mesh(windshieldGeometry, carWindowMaterial);
    windshield.position.set(0, 1.0, 0.8);
    carGroup.add(windshield);
    
    // Rear window
    const rearWindowGeometry = new THREE.BoxGeometry(1.8, 0.7, 0.1);
    const rearWindow = new THREE.Mesh(rearWindowGeometry, carWindowMaterial);
    rearWindow.position.set(0, 1.0, -1.0);
    carGroup.add(rearWindow);
    
    // Side windows
    const sideWindowGeometry = new THREE.BoxGeometry(0.1, 0.6, 1.5);
    const leftWindow = new THREE.Mesh(sideWindowGeometry, carWindowMaterial);
    leftWindow.position.set(-0.95, 1.0, -0.1);
    carGroup.add(leftWindow);
    
    const rightWindow = new THREE.Mesh(sideWindowGeometry, carWindowMaterial);
    rightWindow.position.set(0.95, 1.0, -0.1);
    carGroup.add(rightWindow);
    
    // Headlights (front) - Red
    const headlightMaterial = new THREE.MeshStandardMaterial({ 
        color: 0xFF0000, // Red
        emissive: 0xFF0000,
        emissiveIntensity: 0.5
    });
    const headlightGeometry = new THREE.SphereGeometry(0.15, 8, 8);
    const leftHeadlight = new THREE.Mesh(headlightGeometry, headlightMaterial);
    leftHeadlight.position.set(-0.7, 0.5, 2.2);
    carGroup.add(leftHeadlight);
    
    const rightHeadlight = new THREE.Mesh(headlightGeometry, headlightMaterial);
    rightHeadlight.position.set(0.7, 0.5, 2.2);
    carGroup.add(rightHeadlight);
    
    // Taillights (rear) - Yellow
    const taillightMaterial = new THREE.MeshStandardMaterial({ 
        color: 0xFFFFAA, // Yellow/white
        emissive: 0xFFFFAA,
        emissiveIntensity: 0.3
    });
    const taillightGeometry = new THREE.SphereGeometry(0.12, 8, 8);
    const leftTaillight = new THREE.Mesh(taillightGeometry, taillightMaterial);
    leftTaillight.position.set(-0.7, 0.5, -2.2);
    carGroup.add(leftTaillight);
    
    const rightTaillight = new THREE.Mesh(taillightGeometry, taillightMaterial);
    rightTaillight.position.set(0.7, 0.5, -2.2);
    carGroup.add(rightTaillight);
    
    // Wheels - make them more visible and properly positioned
    // Front wheels
    const wheelRadius = 0.4;
    const wheelWidth = 0.3;
    const wheelGeometry = new THREE.CylinderGeometry(wheelRadius, wheelRadius, wheelWidth, 16);
    wheelGeometry.rotateZ(Math.PI / 2);
    
    // Position wheels at Y=0 so their bottom edge touches the ground
    // Front left wheel
    const frontLeftWheel = new THREE.Mesh(wheelGeometry, carWheelMaterial);
    frontLeftWheel.position.set(-1.1, 0, 1.4);
    frontLeftWheel.castShadow = true;
    carGroup.add(frontLeftWheel);
    
    // Front right wheel
    const frontRightWheel = new THREE.Mesh(wheelGeometry, carWheelMaterial);
    frontRightWheel.position.set(1.1, 0, 1.4);
    frontRightWheel.castShadow = true;
    carGroup.add(frontRightWheel);
    
    // Back left wheel
    const backLeftWheel = new THREE.Mesh(wheelGeometry, carWheelMaterial);
    backLeftWheel.position.set(-1.1, 0, -1.4);
    backLeftWheel.castShadow = true;
    carGroup.add(backLeftWheel);
    
    // Back right wheel
    const backRightWheel = new THREE.Mesh(wheelGeometry, carWheelMaterial);
    backRightWheel.position.set(1.1, 0, -1.4);
    backRightWheel.castShadow = true;
    carGroup.add(backRightWheel);
    
    // Wheel rims (silver/chrome)
    const rimMaterial = new THREE.MeshStandardMaterial({ 
        color: 0xC0C0C0, // Silver
        roughness: 0.3,
        metalness: 0.8
    });
    const rimGeometry = new THREE.CylinderGeometry(wheelRadius * 0.6, wheelRadius * 0.6, wheelWidth + 0.05, 16);
    rimGeometry.rotateZ(Math.PI / 2);
    
    const frontLeftRim = new THREE.Mesh(rimGeometry, rimMaterial);
    frontLeftRim.position.set(-1.1, 0, 1.4);
    carGroup.add(frontLeftRim);
    
    const frontRightRim = new THREE.Mesh(rimGeometry, rimMaterial);
    frontRightRim.position.set(1.1, 0, 1.4);
    carGroup.add(frontRightRim);
    
    const backLeftRim = new THREE.Mesh(rimGeometry, rimMaterial);
    backLeftRim.position.set(-1.1, 0, -1.4);
    carGroup.add(backLeftRim);
    
    const backRightRim = new THREE.Mesh(rimGeometry, rimMaterial);
    backRightRim.position.set(1.1, 0, -1.4);
    carGroup.add(backRightRim);
    
    return carGroup;
}

// Function to spawn a car
function spawnCar() {
    if (currentCar === null) {
        const car = createCar();
        // Position car on the right side of the road, with wheels touching the road surface
        const roadZ = houseDepth/2 + roadDistance + roadWidth/2;
        const wheelRadius = 0.4; // Match the wheel radius from createCar
        // Wheels are positioned at Y=0 within car group, so their bottom touches ground
        // Position car at roadThickness + wheelRadius so wheel bottoms touch road
        car.position.set(grassSize/2, roadThickness + wheelRadius, roadZ);
        car.rotation.y = Math.PI / 2; // Rotate to face left
        car.castShadow = true;
        scene.add(car);
        currentCar = car;
    }
}

// Function to check collision between player and car
function checkCarCollision() {
    if (currentCar === null) return false;
    
    const playerRadius = 0.3; // Player collision radius
    const carLength = 4.5; // Car length (Z dimension when rotated)
    const carWidth = 2.2; // Car width (X dimension when rotated)
    
    // Car is rotated 90 degrees, so its front is facing left (negative X)
    // Car position is at the center of the car
    const carFrontX = currentCar.position.x - carLength/2; // Front of car (left side)
    const carBackX = currentCar.position.x + carLength/2; // Back of car (right side)
    const carLeftZ = currentCar.position.z - carWidth/2; // Left side of car
    const carRightZ = currentCar.position.z + carWidth/2; // Right side of car
    
    // Check if player is within car's bounding box (with player radius)
    const playerX = camera.position.x;
    const playerZ = camera.position.z;
    
    if (playerX + playerRadius > carFrontX && 
        playerX - playerRadius < carBackX &&
        playerZ + playerRadius > carLeftZ &&
        playerZ - playerRadius < carRightZ) {
        return true; // Collision detected
    }
    
    return false;
}

// Function to check collision between deer and car
function checkDeerCarCollision(deerObj, car) {
    if (!deerObj || !car) return false;
    
    const deerRadius = 0.5; // Deer collision radius
    const carLength = 4.5; // Car length (Z dimension when rotated)
    const carWidth = 2.2; // Car width (X dimension when rotated)
    
    // Car is rotated 90 degrees, so its front is facing left (negative X)
    const carFrontX = car.position.x - carLength/2; // Front of car (left side)
    const carBackX = car.position.x + carLength/2; // Back of car (right side)
    const carLeftZ = car.position.z - carWidth/2; // Left side of car
    const carRightZ = car.position.z + carWidth/2; // Right side of car
    
    // Check if deer is within car's bounding box (with deer radius)
    const deerX = deerObj.position.x;
    const deerZ = deerObj.position.z;
    
    if (deerX + deerRadius > carFrontX && 
        deerX - deerRadius < carBackX &&
        deerZ + deerRadius > carLeftZ &&
        deerZ - deerRadius < carRightZ) {
        return true; // Collision detected
    }
    
    return false;
}

// Function to check if player is inside the house
function isPlayerInHouse() {
    const wallThickness = 0.2;
    const playerX = camera.position.x;
    const playerZ = camera.position.z;
    
    // Check if player is within house boundaries (accounting for wall thickness)
    // House interior is from -houseWidth/2 + wallThickness to houseWidth/2 - wallThickness in X
    // and from -houseDepth/2 + wallThickness to houseDepth/2 - wallThickness in Z
    const houseMinX = -houseWidth/2 + wallThickness;
    const houseMaxX = houseWidth/2 - wallThickness;
    const houseMinZ = -houseDepth/2 + wallThickness;
    const houseMaxZ = houseDepth/2 - wallThickness;
    
    return playerX >= houseMinX && playerX <= houseMaxX &&
           playerZ >= houseMinZ && playerZ <= houseMaxZ;
}

// Function to show game over screen
function showGameOver() {
    isGameOver = true;
    gameOverStartTime = performance.now(); // Record when game over started
    const gameOverScreen = document.getElementById('gameOverScreen');
    if (gameOverScreen) {
        gameOverScreen.style.display = 'flex';
    }
}

// Function to show survived screen
function showSurvived() {
    isSurvived = true;
    survivedStartTime = performance.now();
    
    // Stop chase audio
    if (chaseAudio && !chaseAudio.paused) {
        chaseAudio.pause();
    }
    
    // Stop all player movement
    moveForward = false;
    moveBackward = false;
    moveLeft = false;
    moveRight = false;
    isSprinting = false;
    
    // Freeze the game
    isPaused = true;
    
    // Exit pointer lock if active
    if (document.pointerLockElement === canvas) {
        document.exitPointerLock();
    }
    
    // Show survived screen
    const survivedScreen = document.getElementById('survivedScreen');
    if (survivedScreen) {
        survivedScreen.style.display = 'flex';
    }
    
    // Update deer count display
    const survivedDeerCount = document.getElementById('survivedDeerCount');
    if (survivedDeerCount) {
        const deerSaved = deerInHouse.length;
        survivedDeerCount.textContent = `${deerSaved} / 6 Deer Saved`;
    }
}

// Function to return to main menu from survival
function returnToMainMenuFromSurvival() {
    isSurvived = false;
    survivedStartTime = 0;
    isGameStarted = false;
    isPaused = false;
    
    // Hide survived screen
    const survivedScreen = document.getElementById('survivedScreen');
    if (survivedScreen) {
        survivedScreen.style.display = 'none';
    }
    
    // Show main menu
    const mainMenu = document.getElementById('mainMenu');
    const watermark = document.getElementById('watermark');
    if (mainMenu) {
        mainMenu.style.display = 'flex';
    }
    if (watermark) {
        watermark.style.display = 'block';
    }
    
    // Reset game state
    resetGame();
}

// Function to reset game state
function resetGame() {
    // Reset stamina
    stamina = maxStamina;
    staminaCooldown = 0;
    
    // Stop all player movement
    moveForward = false;
    moveBackward = false;
    moveLeft = false;
    moveRight = false;
    isSprinting = false;
    
    // Reset camera position and rotation
    camera.position.set(0, baseHeight, houseDepth/2 - 2); // Spawn in house
    yaw = 0;
    pitch = 0;
    
    // Reset game over state
    isGameOver = false;
    gameOverStartTime = 0;
    
    // Reset survival state
    isSurvived = false;
    survivedStartTime = 0;
    
    // Reset day/night cycle to day
    dayTime = 0;
    dayNightCycleStarted = false;
    
    // Hide game over screen
    const gameOverScreen = document.getElementById('gameOverScreen');
    if (gameOverScreen) {
        gameOverScreen.style.display = 'none';
    }
    
    // Reset cars (remove current car if it exists)
    if (currentCar !== null) {
        scene.remove(currentCar);
        currentCar = null;
    }
    carSpawnTimer = 0;
    nextCarSpawnTime = 0;
    
    // Reset music timer - allow it to play again
    musicHasPlayed = false; // Reset flag so music can play again
    musicPausedTime = 0; // Reset paused time
    pauseStartTime = 0; // Reset pause start time
    if (musicTimer) {
        musicTimer.pause();
        musicTimer.currentTime = 0;
        musicTimer.playbackRate = musicMinPlaybackRate;
        musicStartTime = 0;
        // Update volume from slider
        const volumeSlider = document.getElementById('volumeSlider');
        if (volumeSlider) {
            musicTimer.volume = volumeSlider.value / 100;
        }
    }
    
    // Reset chase audio - allow it to play again
    chaseHasPlayed = false; // Reset flag so chase audio can play again
    if (chaseAudio) {
        chaseAudio.pause();
        chaseAudio.currentTime = 0;
        // Update volume from slider
        const volumeSlider = document.getElementById('volumeSlider');
        if (volumeSlider) {
            chaseAudio.volume = volumeSlider.value / 100;
        }
    }
    
    // Clear fog on reset (fog will be re-enabled when music ends)
    scene.fog = null;
    
    // Reset carried deer (dispose it if carrying)
    if (carriedDeer !== null) {
        // Remove from scene and dispose
        if (carriedDeer.parent) {
            scene.remove(carriedDeer);
        }
        // Clean up geometry and materials
        carriedDeer.traverse((child) => {
            if (child.geometry) child.geometry.dispose();
            if (child.material) child.material.dispose();
        });
        carriedDeer = null;
    }
    
    // Clear deer in house (remove all deer from house on full reset)
    for (const deerInHouseObj of deerInHouse) {
        if (deerInHouseObj) {
            // Remove from scene
            if (deerInHouseObj.parent) {
                scene.remove(deerInHouseObj);
            }
            // Clean up geometry and materials
            deerInHouseObj.traverse((child) => {
                if (child.geometry) child.geometry.dispose();
                if (child.material) child.material.dispose();
            });
        }
    }
    deerInHouse = []; // Clear the array
    
    // Reset all deer positions (remove current deer and respawn fresh)
    // First, remove all existing deer from scene
    for (const deerObj of deer) {
        if (deerObj) {
            scene.remove(deerObj);
            // Clean up geometry and materials
            deerObj.traverse((child) => {
                if (child.geometry) child.geometry.dispose();
                if (child.material) child.material.dispose();
            });
        }
    }
    deer = []; // Clear the array
    
    // Respawn all deer fresh
    const freshDeerSpawnPositions = [
        { x: 15, z: 15 },
        { x: -15, z: 15 },
        { x: 15, z: -15 },
        { x: -15, z: -15 },
        { x: 0, z: 25 },
        { x: 25, z: 0 },
        { x: -25, z: 0 },
        { x: 20, z: 20 },
        { x: -20, z: 20 },
        { x: 20, z: -20 },
        { x: -20, z: -20 }
    ];
    
    for (let i = 0; i < numDeer; i++) {
        let deerSpawnX = freshDeerSpawnPositions[i % freshDeerSpawnPositions.length].x;
        let deerSpawnZ = freshDeerSpawnPositions[i % freshDeerSpawnPositions.length].z;
        
        if (!isValidDeerPosition(deerSpawnX, deerSpawnZ)) {
            // Try different positions until we find a valid one
            let foundPosition = false;
            for (const attempt of freshDeerSpawnPositions) {
                if (isValidDeerPosition(attempt.x, attempt.z)) {
                    deerSpawnX = attempt.x;
                    deerSpawnZ = attempt.z;
                    foundPosition = true;
                    break;
                }
            }
            
            // If still no valid position, try random positions
            if (!foundPosition) {
                let attempts = 0;
                while (!foundPosition && attempts < 50) {
                    const angle = Math.random() * Math.PI * 2;
                    const distance = 15 + Math.random() * 25;
                    deerSpawnX = Math.cos(angle) * distance;
                    deerSpawnZ = Math.sin(angle) * distance;
                    if (isValidDeerPosition(deerSpawnX, deerSpawnZ)) {
                        foundPosition = true;
                    }
                    attempts++;
                }
            }
        }
        
        // Create new deer
        const deerObj = createDeer(deerSpawnX, deerSpawnZ);
        scene.add(deerObj);
        
        // Initialize deer state in userData
        deerObj.userData = {
            targetX: 0,
            targetZ: 0,
            waitTimer: 0,
            isWaiting: false,
            spawnX: deerSpawnX,
            spawnZ: deerSpawnZ,
            isFleeing: false
        };
        
        // Set initial waypoint
        const initialWaypoint = getDeerWaypoint(deerSpawnX, deerSpawnZ);
        deerObj.userData.targetX = initialWaypoint.x;
        deerObj.userData.targetZ = initialWaypoint.z;
        
        deer.push(deerObj);
    }
}

// Function to hide game over screen and respawn player
function hideGameOverAndRespawn() {
    isGameOver = false;
    const gameOverScreen = document.getElementById('gameOverScreen');
    if (gameOverScreen) {
        gameOverScreen.style.display = 'none';
    }
    // Respawn player at the center of the house, near the doorway
    camera.position.set(0, baseHeight, houseDepth/2 - 2);
}

// Function to respawn player in the house
function respawnPlayer() {
    // Respawn player at the center of the house, near the doorway
    camera.position.set(0, baseHeight, houseDepth/2 - 2); // Inside house, facing doorway
}

// Function to update cars
function updateCars() {
    const currentTime = performance.now();
    
    // If no car exists and cooldown is ready, spawn a new car
    if (currentCar === null) {
        if (nextCarSpawnTime === 0) {
            // First car - spawn immediately
            spawnCar();
            nextCarSpawnTime = currentTime + (Math.random() * 20000 + 10000); // 10-30 seconds
        } else if (currentTime >= nextCarSpawnTime) {
            spawnCar();
            nextCarSpawnTime = currentTime + (Math.random() * 20000 + 10000); // 10-30 seconds
        }
    } else {
        // Move car to the left
        const carSpeed = 0.15; // Speed of the car
        currentCar.position.x -= carSpeed;
        
        // Check for collision with player
        if (checkCarCollision() && !isGameOver) {
            showGameOver();
        }
        
        // Check for collision with deer
        for (let i = deer.length - 1; i >= 0; i--) {
            const deerObj = deer[i];
            if (!deerObj) continue;
            
            if (checkDeerCarCollision(deerObj, currentCar)) {
                // Deer hit by car - create blood particles at deer position
                const bloodParticles = createBloodParticles(deerObj.position.x, deerObj.position.z);
                bloodParticleSystems.push(bloodParticles);
                
                // Remove deer from scene and array (permanent death, no respawn)
                scene.remove(deerObj);
                // Clean up deer geometry and materials
                deerObj.traverse((child) => {
                    if (child.geometry) child.geometry.dispose();
                    if (child.material) child.material.dispose();
                });
                deer.splice(i, 1);
            }
        }
        
        // Remove car when it reaches the left edge of the grass
        if (currentCar.position.x < -grassSize/2 - 5) {
            scene.remove(currentCar);
            currentCar = null;
        }
    }
}

// Day/Night cycle variables
let dayTime = 0; // 0 to 0.5, where 0 = noon (sun highest, blue), 0.5 = midnight (moon highest, black)
let dayNightCycleStarted = false; // Track if day/night cycle has started
// Duration to transition from day to night
// Audio is 97 seconds but speeds up from 1.0x to 2.0x, so we need to complete slightly faster
// to ensure moon reaches highest point when audio finishes
const dayToNightDuration = 69; // Faster transition to sync with audio completion

// Weather system
let currentWeather = 'none'; // 'none', 'rain', 'snow'
let weatherTimer = 0; // Timer until next weather event
let weatherDuration = 0; // Duration of current weather
let weatherStartTime = 0; // Timestamp when weather started (for accurate duration tracking)
const weatherInterval = 30; // Seconds between weather events
const weatherDurationTime = 10; // Duration of weather effect in seconds
let rainParticles = null;
let snowParticles = null;
const originalColors = {
    grass: grassMaterial.color.clone(),
    treeTop: treeTopMaterial.color.clone(),
    bush: bushMaterial.color.clone()
};

// Sun in the sky
const sunGeometry = new THREE.SphereGeometry(2, 16, 16);
const sunMaterial = new THREE.MeshBasicMaterial({ 
    color: 0xFFD700, // Gold/yellow sun
    emissive: 0xFFD700,
    emissiveIntensity: 1.0
});
const sun = new THREE.Mesh(sunGeometry, sunMaterial);
scene.add(sun);

// Moon in the sky
const moonGeometry = new THREE.SphereGeometry(1.8, 16, 16);
const moonMaterial = new THREE.MeshBasicMaterial({ 
    color: 0xE0E0E0, // Light gray moon
    emissive: 0xE0E0E0,
    emissiveIntensity: 0.8
});
const moon = new THREE.Mesh(moonGeometry, moonMaterial);
scene.add(moon);

// Stars (will be added during night)
const stars = [];
const starGeometry = new THREE.SphereGeometry(0.1, 8, 8);
const starMaterial = new THREE.MeshBasicMaterial({ 
    color: 0xFFFFFF,
    emissive: 0xFFFFFF,
    emissiveIntensity: 1.0
});

// Lighting - outdoor lighting with sun
const ambientLight = new THREE.AmbientLight(0xffffff, 0.6); // Will change with day/night
scene.add(ambientLight);

// Main directional light (sunlight/moonlight)
const directionalLight = new THREE.DirectionalLight(0xffffff, 0.8);
directionalLight.castShadow = true;
directionalLight.shadow.mapSize.width = 2048;
directionalLight.shadow.mapSize.height = 2048;
directionalLight.shadow.camera.near = 0.5;
directionalLight.shadow.camera.far = 100;
directionalLight.shadow.camera.left = -50;
directionalLight.shadow.camera.right = 50;
directionalLight.shadow.camera.top = 50;
directionalLight.shadow.camera.bottom = -50;
scene.add(directionalLight);

// Additional fill light for better visibility
const fillLight = new THREE.DirectionalLight(0xffffff, 0.3);
fillLight.position.set(-20, 15, -20);
scene.add(fillLight);

// Function to create rain particle system
function createRainParticles() {
    const rainGeometry = new THREE.BufferGeometry();
    const rainCount = 2000;
    // Each rain drop is a line segment (2 points = 6 values)
    const positions = new Float32Array(rainCount * 6);
    const rainLength = 0.5; // Length of each rain drop line
    
    for (let i = 0; i < rainCount * 6; i += 6) {
        const x = (Math.random() - 0.5) * grassSize * 2;
        const y = Math.random() * 50 + 20;
        const z = (Math.random() - 0.5) * grassSize * 2;
        
        // Start point of rain line
        positions[i] = x;
        positions[i + 1] = y;
        positions[i + 2] = z;
        
        // End point of rain line (below start point)
        positions[i + 3] = x;
        positions[i + 4] = y - rainLength;
        positions[i + 5] = z;
    }
    
    rainGeometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    
    const rainMaterial = new THREE.LineBasicMaterial({
        color: 0x87CEEB,
        transparent: true,
        opacity: 0.6
    });
    
    const rain = new THREE.LineSegments(rainGeometry, rainMaterial);
    return { rain, positions };
}

// Function to create snow particle system
function createSnowParticles() {
    const snowGeometry = new THREE.BufferGeometry();
    const snowCount = 2000;
    const positions = new Float32Array(snowCount * 3);
    const velocities = new Float32Array(snowCount * 3);
    
    for (let i = 0; i < snowCount * 3; i += 3) {
        positions[i] = (Math.random() - 0.5) * grassSize * 2; // X
        positions[i + 1] = Math.random() * 50 + 20; // Y (above ground)
        positions[i + 2] = (Math.random() - 0.5) * grassSize * 2; // Z
        
        velocities[i] = (Math.random() - 0.5) * 0.02; // X velocity
        velocities[i + 1] = -Math.random() * 0.1 - 0.05; // Y velocity (falling)
        velocities[i + 2] = (Math.random() - 0.5) * 0.02; // Z velocity
    }
    
    snowGeometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    
    const snowMaterial = new THREE.PointsMaterial({
        color: 0xFFFFFF,
        size: 0.1,
        transparent: true,
        opacity: 0.8
    });
    
    const snow = new THREE.Points(snowGeometry, snowMaterial);
    // Store velocities in userData for later access
    snow.userData.velocities = velocities;
    return { snow, positions, velocities };
}

// Function to start weather
function startWeather(weatherType) {
    const weatherOverlay = document.getElementById('weatherOverlay');
    
    if (weatherType === 'rain') {
        currentWeather = 'rain';
        weatherDuration = weatherDurationTime;
        weatherStartTime = performance.now(); // Record when weather started
        
        // Create rain particles
        const rainData = createRainParticles();
        rainParticles = rainData.rain;
        scene.add(rainParticles);
        
        // Reduce game saturation by applying filter to renderer canvas
        const canvas = renderer.domElement;
        canvas.style.filter = 'saturate(0.7)';
        
    } else if (weatherType === 'snow') {
        currentWeather = 'snow';
        weatherDuration = weatherDurationTime;
        weatherStartTime = performance.now(); // Record when weather started
        
        // Create snow particles
        const snowData = createSnowParticles();
        snowParticles = snowData.snow;
        scene.add(snowParticles);
        
        // Change ground, bushes, and tree tops to white
        grassMaterial.color.setHex(0xFFFFFF);
        
        for (const treeTop of treeTops) {
            if (treeTop.material) {
                treeTop.material.color.setHex(0xFFFFFF);
            }
        }
        
        for (const bush of bushes) {
            if (bush.material) {
                bush.material.color.setHex(0xFFFFFF);
            }
        }
        
    } else {
        // Clear weather
        currentWeather = 'none';
    }
}

// Function to end weather
function endWeather() {
    const weatherOverlay = document.getElementById('weatherOverlay');
    
    if (currentWeather === 'rain') {
        // Remove rain particles
        if (rainParticles) {
            scene.remove(rainParticles);
            rainParticles.geometry.dispose();
            rainParticles.material.dispose();
            rainParticles = null;
        }
        
        // Restore saturation
        const canvas = renderer.domElement;
        canvas.style.filter = '';
        
    } else if (currentWeather === 'snow') {
        // Remove snow particles
        if (snowParticles) {
            scene.remove(snowParticles);
            snowParticles.geometry.dispose();
            snowParticles.material.dispose();
            snowParticles = null;
        }
        
        // Restore original colors
        grassMaterial.color.copy(originalColors.grass);
        
        for (const treeTop of treeTops) {
            if (treeTop.material) {
                treeTop.material.color.copy(originalColors.treeTop);
            }
        }
        
        for (const bush of bushes) {
            if (bush.material) {
                bush.material.color.copy(originalColors.bush);
            }
        }
    }
    
    currentWeather = 'none';
}

// Function to update weather system
function updateWeather(deltaTime) {
    if (currentWeather === 'none') {
        // No weather active, check timer
        weatherTimer += deltaTime;
        if (weatherTimer >= weatherInterval) {
            // Time for new weather event
            weatherTimer = 0;
            
            // Randomly choose weather: 33% chance each for rain, snow, or none
            const rand = Math.random();
            if (rand < 0.33) {
                startWeather('rain');
            } else if (rand < 0.66) {
                startWeather('snow');
            }
            // else: stay as 'none' (clear weather)
        }
    } else {
        // Weather is active, check duration using actual elapsed time
        const elapsedTime = (performance.now() - weatherStartTime) / 1000; // Convert to seconds
        if (elapsedTime >= weatherDurationTime) {
            // Weather duration expired, end it
            endWeather();
            weatherTimer = 0; // Reset timer for next weather event
        }
    }
    
    // Update rain particles
    if (rainParticles && currentWeather === 'rain') {
        const positions = rainParticles.geometry.attributes.position.array;
        const rainSpeed = 1.5;
        const rainLength = 0.5;
        
        // Update each rain drop (each drop has 2 points: start and end)
        for (let i = 0; i < positions.length; i += 6) {
            // Move both points of the line down
            positions[i + 1] -= rainSpeed; // Start point Y
            positions[i + 4] -= rainSpeed; // End point Y
            
            // Reset if below ground
            if (positions[i + 1] < -5) {
                const x = (Math.random() - 0.5) * grassSize * 2;
                const y = Math.random() * 50 + 20;
                const z = (Math.random() - 0.5) * grassSize * 2;
                
                // Reset start point
                positions[i] = x;
                positions[i + 1] = y;
                positions[i + 2] = z;
                
                // Reset end point
                positions[i + 3] = x;
                positions[i + 4] = y - rainLength;
                positions[i + 5] = z;
            }
        }
        
        rainParticles.geometry.attributes.position.needsUpdate = true;
    }
    
    // Update snow particles
    if (snowParticles && currentWeather === 'snow') {
        const positions = snowParticles.geometry.attributes.position.array;
        const velocities = snowParticles.userData.velocities;
        
        for (let i = 0; i < positions.length; i += 3) {
            // Update position based on velocity
            positions[i] += velocities[i]; // X
            positions[i + 1] += velocities[i + 1]; // Y
            positions[i + 2] += velocities[i + 2]; // Z
            
            // Add slight swaying motion
            velocities[i] += (Math.random() - 0.5) * 0.001;
            velocities[i + 2] += (Math.random() - 0.5) * 0.001;
            
            // Reset if below ground
            if (positions[i + 1] < -5) {
                positions[i] = (Math.random() - 0.5) * grassSize * 2; // X
                positions[i + 1] = Math.random() * 50 + 20; // Y
                positions[i + 2] = (Math.random() - 0.5) * grassSize * 2; // Z
                
                velocities[i] = (Math.random() - 0.5) * 0.02;
                velocities[i + 1] = -Math.random() * 0.1 - 0.05;
                velocities[i + 2] = (Math.random() - 0.5) * 0.02;
            }
        }
        
        snowParticles.geometry.attributes.position.needsUpdate = true;
    }
}

// Function to check if player is near door
function checkDoorProximity() {
    const playerX = camera.position.x;
    const playerZ = camera.position.z;
    const playerRadius = 0.3;
    
    // Door is at doorway (X: -doorwayWidth/2 to +doorwayWidth/2, Z: around houseDepth/2)
    const doorCenterX = 0; // Doorway is centered
    const doorCenterZ = houseDepth/2 - doorThickness/2;
    
    // Calculate distance from player to door center
    const dx = playerX - doorCenterX;
    const dz = playerZ - doorCenterZ;
    const distance = Math.sqrt(dx * dx + dz * dz);
    
    // Check if player is within proximity distance and near the doorway opening
    if (distance < doorProximityDistance && 
        Math.abs(playerX) < doorwayWidth/2 + playerRadius) {
        return true; // Player is near door
    }
    
    return false; // Player is not near door
}

// Function to start music timer
function startMusicTimer() {
    // Only play if music hasn't been played before
    if (musicHasPlayed) {
        return; // Don't play again
    }
    
    // Create audio element if it doesn't exist
    if (!musicTimer) {
        musicTimer = new Audio('assets/music-timer.wav');
        musicTimer.loop = false; // Don't loop
        // Set initial volume from slider or default to 50%
        const volumeSlider = document.getElementById('volumeSlider');
        if (volumeSlider) {
            musicTimer.volume = volumeSlider.value / 100;
        } else {
            musicTimer.volume = 0.5; // Default 50%
        }
        
        // Mark as played when audio ends and enable dark fog + start chase audio
        musicTimer.addEventListener('ended', () => {
            musicHasPlayed = true;
            enableDarkFog();
            startChaseAudio();
        });
    }
    
    // Reset and play
    musicTimer.currentTime = 0;
    musicTimer.playbackRate = musicMinPlaybackRate;
    musicTimer.play().catch(err => {
        console.error('Error playing music:', err);
    });
    
    // Record start time
    musicStartTime = performance.now();
    musicPausedTime = 0; // Reset paused time
    pauseStartTime = 0; // Reset pause start time
    // Mark as played so it won't play again
    musicHasPlayed = true;
}

// Function to update music timer playback rate
function updateMusicTimer() {
    if (!musicTimer || !isGameStarted || isPaused || isGameOver) return;
    
    // Calculate elapsed time since music started, accounting for paused time
    const elapsedTime = (performance.now() - musicStartTime - musicPausedTime) / 1000; // Convert to seconds
    
    // Calculate progress (0 to 1) over the speed-up duration
    const progress = Math.min(elapsedTime / musicSpeedUpDuration, 1.0);
    
    // Linearly interpolate playback rate from min to max
    const currentPlaybackRate = musicMinPlaybackRate + (musicMaxPlaybackRate - musicMinPlaybackRate) * progress;
    
    // Update playback rate
    musicTimer.playbackRate = currentPlaybackRate;
    
    // Update volume based on volume slider if it exists
    const volumeSlider = document.getElementById('volumeSlider');
    if (volumeSlider && musicTimer) {
        const volume = volumeSlider.value / 100;
        musicTimer.volume = volume;
    }
}

// Function to enable dark fog (10 feet visibility)
function enableDarkFog() {
    // Create dark fog that limits visibility to 10 feet
    // Fog near = 0 (starts at camera), fog far = 10 (fully opaque at 10 units)
    scene.fog = new THREE.Fog(0x000000, 0, 10); // Black fog, 10 feet visibility
}

// Function to start chase audio
function startChaseAudio() {
    // Only play if chase audio hasn't been played before
    if (chaseHasPlayed) {
        return; // Don't play again
    }
    
    // Create audio element if it doesn't exist
    if (!chaseAudio) {
        chaseAudio = new Audio('assets/chase.wav');
        chaseAudio.loop = false; // Don't loop
        // Set volume from slider or default to 50%
        const volumeSlider = document.getElementById('volumeSlider');
        if (volumeSlider) {
            chaseAudio.volume = volumeSlider.value / 100;
        } else {
            chaseAudio.volume = 0.5; // Default 50%
        }
        
        // Mark as played when audio ends
        chaseAudio.addEventListener('ended', () => {
            chaseHasPlayed = true;
        });
    }
    
    // Play chase audio
    chaseAudio.play().catch(err => {
        console.error('Error playing chase audio:', err);
    });
    
    // Mark as played so it won't play again
    chaseHasPlayed = true;
    
    // Update volume based on volume slider if it exists
    const volumeSlider = document.getElementById('volumeSlider');
    if (volumeSlider) {
        chaseAudio.volume = volumeSlider.value / 100;
    }
}

// Function to update door animation
function updateDoor(deltaTime) {
    const isPlayerNear = checkDoorProximity();
    
    // Set target rotation based on player proximity
    if (isPlayerNear) {
        targetDoorRotation = -Math.PI / 2; // 90 degrees open (inward/clockwise)
    } else {
        targetDoorRotation = 0; // Closed
    }
    
    // Smoothly animate door rotation
    const rotationDiff = targetDoorRotation - doorRotation;
    if (Math.abs(rotationDiff) > 0.01) {
        // Animate towards target
        doorRotation += Math.sign(rotationDiff) * doorRotationSpeed * deltaTime;
        
        // Clamp to target if very close
        if (Math.abs(rotationDiff) < doorRotationSpeed * deltaTime) {
            doorRotation = targetDoorRotation;
        }
    } else {
        doorRotation = targetDoorRotation;
    }
    
    // Apply rotation to door group (rotate around Y axis)
    doorGroup.rotation.y = doorRotation;
}

// Function to update day/night cycle
function updateDayNightCycle() {
    // Only update if game has started and music timer is running
    if (!isGameStarted || isPaused || isGameOver || !musicTimer) return;
    
    // Calculate elapsed time since music started, accounting for paused time
    const elapsedTime = (performance.now() - musicStartTime - musicPausedTime) / 1000; // Convert to seconds
    
    // Calculate dayTime progress from 0 (day) to 0.5 (night) over dayToNightDuration seconds
    // dayTime = 0 is noon (bright blue sky, sun high)
    // dayTime = 0.5 is midnight (black sky, moon high)
    // Use a slightly faster transition to ensure it completes when audio finishes
    const progress = Math.min(elapsedTime / dayToNightDuration, 1.0);
    dayTime = progress * 0.5; // Transition from 0 to 0.5 (day to night)
    
    // Once it reaches night (0.5), keep it there (no more cycling)
    if (dayTime >= 0.5) {
        dayTime = 0.5;
    }
    
    // Calculate sun and moon positions in a circular path
    // Sun: starts high at noon (0), goes down, then up
    // Moon: starts low at noon (0), goes up, then down
    const radius = 50; // Distance from center
    // Sun angle: at dayTime=0, sun should be at highest (y=+radius)
    // At dayTime=0.5, sun should be at lowest (y=-radius)
    // Start at π/2 (top), go clockwise
    const sunAngle = Math.PI / 2 - dayTime * Math.PI * 2; // Start at top (π/2), go clockwise
    const moonAngle = sunAngle + Math.PI; // Opposite side
    
    // Sun position (circular path)
    sun.position.x = Math.cos(sunAngle) * radius;
    sun.position.y = Math.sin(sunAngle) * radius;
    sun.position.z = 30;
    
    // Moon position (opposite of sun)
    moon.position.x = Math.cos(moonAngle) * radius;
    moon.position.y = Math.sin(moonAngle) * radius;
    moon.position.z = 30;
    
    // Update sky color based on time of day
    // 0.0 = noon (sun highest, bright blue)
    // 0.0 to 0.5 = sun going down, blue gets darker to black
    // 0.5 = midnight (moon highest, black) - stays here
    let skyR, skyG, skyB;
    // Sun going down: blue to black (0 to 0.5)
    const t = dayTime / 0.5; // 0 to 1 (clamped at 1.0 when dayTime >= 0.5)
    // Start with bright blue (135, 206, 235), fade to black (0, 0, 0)
    skyR = 135 - (135 - 0) * t; // 135 to 0
    skyG = 206 - (206 - 0) * t; // 206 to 0
    skyB = 235 - (235 - 0) * t; // 235 to 0
    
    skyColor.setRGB(skyR / 255, skyG / 255, skyB / 255);
    scene.background = skyColor;
    
    // Update lighting based on time of day
    const sunHeight = sun.position.y;
    const isDay = sunHeight > 0;
    
    if (isDay) {
        // Daytime lighting
        ambientLight.intensity = 0.6;
        directionalLight.intensity = 0.8;
        directionalLight.color.setHex(0xFFFFFF);
        fillLight.intensity = 0.3;
    } else {
        // Nighttime lighting
        ambientLight.intensity = 0.2;
        directionalLight.intensity = 0.3;
        directionalLight.color.setHex(0x8888FF); // Bluish moonlight
        fillLight.intensity = 0.1;
    }
    
    // Update directional light position to match sun/moon
    if (isDay) {
        directionalLight.position.copy(sun.position);
    } else {
        directionalLight.position.copy(moon.position);
    }
    
    // Show/hide stars based on night time
    const isNight = dayTime >= 0.4; // Night time (once we're close to or at midnight)
    
    if (isNight && stars.length === 0) {
        // Create stars during night
        for (let i = 0; i < 200; i++) {
            const star = new THREE.Mesh(starGeometry, starMaterial);
            // Random position in sky (far away)
            star.position.set(
                (Math.random() - 0.5) * 200,
                Math.random() * 100 + 20, // High in sky
                (Math.random() - 0.5) * 200
            );
            stars.push(star);
            scene.add(star);
        }
    } else if (!isNight && stars.length > 0) {
        // Remove stars during day
        stars.forEach(star => scene.remove(star));
        stars.length = 0;
    }
}

// Movement controls
const moveSpeed = 0.05;
const sprintSpeed = 0.1; // Faster when sprinting
const lookSpeed = 0.002;
let moveForward = false;
let moveBackward = false;
let moveLeft = false;
let moveRight = false;

// Mouse look
let yaw = 0; // Horizontal rotation
let pitch = 0; // Vertical rotation
let isPointerLocked = false;
let mouseMoveHandler = null;
let ignoreNextMouseMove = false; // Flag to ignore first movement after pointer lock

// Pointer lock for mouse look
const canvas = renderer.domElement;

canvas.addEventListener('click', () => {
    canvas.requestPointerLock();
});

document.addEventListener('pointerlockchange', () => {
    const wasLocked = isPointerLocked;
    isPointerLocked = document.pointerLockElement === canvas;
    
    if (isPointerLocked && !wasLocked) {
        // Set flag to ignore the first movement event after pointer lock
        ignoreNextMouseMove = true;
        
        // Remove old handler if it exists
        if (mouseMoveHandler) {
            document.removeEventListener('mousemove', mouseMoveHandler);
        }
        
        // Create new handler
        mouseMoveHandler = (event) => {
            // Ignore the very first movement event after pointer lock to prevent snapping
            if (ignoreNextMouseMove) {
                ignoreNextMouseMove = false;
                return;
            }
            
            // Get movement delta
            const deltaX = event.movementX || event.mozMovementX || event.webkitMovementX || 0;
            const deltaY = event.movementY || event.mozMovementY || event.webkitMovementY || 0;
            
            // Clamp deltas to prevent snapping from very large movements (e.g., when pointer lock is acquired)
            const maxDelta = 500; // Maximum pixels per frame to prevent snapping
            const clampedDeltaX = Math.max(-maxDelta, Math.min(maxDelta, deltaX));
            const clampedDeltaY = Math.max(-maxDelta, Math.min(maxDelta, deltaY));
            
            if (clampedDeltaX !== 0 || clampedDeltaY !== 0) {
                yaw -= clampedDeltaX * lookSpeed;
                pitch -= clampedDeltaY * lookSpeed;
                
                // Limit vertical look
                pitch = Math.max(-Math.PI / 2, Math.min(Math.PI / 2, pitch));
            }
        };
        
        // Add the handler
        document.addEventListener('mousemove', mouseMoveHandler);
    } else if (!isPointerLocked && wasLocked) {
        // Reset flag when pointer lock is released
        ignoreNextMouseMove = false;
        
        // Remove handler when pointer lock is released
        if (mouseMoveHandler) {
            document.removeEventListener('mousemove', mouseMoveHandler);
            mouseMoveHandler = null;
        }
        
        // If game is started and not already paused, show pause menu when pointer lock is released
        // This handles the case where Escape is pressed to exit pointer lock
        if (isGameStarted && !isPaused) {
            isPaused = true;
            pauseStartTime = performance.now(); // Record when pause started
            
            const mainMenu = document.getElementById('mainMenu');
            const watermark = document.getElementById('watermark');
            if (mainMenu) {
                mainMenu.style.display = 'flex';
            }
            // Show watermark
            if (watermark) {
                watermark.style.display = 'block';
            }
            // Pause music
            if (musicTimer && !musicTimer.paused) {
                musicTimer.pause();
            }
            if (chaseAudio && !chaseAudio.paused) {
                chaseAudio.pause();
            }
        }
    }
});

document.addEventListener('pointerlockerror', () => {
    console.error('Pointer lock failed');
});

// Keyboard controls
document.addEventListener('keydown', (event) => {
    // Don't allow manual restart when game over - wait for auto-respawn
    if (isGameOver) {
        return;
    }
    
    // Don't allow movement when survived or paused
    if (isSurvived || isPaused) {
        // Still allow Escape key to work
        if (event.code !== 'Escape') {
            return;
        }
    }
    
    // Escape key - pause/unpause game
    if (event.code === 'Escape') {
        if (isGameStarted && !isPaused) {
            // Pause the game
            isPaused = true;
            pauseStartTime = performance.now(); // Record when pause started
            
            const mainMenu = document.getElementById('mainMenu');
            const watermark = document.getElementById('watermark');
            if (mainMenu) {
                mainMenu.style.display = 'flex';
            }
            // Show watermark
            if (watermark) {
                watermark.style.display = 'block';
            }
            // Pause music
            if (musicTimer && !musicTimer.paused) {
                musicTimer.pause();
            }
            if (chaseAudio && !chaseAudio.paused) {
                chaseAudio.pause();
            }
            // Exit pointer lock (this will trigger pointerlockchange event which also shows menu)
            if (document.pointerLockElement === canvas) {
                document.exitPointerLock();
            } else {
                // If pointer lock wasn't active, ensure menu is shown
                if (mainMenu) {
                    mainMenu.style.display = 'flex';
                }
                if (watermark) {
                    watermark.style.display = 'block';
                }
            }
        } else if (isGameStarted && isPaused) {
            // Unpause the game
            isPaused = false;
            
            // Accumulate paused time
            if (pauseStartTime > 0) {
                musicPausedTime += performance.now() - pauseStartTime;
                pauseStartTime = 0;
            }
            
            // Hide watermark
            const watermark = document.getElementById('watermark');
            if (watermark) {
                watermark.style.display = 'none';
            }
            // Hide menu
            const mainMenu = document.getElementById('mainMenu');
            if (mainMenu) {
                mainMenu.style.display = 'none';
            }
            
            // Resume music if it exists, is paused, and hasn't finished
            if (musicTimer && musicTimer.paused && musicTimer.currentTime > 0 && musicTimer.currentTime < musicTimer.duration) {
                musicTimer.play().catch(err => {
                    console.error('Error resuming music:', err);
                });
            }
            
            // Resume chase audio if it exists, is paused, and hasn't finished
            if (chaseAudio && chaseAudio.paused && chaseAudio.currentTime > 0 && chaseAudio.currentTime < chaseAudio.duration) {
                chaseAudio.play().catch(err => {
                    console.error('Error resuming chase audio:', err);
                });
            }
            
            // Request pointer lock to resume game
            canvas.requestPointerLock();
        }
        // Prevent default browser behavior
        event.preventDefault();
        return;
    }
    
    // Don't process movement keys if paused or survived
    if (isPaused || isSurvived) {
        return;
    }
    
    switch (event.code) {
        case 'KeyW':
            moveForward = true;
            break;
        case 'KeyS':
            moveBackward = true;
            break;
        case 'KeyA':
            moveLeft = true;
            break;
        case 'KeyD':
            moveRight = true;
            break;
        case 'ShiftLeft':
        case 'ShiftRight':
            // Only allow sprinting if not in cooldown
            if (staminaCooldown <= 0) {
                isSprinting = true;
            }
            break;
    }
});

document.addEventListener('keyup', (event) => {
    // Don't process movement keys if paused or survived
    if (isPaused || isSurvived) {
        return;
    }
    
    switch (event.code) {
        case 'KeyW':
            moveForward = false;
            break;
        case 'KeyS':
            moveBackward = false;
            break;
        case 'KeyA':
            moveLeft = false;
            break;
        case 'KeyD':
            moveRight = false;
            break;
        case 'ShiftLeft':
        case 'ShiftRight':
            isSprinting = false;
            break;
    }
});

// Update camera rotation
function updateCameraRotation() {
    // Don't allow camera rotation when game is over
    if (isGameOver) {
        return;
    }
    
    camera.rotation.order = 'YXZ';
    camera.rotation.y = yaw;
    camera.rotation.x = pitch;
}


// Collision detection - check if position would collide with walls or fence
function checkCollision(newX, newZ) {
    const playerRadius = 0.3; // Player collision radius
    const wallThickness = 0.2;
    const halfThickness = wallThickness / 2;
    
    // Ground boundary collisions - prevent player from leaving game space
    const groundHalfSize = grassSize / 2;
    if (newX + playerRadius > groundHalfSize || 
        newX - playerRadius < -groundHalfSize ||
        newZ + playerRadius > groundHalfSize || 
        newZ - playerRadius < -groundHalfSize) {
        return true; // Collision with ground boundary
    }
    
    // North wall (Z = houseDepth/2 = 10, with doorway opening)
    if (newZ + playerRadius > houseDepth/2 - halfThickness && 
        newZ - playerRadius < houseDepth/2 + halfThickness) {
        // Check if we're NOT in the doorway opening (between -doorwayWidth/2 and doorwayWidth/2)
        if (!(newX > -doorwayWidth/2 && newX < doorwayWidth/2)) {
            // Check if we're within the wall segments
            if ((newX + playerRadius > -houseWidth/2 && newX - playerRadius < -doorwayWidth/2) ||
                (newX + playerRadius > doorwayWidth/2 && newX - playerRadius < houseWidth/2)) {
                return true; // Collision with north wall
            }
        }
    }
    
    // South wall (Z = -houseDepth/2 = -10, full width)
    if (newZ + playerRadius > -houseDepth/2 - halfThickness && 
        newZ - playerRadius < -houseDepth/2 + halfThickness &&
        newX + playerRadius > -houseWidth/2 &&
        newX - playerRadius < houseWidth/2) {
        return true; // Collision with south wall
    }
    
    // East wall (X = houseWidth/2 = 10, full length)
    if (newX + playerRadius > houseWidth/2 - halfThickness && 
        newX - playerRadius < houseWidth/2 + halfThickness &&
        newZ + playerRadius > -houseDepth/2 &&
        newZ - playerRadius < houseDepth/2) {
        return true; // Collision with east wall
    }
    
    // West wall (X = -houseWidth/2 = -10, full length)
    if (newX + playerRadius > -houseWidth/2 - halfThickness && 
        newX - playerRadius < -houseWidth/2 + halfThickness &&
        newZ + playerRadius > -houseDepth/2 &&
        newZ - playerRadius < houseDepth/2) {
        return true; // Collision with west wall
    }
    
    // Fence collisions
    const fenceNorthZ = houseDepth/2 + fenceDistance;
    const fenceSouthZ = -houseDepth/2 - fenceDistance;
    const fenceEastX = houseWidth/2 + fenceDistance;
    const fenceWestX = -houseWidth/2 - fenceDistance;
    const gateWidth = doorwayWidth + 2;
    const gateLeftX = -gateWidth/2;
    const gateRightX = gateWidth/2;
    const fencePostRadius = fencePostSize / 2 + playerRadius;
    
    // North fence (with gate opening)
    if (newZ + playerRadius > fenceNorthZ - fencePostSize/2 && 
        newZ - playerRadius < fenceNorthZ + fencePostSize/2) {
        // Check if we're NOT in the gate opening
        if (!(newX > gateLeftX && newX < gateRightX)) {
            // Check collision with fence posts and rails
            if (newX + playerRadius > fenceWestX && newX - playerRadius < fenceEastX) {
                return true; // Collision with north fence
            }
        }
    }
    
    // South fence
    if (newZ + playerRadius > fenceSouthZ - fencePostSize/2 && 
        newZ - playerRadius < fenceSouthZ + fencePostSize/2 &&
        newX + playerRadius > fenceWestX &&
        newX - playerRadius < fenceEastX) {
        return true; // Collision with south fence
    }
    
    // East fence
    if (newX + playerRadius > fenceEastX - fencePostSize/2 && 
        newX - playerRadius < fenceEastX + fencePostSize/2 &&
        newZ + playerRadius > fenceSouthZ &&
        newZ - playerRadius < fenceNorthZ) {
        return true; // Collision with east fence
    }
    
    // West fence
    if (newX + playerRadius > fenceWestX - fencePostSize/2 && 
        newX - playerRadius < fenceWestX + fencePostSize/2 &&
        newZ + playerRadius > fenceSouthZ &&
        newZ - playerRadius < fenceNorthZ) {
        return true; // Collision with west fence
    }
    
    // Check collision with fence posts (circular collision around posts)
    const postSpacing = fencePostSpacing;
    
    // North side posts
    const northFenceLength = houseWidth + 2 * fenceDistance;
    const northPostCount = Math.floor(northFenceLength / postSpacing) + 1;
    for (let i = 0; i < northPostCount; i++) {
        const postX = -houseWidth/2 - fenceDistance + (i * northFenceLength / Math.max(1, northPostCount - 1));
        // Skip gate area
        if (postX > gateLeftX && postX < gateRightX) continue;
        const distToPost = Math.sqrt((newX - postX) ** 2 + (newZ - fenceNorthZ) ** 2);
        if (distToPost < fencePostRadius) {
            return true;
        }
    }
    
    // South side posts
    const southPostCount = Math.floor(northFenceLength / postSpacing) + 1;
    for (let i = 0; i < southPostCount; i++) {
        const postX = -houseWidth/2 - fenceDistance + (i * northFenceLength / Math.max(1, southPostCount - 1));
        const distToPost = Math.sqrt((newX - postX) ** 2 + (newZ - fenceSouthZ) ** 2);
        if (distToPost < fencePostRadius) {
            return true;
        }
    }
    
    // East side posts
    const eastFenceLength = houseDepth + 2 * fenceDistance;
    const eastPostCount = Math.floor(eastFenceLength / postSpacing) + 1;
    for (let i = 0; i < eastPostCount; i++) {
        const postZ = -houseDepth/2 - fenceDistance + (i * eastFenceLength / Math.max(1, eastPostCount - 1));
        const distToPost = Math.sqrt((newX - fenceEastX) ** 2 + (newZ - postZ) ** 2);
        if (distToPost < fencePostRadius) {
            return true;
        }
    }
    
    // West side posts
    const westPostCount = Math.floor(eastFenceLength / postSpacing) + 1;
    for (let i = 0; i < westPostCount; i++) {
        const postZ = -houseDepth/2 - fenceDistance + (i * eastFenceLength / Math.max(1, westPostCount - 1));
        const distToPost = Math.sqrt((newX - fenceWestX) ** 2 + (newZ - postZ) ** 2);
        if (distToPost < fencePostRadius) {
            return true;
        }
    }
    
    // Gate posts
    const distToGateLeft = Math.sqrt((newX - gateLeftX) ** 2 + (newZ - fenceNorthZ) ** 2);
    const distToGateRight = Math.sqrt((newX - gateRightX) ** 2 + (newZ - fenceNorthZ) ** 2);
    if (distToGateLeft < fencePostRadius || distToGateRight < fencePostRadius) {
        return true;
    }
    
    // Tree collisions
    for (const tree of treePositions) {
        const dx = newX - tree.x;
        const dz = newZ - tree.z;
        const distance = Math.sqrt(dx * dx + dz * dz);
        if (distance < playerRadius + tree.radius) {
            return true; // Collision with tree
        }
    }
    
    return false; // No collision
}

// Movement function with sliding collision
function move() {
    // Don't allow movement when game is over
    if (isGameOver) {
        return;
    }
    
    const direction = new THREE.Vector3();
    
    // Get forward direction
    direction.z = -Math.cos(yaw);
    direction.x = -Math.sin(yaw);
    direction.normalize();
    
    // Calculate right direction for strafing
    const right = new THREE.Vector3();
    right.x = Math.cos(yaw);
    right.z = -Math.sin(yaw);
    right.normalize();
    
    // Calculate desired movement vector
    let moveX = 0;
    let moveZ = 0;
    
    if (moveForward) {
        moveX += direction.x * moveSpeed;
        moveZ += direction.z * moveSpeed;
    }
    if (moveBackward) {
        moveX -= direction.x * moveSpeed;
        moveZ -= direction.z * moveSpeed;
    }
    if (moveRight) {
        moveX += right.x * moveSpeed;
        moveZ += right.z * moveSpeed;
    }
    if (moveLeft) {
        moveX -= right.x * moveSpeed;
        moveZ -= right.z * moveSpeed;
    }
    
    // Check if player is moving
    const isMoving = moveX !== 0 || moveZ !== 0;
    
    // Use sprint speed if sprinting
    const currentSpeed = isSprinting ? sprintSpeed : moveSpeed;
    
    // Scale movement by current speed
    moveX = moveX * (currentSpeed / moveSpeed);
    moveZ = moveZ * (currentSpeed / moveSpeed);
    
    // Update viewbob when moving
    if (isMoving) {
        bobTime += bobSpeed;
        // Use sine wave for smooth bobbing, more intense when sprinting
        const currentBobAmount = isSprinting ? sprintBobAmount : bobAmount;
        const bobOffset = Math.sin(bobTime) * currentBobAmount;
        camera.position.y = baseHeight + bobOffset;
    } else {
        // Reset to base height when not moving
        bobTime = 0;
        camera.position.y = baseHeight;
    }
    
    // Try to move in desired direction
    let newX = camera.position.x + moveX;
    let newZ = camera.position.z + moveZ;
    
    // If there's a collision, try sliding along walls
    if (checkCollision(newX, newZ)) {
        // Try moving only in X direction (slide along Z-axis wall)
        if (!checkCollision(camera.position.x + moveX, camera.position.z)) {
            camera.position.x += moveX;
        }
        // Try moving only in Z direction (slide along X-axis wall)
        else if (!checkCollision(camera.position.x, camera.position.z + moveZ)) {
            camera.position.z += moveZ;
        }
        // If both directions are blocked, don't move
    } else {
        // No collision, move normally
        camera.position.x = newX;
        camera.position.z = newZ;
    }
}

// Function to update FOV based on sprinting
function updateFOV() {
    if (isSprinting) {
        // Smoothly transition to sprint FOV
        camera.fov += (sprintFOV - camera.fov) * 0.1;
    } else {
        // Smoothly transition back to normal FOV
        camera.fov += (normalFOV - camera.fov) * 0.1;
    }
    camera.updateProjectionMatrix();
}

// Function to update stamina
function updateStamina(deltaTime) {
    const isMoving = moveForward || moveBackward || moveLeft || moveRight;
    
    // Update cooldown timer
    if (staminaCooldown > 0) {
        staminaCooldown = Math.max(0, staminaCooldown - deltaTime);
        // Prevent sprinting during cooldown
        if (staminaCooldown > 0) {
            isSprinting = false;
        }
    }
    
    if (isSprinting && isMoving && stamina > 0) {
        // Drain stamina when sprinting
        stamina = Math.max(0, stamina - staminaDrainRate * deltaTime);
        
        // Stop sprinting if stamina is depleted and start cooldown
        if (stamina <= 0) {
            isSprinting = false;
            staminaCooldown = staminaCooldownDuration;
        }
    } else {
        // Regenerate stamina when not sprinting (regenerates even during cooldown)
        stamina = Math.min(maxStamina, stamina + staminaRegenRate * deltaTime);
    }
    
    // Update stamina bar display
    const staminaBarContainer = document.getElementById('staminaBar');
    const staminaBar = document.getElementById('staminaFill');
    
    // Show stamina bar whenever stamina is not full
    if (staminaBarContainer) {
        if (stamina < maxStamina) {
            staminaBarContainer.style.display = 'block';
        } else {
            staminaBarContainer.style.display = 'none';
        }
    }
    
    if (staminaBar) {
        staminaBar.style.width = (stamina / maxStamina * 100) + '%';
    }
}

// Animation loop
let lastTime = performance.now();
function animate() {
    const currentTime = performance.now();
    const deltaTime = (currentTime - lastTime) / 1000; // Convert to seconds
    lastTime = currentTime;
    
    requestAnimationFrame(animate);
    
    // Check if game over has been active for 5 seconds, then auto-respawn
    if (isGameOver && gameOverStartTime > 0) {
        const elapsedTime = (currentTime - gameOverStartTime) / 1000; // Convert to seconds
        if (elapsedTime >= gameOverRespawnDelay) {
            resetGame();
        }
    }
    
    // Check if survival has been active for 5 seconds, then return to main menu
    if (isSurvived && survivedStartTime > 0) {
        const elapsedTime = (currentTime - survivedStartTime) / 1000; // Convert to seconds
        if (elapsedTime >= survivedReturnToMenuDelay) {
            returnToMainMenuFromSurvival();
        }
    }
    
    // Check if player enters house during chase sequence
    if (isGameStarted && !isPaused && !isGameOver && !isSurvived && chaseAudio && !chaseAudio.paused) {
        if (isPlayerInHouse()) {
            showSurvived();
        }
    }
    
    // Check if player enters house while carrying deer (not during chase)
    if (isGameStarted && !isPaused && !isGameOver && !isSurvived && carriedDeer !== null) {
        if (isPlayerInHouse()) {
            placeDeerInHouse();
        }
    }
    
    // Only update game mechanics if game has started, not paused, not game over, and not survived
    if (isGameStarted && !isPaused && !isGameOver && !isSurvived) {
        updateCameraRotation();
        move();
        updateCars();
        updateDeer(deltaTime);
        updateBloodParticles(deltaTime);
        updateDayNightCycle();
        updateFOV();
        updateStamina(deltaTime);
        updateWeather(deltaTime);
        updateDoor(deltaTime);
        updateMusicTimer();
    }
    
    renderer.render(scene, camera);
}

// Handle window resize
window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
});

// Menu house scene setup
let menuHouseScene, menuHouseCamera, menuHouseRenderer, menuHouseGroup;

function createMenuHouse() {
    const canvas = document.getElementById('menuHouseCanvas');
    if (!canvas) return;
    
    // Create separate scene for menu house
    menuHouseScene = new THREE.Scene();
    menuHouseScene.background = null; // Transparent background
    
    // Camera setup
    menuHouseCamera = new THREE.PerspectiveCamera(50, 1, 0.1, 1000);
    menuHouseCamera.position.set(0, 8, 25);
    menuHouseCamera.lookAt(0, 0, 0);
    
    // Renderer setup
    menuHouseRenderer = new THREE.WebGLRenderer({ 
        canvas: canvas,
        antialias: true,
        alpha: true
    });
    menuHouseRenderer.setSize(450, 450);
    menuHouseRenderer.setClearColor(0x000000, 0); // Transparent
    
    // Lighting
    const ambientLight = new THREE.AmbientLight(0xffffff, 0.6);
    menuHouseScene.add(ambientLight);
    
    const directionalLight = new THREE.DirectionalLight(0xffffff, 0.8);
    directionalLight.position.set(10, 15, 10);
    directionalLight.castShadow = false;
    menuHouseScene.add(directionalLight);
    
    // Create house group
    menuHouseGroup = new THREE.Group();
    
    // Scale down the house for menu (house is 20x20, scale to ~6.75x6.75)
    const menuScale = 0.3375;
    const menuHouseWidth = houseWidth * menuScale;
    const menuHouseDepth = houseDepth * menuScale;
    const menuHouseWallHeight = houseWallHeight * menuScale;
    const menuWallThickness = 0.2 * menuScale;
    const menuDoorwayWidth = doorwayWidth * menuScale;
    const menuRoofHeight = 3 * menuScale;
    
    // Wall material
    const wallMaterial = new THREE.MeshStandardMaterial({ 
        color: 0xF5F5DC, // Beige walls
        roughness: 0.9,
        metalness: 0.1
    });
    
    // North wall (with doorway) - split into two segments
    const northWallLeft = new THREE.Mesh(
        new THREE.BoxGeometry((menuHouseWidth - menuDoorwayWidth)/2, menuHouseWallHeight, menuWallThickness),
        wallMaterial
    );
    northWallLeft.position.set(-(menuHouseWidth + menuDoorwayWidth)/4, menuHouseWallHeight/2, menuHouseDepth/2);
    menuHouseGroup.add(northWallLeft);
    
    const northWallRight = new THREE.Mesh(
        new THREE.BoxGeometry((menuHouseWidth - menuDoorwayWidth)/2, menuHouseWallHeight, menuWallThickness),
        wallMaterial
    );
    northWallRight.position.set((menuHouseWidth + menuDoorwayWidth)/4, menuHouseWallHeight/2, menuHouseDepth/2);
    menuHouseGroup.add(northWallRight);
    
    // Door frame (top of doorway)
    const doorFrameTop = new THREE.Mesh(
        new THREE.BoxGeometry(menuDoorwayWidth, 0.3 * menuScale, menuWallThickness),
        wallMaterial
    );
    doorFrameTop.position.set(0, menuHouseWallHeight - 0.15 * menuScale, menuHouseDepth/2);
    menuHouseGroup.add(doorFrameTop);
    
    // South wall
    const southWall = new THREE.Mesh(
        new THREE.BoxGeometry(menuHouseWidth, menuHouseWallHeight, menuWallThickness),
        wallMaterial
    );
    southWall.position.set(0, menuHouseWallHeight/2, -menuHouseDepth/2);
    menuHouseGroup.add(southWall);
    
    // East wall
    const eastWall = new THREE.Mesh(
        new THREE.BoxGeometry(menuWallThickness, menuHouseWallHeight, menuHouseDepth),
        wallMaterial
    );
    eastWall.position.set(menuHouseWidth/2, menuHouseWallHeight/2, 0);
    menuHouseGroup.add(eastWall);
    
    // West wall
    const westWall = new THREE.Mesh(
        new THREE.BoxGeometry(menuWallThickness, menuHouseWallHeight, menuHouseDepth),
        wallMaterial
    );
    westWall.position.set(-menuHouseWidth/2, menuHouseWallHeight/2, 0);
    menuHouseGroup.add(westWall);
    
    // Triangle roof
    const roofMaterial = new THREE.MeshStandardMaterial({ 
        color: 0x8B4513, // Brown roof
        roughness: 0.7,
        metalness: 0.2,
        flatShading: false
    });
    
    const roofGeometry = new THREE.BufferGeometry();
    const vertices = new Float32Array([
        // Front face
        -menuHouseWidth/2, menuHouseWallHeight, -menuHouseDepth/2,
        0, menuHouseWallHeight + menuRoofHeight, -menuHouseDepth/2,
        menuHouseWidth/2, menuHouseWallHeight, -menuHouseDepth/2,
        // Back face
        -menuHouseWidth/2, menuHouseWallHeight, menuHouseDepth/2,
        0, menuHouseWallHeight + menuRoofHeight, menuHouseDepth/2,
        menuHouseWidth/2, menuHouseWallHeight, menuHouseDepth/2,
    ]);
    
    const indices = [
        0, 1, 2,  // Front
        3, 5, 4,  // Back
        0, 3, 4, 0, 4, 1,  // Left
        2, 1, 4, 2, 4, 5,  // Right
        0, 2, 5, 0, 5, 3   // Bottom
    ];
    
    roofGeometry.setAttribute('position', new THREE.BufferAttribute(vertices, 3));
    roofGeometry.setIndex(indices);
    roofGeometry.computeVertexNormals();
    
    const roof = new THREE.Mesh(roofGeometry, roofMaterial);
    menuHouseGroup.add(roof);
    
    menuHouseScene.add(menuHouseGroup);
    
    // Animation loop for rotating house
    function animateMenuHouse() {
        requestAnimationFrame(animateMenuHouse);
        
        if (menuHouseGroup) {
            menuHouseGroup.rotation.y += 0.01; // Slow rotation
        }
        
        if (menuHouseRenderer && menuHouseScene && menuHouseCamera) {
            menuHouseRenderer.render(menuHouseScene, menuHouseCamera);
        }
    }
    
    animateMenuHouse();
}

// Menu button handlers
document.addEventListener('DOMContentLoaded', () => {
    // Create menu house
    createMenuHouse();
    
    const playButton = document.getElementById('playButton');
    const optionsButton = document.getElementById('optionsButton');
    const backButton = document.getElementById('backButton');
    const mainMenu = document.getElementById('mainMenu');
    const optionsMenu = document.getElementById('optionsMenu');
    const volumeSlider = document.getElementById('volumeSlider');
    const volumeValue = document.getElementById('volumeValue');
    
    // Play button - start or unpause the game
    playButton.addEventListener('click', (event) => {
        // Request pointer lock immediately while we have the click event
        // This must happen synchronously as part of the user interaction
        canvas.requestPointerLock();
        
        if (!isGameStarted) {
            // First time starting the game OR starting a new game after survival/death
            // Reset everything for a fresh start
            resetGame();
            
            isGameStarted = true;
            isPaused = false;
            
            // Hide watermark
            const watermark = document.getElementById('watermark');
            if (watermark) {
                watermark.style.display = 'none';
            }
            
            // Hide menu
            mainMenu.style.display = 'none';
            
            // Start music timer (will play from the beginning)
            startMusicTimer();
        } else if (isPaused) {
            // Unpause the game
            isPaused = false;
            
            // Accumulate paused time
            if (pauseStartTime > 0) {
                musicPausedTime += performance.now() - pauseStartTime;
                pauseStartTime = 0;
            }
            
            // Hide watermark
            const watermark = document.getElementById('watermark');
            if (watermark) {
                watermark.style.display = 'none';
            }
            // Hide menu
            mainMenu.style.display = 'none';
            // Resume music if it exists, is paused, and hasn't finished
            if (musicTimer && musicTimer.paused && musicTimer.currentTime > 0 && musicTimer.currentTime < musicTimer.duration) {
                musicTimer.play().catch(err => {
                    console.error('Error resuming music:', err);
                });
            }
            
            // Resume chase audio if it exists, is paused, and hasn't finished
            if (chaseAudio && chaseAudio.paused && chaseAudio.currentTime > 0 && chaseAudio.currentTime < chaseAudio.duration) {
                chaseAudio.play().catch(err => {
                    console.error('Error resuming chase audio:', err);
                });
            }
        }
    });
    
    // Options button - show options menu
    optionsButton.addEventListener('click', () => {
        mainMenu.style.display = 'none';
        optionsMenu.style.display = 'flex';
    });
    
    // Back button - return to main menu
    backButton.addEventListener('click', () => {
        optionsMenu.style.display = 'none';
        mainMenu.style.display = 'flex';
    });
    
    // Volume slider - update display value and music volume
    volumeSlider.addEventListener('input', (e) => {
        const volume = e.target.value;
        volumeValue.textContent = volume + '%';
        // Update music volume in real-time
        if (musicTimer) {
            musicTimer.volume = volume / 100;
        }
        // Update chase audio volume in real-time
        if (chaseAudio) {
            chaseAudio.volume = volume / 100;
        }
    });
});

// Start animation
animate();

