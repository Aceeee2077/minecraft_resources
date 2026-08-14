const fallbackResources = [
  { id: "create", slug: "create", name: "Create", type: "mod", typeLabel: "模组", image: "assets/img/lumina-realm.png", author: "simibubi", description: "用齿轮、传送带与自动化系统，让机械创造力真正进入 Minecraft。", downloads: 80400000, versions: "1.20.1 · 1.21.1", loader: "Forge · NeoForge", category: "技术", sourceUrl: "https://modrinth.com/mod/create" },
  { id: "sodium", slug: "sodium", name: "Sodium", type: "mod", typeLabel: "模组", image: "assets/img/rainveil-forest.png", author: "CaffeineMC", description: "现代渲染优化模组，显著提升帧率并改善微卡顿。", downloads: 156200000, versions: "1.20.6 · 1.21.x", loader: "Fabric · NeoForge", category: "优化", sourceUrl: "https://modrinth.com/mod/sodium" },
  { id: "iris", slug: "iris", name: "Iris Shaders", type: "mod", typeLabel: "模组", image: "assets/img/aurora-skies.png", author: "IrisShaders", description: "为 Fabric 带来现代光影支持，并与 Sodium 共同提供流畅体验。", downloads: 98700000, versions: "1.20.1 · 1.21.x", loader: "Fabric · NeoForge", category: "优化", sourceUrl: "https://modrinth.com/mod/iris" },
  { id: "better-mc", slug: "better-mc", name: "Better MC", type: "modpack", typeLabel: "整合包", image: "assets/img/neon-horizon.png", author: "LunaPixelStudios", description: "探索更完整的主世界、全新生物群系、地牢与冒险内容。", downloads: 27800000, versions: "1.20.1 · 1.21.1", loader: "Fabric · Forge", category: "冒险", sourceUrl: "https://modrinth.com/modpack/better-mc" },
  { id: "aurora", slug: "aurora", name: "Aurora Skies", type: "shader", typeLabel: "光影", image: "assets/img/aurora-skies.png", author: "Nexus Labs", description: "电影感极光、柔和体积云与清澈水面，为夜晚注入光彩。", downloads: 12600000, versions: "1.19.x – 1.21.x", loader: "Iris · OptiFine", category: "电影感", sourceUrl: "https://modrinth.com/shader" },
  { id: "ember", slug: "ember-depths", name: "Ember Depths", type: "shader", typeLabel: "光影", image: "assets/img/ember-depths.png", author: "Nexus Labs", description: "强化洞穴阴影、岩浆辉光与薄雾层次，适合地下探索。", downloads: 9400000, versions: "1.18.x – 1.21.x", loader: "Iris · OptiFine", category: "写实", sourceUrl: "https://modrinth.com/shader" },
  { id: "barebones", slug: "bare-bones", name: "Bare Bones", type: "resourcepack", typeLabel: "资源包", image: "assets/img/rainveil-forest.png", author: "RobotPantaloons", description: "明快、简洁又忠于原版宣传片气质的轻量视觉风格。", downloads: 18900000, versions: "1.20.x · 1.21.x", loader: "原版", category: "简约", sourceUrl: "https://modrinth.com/resourcepack/bare-bones" }
];

const API_URL = "https://api.modrinth.com/v2/search";
const TYPE_PAGE_SIZE = 6;
const SEARCH_PAGE_SIZE = 18;
const typeOrder = ["mod", "modpack", "shader", "resourcepack"];
const typeNames = { mod: "模组", modpack: "整合包", shader: "光影", resourcepack: "资源包" };
const typeRoutes = { mod: "mod", modpack: "modpack", shader: "shader", resourcepack: "resourcepack" };
const categoryNames = { technology: "技术", optimization: "优化", adventure: "冒险", magic: "魔法", utility: "实用", worldgen: "世界生成", decoration: "装饰", combat: "战斗", multiplayer: "多人", realistic: "写实", "vanilla-like": "原版风格", vanilla_like: "原版风格", themed: "主题" };
const knownLoaders = ["fabric", "forge", "neoforge", "quilt", "iris", "optifine"];
const fallbackImages = { mod: "assets/img/lumina-realm.png", modpack: "assets/img/neon-horizon.png", shader: "assets/img/aurora-skies.png", resourcepack: "assets/img/rainveil-forest.png" };

