import {undated} from './catalog.mjs';

const icons={
left:'<path d="M15 5l-7 7 7 7"/>',
right:'<path d="M9 5l7 7-7 7"/>',
minus:'<path d="M4 12h16"/>',
plus:'<path d="M4 12h16M12 4v16"/>',
back:'<path d="M20 12H4m7-7-7 7 7 7"/>',
arrow:'<path d="M4 12h16m-7-7 7 7-7 7"/>',
book:'<path d="M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14"/>',
search:'<circle cx="10.5" cy="10.5" r="7.5"/><path d="m16 16 5 5"/>',
x:'<path d="m6 6 12 12M6 18 18 6"/>',
archive:'<rect x="3" y="3" width="18" height="5" rx="1"/><path d="M5 8v12h14V8m-9 5h4"/>',
calendar:'<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 3v4m10-4v4M3 10h18M8 14h1m3 0h1m3 0h1M8 17h1m3 0h1"/>',
sort:'<path d="M4 6h11M4 11h8M4 16h5M18 5v15m-4-4 4 4 4-4"/>',
pen:'<path d="m4 16 12-12a2.83 2.83 0 0 1 4 4L8 20l-5 1zM14 6l4 4M13 21h8"/>',
pushpin:'<path d="M8 3h8l-1 8 3.5 3.5V16h-13v-1.5L9 11zM12 16v6"/>',
history:'<path d="M3 5v5h5M3 10a9 9 0 1 1 2 8M12 7v5l3 2"/>',
link:'<path d="M9 15l6-6m-5-2 2-2a5 5 0 0 1 7 7l-2 2m-3 3-2 2a5 5 0 0 1-7-7l2-2"/>'
};
export function icon(k){return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+icons[k]+'</svg>'}

export const esc=s=>String(s??'').replace(/[<>&"']/g,c=>'&#'+c.charCodeAt(0)+';');
export const dateTag=d=>d===undated?'<span>年份待核</span>':'<time datetime="'+esc(d)+'">'+esc(d.replaceAll('-','.'))+'</time>';
// Keep bundled evidence portable across root and project-path deployments.
export const bundled=/^\.\/(?:somad-trek-note\.html|evidence\/somad\/S-[1-7]\.png|evidence\/sheng-process\/(?:(?:01-oak-acid|02-milk|03-comments|04-article)\.png|notes\.html)|evidence\/cbce2025\/(?:booth\.jpg|discussion\.png)|evidence\/meixi\/(?:(?:sale|chat)\.png|notes\.html)|evidence\/design\/sheng-(?:illustrator|reply)\.png|evidence\/dajiu\/S-[1-6]\.png|evidence\/pseudo-sue\/message\.png|evidence\/sheng\/notes\.html(?:#recall)?|evidence\/medisn\/(?:0[1-5]\.png|(?:origin|testimony)\.html))$/;
export function sourceURL(url){return bundled.test(url)?new URL(url,document.baseURI).href:url}
// Let a phrase wrap internally only when it is wider than its column.
export function headline(title){
 return (title.match(/[^：，？｜」]+[：，？｜」]?|[：，？｜」]/gu)||[]).map(part=>
  part.length<=16?'<span class="phrase">'+esc(part)+'</span>':esc(part)
 ).join('');
}
