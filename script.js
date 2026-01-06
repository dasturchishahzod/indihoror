// ===========================================
// GLOBAL O'ZGARUVCHILAR
// ===========================================
let scene, camera, renderer;
let player, coins = [], monsters = [], items = [];
let score = 0;
let gameActive = false;
let isMobile = /Mobi|Android/i.test(navigator.userAgent);

// Ovoz ob'ektlari
const sounds = {
    ambience: new Audio('assets/sounds/ambience.mp3'),
    coin: new Audio('assets/sounds/coin.mp3'),
    scream: new Audio('assets/sounds/scream.mp3'),
    hit: new Audio('assets/sounds/hit.mp3') // Dushman hujumi ovozi
};

// Default sozlamalar
let settings = {
    ambienceVolume: 0.5,
    gameVolume: 0.7,
    screamVolume: 1.0,
    invertMouseX: false,
    invertMouseY: false,
    mouseSensitivity: 1.0
};

// Inventar va Narsa Yaratish (Crafting)
let inventory = {
    coins: 0,
    items: {} // { 'torch': 1, 'trap': 2 }
};

const craftingRecipes = {
    torch: { cost: 10, name: 'Mash\'ala' },
    trap: { cost: 15, name: 'Tuzoq' }
};

// ===========================================
// THREE.JS BOSHQA ISHLAR (INIT)
// ===========================================
function initThreeJS() {
    // Sahna
    scene = new THREE.Scene();
    scene.background = new THREE.Color(0x020202);
    scene.fog = new THREE.FogExp2(0x020202, 0.08); // Katta va qalin tuman

    // Kamera
    camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 100);
    camera.position.set(0, 1.7, 0); // O'yinchi ko'zi balandligi
    scene.add(camera); // Kamerani sahna elementiga aylantiramiz

    // Renderer
    renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setSize(window.innerWidth, window.innerHeight);
    document.body.appendChild(renderer.domElement);

    // Chiroqlar
    const ambientLight = new THREE.AmbientLight(0x404040, 0.5); // Umumiy yorug'lik
    scene.add(ambientLight);

    const pointLight = new THREE.PointLight(0xffaa00, 1, 15); // O'yinchi atrofida kichik yorug'lik
    camera.add(pointLight); // Kameraga biriktiramiz

    // Atrof-muhit (Skydome/Skybox)
    // Teksturani yuklash va uni sferaga qo'llash
    const textureLoader = new THREE.TextureLoader();
    textureLoader.load('assets/textures/environment.jpg', (texture) => { // Qorong'u o'rmon/g'or teksturasi
        const sphereGeo = new THREE.SphereGeometry(50, 60, 60);
        const sphereMat = new THREE.MeshBasicMaterial({ map: texture, side: THREE.BackSide });
        const skydome = new THREE.Mesh(sphereGeo, sphereMat);
        scene.add(skydome);
    });

    // Yer (Teksturali)
    textureLoader.load('assets/textures/floor.jpg', (texture) => { // Loy/toshli yer teksturasi
        texture.wrapS = THREE.RepeatWrapping;
        texture.wrapT = THREE.RepeatWrapping;
        texture.repeat.set(10, 10); // Takrorlash
        const floorGeo = new THREE.PlaneGeometry(100, 100);
        const floorMat = new THREE.MeshStandardMaterial({ map: texture, roughness: 0.8, metalness: 0.1 });
        const floor = new THREE.Mesh(floorGeo, floorMat);
        floor.rotation.x = -Math.PI / 2;
        floor.position.y = -0.5;
        scene.add(floor);
    });

    // Three.js kontrollerlari (sichqoncha bilan kamera aylantirish)
    controls = new THREE.PointerLockControls(camera, renderer.domElement);
    renderer.domElement.addEventListener('click', () => controls.lock(), false); // Ekran bosilganda boshqaruvni faollashtirish

    window.addEventListener('resize', onWindowResize);
}

// ===========================================
// O'YIN LOGIKASI VA FUNKSIYALARI
// ===========================================
function startGame() {
    document.getElementById('start-menu').style.display = 'none';
    document.getElementById('game-ui').style.display = 'flex';
    if (isMobile) document.getElementById('mobile-controls').style.display = 'flex';

    gameActive = true;
    horrorAmbience.play();
    horrorAmbience.volume = settings.ambienceVolume;

    // O'yin elementlarini yaratish
    for (let i = 0; i < 15; i++) createCoin();
    for (let i = 0; i < 3; i++) createMonster(); // Dastlabki dushmanlar

    animate();
}

function createCoin() {
    const geo = new THREE.SphereGeometry(0.1, 16, 16);
    const mat = new THREE.MeshPhongMaterial({ color: 0xffff00, emissive: 0xaa6600 });
    const c = new THREE.Mesh(geo, mat);
    c.position.set(
        Math.random() * 40 - 20,
        0, // Yerdan sal balandda
        Math.random() * 40 - 20
    );
    scene.add(c);
    coins.push(c);
}

