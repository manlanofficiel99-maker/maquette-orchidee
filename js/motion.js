'use strict';
/* Mouvement du site. S'appuie sur main.js (VH, VW, WALK, HOLD, clamp, lerp, doux)
   et reçoit la position de défilement à chaque image par window.mouvement(y, p). */
(() => {
  const lisse = t => t * t * (3 - 2 * t), sort = t => 1 - Math.pow(1 - t, 3);

  /* ---------- la tresse (WebGL) ---------- */
  const toile = $('meches'), tresse = $('tresse');
  const VS = 'attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}';
  const FS = `
precision highp float;
uniform vec2 R; uniform float F,T,W,V,C,G,E;
float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
  return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
float K(){return 6.2832/(W*6.6);}
float libre(float a){return max(a-F,0.)/W;}
// Avant le front la mèche ondule ; après, elle garde sa phase et s'ouvre.
float phase(float a,float k){float s=W*1.1,x=(a-F)/s;float g=a-s*(x>8.?x:log(1.+exp(x)));return K()*g+k*2.0944;}
float centre(float a,float k){float d=libre(a);
  return W*1.02*(1.+.17*d)*sin(phase(a,k))+W*.05*d*sin(a/W*.42-T*1.15+k*2.1)+G*W*.012*d*d;}
vec4 meche(float a,float b,float k,out float u,out float z){
  float c=centre(a,k),e=W*.05,p=(centre(a+e,k)-c)/e,d=libre(a),ph=phase(a,k);
  z=sin(2.*ph);
  float l=W*(.71+.05*d)*sqrt(1.+p*p);
  u=(b-c)/l;
  float q=a/W;
  float bord=1.-.10*n(vec2(q*2.2,k*9.+step(0.,u)*4.))-min(.2,.02*d)*n(vec2(u*16.,q*.5+k*7.));
  float px=1.6/l, al=1.-smoothstep(bord-px,bord+px,abs(u));
  // Pointes : chaque fibre s'arrête un peu avant ou après sa voisine
  float pointe=E-W*(1.5*n(vec2(u*20.+k*13.,k))+.9*u*u);
  al*=1.-smoothstep(pointe-W*.12,pointe,a);
  if(al<=0.) return vec4(0.);
  float w=u+.05*(n(vec2(q*.9,k*5.))-.5);
  float f1=n(vec2(w*15.+k*31.,q*.35)),f2=n(vec2(w*44.+k*17.,q*.7)),f3=n(vec2(w*110.,q*1.3+k));
  float fib=.42*f1+.36*f2+.22*f3;
  float rond=sqrt(max(0.,1.-u*u));
  vec3 s=k==1.?vec3(.40,.045,.075):vec3(.052,.036,.038), cl=k==1.?vec3(.93,.27,.27):vec3(.36,.225,.17), re=k==1.?vec3(1.,.74,.66):vec3(.80,.72,.74);
  vec3 col=mix(s*.55,mix(s,cl,fib),.25+.75*rond);
  float haut=smoothstep(-1.,.95,z);
  // Reflet de cheveu : une bande en travers des fibres, là où la mèche passe dessus
  float onde=.5+.5*mix(sin(2.*ph+.35+(f1-.5)*1.5),sin(q*.8-T*.5+k*2.),smoothstep(0.,3.5,d));
  float refl=pow(onde,5.)*pow(rond,1.5)*(.25+.75*f2);
  col*=mix(.42,1.08,haut);
  col+=re*refl*.42*mix(.4,1.,haut);
  return vec4(col,al);
}
void main(){
  vec2 p=gl_FragCoord.xy; p.y=R.y-p.y;
  float a=V>.5?p.y:p.x, b=(V>.5?p.x:p.y)-C;
  float u0,u1,u2,z0,z1,z2;
  vec4 c0=meche(a,b,0.,u0,z0),c1=meche(a,b,1.,u1,z1),c2=meche(a,b,2.,u2,z2);
  // Dans une tresse à trois, 0 passe toujours sur 1, 1 sur 2 et 2 sur 0.
  c0.rgb*=1.-.6*(1.-smoothstep(.9,1.45,abs(u2)));
  c1.rgb*=1.-.6*(1.-smoothstep(.9,1.45,abs(u0)));
  c2.rgb*=1.-.6*(1.-smoothstep(.9,1.45,abs(u1)));
  // Si les trois se recouvrent, celle du bord extérieur est au-dessus.
  vec4 bas,mil,top;
  float x0=abs(sin(phase(a,0.))),x1=abs(sin(phase(a,1.))),x2=abs(sin(phase(a,2.)));
  float e=c2.a<.004?0.:c0.a<.004?1.:c1.a<.004?2.:(x0>=x1&&x0>=x2)?0.:(x1>=x2)?1.:2.;
  if(e<.5){top=c0;mil=c1;bas=c2;}else if(e<1.5){top=c1;mil=c2;bas=c0;}else{top=c2;mil=c0;bas=c1;}
  // Ombre douce au sol
  float sol=b-W*.32,m=9.;
  for(int i=0;i<3;i++) m=min(m,abs(sol-centre(a,float(i)))/W);
  float o=.20*(1.-smoothstep(.35,1.25,m))*(1.-smoothstep(E-W*2.2,E-W*.4,a));
  vec4 r=vec4(vec3(.15,.19,.27)*o,o);
  r=vec4(bas.rgb*bas.a,bas.a)+r*(1.-bas.a);
  r=vec4(mil.rgb*mil.a,mil.a)+r*(1.-mil.a);
  r=vec4(top.rgb*top.a,top.a)+r*(1.-top.a);
  gl_FragColor=r;
}`;
  let gl = null, U = {}, finesse = 1, lents = 0, avant = 0, vent = 0, ventVise = 0;
  function preparer() {
    gl = toile.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false, powerPreference: 'low-power' });
    if (!gl) return false;
    const pr = gl.createProgram();
    for (const [type, src] of [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, FS]]) {
      const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) { console.warn(gl.getShaderInfoLog(s)); return false; }
      gl.attachShader(pr, s);
    }
    gl.linkProgram(pr); if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) return false;
    gl.useProgram(pr);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.bindAttribLocation(pr, 0, 'a');
    const a = gl.getAttribLocation(pr, 'a'); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
    for (const u of ['R', 'F', 'T', 'W', 'V', 'C', 'G', 'E']) U[u] = gl.getUniformLocation(pr, u);
    return true;
  }
  function tresser(avance, temps) {
    const cw = toile.clientWidth, ch = toile.clientHeight, debout = ch > cw;
    const r = Math.min(devicePixelRatio || 1, 1.5) * finesse, w = Math.round(cw * r), h = Math.round(ch * r);
    if (toile.width !== w || toile.height !== h) { toile.width = w; toile.height = h; gl.viewport(0, 0, w, h); }
    const long = debout ? h : w, large = debout ? cw * .17 : Math.min(ch * (doux ? .22 : .135), cw * .1);
    gl.uniform2f(U.R, w, h); gl.uniform1f(U.V, debout ? 1 : 0); gl.uniform1f(U.W, large * r);
    gl.uniform1f(U.C, debout ? w * .74 : h * (doux ? .5 : .66)); gl.uniform1f(U.F, long * avance);
    gl.uniform1f(U.E, debout ? h * .97 : 1e5); gl.uniform1f(U.T, temps); gl.uniform1f(U.G, vent);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  toile.addEventListener('webglcontextlost', () => { gl = null; html.classList.add('sans-gl'); });
  if (!preparer()) { gl = null; html.classList.add('sans-gl'); }

  // Animations réduites : une tresse finie, immobile, et rien d'autre.
  if (doux) {
    if (gl) { const f = () => gl && tresser(.8, 0); f(); addEventListener('resize', f); }
    return;
  }

  /* ---------- titres découpés en mots ---------- */
  function mots(el) {
    let i = 0; const l = [];
    for (const nd of [...el.childNodes]) {
      if (nd.nodeType !== 3) continue;
      const f = document.createDocumentFragment();
      for (const bout of nd.data.split(/([ \n]+)/)) {
        if (!bout.trim()) { f.append(bout); continue; }
        const m = document.createElement('span'), s = document.createElement('span');
        m.className = 'm'; s.textContent = bout; s.style.setProperty('--i', i++); m.append(s); f.append(m); l.push(s);
      }
      nd.replaceWith(f);
    }
    return l;
  }
  const titres = [...document.querySelectorAll('[data-mots]')]; titres.forEach(mots);
  const fin = mots($('gros')), meches = mots($('t-mots'));
  const voir = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('vu'); voir.unobserve(e.target); } }), { threshold: .3 });
  const titreSalon = titres[0]; titres.slice(1).forEach(t => voir.observe(t));
  [...$('horaires').rows].forEach((r, i) => r.style.setProperty('--i', i)); voir.observe($('horaires'));

  const monte = (l, t, pas) => l.forEach((s, i) => {
    const e = sort(clamp((t - i * pas) / (1 - (l.length - 1) * pas)));
    s.style.transform = `translateY(${((1 - e) * 118).toFixed(1)}%) rotate(${((1 - e) * 7).toFixed(2)}deg)`;
  });

  /* ---------- le film devient la photo ---------- */
  const scene = $('scene'), photo = $('photo-salon');
  function reduire(y) {
    const q = clamp((y - WALK - HOLD) / VH);
    if (q > .5) titreSalon.classList.add('vu');
    if (q <= 0) { scene.style.clipPath = cv.style.transform = ''; scene.style.opacity = 1; scene.style.visibility = 'visible'; return; }
    if (q >= 1) { scene.style.visibility = 'hidden'; return; }
    const e = lisse(q), n = nav(), r = photo.getBoundingClientRect(), H = VH - n;
    const g = lerp(0, r.left, e), h = lerp(n, r.top, e), l = lerp(VW, r.width, e), t = lerp(H, r.height, e);
    const s = Math.max(l / VW, t / H);
    scene.style.visibility = 'visible';
    scene.style.clipPath = `inset(${h}px ${VW - g - l}px ${VH - h - t}px ${g}px round ${4 * e}px)`;
    cv.style.transform = `translate(${g + (l - VW * s) * .55}px,${h - n + (t - H * s) * .5}px) scale(${s})`;
    scene.style.opacity = 1 - clamp((q - .74) / .24);
  }

  /* ---------- les cartes se distribuent ---------- */
  const grille = $('cartes'), cartes = [...grille.children];
  function distribuer() {
    const r = grille.getBoundingClientRect(); if (r.top > VH * 1.3 || r.bottom < -VH * .3) return;
    const v = (VH * .98 - r.top) / (VH * .62), my = Math.min(grille.offsetHeight, VH * .7) / 2;
    cartes.forEach((c, i) => {
      const t = sort(clamp(v - (cartes.length - 1 - i) * .07)), k = 1 - t;
      const dx = grille.offsetWidth / 2 - c.offsetLeft - c.offsetWidth / 2, dy = my - c.offsetTop - c.offsetHeight / 2;
      c.style.transform = k < .001 ? '' : `translate(${(dx * k).toFixed(1)}px,${(dy * k).toFixed(1)}px) rotate(${((i - 1.5) * 8 * k).toFixed(2)}deg)`;
      c.style.setProperty('--texte', clamp((t - .7) / .3).toFixed(2));
    });
  }

  if (matchMedia('(hover:hover)').matches) addEventListener('pointermove', e => { ventVise = (e.clientY / VH - .5) * 2; }, { passive: true });

  const b0 = $('b0'), b1 = $('b1');
  window.mouvement = (y, p) => {
    // Le titre s'ouvre comme les deux battants de la porte
    const o = clamp((p - .015) / .15), a = lisse(o) * 88;
    b0.style.transform = o ? `perspective(700px) rotateY(${a.toFixed(2)}deg)` : '';
    b1.style.transform = o ? `perspective(700px) rotateY(${(-a).toFixed(2)}deg)` : '';
    monte(fin, clamp((p - .87) / .12), .16);
    reduire(y); distribuer();
    const r = tresse.getBoundingClientRect();
    if (r.top < VH && r.bottom > 0) {
      const v = clamp((VH - r.top) / r.height);
      monte(meches, clamp((v - .2) / .3), .22);
      if (gl) {
        const t = performance.now(), dt = t - avant; avant = t; vent += (ventVise - vent) * .04;
        // Appareil modeste : on baisse la finesse plutôt que la fluidité
        if (dt > 26 && dt < 200) lents++; else lents = Math.max(0, lents - .5);
        if (lents > 24 && finesse > .45) { finesse *= .75; lents = 0; }
        tresser(lerp(-.05, VH > VW ? .74 : .97, clamp((v - .1) / .8)), t / 1000);
      }
    }
  };
  html.classList.add('anime');
})();
