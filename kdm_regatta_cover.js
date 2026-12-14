/* River Regatta lobby cover (art only; the card prints the name). Vector art, presentation only. Load AFTER kdm_covers.js. */
(function(){window.KDM_ART=window.KDM_ART||{};window.KDM_RATIO=window.KDM_RATIO||{};
function boat(x,y,s,c,d,n,t){return '<g transform="translate('+x+' '+y+') scale('+s+')"><ellipse cx="70" cy="46" rx="74" ry="7" fill="#04204f" opacity=".45"/>'+
'<path d="M2 26Q40 18 100 20L140 30Q146 34 138 38L110 44Q60 50 14 44Q4 40 2 26Z" fill="'+c+'" stroke="'+d+'" stroke-width="3" stroke-linejoin="round"/>'+
'<path d="M10 30Q60 24 128 32" fill="none" stroke="#fff" stroke-width="2.5" opacity=".7"/>'+
'<path d="M44 20Q56 6 74 8L84 20Z" fill="#dff3ff" stroke="'+d+'" stroke-width="2.5"/><circle cx="62" cy="14" r="6" fill="#f2c9a0" stroke="'+d+'" stroke-width="1.5"/>'+
'<text x="100" y="36" text-anchor="middle" font-family="Arial Black,Arial,sans-serif" font-size="13" font-weight="900" fill="'+t+'">'+n+'</text>'+
'<path d="M-14 38Q-4 30 6 36Q-4 44 -14 38Z" fill="#e9fbff" opacity=".85"/></g>';}
var svg='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 816 500">'+
'<defs><linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1c3f9e"/><stop offset=".55" stop-color="#4d7fe0"/><stop offset="1" stop-color="#9fd2ff"/></linearGradient>'+
'<linearGradient id="wt" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1d8fe0"/><stop offset="1" stop-color="#06316f"/></linearGradient>'+
'<linearGradient id="gd" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff2a0"/><stop offset=".5" stop-color="#ffc21c"/><stop offset="1" stop-color="#e0760a"/></linearGradient>'+
'<linearGradient id="ice" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff"/><stop offset=".5" stop-color="#7fe0ff"/><stop offset="1" stop-color="#0c86e8"/></linearGradient>'+
'<pattern id="ck" width="36" height="36" patternUnits="userSpaceOnUse"><rect width="36" height="36" fill="#f4f4f8"/><path d="M0 0h18v18H0zM18 18h18v18H18z" fill="#14121c"/></pattern></defs>'+
'<rect width="816" height="500" fill="url(#sky)"/><circle cx="650" cy="110" r="70" fill="#fff6c8" opacity=".55"/>'+
'<path d="M0 250L120 190L230 240L360 170L500 235L640 180L816 240L816 300L0 300Z" fill="#14561f" opacity=".85"/>'+
'<path d="M0 290L816 270L816 500L0 500Z" fill="url(#wt)"/>'+
'<g fill="none" stroke="#bfeaff" stroke-width="4" stroke-linecap="round" opacity=".55"><path d="M30 340q40-12 80 0t80 0M470 318q40-12 80 0t80 0M300 470q40-12 80 0t80 0M640 430q40-12 80 0t60 0"/></g>'+
'<path d="M0 30C120 -8 220 56 350 22L368 104C230 140 130 84 20 124Z" fill="url(#ck)" stroke="#14121c" stroke-width="5"/>'+
boat(40,350,1.2,'#d90f1c','#7c050e','1','#fff')+boat(220,318,1.15,'#0b4fe0','#05247a','2','#fff')+boat(410,286,1.1,'#ffbd00','#a56600','3','#141008')+boat(590,258,1.05,'#12a528','#055a12','4','#fff')+
'<g font-family="Arial Black,Impact,Arial,sans-serif" font-weight="900" font-style="italic" text-anchor="middle" paint-order="stroke" stroke-linejoin="round">'+
'<text x="408" y="124" font-size="92" fill="url(#ice)" stroke="#06316f" stroke-width="15">RIVER</text><text x="408" y="214" font-size="100" fill="url(#gd)" stroke="#5a2300" stroke-width="16">REGATTA</text></g></svg>';
window.KDM_ART["River Regatta"]="data:image/svg+xml;charset=utf-8,"+encodeURIComponent(svg);window.KDM_RATIO["River Regatta"]=1.633;})();
