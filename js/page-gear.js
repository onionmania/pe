/* 체육 물품 대장: 품명 · 수량 · 상태 · 보관 장소를 표로 관리 */
(function () {
  const PE = window.PE, React = window.React, h = PE.h, cn = PE.cn, I = PE.I;
  const { useState, useMemo } = React;
  const COND = ["양호", "수리 필요", "폐기 예정"];
  const PRESET = ["구기", "육상", "체조", "줄넘기", "라켓·네트", "안전·정리", "기타"];

  /* 칸 하나: 입력 중에는 이 칸 안에서만 바뀌고, 칸을 벗어날 때 저장해요 */
  const Cell = ({ value, onCommit, label, className, type, list, placeholder }) => {
    const [v, setV] = useState(null);
    const done = () => { if (v != null) { if (v !== String(value == null ? "" : value)) onCommit(v); setV(null); } };
    return h`<input className=${cn("input gx", className)} type=${type || "text"} inputMode=${type === "number" ? "numeric" : undefined} aria-label=${label} list=${list} placeholder=${placeholder} value=${v == null ? (value == null ? "" : value) : v}
      onFocus=${(e) => type === "number" && e.target.select()} onChange=${(e) => setV(e.target.value)} onBlur=${done} onKeyDown=${(e) => { if (e.key === "Enter") e.target.blur(); }} />`;
  };

  function Gear() {
    const S = PE.useStore(); const { yd } = S;
    const items = yd.gear || [];
    const [cat, setCat] = useState(""); const [q, setQ] = useState(""); const [del, setDel] = useState(null);
    const upd = (fn) => S.updYear((y) => ({ ...y, gear: fn(y.gear || []) }));
    const set = (id, patch) => upd((g) => g.map((x) => (x.id === id ? { ...x, ...patch } : x)));
    const add = () => upd((g) => [...g, { id: PE.uid(), cat: cat || "", name: "", qty: 1, cond: "양호", place: "", memo: "" }]);
    const cats = useMemo(() => { const s = new Set(); items.forEach((x) => x.cat && s.add(x.cat)); return [...s]; }, [items]);
    const query = q.trim();
    const rows = items.filter((x) => (!cat || x.cat === cat) && (!query || [x.name, x.cat, x.place, x.memo].some((t) => (t || "").includes(query))));
    const total = items.reduce((a, x) => a + (Number(x.qty) || 0), 0), need = items.filter((x) => x.cond !== "양호").length;
    const down = async () => { const head = ["분류", "품명", "수량", "상태", "보관 장소", "비고"]; const out = [head, ...rows.map((x) => [x.cat || "", x.name || "", Number(x.qty) || 0, x.cond || "", x.place || "", x.memo || ""])];
      await PE.download("체육물품대장.xlsx", PE.writeXlsx([{ name: "물품대장", widths: [12, 22, 8, 12, 16, 24], rows: out }])); };
    const delItem = del ? items.find((x) => x.id === del) : null;
    return h`<div className="page">
      <section className="card">
        <div className="card-head tight"><div className="card-title"><span className="ico sm">${I("box")}</span>체육 물품 대장</div>
          <div className="club-meta"><span className="badge num">${items.length}종 · ${total}개</span>${need ? h`<span className="badge warn num">점검 ${need}</span>` : null}
            <${PE.Button} size="sm" disabled=${!rows.length} onClick=${down}>${I("download")} 엑셀<//>
            <${PE.Button} size="sm" variant="primary" onClick=${add}>${I("plus")} 물품 추가<//></div></div>
        <div className="gx-bar"><input className="input" placeholder="품명·장소 검색" aria-label="검색" value=${q} onChange=${(e) => setQ(e.target.value)} />
          ${cats.length ? h`<div className="cc-row"><button type="button" className="cc" aria-pressed=${!cat} onClick=${() => setCat("")}>전체</button>${cats.map((c) => h`<button key=${c} type="button" className="cc" aria-pressed=${cat === c} onClick=${() => setCat(cat === c ? "" : c)}>${c}</button>`)}</div>` : null}</div>
        ${!items.length ? h`<p className="card-sub" style=${{ padding: "8px 2px" }}>‘물품 추가’를 눌러 체육 용품을 한 줄씩 적어 보세요. 입력하면 바로 저장돼요.</p>` : !rows.length ? h`<p className="card-sub" style=${{ padding: "8px 2px" }}>조건에 맞는 물품이 없어요.</p>` : h`<div className="paps-scroll"><table className="gx-t">
          <thead><tr><th>분류</th><th className="gx-nm">품명</th><th>수량</th><th>상태</th><th>보관 장소</th><th>비고</th><th></th></tr></thead>
          <tbody>${rows.map((x) => h`<tr key=${x.id} className=${cn(x.cond !== "양호" && "chk")}>
            <td><${Cell} label="분류" list="gx-cats" value=${x.cat} onCommit=${(v) => set(x.id, { cat: v.trim() })} /></td>
            <td className="gx-nm"><${Cell} label="품명" value=${x.name} placeholder="예: 농구공 6호" onCommit=${(v) => set(x.id, { name: v.trim() })} /></td>
            <td><${Cell} label="수량" type="number" className="num gx-q" value=${x.qty} onCommit=${(v) => set(x.id, { qty: Math.max(0, Math.floor(Number(v)) || 0) })} /></td>
            <td><button type="button" className=${cn("gx-cond", "c" + Math.max(0, COND.indexOf(x.cond)))} aria-label=${"상태: " + x.cond + ". 누르면 바뀌어요"} onClick=${() => set(x.id, { cond: COND[(COND.indexOf(x.cond) + 1) % COND.length] })}>${x.cond}</button></td>
            <td><${Cell} label="보관 장소" value=${x.place} onCommit=${(v) => set(x.id, { place: v.trim() })} /></td>
            <td><${Cell} label="비고" value=${x.memo} onCommit=${(v) => set(x.id, { memo: v.trim() })} /></td>
            <td><${PE.Button} icon size="sm" variant="ghost" aria-label="이 줄 삭제" onClick=${() => setDel(x.id)}>${I("trash")}<//></td></tr>`)}</tbody></table></div>`}
        <datalist id="gx-cats">${[...new Set([...cats, ...PRESET])].map((c) => h`<option key=${c} value=${c} />`)}</datalist></section>
      <${PE.ConfirmDialog} open=${!!delItem} danger title=${`‘${delItem && delItem.name ? delItem.name : "이 물품"}’을 삭제할까요?`} body="대장에서 이 줄이 지워져요." confirmLabel="삭제" onClose=${() => setDel(null)} onConfirm=${() => { upd((g) => g.filter((x) => x.id !== del)); setDel(null); }} />
    </div>`;
  }
  PE.pages = PE.pages || {};
  PE.pages.gear = Gear;
})();