const states = Object.fromEntries(typeOrder.map((type) => [type, { items: [], offset: 0, total: 0, loading: false, request: 0 }]));
const searchState = { items: [], offset: 0, total: 0, loading: false, request: 0, query: "" };
const search = document.querySelector("#heroSearch");
const form = document.querySelector(".hero-search");
const searchSection = document.querySelector("#search-results");
const searchGrid = document.querySelector("#searchGrid");
const searchStatus = document.querySelector("#searchStatus");
const searchEmpty = document.querySelector("#searchEmpty");
const searchLoadMore = document.querySelector("[data-load-search]");
const dialog = document.querySelector("#resourceDialog");
const dialogContent = document.querySelector("#dialogContent");
const toast = document.querySelector(".toast");
const launchScreen = document.querySelector("#launchScreen");
const enterSite = document.querySelector("#enterSite");
const gatedRegions = [document.querySelector(".site-header"), document.querySelector("main"), document.querySelector("footer")];

function enterResourceHub() {
  if (launchScreen.hidden || launchScreen.classList.contains("is-exiting")) return;
  enterSite.disabled = true;
  launchScreen.classList.add("is-exiting");
  window.setTimeout(() => {
    launchScreen.hidden = true;
    document.body.classList.remove("launch-active");
    gatedRegions.forEach((region) => {
      region.removeAttribute("inert");
      region.removeAttribute("aria-hidden");
    });
    window.location.hash = "discover";
    document.querySelector("#discover").scrollIntoView({ block: "start" });
    document.querySelector("#heroSearch").focus({ preventScroll: true });
  }, 650);
}

enterSite.addEventListener("click", enterResourceHub);