const gltfLoader = new THREE.GLTFLoader();
function createMonster() {
    gltfLoader.load('assets/models/monster.glb', (gltf) => { // 3D maxluq modeli
        const monster = gltf.scene;
        monster.scale.set(0.5, 0.5, 0.5); // Scale to appropriate size
        monster.position.set(
            Math.random() * 50 - 25,
            0,
            Math.random() * 50 - 25
        );
        scene.add(monster);
        monsters.push({
            mesh: monster,
            speed: 0.05 + Math.random() * 0.05,
            health: 100
        });
    }, undefined, (error) => {
        console.error('Maxluq modelini yuklashda xato:', error);
        // Agar model yuklanmasa, oddiy kub maxluq yarating
        const geo = new THREE.BoxGeometry(1, 1, 1);
        const mat = new THREE.MeshBasicMaterial({ color: 0x880000 });
        const monsterMesh = new THREE.Mesh(geo, mat);
        monsterMesh.position.set(Math.random() * 50 - 25, 0, Math.random() * 50 - 25);
        scene.add(monsterMesh);
        monsters.push({
            mesh: monsterMesh,
            speed: 0.05 + Math.random() * 0.05,
            health: 100
        });
    });
}

function createItem(type, position) {
    let mesh;
    if (type === 'torch') {
        const geo = new THREE.CylinderGeometry(0.1, 0.1, 1, 8);
        const mat = new THREE.MeshBasicMaterial({ color: 0xff8800 });
        mesh = new THREE.Mesh(geo, mat);
        // Yana yorug'lik qo'shishingiz mumkin
        const torchLight = new THREE.PointLight(0xffa500, 0.5, 5);
        mesh.add(torchLight);
    } else if (type === 'trap') {
        // Tuzoq modelini yuklash yoki oddiy kub
        const geo = new THREE.BoxGeometry(0.5, 0.1, 0.5);
        const mat = new THREE.MeshBasicMaterial({ color: 0x555555 });
        mesh = new THREE.Mesh(geo, mat);
    }
    
    mesh.position.copy(position);
    scene.add(mesh);
    items.push({ type: type, mesh: mesh });
}

function updateGame() {
    if (!gameActive) return;

    // O'yinchi harakati (W, A, S, D)
    const moveSpeed = 0.1;
    if (keys.w) controls.moveForward(moveSpeed);
    if (keys.s) controls.moveForward(-moveSpeed);
    if (keys.a) controls.moveRight(-moveSpeed);
    if (keys.d) controls.moveRight(moveSpeed);

    // Dushmanlar harakati va to'qnashuvi
    monsters.forEach((monster, index) => {
        const playerPos = camera.position;
        const monsterPos = monster.mesh.position;

        // Dushman o'yinchiga qarab harakat qiladi
        const direction = new THREE.Vector3().subVectors(playerPos, monsterPos).normalize();
        monsterPos.addScaledVector(direction, monster.speed);
        monster.mesh.lookAt(playerPos); // O'yinchiga qarab turish

        // O'yinchiga yetib kelganda o'yin tugashi
        if (playerPos.distanceTo(monsterPos) < 1.5) {
            sounds.hit.play(); // Urundi ovozi
            gameActive = false;
            alert("Sizni tutib olishdi! Tangalar: " + score);
            location.reload(); // O'yinni qayta boshlash
        }
    });

    // Tanga yig'ish
    coins.forEach((c, index) => {
        if (camera.position.distanceTo(c.position) < 1.0) {
            scene.remove(c);
            coins.splice(index, 1);
            score++;
            document.getElementById('score').innerText = score;
            sounds.coin.volume = settings.gameVolume;
            sounds.coin.play();
            createCoin();

            if (score % 5 === 0) showScreamer(); // Har 5-tanga uchun daxshat
            if (score % 10 === 0) createMonster(); // Har 10-tanga uchun yangi dushman
        }
    });

    // Itemlar logikasi (masalan, mash'alani yoqish)
    items.forEach(item => {
        if (item.type === 'torch') {
            // Mash'alani doim o'yinchiga ergashadigan qilish
            item.mesh.position.copy(camera.position).add(camera.getWorldDirection(new THREE.Vector3()).multiplyScalar(0.5));
            item.mesh.position.y -= 0.5; // Qo'lga ushlagandek
        }
    });
}

function showScreamer() {
    sounds.scream.volume = settings.screamVolume;
    sounds.scream.play();
    document.getElementById('screamer').style.display = 'block';
    setTimeout(() => {
        document.getElementById('screamer').style.display = 'none';
    }, 1000);
}

