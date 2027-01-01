// Documento PDF del presupuesto de CON-NIVEL (A4). Necesita jsPDF y jsPDF-AutoTable.
(function (g) {
  const eur = n => { const [i, d] = Math.abs(+n || 0).toFixed(2).split("."); return ((+n || 0) < 0 ? "-" : "") + i.replace(/\B(?=(\d{3})+$)/g, ".") + "," + d + " €"; };
  const nf = n => (Math.round((+n || 0) * 100) / 100).toString().replace(".", ",");
  // Las fuentes estándar del PDF solo tienen los caracteres latinos habituales
  const lat = s => String(s == null ? "" : s).replace(/[−–—]/g, "-").replace(/[“”«»]/g, '"').replace(/[‘’]/g, "'").replace(/[^\x09\x0a\x20-\x7e\xa0-\xff€]/g, "");
  const CY = [23, 167, 202], PE = [15, 67, 89], DK = [0, 28, 43], GR = [62, 90, 104], LN = [222, 230, 234], FL = [233, 240, 243];
  const impL = l => l.q * ((+l.pr || 0) + (+l.prod || 0));

  g.crearPDF = function (P, CFG, T, logo) {
    const jsPDF = (g.jspdf && g.jspdf.jsPDF) || g.jsPDF;
    const doc = new jsPDF({ unit: "mm", format: "a4" });
    const W = 210, H = 297, M = 16, R = W - M;
    const txt = (s, x, y, o) => doc.text(lat(s), x, y, o);
    const font = (size, style, col) => { doc.setFont("helvetica", style || "normal"); doc.setFontSize(size); doc.setTextColor.apply(doc, col || PE); };

    // ---- Cabecera: logo y datos de la empresa
    if (logo) { try { doc.addImage(logo, "PNG", M, 12, 29, 26); } catch (e) {} }
    font(12, "bold", DK); txt(CFG.emp, R, 18, { align: "right" });
    font(9, "normal", GR);
    [CFG.nif ? "NIF " + CFG.nif : "", CFG.empDir, [CFG.empTel, CFG.empMail].filter(Boolean).join(" · ")].filter(Boolean).forEach((s, i) => txt(s, R, 23.5 + i * 4.6, { align: "right" }));
    doc.setDrawColor.apply(doc, CY); doc.setLineWidth(0.8); doc.line(M, 42, R, 42);

    // ---- Título y datos del documento
    font(21, "bold", DK); txt("PRESUPUESTO", M, 54);
    const hoy = new Date();
    const fecha = String(hoy.getDate()).padStart(2, "0") + "/" + String(hoy.getMonth() + 1).padStart(2, "0") + "/" + hoy.getFullYear();
    const meta = [["Nº", P.ref || "-"], ["Fecha", fecha], ["Validez", (P.val || 30) + " días"]];
    meta.forEach((m, i) => { const y = 48 + i * 4.8; font(9, "normal", GR); txt(m[0], R - 44, y); font(9, "bold", PE); txt(m[1], R, y, { align: "right" }); });

    // ---- Cliente y obra
    const cy = 62, half = (R - M) / 2;
    const cli = [P.cli, P.cliNif ? "NIF/DNI " + P.cliNif : "", P.tel, P.cliMail].filter(Boolean);
    const obra = doc.splitTextToSize(lat(P.dir || "-"), half - 10);
    const bh = Math.max(18, 9 + Math.max(cli.length, obra.length) * 4.6 + 2);
    doc.setFillColor.apply(doc, FL); doc.roundedRect(M, cy, R - M, bh, 2, 2, "F");
    font(7.5, "bold", GR); txt("CLIENTE", M + 5, cy + 6); txt("DIRECCIÓN DE LA OBRA", M + half + 5, cy + 6);
    cli.forEach((s, i) => { font(i ? 9 : 10.5, i ? "normal" : "bold", i ? GR : DK); txt(s, M + 5, cy + 11.5 + i * 4.6); });
    if (!cli.length) { font(9, "normal", GR); txt("-", M + 5, cy + 11.5); }
    font(9, "normal", PE); doc.text(obra, M + half + 5, cy + 11.5);
    let y = cy + bh + 9;
    if (P.tit) { font(13, "bold", PE); const tl = doc.splitTextToSize(lat(P.tit), R - M); doc.text(tl, M, y); y += tl.length * 5.5 + 1; }

    // ---- Tabla de partidas con jerarquía: capítulo > partida > producto
    const sub = {}; let cur = -1;
    P.lineas.forEach((l, i) => { if (l.t === "cap") { cur = i; sub[i] = 0; } else if (cur >= 0) sub[cur] += impL(l); });
    const grupos = []; let nc = 0, np = 0;
    P.lineas.forEach((l, i) => {
      if (l.t === "cap") { nc++; np = 0;
        const st = { fillColor: PE, textColor: 255, fontStyle: "bold", fontSize: 9.5 };
        grupos.push({ head: [[{ content: String(nc), styles: st }, { content: lat(l.d), colSpan: 4, styles: st }, { content: eur(sub[i]), styles: Object.assign({ halign: "right" }, st) }]], body: [] });
      } else { np++;
        if (!grupos.length) grupos.push({ head: null, body: [] });
        const pn = lat(l.pn || "");
        grupos[grupos.length - 1].body.push([{ content: (nc ? nc + "." : "") + np, styles: { textColor: GR } },
          { content: lat(l.d), pn: pn, styles: pn ? { cellPadding: { top: 2.2, right: 2, bottom: 6, left: 2 } } : {} },
          lat(l.u), nf(l.q), eur((+l.pr || 0) + (+l.prod || 0)), { content: eur(impL(l)), styles: { fontStyle: "bold", textColor: DK } }]);
      }
    });
    const base = { margin: { left: M, right: M, top: 18, bottom: 22 }, theme: "plain",
      styles: { font: "helvetica", fontSize: 9, textColor: PE, cellPadding: { top: 2.2, right: 2, bottom: 2.2, left: 2 }, lineColor: LN, lineWidth: { bottom: 0.2 }, valign: "top", overflow: "linebreak" },
      columnStyles: { 0: { cellWidth: 12 }, 2: { cellWidth: 12 }, 3: { cellWidth: 20, halign: "right" }, 4: { cellWidth: 26, halign: "right" }, 5: { cellWidth: 28, halign: "right" } },
      rowPageBreak: "avoid" };
    // Rótulos de columnas, una vez
    doc.setFillColor.apply(doc, FL); doc.rect(M, y, R - M, 7, "F"); font(8, "bold", GR);
    txt("Nº", M + 2, y + 4.7); txt("Partida", M + 14, y + 4.7); txt("Ud", R - 86 + 2, y + 4.7);
    txt("Cantidad", R - 54 - 2, y + 4.7, { align: "right" }); txt("Precio", R - 28 - 2, y + 4.7, { align: "right" }); txt("Importe", R - 2, y + 4.7, { align: "right" });
    y += 7;
    grupos.forEach(gr => {
      if (y + 26 > H - 22) { doc.addPage(); y = 18; }   // el capítulo no se queda solo al pie de la página
      doc.autoTable(Object.assign({}, base, { startY: y, head: gr.head || [], body: gr.body, showHead: "everyPage",
        didDrawCell: d => { const r = d.cell.raw; if (d.section === "body" && r && r.pn) { doc.setFont("helvetica", "normal"); doc.setFontSize(7.5); doc.setTextColor.apply(doc, GR);
          doc.text(doc.splitTextToSize(r.pn, d.cell.width - 4)[0], d.cell.x + 2, d.cell.y + d.cell.height - 2.4); } } }));
      y = doc.lastAutoTable.finalY;
    });
    y += 8;

    // ---- Totales
    const rows = [["Partidas", eur(T.sub)]];
    if (T.ayu) rows.push(["Ayudas CONNI (" + nf(P.ayu) + " %)", eur(T.ayu)]);
    if (T.gg) rows.push(["Gastos generales y beneficio", eur(T.gg)]);
    if (T.dto) rows.push(["Descuento (" + nf(P.dto) + " %)", "- " + eur(T.dto)]);
    rows.push(["Base imponible", eur(T.base)], ["IVA (" + nf(P.iva) + " %)", eur(T.iva)]);
    const tw = 82, tx = R - tw, th = rows.length * 5.6 + 14;
    const cabe = h => { if (y + h > H - 24) { doc.addPage(); y = 20; } };
    cabe(th);
    rows.forEach((r, i) => { font(9.5, "normal", GR); txt(r[0], tx + 3, y + 4 + i * 5.6); font(9.5, "normal", PE); txt(r[1], R - 3, y + 4 + i * 5.6, { align: "right" }); });
    const ty = y + rows.length * 5.6 + 2;
    doc.setFillColor.apply(doc, PE); doc.roundedRect(tx, ty, tw, 11, 2, 2, "F");
    font(11, "bold", [255, 255, 255]); txt("TOTAL", tx + 4, ty + 7.2); font(13, "bold", [255, 255, 255]); txt(eur(T.tot), R - 4, ty + 7.4, { align: "right" });
    y = ty + 11 + 10;

    // ---- Observaciones y condiciones
    if ((P.obs || "").trim()) {
      const ls = doc.splitTextToSize(lat(P.obs), R - M);
      cabe(12); font(7.5, "bold", GR); txt("OBSERVACIONES Y CONDICIONES", M, y); y += 5;
      font(9, "normal", PE);
      ls.forEach(s => { if (y > H - 26) { doc.addPage(); y = 20; } doc.text(s, M, y); y += 4.4; });
      y += 6;
    }

    // ---- Firmas
    cabe(34); y += 18;
    doc.setDrawColor.apply(doc, GR); doc.setLineWidth(0.2);
    doc.line(M, y, M + 70, y); doc.line(R - 70, y, R, y);
    font(8.5, "normal", GR); txt("Firma de la empresa", M, y + 4.5); txt("Conforme del cliente", R - 70, y + 4.5);

    // ---- Pie en todas las páginas
    const n = doc.getNumberOfPages();
    const pie = [CFG.emp, CFG.nif ? "NIF " + CFG.nif : "", CFG.empDir, CFG.empTel].filter(Boolean).join(" · ");
    for (let i = 1; i <= n; i++) { doc.setPage(i);
      doc.setDrawColor.apply(doc, LN); doc.setLineWidth(0.2); doc.line(M, H - 15, R, H - 15);
      font(7.5, "normal", GR); txt(pie, M, H - 10.5); txt("Página " + i + " de " + n, R, H - 10.5, { align: "right" }); }
    doc.setProperties({ title: "Presupuesto " + (P.ref || ""), author: CFG.emp });
    return doc;
  };
})(typeof window !== "undefined" ? window : globalThis);
