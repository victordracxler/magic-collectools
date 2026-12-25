import { FIXED_THEMES } from "@/lib/theme";

/** Chave em `localStorage`, e não em IndexedDB, que não se lê na hora. */
export const THEME_KEY = "tema";

/** Identifica as cores da barra do navegador postas pelo aparelho, e não pelo servidor. */
export const DEVICE_BAR_ATTRIBUTE = "data-device-bar";

/**
 * Põe em `/offline`, antes do conteúdo, a marca do tema guardado no aparelho. A página é igual para
 * todos, e esperar o app carregar mostraria primeiro a aparência errada. Se algo falhar, vale o
 * dispositivo.
 */
export const deviceThemeScript = `try{
const area=document.currentScript.parentElement,colors=${JSON.stringify(FIXED_THEMES)};
const {theme}=JSON.parse(localStorage.getItem(${JSON.stringify(THEME_KEY)}));
if(Object.hasOwn(colors,theme)){
area.dataset.theme=theme;
const bar=document.createElement("meta");
bar.name="theme-color";bar.content=colors[theme];bar.setAttribute("${DEVICE_BAR_ATTRIBUTE}","");
document.head.prepend(bar);
}}catch{}`;