function animate() {
    if (!gameActive) {
        // Agar o'yin aktiv bo'lmasa, faqat renderer ishlasin, updateGame() emas
        renderer.render(scene, camera);
        requestAnimationFrame(animate);
        return;
    }

    updateGame();
    renderer.render(scene, camera);
    requestAnimationFrame(animate);
}

function onWindowResize() {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
}

// ===========================================
// UI VA SOZLAMALAR
// ===========================================
function loadSettings() {
    const savedSettings = localStorage.getItem('gameSettings');
    if (savedSettings) {
        settings = JSON.parse(savedSettings);
        // UI elementlariga yuklash
        document.getElementById('ambience-volume').value = settings.ambienceVolume;
        document.getElementById('game-volume').value = settings.gameVolume;
        document.getElementById('scream-volume').value = settings.screamVolume;
        document.getElementById('invert-mouse-x').checked = settings.invertMouseX;
        document.getElementById('invert-mouse-y').checked = settings.invertMouseY;
        document.getElementById('mouse-sensitivity').value = settings.mouseSensitivity;
    }
}

function saveSettings() {
    settings.ambienceVolume = parseFloat(document.getElementById('ambience-volume').value);
    settings.gameVolume = parseFloat(document.getElementById('game-volume').value);
    settings.screamVolume = parseFloat(document.getElementById('scream-volume').value);
    settings.invertMouseX = document.getElementById('invert-mouse-x').checked;
    settings.invertMouseY = document.getElementById('invert-mouse-y').checked;
    settings.mouseSensitivity = parseFloat(document.getElementById('mouse-sensitivity').value);
    
    localStorage.setItem('gameSettings', JSON.stringify(settings));

    // Ovoz balandligini darhol yangilash
    sounds.ambience.volume = settings.ambienceVolume;
    sounds.coin.volume = settings.gameVolume;
    sounds.scream.volume = settings.screamVolume;
    
    // Joystick sozlamalari (mobil uchun)
    // Bu yerda mobil joystick sozlamalari yangilanadi
}

function updateInventoryUI() {
    const inventoryItemsDiv = document.getElementById('inventory-items');
    inventoryItemsDiv.innerHTML = '<h3>Mavjud narsalar:</h3>';
    for (const item in inventory.items) {
        if (inventory.items[item] > 0) {
            inventoryItemsDiv.innerHTML += `<p>${craftingRecipes[item] ? craftingRecipes[item].name : item}: ${inventory.items[item]} ta</p>`;
        }
    }
    if (Object.keys(inventory.items).every(item => inventory.items[item] === 0)) {
        inventoryItemsDiv.innerHTML += '<p>Inventarda hech narsa yo\'q.</p>';
    }
}

function updateCraftingUI() {
    const craftingRecipesDiv = document.getElementById('crafting-recipes');
    craftingRecipesDiv.innerHTML = '<h3>Narsa Yaratish:</h3>';
    for (const recipeKey in craftingRecipes) {
        const recipe = craftingRecipes[recipeKey];
        craftingRecipesDiv.innerHTML += `
            <button class="craft-btn" data-recipe="${recipeKey}" ${inventory.coins < recipe.cost ? 'disabled' : ''}>
                ${recipe.name} (${recipe.cost} tanga)
            </button>
        `;
    }
    // Craft tugmalariga event listener qo'shish
    document.querySelectorAll('.craft-btn').forEach(button => {
        button.onclick = (e) => {
            const recipeKey = e.target.dataset.recipe;
            craftItem(recipeKey);
        };
    });
}

function craftItem(recipeKey) {
    const recipe = craftingRecipes[recipeKey];
    if (inventory.coins >= recipe.cost) {
        inventory.coins -= recipe.cost;
        inventory.items[recipeKey] = (inventory.items[recipeKey] || 0) + 1;
        document.getElementById('score').innerText = inventory.coins; // Hisobni yangilash
        alert(`${recipe.name} yaratildi!`);
        updateInventoryUI();
        updateCraftingUI();
        // Itemni o'yinchi dunyosida yaratish (agar kerak bo'lsa)
        createItem(recipeKey, camera.position);
    } else {
        alert("Yetarli tanga yo'q!");
    }
}

// ===========================================
// EVENT LISTENERLAR
// ===========================================
const keys = {};
document.addEventListener('keydown', (e) => { keys[e.key.toLowerCase()] = true; });
document.addEventListener('keyup', (e) => { keys[e.key.toLowerCase()] = false; });