function escapeHTML(value = "") {
  return String(value).replace(/[&<>'"]/g, (character) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "'": "&#39;", '"': "&quot;" })[character]);
}

function formatDownloads(value) {
  if (value >= 1000000000) return `${(value / 1000000000).toFixed(1)}B`;
  if (value >= 1000000) return `${(value / 1000000).toFixed(value >= 100000000 ? 0 : 1)}M`;
  if (value >= 1000) return `${(value / 1000).toFixed(1)}K`;
  return String(value || 0);
}

function mapHit(hit) {
  const categories = hit.display_categories?.length ? hit.display_categories : hit.categories || [];
  const loaders = categories.filter((item) => knownLoaders.includes(item.toLowerCase())).slice(0, 2);
  const category = categories.find((item) => !knownLoaders.includes(item.toLowerCase()));
  const versions = [...(hit.versions || [])].filter((item) => /^1\./.test(item)).slice(-2).reverse();
  const type = hit.project_type;
  return {
    id: hit.project_id,
    slug: hit.slug,
    name: hit.title,
    type,
    typeLabel: typeNames[type] || "资源",
    image: hit.featured_gallery || hit.gallery?.[0] || hit.icon_url || fallbackImages[type],
    author: hit.author,
    description: hit.description,
    downloads: hit.downloads,
    versions: versions.join(" · ") || hit.latest_version || "多版本",
    loader: loaders.map((item) => item === "neoforge" ? "NeoForge" : item[0].toUpperCase() + item.slice(1)).join(" · ") || "通用",
    category: categoryNames[category] || (category ? category.replaceAll("-", " ") : "社区精选"),
    sourceUrl: `https://modrinth.com/${typeRoutes[type] || "project"}/${encodeURIComponent(hit.slug)}`
  };
}

function resourceCard(resource) {
  const fallback = fallbackImages[resource.type] || fallbackImages.mod;
  return `<article class="resource-card" data-open="${escapeHTML(resource.id)}" tabindex="0">
    <div class="resource-card-inner">
      <div class="resource-thumb"><img src="${escapeHTML(resource.image)}" alt="${escapeHTML(resource.name)} 资源预览" loading="lazy" onerror="this.src='${fallback}'"><span class="resource-type">${escapeHTML(resource.typeLabel)} · ${escapeHTML(resource.category)}</span></div>
      <div class="resource-body"><div class="resource-title-row"><h3>${escapeHTML(resource.name)}</h3><span>${formatDownloads(resource.downloads)} 下载</span></div><p>${escapeHTML(resource.description)}</p><div class="resource-footer"><span>by ${escapeHTML(resource.author)}</span><span>${escapeHTML(resource.loader)}</span><span>${escapeHTML(resource.versions.split(" · ")[0])}</span></div></div>
    </div>
  </article>`;
}

function skeletonCards(count = 6) {
  return Array.from({ length: count }, () => `<article class="resource-card skeleton" aria-hidden="true"><div class="skeleton-block"></div><div class="skeleton-copy"><div class="skeleton-line title"></div><div class="skeleton-line"></div><div class="skeleton-line short"></div></div></article>`).join("");
}

function apiUrl({ type, query = "", offset = 0, limit = TYPE_PAGE_SIZE }) {
  const params = new URLSearchParams({ limit: String(limit), offset: String(offset), index: query ? "relevance" : "downloads" });
  if (query) params.set("query", query);
  const types = type ? [type] : typeOrder;
  params.set("facets", JSON.stringify([types.map((item) => `project_type:${item}`)]));
  return `${API_URL}?${params}`;
}

function renderType(type) {
  const state = states[type];
  const grid = document.querySelector(`[data-grid="${type}"]`);
  const status = document.querySelector(`[data-status="${type}"]`);
  const count = document.querySelector(`[data-count="${type}"]`);
  const button = document.querySelector(`[data-load-type="${type}"]`);
  grid.innerHTML = state.items.map(resourceCard).join("");
  status.textContent = state.items.length ? `已展示 ${state.items.length} 个热门${typeNames[type]}` : `暂时没有可展示的${typeNames[type]}`;
  count.textContent = state.total ? `${state.total.toLocaleString("zh-CN")} 个项目` : "暂无数据";
  button.hidden = state.items.length === 0 || state.items.length >= state.total;
}

async function loadType(type, append = false) {
  const state = states[type];
  if (state.loading) return;
  state.loading = true;
  const request = ++state.request;
  const grid = document.querySelector(`[data-grid="${type}"]`);
  const status = document.querySelector(`[data-status="${type}"]`);
  const button = document.querySelector(`[data-load-type="${type}"]`);
  if (!append) {
    state.items = [];
    state.offset = 0;
    grid.innerHTML = skeletonCards();
    status.textContent = `正在加载${typeNames[type]}…`;
  } else {
    button.disabled = true;
  }

  try {
    const response = await fetch(apiUrl({ type, offset: append ? state.offset : 0 }));
    if (!response.ok) throw new Error(`Modrinth API ${response.status}`);
    const data = await response.json();
    if (request !== state.request) return;
    const incoming = data.hits.map(mapHit);
    state.items = append ? [...state.items, ...incoming] : incoming;
    state.offset = state.items.length;
    state.total = data.total_hits;
    renderType(type);
  } catch (error) {
    if (request !== state.request) return;
    if (!append) {
      state.items = fallbackResources.filter((item) => item.type === type);
      state.offset = state.items.length;
      state.total = state.items.length;
      renderType(type);
      status.textContent = `无法连接 Modrinth，当前显示本地精选${typeNames[type]}。`;
    } else {
      showToast(`更多${typeNames[type]}加载失败，请稍后再试。`);
    }
    console.warn(`${type} API fallback:`, error.message);
  } finally {
    state.loading = false;
    button.disabled = false;
  }
}

function renderSearch() {
  searchGrid.innerHTML = searchState.items.map(resourceCard).join("");
  searchGrid.hidden = searchState.items.length === 0;
  searchEmpty.hidden = searchState.items.length !== 0;
  searchStatus.textContent = `已展示 ${searchState.items.length} 个结果 · 共找到 ${searchState.total.toLocaleString("zh-CN")} 个项目`;
  searchLoadMore.hidden = searchState.items.length === 0 || searchState.items.length >= searchState.total;
}

async function loadSearch(query, append = false) {
  const normalized = query.trim();
  if (!normalized || searchState.loading) return;
  searchState.loading = true;
  searchState.query = normalized;
  const request = ++searchState.request;
  searchSection.hidden = false;
  document.querySelector("#search-results-title").textContent = `“${normalized}” 的搜索结果`;
  if (!append) {
    searchState.items = [];
    searchState.offset = 0;
    searchGrid.hidden = false;
    searchEmpty.hidden = true;
    searchGrid.innerHTML = skeletonCards();
    searchStatus.textContent = "正在搜索 Modrinth…";
  } else {
    searchLoadMore.disabled = true;
  }
  searchSection.scrollIntoView({ behavior: "smooth", block: "start" });

  try {
    const response = await fetch(apiUrl({ query: normalized, offset: append ? searchState.offset : 0, limit: SEARCH_PAGE_SIZE }));
    if (!response.ok) throw new Error(`Modrinth API ${response.status}`);
    const data = await response.json();
    if (request !== searchState.request) return;
    const incoming = data.hits.map(mapHit);
    searchState.items = append ? [...searchState.items, ...incoming] : incoming;
    searchState.offset = searchState.items.length;
    searchState.total = data.total_hits;
    renderSearch();
  } catch (error) {
    if (request !== searchState.request) return;
    searchState.items = fallbackResources.filter((item) => `${item.name} ${item.description}`.toLowerCase().includes(normalized.toLowerCase()));
    searchState.total = searchState.items.length;
    renderSearch();
    searchStatus.textContent = "无法连接 Modrinth，当前显示本地匹配结果。";
    console.warn("Search API fallback:", error.message);
  } finally {
    searchState.loading = false;
    searchLoadMore.disabled = false;
  }
}

function allLoadedResources() {
  return [...searchState.items, ...typeOrder.flatMap((type) => states[type].items), ...fallbackResources];
}

function openResource(id) {
  const item = allLoadedResources().find((resource) => resource.id === id);
  if (!item) return;
  const fallback = fallbackImages[item.type] || fallbackImages.mod;
  dialogContent.innerHTML = `<div class="dialog-hero"><img src="${escapeHTML(item.image)}" alt="${escapeHTML(item.name)} 大图预览" onerror="this.src='${fallback}'"></div><div class="dialog-body"><span class="pill">${escapeHTML(item.typeLabel)} · ${escapeHTML(item.category)}</span><h2>${escapeHTML(item.name)}</h2><p>${escapeHTML(item.description)} 资源信息来自 Modrinth，项目详情始终指向官方页面。</p><div class="dialog-stats"><div><strong>${formatDownloads(item.downloads)}</strong><span>累计下载</span></div><div><strong>${escapeHTML(item.versions.split(" · ")[0])}</strong><span>Minecraft 版本</span></div><div><strong>${escapeHTML(item.loader.split(" · ")[0])}</strong><span>加载器</span></div></div><div class="dialog-actions"><a href="${escapeHTML(item.sourceUrl)}" target="_blank" rel="noreferrer">前往 Modrinth</a><a class="secondary" href="#${item.type === "resourcepack" ? "resource-packs" : `${item.type}s`}" data-close-dialog>继续浏览</a></div></div>`;
  dialog.showModal();
}

function scrollToSection(id) {
  document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" });
  document.querySelectorAll(".category-card").forEach((button) => button.classList.toggle("active", button.dataset.scrollTarget === id));
}

function showToast(message) {
  toast.textContent = message;
  toast.classList.add("show");
  clearTimeout(showToast.timer);
  showToast.timer = setTimeout(() => toast.classList.remove("show"), 2200);
}

form.addEventListener("submit", (event) => { event.preventDefault(); loadSearch(search.value); });
search.addEventListener("input", () => { if (!search.value) searchSection.hidden = true; });
searchLoadMore.addEventListener("click", () => loadSearch(searchState.query, true));
document.querySelector("[data-close-search]").addEventListener("click", () => { searchSection.hidden = true; search.value = ""; });
document.querySelectorAll("[data-load-type]").forEach((button) => button.addEventListener("click", () => loadType(button.dataset.loadType, true)));
document.querySelectorAll("[data-scroll-target]").forEach((button) => button.addEventListener("click", () => scrollToSection(button.dataset.scrollTarget)));
document.querySelectorAll("[data-scroll-type]").forEach((button) => button.addEventListener("click", () => scrollToSection(button.dataset.scrollType === "resourcepack" ? "resource-packs" : `${button.dataset.scrollType}s`)));
document.querySelectorAll(".trending-searches button").forEach((button) => button.addEventListener("click", () => { search.value = button.textContent; loadSearch(button.textContent); }));
document.querySelector("[data-focus-search]").addEventListener("click", () => { document.querySelector("#top").scrollIntoView({ behavior: "smooth" }); setTimeout(() => search.focus(), 450); });

document.addEventListener("click", (event) => {
  const open = event.target.closest("[data-open]");
  if (open) openResource(open.dataset.open);
  if (event.target.closest("[data-close-dialog]")) dialog.close();
});
document.addEventListener("keydown", (event) => { const card = event.target.closest?.("[data-open]"); if (card && (event.key === "Enter" || event.key === " ")) { event.preventDefault(); openResource(card.dataset.open); } });
dialog.addEventListener("click", (event) => { if (event.target === dialog) dialog.close(); });

const menu = document.querySelector(".menu-toggle");
const nav = document.querySelector(".nav-links");
menu.addEventListener("click", () => { const open = nav.classList.toggle("open"); menu.setAttribute("aria-expanded", String(open)); });
nav.querySelectorAll("a").forEach((link) => link.addEventListener("click", () => { nav.classList.remove("open"); menu.setAttribute("aria-expanded", "false"); }));

const revealTargets = document.querySelectorAll(".quick-categories, .section-heading, .editorial-section, .feature-panel");
if ("IntersectionObserver" in window && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
  const observer = new IntersectionObserver((entries) => entries.forEach((entry) => { if (entry.isIntersecting) { entry.target.classList.add("visible"); observer.unobserve(entry.target); } }), { threshold: .12 });
  revealTargets.forEach((element) => { element.classList.add("reveal"); observer.observe(element); });
}

function updateScroll() {
  const max = document.documentElement.scrollHeight - innerHeight;
  document.body.style.setProperty("--scroll", max > 0 ? (scrollY / max).toFixed(4) : 0);
  document.querySelector(".site-header").classList.toggle("scrolled", scrollY > 24);
}
addEventListener("scroll", updateScroll, { passive: true });
updateScroll();
Promise.all(typeOrder.map((type) => loadType(type)));
