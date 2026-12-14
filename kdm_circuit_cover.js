/* Mini Circuit Race lobby cover (art only; the card prints the name). Vector art, presentation only. Load AFTER kdm_covers.js. */
(function(){window.KDM_ART=window.KDM_ART||{};window.KDM_RATIO=window.KDM_RATIO||{};
function car(x,y,s,c,n){return '<g transform="translate('+x+' '+y+') scale('+s+')"><ellipse cx="60" cy="52" rx="62" ry="7" fill="#000" opacity=".35"/>'+
'<path d="M4 40L10 28Q14 22 24 20L44 12Q60 6 80 12L100 22Q116 26 118 36L118 44Q118 48 112 48L10 48Q4 48 4 44Z" fill="'+c+'" stroke="#120a2e" stroke-width="3"/>'+
'<path d="M46 14L62 10Q74 10 84 14L96 22L44 22Z" fill="#cfe9ff" opacity=".85"/><circle cx="30" cy="48" r="9" fill="#111"/><circle cx="92" cy="48" r="9" fill="#111"/>'+
'<circle cx="30" cy="48" r="4" fill="#bbb"/><circle cx="92" cy="48" r="4" fill="#bbb"/>'+
'<text x="62" y="41" text-anchor="middle" font-family="Arial Black,Arial,sans-serif" font-size="14" font-weight="900" fill="#fff">'+n+'</text></g>';}
var svg='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 816 500">'+
'<defs><linearGradient id="bg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2a1074"/><stop offset="1" stop-color="#0b0430"/></linearGradient>'+
'<linearGradient id="gd" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff2a0"/><stop offset=".5" stop-color="#ffc21c"/><stop offset="1" stop-color="#e0760a"/></linearGradient>'+
'<linearGradient id="sv" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff"/><stop offset=".55" stop-color="#dfe6f7"/><stop offset="1" stop-color="#8f9cc4"/></linearGradient>'+
'<pattern id="ck" width="40" height="40" patternUnits="userSpaceOnUse"><rect width="40" height="40" fill="#f4f4f8"/><path d="M0 0h20v20H0zM20 20h20v20H20z" fill="#14121c"/></pattern></defs>'+
'<rect width="816" height="500" fill="url(#bg)"/><circle cx="640" cy="120" r="150" fill="#7d49ff" opacity=".18"/>'+
'<path d="M-20 360L836 300L836 500L-20 500Z" fill="#17104a"/><path d="M-20 400L836 350L836 372L-20 424Z" fill="#35326b"/><path d="M-20 436L836 392" stroke="#fff" stroke-width="5" stroke-dasharray="46 34" fill="none"/>'+
'<path d="M0 30C120 -10 200 60 330 20L350 110C220 150 130 90 20 130Z" fill="url(#ck)" stroke="#14121c" stroke-width="5"/>'+
car(70,300,1.15,'#e3182a','1')+car(250,262,1.1,'#1f6fe5','2')+car(430,226,1.05,'#ffc21c','3')+car(600,196,1,'#0fae22','4')+
'<g font-family="Arial Black,Impact,Arial,sans-serif" font-weight="900" font-style="italic" text-anchor="middle" paint-order="stroke" stroke="#160a2e" stroke-linejoin="round">'+
'<text x="408" y="116" font-size="84" fill="url(#sv)" stroke-width="14">MINI</text><text x="408" y="200" font-size="92" fill="url(#gd)" stroke-width="15">CIRCUIT</text></g></svg>';
window.KDM_ART["Mini Circuit Race"]="data:image/svg+xml;charset=utf-8,"+encodeURIComponent(svg);window.KDM_RATIO["Mini Circuit Race"]=1.633;})();
