/* Beranda */
RDTR.renderHeader('index.html');
document.querySelector('main').appendChild(RDTR.footer());
(async () => {
  const wrap = document.getElementById('wp-cards');
  const sz = await RDTR.load.subzona();
  for (const id of Object.keys(RDTR.WP)) {
    const W = RDTR.WP[id];
    const [st, pz] = await Promise.all([RDTR.load.stats(id), RDTR.load.pz(id)]);
    const tot = st.subzona.reduce((s, r) => s + r.luas_ha, 0);
    const sorted = st.subzona.slice().sort((a, b) => b.luas_ha - a.luas_ha);
    const lindung = st.subzona.filter(r => sz[r.kode] && sz[r.kode].jenis === 'Lindung').reduce((s, r) => s + r.luas_ha, 0);
    const card = document.createElement('div'); card.className = 'wp-card';
    card.innerHTML = `
      <div class="top"><div><span class="badge g">WP ${W.kode}</span><h3>${W.nama}</h3><span class="small muted">${st.swp.length} SWP · ${st.blok.length} blok · ${st.desa.length} desa/kelurahan</span></div>
        <button class="btn sm" data-sel="${id}">${RDTR.wp === id ? '✓ Aktif' : 'Pilih WP'}</button></div>
      <div class="body">
        <p class="small" style="margin-top:0"><b>Tujuan:</b> ${RDTR.esc(pz.tujuan)}</p>
        <div class="mini"><div><b>${RDTR.nf(st.luas_ha, 0)}</b><span>ha luas WP</span></div><div><b>${RDTR.nf(st.n_bangunan)}</b><span>bangunan</span></div><div><b>${RDTR.nf(st.n_poligon)}</b><span>poligon zona</span></div></div>
        <div class="small" style="margin-bottom:6px"><b>Komposisi pola ruang</b> · lindung ${RDTR.nf(lindung / tot * 100, 1)}% · budi daya ${RDTR.nf(100 - lindung / tot * 100, 1)}%</div>
        <div class="compo-bar">${sorted.map(r => `<div title="${r.kode} – ${RDTR.nf(r.luas_ha, 1)} ha" style="width:${r.luas_ha / tot * 100}%;background:${RDTR.rgb(sz[r.kode].rgb)}"></div>`).join('')}</div>
        <div class="small" style="display:flex;flex-wrap:wrap;gap:4px 12px;margin-top:8px">${sorted.slice(0, 6).map(r => `<span><span class="sw" style="background:${RDTR.rgb(sz[r.kode].rgb)}"></span> ${r.kode} ${RDTR.nf(r.luas_ha / tot * 100, 1)}%</span>`).join('')}</div>
        <ul class="clean small" style="margin-top:10px">${pz.pusat.map(p => `<li>${RDTR.esc(p)}</li>`).join('')}</ul>
      </div>
      <div class="actions"><a class="btn primary" href="peta2d.html?wp=${id}">Peta 2D</a><a class="btn green" href="peta3d.html?wp=${id}">Peta 3D</a><a class="btn" href="zonasi.html?wp=${id}">Peraturan Zonasi</a><a class="btn" href="analisis.html?wp=${id}">Analisis</a></div>`;
    wrap.appendChild(card);
  }
  wrap.querySelectorAll('[data-sel]').forEach(b => b.onclick = () => RDTR.setWP(b.dataset.sel));
  window.addEventListener('wpchange', e => wrap.querySelectorAll('[data-sel]').forEach(b => b.textContent = b.dataset.sel === e.detail ? '✓ Aktif' : 'Pilih WP'));
})();
