import { startGame } from "./game.js";

const $ = (id) => document.getElementById(id);

const ui = {
  title: $("title-screen"),
  shop: $("shop-screen"),
  result: $("result-screen"),
  hud: $("hud"),
  mobile: $("mobile-controls"),
  start: $("start-button"),
  titleShop: $("title-shop-button"),
  shopBack: $("shop-back"),
  shopDeploy: $("shop-deploy"),
  resultShop: $("result-shop"),
  resultRetry: $("result-retry"),
  toast: $("toast")
};

const game = startGame({
  canvas: $("game-canvas"),
  ui,
  onHud(data) {
    $("hud-credits").textContent = data.credits;
    $("shop-credits").textContent = data.credits;
    $("hp-value").textContent = Math.ceil(data.hp);
    $("energy-value").textContent = Math.ceil(data.energy);
    $("hp-bar").style.width = `${data.hp}%`;
    $("energy-bar").style.width = `${data.energy}%`;
    $("objective-text").textContent = `機械を無効化する ${data.disabled} / ${data.total}`;
    $("weapon-status").textContent = data.energy < 18 ? "RECHARGING" : "READY";
    $("power-level").textContent = `LEVEL ${data.upgrades.power}`;
    $("range-level").textContent = `LEVEL ${data.upgrades.range}`;
    $("energy-level").textContent = `LEVEL ${data.upgrades.energy}`;
    $("buy-power").disabled = data.credits < game.costs.power || data.upgrades.power >= 5;
    $("buy-range").disabled = data.credits < game.costs.range || data.upgrades.range >= 5;
    $("buy-energy").disabled = data.credits < game.costs.energy || data.upgrades.energy >= 5;
    $("buy-power").innerHTML = data.upgrades.power >= 5 ? "MAX" : `購入 <span>${game.costs.power} CR</span>`;
    $("buy-range").innerHTML = data.upgrades.range >= 5 ? "MAX" : `購入 <span>${game.costs.range} CR</span>`;
    $("buy-energy").innerHTML = data.upgrades.energy >= 5 ? "MAX" : `購入 <span>${game.costs.energy} CR</span>`;
  },
  onResult(result) {
    $("result-title").textContent = result.success ? "MISSION COMPLETE" : "MISSION FAILED";
    $("result-text").textContent = result.success
      ? "エリア内の機械群を無効化した。次の作戦に向けて装備を整えよう。"
      : "耐久値が尽きた。装備を見直して再出撃しよう。";
    $("result-reward").textContent = `${result.reward} CR`;
    ui.result.classList.remove("hidden");
  },
  onToast(message) {
    ui.toast.textContent = message;
    ui.toast.style.opacity = "1";
    clearTimeout(window.__toastTimer);
    window.__toastTimer = setTimeout(() => ui.toast.style.opacity = "0", 1300);
  }
});

function showTitle() {
  ui.title.classList.remove("hidden");
  ui.shop.classList.add("hidden");
  ui.result.classList.add("hidden");
  ui.hud.classList.add("hidden");
  ui.mobile.classList.add("hidden");
}
let shopReturnScreen = "title";
function showShop(fromGame = false) {
  shopReturnScreen = fromGame ? "result" : "title";
  game.pause();
  ui.title.classList.add("hidden");
  ui.result.classList.add("hidden");
  ui.hud.classList.add("hidden");
  ui.mobile.classList.add("hidden");
  ui.shop.classList.remove("hidden");
  game.refreshHud();
  $("shop-message").textContent = fromGame ? "装備を整えて再出撃できます。" : "初期クレジットで装備を確認できます。";
}
function deploy() {
  ui.title.classList.add("hidden");
  ui.shop.classList.add("hidden");
  ui.result.classList.add("hidden");
  ui.hud.classList.remove("hidden");
  if (game.isTouch) ui.mobile.classList.remove("hidden");
  game.start();
}
ui.start.addEventListener("click", deploy);
ui.titleShop.addEventListener("click", () => showShop(false));
ui.shopBack.addEventListener("click", () => {
  ui.shop.classList.add("hidden");
  if (shopReturnScreen === "result") ui.result.classList.remove("hidden");
  else showTitle();
});
ui.shopDeploy.addEventListener("click", deploy);
ui.resultShop.addEventListener("click", () => showShop(true));
ui.resultRetry.addEventListener("click", () => {
  ui.result.classList.add("hidden");
  ui.hud.classList.remove("hidden");
  if (game.isTouch) ui.mobile.classList.remove("hidden");
  game.restart();
});
$("buy-power").addEventListener("click", () => game.buy("power"));
$("buy-range").addEventListener("click", () => game.buy("range"));
$("buy-energy").addEventListener("click", () => game.buy("energy"));
$("mobile-emp").addEventListener("pointerdown", (e) => { e.preventDefault(); game.fireEMP(); });
$("mobile-jump").addEventListener("pointerdown", (e) => { e.preventDefault(); game.jump(); });

showTitle();
