(function(){
var A={"Roulette": "r", "Blackjack": "bj", "Baccarat": "bc", "Card Table": "ct", "Dragon Tiger": "dt", "Andar Bahar": "ab", "Hit Slot 2026": "hs", "Flame Wins": "fwn", "Triple Gold Deluxe": "tgd", "Sport Betting": "spb", "Top Fire 5": "tf", "Chicken Roast": "cr", "Flame Classic": "fc", "Habesha Fortune": "hb", "Safari King": "sk", "Thunder Olympus": "ol", "Triple Gold": "tg", "Buffalo Plains": "bp", "Aztec Gold 2": "ag", "Hot Streak": "hst", "Golden Bells": "gb", "Fox Hot 20": "fx", "Mother Hen 2": "mh", "Coin Hen": "chn", "Hen Fruits": "hnf", "Number Game": "ng", "Plinko": "pl", "Mines": "mi", "Penalty Streak": "ps", "Fruits Rush": "fr", "Fruit Wilds": "fw", "Fire Fruits 5": "f5", "Lucky Clover 5": "lc", "777 Slots": "s77", "Royal Bags": "rb", "Sunshine Fruits": "sf", "Meda Fortune": "mf", "Strike 777": "s7", "Royal Crown": "rcr", "Book of Dunes": "bd", "Keno": "ke", "Fast Keno": "fk", "Insta Keno": "ik", "Power Keno": "pk", "Super Keno": "sker", "Lucky Wheel": "lw", "Bingo": "bi", "Chicken Road": "chr", "Rabbit Road": "rr", "Road Hen": "rh", "Road Hen 2": "r2", "Boom Ladder": "bl", "Fish": "fi", "Coin Flip": "cf", "Penalty": "pe", "Dice": "di", "Inferno Streak": "in", "Aviator": "av", "Rocket": "rk", "Jet": "jt", "High Flyer": "hf", "Boom Game": "bm", "Sky Pilot": "sp", "Crash": "cs", "Gold 888": "g8", "Coin Hen 5": "ch", "Royal Coins 5": "rc", "Fruity Fortune": "ff"},norm=function(s){return s.toLowerCase().replace(/[^a-z0-9]/g,"")},M={};
Object.keys(A).forEach(function(n){M[norm(n)]=A[n]});
[["Aztec Gold","ag"],["Flame Classics","fc"],["Chicken Road 2","chr"],["777 Slot","s77"],["Sports Betting","spb"],["Mega Fruit 777","s77"],["Fire Fruit 5","f5"],["Fruity Wilds","fw"],["Sizzling Fruits","sf"],["Hot Strike 7","s7"],["Penalty Kick","ps"],["Habesha Fortune 5","hb"],["Mother Hen","mh"],["Foxy Hot 20","fx"]].forEach(function(p){M[norm(p[0])]=p[1]});
M["ሜዳፎርቹን"]="mf";
var NEW={"Plinko":"x_pinko","Pinko":"x_pinko","Hazard Arena":"x_hazard","Penalty Shootout":"x_penalty","Abyssinian Lion":"x_lion","እንቁጣጣሽ":"x_enkutatash","Sky Masters":"x_sky","Drone Arena":"x_drone","Undead Swarm":"x_undead","Mini Circuit Race":"x_circuit","River Regatta":"x_regatta"};
norm=function(s){return s.trim()==="ሜዳ ፎርቹን"?"ሜዳፎርቹን":s.toLowerCase().replace(/[^a-z0-9]/g,"")||"-"};
function paint(){document.querySelectorAll("#game-grid .game-card").forEach(function(c){
 var n=c.querySelector(".game-name"),t=c.querySelector(".game-thumb");if(!n||!t||t.querySelector(".tl-art"))return;
 var k=NEW[n.textContent.trim()]||M[norm(n.textContent)];if(!k)return;
 var i=new Image();i.className="tl-art";i.alt="";i.onerror=function(){i.remove();c.classList.remove("tl")};
 i.src="tolo_art/"+k+".jpg";t.appendChild(i);c.classList.add("tl")})}
/* recent wins strip: same (new) cover as the game card. Real wins only, from the server. */
function artKey(s){var t=String(s||"").replace(/^[^A-Za-z0-9\u1200-\u137F]+/,"").trim();return NEW[t]||M[norm(t)]}
function paintWins(){document.querySelectorAll("#wins-track-inner .win-chip").forEach(function(c){
 var n=c.querySelector(".win-game"),t=c.querySelector(".win-thumb");if(!n||!t||t.dataset.tl)return;t.dataset.tl="1";
 var k=artKey(n.textContent);if(!k)return;
 t.style.setProperty("background-image","url('tolo_art/"+k+".jpg')","important");t.textContent="";c.classList.add("has-cover","tl-win")});
 document.querySelectorAll("#wins-track-inner .win-chip .amt").forEach(function(a){if(!a.dataset.tlE){a.dataset.tlE="1";a.textContent=a.textContent.replace(/^\s*Br\s*/i,"ETB ")}})}
function paintSlides(){document.querySelectorAll(".kn-slide.win").forEach(function(s){
 var n=s.querySelector(".kn-where b"),t=s.querySelector(".kn-thumb");if(!n||!t||t.dataset.tl)return;t.dataset.tl="1";
 var k=artKey(n.textContent);if(!k)return;t.style.setProperty("background-image","url('tolo_art/"+k+".jpg')","important");t.textContent=""})}
function wins(){var w=document.getElementById("wins-track-inner");if(w){new MutationObserver(paintWins).observe(w,{childList:true,subtree:true});paintWins()}
 var p=document.getElementById("page-lobby");if(p){new MutationObserver(paintSlides).observe(p,{childList:true,subtree:true});paintSlides()}}
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",wins);else wins();
function start(){
 var g=document.getElementById("game-grid");
 if(g){new MutationObserver(paint).observe(g,{childList:true,subtree:true});paint()}
 var SI={home:"🏠",games:"🎮",marketplace:"🛍️",sports:"⚽",deposit:"💳",withdraw:"💸",wallet:"📜",leaderboard:"🏆",invite:"👥",profile:"👤",support:"💬"};
 document.querySelectorAll("#side-nav [data-key]").forEach(function(b){var i=b.querySelector(".ico");if(!i||b.dataset.tlI)return;b.dataset.tlI="1";var s=document.createElement("span");s.className="tl-emoji";s.textContent=SI[b.dataset.key]||"•";i.replaceWith(s)});
 document.querySelectorAll("#side-nav [data-key=leaderboard] span:not(.tl-emoji)").forEach(function(s){s.textContent=s.textContent.replace(/^[^A-Za-z\u1200-\u137F]+/,"")});
 var QI={wheel:"🎡",shamo:"🎁",wallet:"🎟️",profile:"👑"};
 document.querySelectorAll(".quick-cabinet-btn").forEach(function(b){var i=b.querySelector(".ico");if(!i||b.dataset.tlI||b.id==="pg-support-fab")return;var e=QI[b.dataset.quickPage];if(!e)return;b.dataset.tlI="1";var s=document.createElement("span");s.className="tl-emoji";s.textContent=e;i.replaceWith(s)});
 document.addEventListener("click",function(e){var b=e.target.closest&&e.target.closest(".pm-btn");if(!b)return;var k=b.dataset.pm;
  if(k==="deposit"){var d=document.querySelector('#side-nav [data-key="deposit"]');if(d)d.click();else goToPage("wallet")}
  else if(k==="invite")goToPage("invite");else if(k==="vip")goToPage("profile");else if(k==="wheel")goToPage("wheel");
  else if(k==="shamo"){goToPage("lobby");var q=document.querySelector('.quick-cabinet-btn[data-quick-page="shamo"]');if(q)q.click()}});
}
/* games open clean: nav hidden inside a game; the old in-page design never shows under a full-screen game while it loads;
   a game that finishes loading after the player left is closed; connection problems get a clear message + Retry */
var UI=/^page-(lobby|wallet|profile|invite|marketplace|promotions|sports|leaderboard|terms|privacy|admin)$/,OV={"andarbahar": "ab-overlay", "baccarat": "bc-overlay", "blackjack": "bj-overlay", "slot_19": "bod-overlay", "card": "ct-overlay", "chicken": "cr-overlay", "circuit": "mcr-overlay", "slot_30": "ch5-overlay", "coinflip": "cf-overlay", "dragontiger": "dt-overlay", "drone": "dr-overlay", "fish": "fish-overlay", "slot_12": "ff-overlay", "slot_03": "g8-overlay", "hazard": "hz-overlay", "highflyer": "hfb-overlay", "inferno": "inf-overlay", "slot_04": "lc-overlay", "slot_22": "mf-overlay", "slot_27": "mh-overlay", "slot_25": "ol-overlay", "plinko": "pk-overlay", "rabbit": "rr-overlay", "regatta": "rg-overlay", "roadhen": "rh-overlay", "roadhen2": "rh2-overlay", "roulette": "rt-overlay", "slot_13": "rb-overlay", "slot_16": "rc5-overlay", "slot_11": "rc-overlay", "slot_09": "sk-overlay", "skymasters": "skm-overlay", "slot_17": "s7-overlay", "slot_15": "ss-overlay", "slot_08": "tf5-overlay", "slot_36": "tg-overlay", "undead": "ud-overlay"};
function active(){var a=document.querySelector(".page.active");return a?a.id:""}
function watchGames(){var pages=document.getElementById("pages");if(!pages)return;
 function mode(){var a=active();document.body.classList.toggle("tl-game",!!a&&!UI.test(a));
  document.body.classList.toggle("tl-full",!!OV[a.slice(5)]);watchOpening()}
 new MutationObserver(mode).observe(pages,{attributes:true,attributeFilter:["class"],subtree:true,childList:true});mode();
 new MutationObserver(function(list){list.forEach(function(m){m.addedNodes.forEach(function(n){
  if(!n.id||!/-overlay$/.test(n.id)||!n.querySelector||!n.querySelector("iframe"))return;
  var a=active(),want=OV[a.slice(5)];if(UI.test(a)||(want&&want!==n.id))goToPage(a.slice(5));else opened=true})})}).observe(document.body,{childList:true})}
/* connection problems never reveal an old screen */
var TXT={retry:"🔄 እንደገና ሞክር · Retry",back:"← ወደ መነሻ · Home",msg:"⚠️ ግንኙነት ችግር አለ። ኢንተርኔትዎን አይተው እንደገና ይሞክሩ።\nConnection problem — please try again."};
function errBox(host,onRetry,onBack){if(host.querySelector(".tl-err"))return;var d=document.createElement("div");d.className="tl-err";
 var p=document.createElement("p");p.textContent=TXT.msg;d.appendChild(p);
 var r=document.createElement("button");r.type="button";r.textContent=TXT.retry;r.onclick=onRetry;d.appendChild(r);
 if(onBack){var b=document.createElement("button");b.type="button";b.className="alt";b.textContent=TXT.back;b.onclick=onBack;d.appendChild(b)}
 host.appendChild(d)}
function watchStart(){var L=document.getElementById("loading");if(!L)return;
 setTimeout(function(){var C=document.getElementById("content");if(getComputedStyle(L).display!=="none"&&(!C||getComputedStyle(C).display==="none"))errBox(L,function(){location.reload()},null)},25000)}
var gameTimer=null,gameKey="",opened=false,startedAt=0;
function toast(msg){var d=document.createElement("div");d.className="tl-toast";d.textContent=msg;document.body.appendChild(d);setTimeout(function(){d.remove()},4500)}
function watchOpening(){var a=active(),key=a.slice(5);
 if(!document.body.classList.contains("tl-full")){clearTimeout(gameTimer);
  if(gameKey&&!opened&&Date.now()-startedAt<20000&&UI.test(a))toast("⚠️ ጨዋታው አልተከፈተም — ግንኙነትዎን ያረጋግጡ\nThe game could not open — check your connection");
  gameKey="";return}
 if(gameKey===key)return;gameKey=key;opened=false;startedAt=Date.now();clearTimeout(gameTimer);
 gameTimer=setTimeout(function(){var ov=document.getElementById(OV[key]);if(ov&&ov.querySelector("iframe"))return;
  var host=document.getElementById(a);if(!host||active()!==a)return;
  errBox(host,function(){var e=host.querySelector(".tl-err");if(e)e.remove();gameKey="";goToPage("lobby");setTimeout(function(){goToPage(key)},60)},function(){goToPage("lobby")})},12000)}
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",watchGames);else watchGames();
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",watchStart);else watchStart();
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",start);else start();
})();
