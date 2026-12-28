// Daftar tautan dari config.json > daftarTautan. Kemunculan baris: Prismatic Panel Unfold.
"use strict";
window.tautanDaftar = (cfg) => {
  const section = document.getElementById("tautan"), list = document.getElementById("rows");
  const items = (Array.isArray(cfg.daftarTautan) ? cfg.daftarTautan : []).filter((x) => x && (x.nama || x.url));
  section.hidden = false;
  if (cfg.judulTautan) section.querySelector("h2").textContent = cfg.judulTautan;
  const KOSONG = "Deskripsi untuk tautan ini belum ditulis.";

  list.innerHTML = items.map((x, i) => {
    let url = String(x.url ?? "").trim();
    if (url && !/^[a-z][a-z0-9+.-]*:/i.test(url)) url = "https://" + url; // "contoh.com" tetap bisa dipakai
    const aman = /^(https?|mailto):/i.test(url);
    const alamat = aman ? url.replace(/^(https?:\/\/(www\.)?|mailto:)/i, "").replace(/\/$/, "") : "Tautan belum diisi";
    const nama = String(x.nama || alamat), teks = String(x.deskripsi ?? "").trim();
    const link = (cls, isi) => (aman ? `<a class="${cls}" href="${esc(url)}" target="_blank" rel="noopener">${isi}</a>` : `<span class="${cls}">${isi}</span>`);
    return `<li class="row">
      <i class="edge" aria-hidden="true"></i>
      <div class="row-head">
        <span class="row-no">${String(i + 1).padStart(2, "0")}</span>
        <h3 class="row-name">${esc(nama)}</h3>
        ${link("row-url", esc(alamat))}
        <button type="button" class="toggle" aria-expanded="false" aria-controls="panel-${i}" aria-label="Buka deskripsi ${esc(nama)}">
          <svg viewBox="0 0 44 44" aria-hidden="true"><circle class="ring" cx="22" cy="22" r="21"/><circle class="draw" cx="22" cy="22" r="21" pathLength="100"/><g transform="translate(22 22)"><path class="chev" d="M3.5-7-3.5 0 3.5 7"/></g></svg>
        </button>
      </div>
      <div class="panel" id="panel-${i}" inert><div class="panel-clip"><div class="panel-body">
        <p class="desc${teks ? "" : " empty"}">${esc(teks || KOSONG)}</p>
        ${aman ? link("visit", "Buka tautan") : ""}
      </div></div></div>
    </li>`;
  }).join("") || `<li class="note">Belum ada tautan. Tambahkan di config.json, bagian daftarTautan.</li>`;

  list.onclick = (e) => {
    const button = e.target.closest(".toggle"); if (!button) return;
    const row = button.closest(".row"), open = row.classList.toggle("open");
    button.setAttribute("aria-expanded", open);
    button.setAttribute("aria-label", `${open ? "Tutup" : "Buka"} deskripsi ${row.querySelector(".row-name").textContent}`);
    row.querySelector(".panel").inert = !open;
  };

  if (matchMedia("(prefers-reduced-motion: reduce)").matches || !("IntersectionObserver" in window)) return;
  const show = (row, delay) => {
    row.style.setProperty("--d", `${delay}ms`); row.classList.add("in");
    setTimeout(() => row.classList.remove("wait", "in"), delay + 1400); // bersihkan setelah selesai
  };
  const io = new IntersectionObserver((list) => {
    list.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)
      .forEach((e, i) => { io.unobserve(e.target); show(e.target, i * 110); });
  }, { rootMargin: "0px 0px -6% 0px", threshold: 0.2 });
  list.querySelectorAll(".row").forEach((row) => { row.classList.add("wait"); io.observe(row); });
  list.addEventListener("focusin", (e) => { const row = e.target.closest(".row.wait:not(.in)"); if (row) { io.unobserve(row); show(row, 0); } });
};
