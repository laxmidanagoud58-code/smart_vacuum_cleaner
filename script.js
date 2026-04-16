let running = false;
let startedOnce = false; 

let x = 50, y = 50;
let dustList = [], obstacles = [];
let obstacleSpoken = false;

const robot = document.getElementById("robot");
const status = document.getElementById("status");
const home = document.getElementById("home");

let smartMode = false;

// PATH STORAGE
let pathSteps = [];
let stepIndex = 0;

function speak(msg) {
    speechSynthesis.cancel();
    let s = new SpeechSynthesisUtterance(msg);
    speechSynthesis.speak(s);
}

let rooms = [
    {name:"Living Room", x1:0, y1:0, x2:220, y2:165, cleaned:false, door:{x:220, y:80}},
    {name:"Kitchen", x1:220, y1:0, x2:440, y2:165, cleaned:false, door:{x:440, y:80}},
    {name:"Bedroom", x1:440, y1:0, x2:660, y2:165, cleaned:false, door:{x:500, y:165}},
    {name:"Study Room", x1:330, y1:165, x2:660, y2:330, cleaned:false, door:{x:330, y:210}},
    {name:"Hall", x1:0, y1:165, x2:330, y2:330, cleaned:false, door:{x:110, y:165}}
];

let currentRoom = 0;
let goingDoor = false;

// 🔥 ALL DOORS FROM UI
let doors = [];
document.querySelectorAll(".door").forEach(d => {
    doors.push({
        x: parseInt(d.style.left),
        y: parseInt(d.style.top)
    });
});

// 🔥 OPTIMAL PATH USING DOORS
function createPath(target) {

    let bestStart = null;
    let bestEnd = null;
    let minCost = Infinity;

    for(let d1 of doors) {
        for(let d2 of doors) {

            let cost =
                (x - d1.x)**2 + (y - d1.y)**2 +
                (d1.x - d2.x)**2 + (d1.y - d2.y)**2 +
                (d2.x - target.x)**2 + (d2.y - target.y)**2;

            if(cost < minCost) {
                minCost = cost;
                bestStart = d1;
                bestEnd = d2;
            }
        }
    }

    pathSteps = [
        {x:bestStart.x, y:bestStart.y},
        {x:bestEnd.x, y:bestEnd.y},
        {x:target.x, y:target.y}
    ];

    stepIndex = 0;
}

// Initial Dust
for(let i=0; i<25; i++) {
    createDust(Math.random()*630, Math.random()*300);
}

// Obstacles
for(let i=0; i<6; i++) {
    let ox = Math.random()*600 + 30;
    let oy = Math.random()*280 + 20;
    let o = document.createElement("div");
    o.className = "obstacle";
    o.style.left = ox + "px";
    o.style.top = oy + "px";
    home.appendChild(o);
    obstacles.push({x:ox, y:oy});
}

function addDust(e) {
    let rect = home.getBoundingClientRect();
    createDust(e.clientX - rect.left, e.clientY - rect.top);
}

function createDust(dx, dy) {
    let d = document.createElement("div");
    d.className = "dust";
    d.style.left = dx + "px";
    d.style.top = dy + "px";
    home.appendChild(d);
    dustList.push({x:dx, y:dy, element:d});
}

function startCleaning() {
    if (running) return;
    
    running = true;
    startedOnce = true;
    smartMode = false;
    currentRoom = 0;
    goingDoor = false;
    rooms.forEach(r => r.cleaned = false);
    
    status.innerText = "Status: Cleaning Started";
    cleanAI();
}

function stopCleaning() {
    running = false;
    startedOnce = false; 
    status.innerText = "Status: Stopped";
    speechSynthesis.cancel(); 
}

function keepInside(nx, ny) {
    return {nx: Math.max(0, Math.min(640, nx)), ny: Math.max(0, Math.min(310, ny))};
}

function isObstacle(nx, ny) {
    for(let o of obstacles) {
        if(Math.abs(nx - o.x) < 20 && Math.abs(ny - o.y) < 20) return true;
    }
    return false;
}

function moveTowards(target) {
    let dx = target.x - x, dy = target.y - y;
    let angle = Math.atan2(dy, dx);

    let nx = x + Math.cos(angle) * 2.5;
    let ny = y + Math.sin(angle) * 2.5;

    if(isObstacle(nx, ny)) {
        if(!obstacleSpoken) {
            speak("Obstacle detected");
            obstacleSpoken = true;
        }
        angle += 0.8;
        nx = x + Math.cos(angle) * 2.5;
        ny = y + Math.sin(angle) * 2.5;
    } else obstacleSpoken = false;

    let pos = keepInside(nx, ny);
    x = pos.nx; y = pos.ny;

    robot.style.left = x + "px";
    robot.style.top = y + "px";
}

function getNearestDust() {
    if(dustList.length === 0) return null;
    let nearest = dustList[0];
    let minDist = Infinity;
    for(let d of dustList) {
        let dist = (d.x - x)**2 + (d.y - y)**2;
        if(dist < minDist) {
            minDist = dist;
            nearest = d;
        }
    }
    return nearest;
}

function getDustInRoom(room) {
    return dustList.filter(d => d.x >= room.x1 && d.x <= room.x2 && d.y >= room.y1 && d.y <= room.y2);
}

function cleanAI() {
    if(!running) return;

    // SMART MODE
    if(smartMode) {

        let target = getNearestDust();

        if(target) {

            if(pathSteps.length === 0) {
                createPath(target);
            }

            let step = pathSteps[stepIndex];
            moveTowards(step);

            if(Math.abs(x - step.x) < 7 && Math.abs(y - step.y) < 7) {
                stepIndex++;
            }

            if(stepIndex >= pathSteps.length) {
                target.element.remove();
                dustList.splice(dustList.indexOf(target), 1);
                pathSteps = [];
                stepIndex = 0;
            }

        } else {
            running = false;
            status.innerText = "Status: Area Fully Cleaned";
            speak("Cleaning completed successfully");
        }

        setTimeout(cleanAI, 30);
        return;
    }

    // ROOM MODE
    let room = rooms[currentRoom];
    let rd = getDustInRoom(room);

    if(rd.length > 0 && !goingDoor) {

        let nearest = rd[0];
        let minDist = Infinity;

        for(let d of rd) {
            let dist = (d.x - x)**2 + (d.y - y)**2;
            if(dist < minDist) {
                minDist = dist;
                nearest = d;
            }
        }

        moveTowards(nearest);

        if(Math.abs(x - nearest.x) < 7 && Math.abs(y - nearest.y) < 7) {
            nearest.element.remove();
            dustList.splice(dustList.indexOf(nearest), 1);
        }
    } else {
        if(!room.cleaned) {
            speak(room.name + " is cleaned");
            room.cleaned = true;
            goingDoor = true;
        }

        if(goingDoor && room.door) {
            moveTowards(room.door);
            if(Math.abs(x - room.door.x) < 7 && Math.abs(y - room.door.y) < 7) {
                currentRoom++;
                goingDoor = false;
            }
        }
    }

    if(currentRoom >= rooms.length) {
        smartMode = true;
    }

    setTimeout(cleanAI, 30);
}

setInterval(() => {
    if(dustList.length > 0 && !running && startedOnce) {
        running = true;
        smartMode = true; 
        status.innerText = "Status: Auto-Cleaning New Dust";
        cleanAI();
    }
}, 1500);