document.getElementById('start-game-btn').onclick = startGame;
document.getElementById('settings-btn').onclick = () => {
    document.getElementById('settings-menu').style.display = 'flex';
    document.getElementById('game-ui').style.display = 'none'; // UI ni yashirish
};
document.getElementById('open-settings-from-menu-btn').onclick = () => {
    document.getElementById('start-menu').style.display = 'none';
    document.getElementById('settings-menu').style.display = 'flex';
};
document.getElementById('save-settings-btn').onclick = () => {
    saveSettings();
    document.getElementById('settings-menu').style.display = 'none';
    if(gameActive) document.getElementById('game-ui').style.display = 'flex';
    else document.getElementById('start-menu').style.display = 'flex'; // Agar o'yin boshlanmagan bo'lsa, start menyuga qaytish
};

document.getElementById('basket-btn').onclick = () => {
    document.getElementById('inventory-menu').style.display = 'flex';
    document.getElementById('game-ui').style.display = 'none';
    updateInventoryUI();
    updateCraftingUI();
};
document.getElementById('close-inventory-btn').onclick = () => {
    document.getElementById('inventory-menu').style.display = 'none';
    document.getElementById('game-ui').style.display = 'flex';
};

// ===========================================
// MOBIL JOYISTIK NAZORATI (Sodda versiya)
// ===========================================
if (isMobile) {
    let leftJoystick = { active: false, startX: 0, startY: 0, currentX: 0, currentY: 0 };
    let rightJoystick = { active: false, startX: 0, startY: 0, currentX: 0, currentY: 0 };

    document.getElementById('joystick-left').addEventListener('touchstart', (e) => {
        leftJoystick.active = true;
        leftJoystick.startX = e.touches[0].clientX;
        leftJoystick.startY = e.touches[0].clientY;
    });

    document.getElementById('joystick-left').addEventListener('touchmove', (e) => {
        if (!leftJoystick.active) return;
        leftJoystick.currentX = e.touches[0].clientX - leftJoystick.startX;
        leftJoystick.currentY = e.touches[0].clientY - leftJoystick.startY;

        // Harakat tezligini joystick siljishiga qarab o'rnating
        const threshold = 20; // minimal siljish
        keys.w = leftJoystick.currentY < -threshold;
        keys.s = leftJoystick.currentY > threshold;
        keys.a = leftJoystick.currentX < -threshold;
        keys.d = leftJoystick.currentX > threshold;
    });

    document.getElementById('joystick-left').addEventListener('touchend', () => {
        leftJoystick.active = false;
        keys.w = keys.s = keys.a = keys.d = false; // Tugmalarni bo'shatish
    });

    // O'ng joystick (kamera aylantirish)
// O'ng joystick (Kamera aylantirish) davomi
    document.getElementById('joystick-right').addEventListener('touchmove', (e) => {
        if (!rightJoystick.active) return;
        
        const deltaX = (e.touches[0].clientX - rightJoystick.startX) * 0.005 * settings.mouseSensitivity;
        const deltaY = (e.touches[0].clientY - rightJoystick.startY) * 0.005 * settings.mouseSensitivity;

        // Kamerani aylantirish (Teskari o'q sozlamalarini hisobga olgan holda)
        const factorX = settings.invertMouseX ? -1 : 1;
        const factorY = settings.invertMouseY ? -1 : 1;

        camera.rotation.y -= deltaX * factorX;
        camera.rotation.x -= deltaY * factorY;

        // Kamerani vertikal cheklash (tepaga/pastga juda ko'p qayrilib ketmaslik uchun)
        camera.rotation.x = Math.max(-Math.PI/2, Math.min(Math.PI/2, camera.rotation.x));

        // Start pozitsiyasini yangilash (silliq harakat uchun)
        rightJoystick.startX = e.touches[0].clientX;
        rightJoystick.startY = e.touches[0].clientY;
    });

    document.getElementById('joystick-right').addEventListener('touchend', () => {
        rightJoystick.active = false;
    });
}

// ===========================================
// O'YINNI OPTIMALLASHTIRISH VA YAKUNLASH
// ===========================================

// Pointer Lock (Sichqonchani o'yin ichida qulflash)
if (!isMobile) {
    document.addEventListener('pointerlockchange', () => {
        if (document.pointerLockElement === renderer.domElement) {
            console.log("Sichqoncha qulflandi");
        } else {
            console.log("Sichqoncha bo'shatildi");
            // Agar o'yin davomida bo'lsa, pauza menyusini chiqarish mumkin
        }
    });
}

// O'yin yuklanganda sozlamalarni yuklash
window.onload = () => {
    initThreeJS();
    loadSettings();
    document.getElementById('start-menu').style.display = 'flex';
};

// Xatoliklarni ushlash
window.onerror = function(msg, url, lineNo, columnNo, error) {
    console.error('Xato yuz berdi: ' + msg + '\nFayl: ' + url + '\nQator: ' + lineNo);
    return false;
};

// Inventardagi tangalarni asosiy hisob bilan bog'lash
setInterval(() => {
    inventory.coins = score;
}, 100);