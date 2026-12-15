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

  /* 표(엑셀 파일·붙여넣기)에서 물품 줄 만들기: 첫 줄의 구분/품명/장소/수량/비고(/상태) 제목으로 열을 찾아요 */
  const WARN = /점검 필요|파손|고장|위험/;
  const parseRows = (rows) => {
    const clean = rows.map((r) => r.map((c) => (c == null ? "" : String(c).trim()))).filter((r) => r.some(Boolean));
    if (!clean.length) return [];
    const head = clean[0]; const at = (...ns) => head.findIndex((c) => ns.includes(c.replace(/\s/g, "")));
    const ci = { cat: at("구분", "분류"), name: at("품명", "이름", "물품"), place: at("장소", "보관장소", "위치"), qty: at("수량", "개수"), memo: at("비고", "메모"), cond: at("상태"), chk: at("점검일자", "점검일") };
    const hasHead = ci.name >= 0; const body = hasHead ? clean.slice(1) : clean; if (!hasHead) Object.assign(ci, { cat: 0, name: 1, place: 2, qty: 3, memo: 4, cond: -1, chk: -1 });
    const g = (r, i) => (i >= 0 && r[i] != null ? String(r[i]).trim() : "");
    return body.filter((r) => g(r, ci.name)).map((r) => {
      const q = g(r, ci.qty), memo = g(r, ci.memo), c = g(r, ci.cond);
      return { id: PE.uid(), cat: g(r, ci.cat), name: g(r, ci.name), qty: /^\d+$/.test(q) ? Number(q) : q, cond: COND.includes(c) ? c : WARN.test(memo) ? "수리 필요" : "양호", place: g(r, ci.place), memo, chk: g(r, ci.chk) };
    });
  };
  const ImportDialog = ({ onClose, onApply, count }) => {
    const [txt, setTxt] = useState(""); const [err, setErr] = useState(""); const [list, setList] = useState(null); const fileIn = React.useRef(null);
    const fromText = (t) => { setTxt(t); setErr(""); const rows = t.split(/\r?\n/).map((l) => l.split("\t")); const l = parseRows(rows); setList(l.length ? l : null); if (t.trim() && !l.length) setErr("물품을 찾지 못했어요. 첫 줄에 '품명' 제목이 있는지 확인해 주세요."); };
    const read = async (file) => { if (!file) return; try { const sh = await PE.readXlsx(await file.arrayBuffer()); const l = parseRows((sh[0] && sh[0].rows) || []); setList(l.length ? l : null); setErr(l.length ? "" : "물품을 찾지 못했어요. 첫 줄에 '품명' 제목이 있는지 확인해 주세요."); } catch (e) { setErr("읽을 수 없는 파일이에요. 엑셀(.xlsx) 파일을 골라 주세요."); } };
    const warn = list ? list.filter((x) => x.cond !== "양호").length : 0;
    return h`<${PE.Dialog} open=${true} onClose=${onClose} mid><h2>물품 가져오기</h2>
      <p className="card-sub">엑셀(또는 구글 시트)에서 표를 복사해 아래에 붙여 넣거나 엑셀 파일을 골라 주세요. 첫 줄에 구분·품명·장소·수량·비고(상태) 제목이 있으면 열을 알아서 맞춰요.</p>
      <div className="imp-btns"><${PE.Button} onClick=${() => fileIn.current && fileIn.current.click()}>${I("upload")} 엑셀 파일 선택<//></div>
      <input ref=${fileIn} type="file" accept=".xlsx" hidden onChange=${(e) => read(e.target.files[0])} />
      <textarea className="input" style=${{ width: "100%", height: 110, marginTop: 8, padding: 8 }} placeholder="여기에 붙여 넣기" aria-label="붙여 넣기" value=${txt} onChange=${(e) => fromText(e.target.value)}></textarea>
      ${err ? h`<p className="form-err">${err}</p>` : null}
      ${list ? h`<p className="card-sub" style=${{ marginTop: 8 }}>${list.length}종을 찾았어요.${warn ? ` 비고에 '점검 필요·파손·고장·위험'이 있는 ${warn}종은 상태를 '수리 필요'로 해 둬요.` : ""} 지금 대장에는 ${count}종이 있어요.</p>` : null}
      <div className="dialog-foot"><div></div><div><${PE.Button} onClick=${onClose}>취소<//>
        <${PE.Button} disabled=${!list} onClick=${() => onApply(list, true)}>전부 바꾸기<//><${PE.Button} variant="primary" disabled=${!list} onClick=${() => onApply(list, false)}>뒤에 추가<//></div></div><//>`;
  };

  function Gear() {
    const S = PE.useStore(); const { yd } = S;
    const items = yd.gear || [];
    const [cat, setCat] = useState(""); const [q, setQ] = useState(""); const [del, setDel] = useState(null); const [imp, setImp] = useState(false); const [ckId, setCkId] = useState(null);
    const upd = (fn) => S.updYear((y) => ({ ...y, gear: fn(y.gear || []) }));
    const set = (id, patch) => upd((g) => g.map((x) => (x.id === id ? { ...x, ...patch } : x)));
    const add = () => upd((g) => [{ id: PE.uid(), cat: cat || "", name: "", qty: 1, cond: "양호", place: "", memo: "", chk: "" }, ...g]);
    const cats = useMemo(() => { const s = new Set(); items.forEach((x) => x.cat && s.add(x.cat)); return [...s]; }, [items]);
    const query = q.trim();
    const rows = items.filter((x) => (!cat || x.cat === cat) && (!query || [x.name, x.cat, x.place, x.memo].some((t) => (t || "").includes(query))));
    const total = items.reduce((a, x) => a + (parseInt(x.qty, 10) || 0), 0), need = items.filter((x) => x.cond !== "양호").length;
    const down = async () => { const head = ["분류", "품명", "수량", "상태", "보관 장소", "비고", "점검일자"]; const out = [head, ...rows.map((x) => [x.cat || "", x.name || "", x.qty == null ? "" : x.qty, x.cond || "", x.place || "", x.memo || "", x.chk || ""])];
      await PE.download("체육물품대장.xlsx", PE.writeXlsx([{ name: "물품대장", widths: [12, 22, 8, 12, 16, 24, 12], rows: out }])); };
    const delItem = del ? items.find((x) => x.id === del) : null;
    return h`<div className="page">
      <section className="card">
        <div className="card-head tight"><input className="input gx-search" placeholder="품명·장소 검색" aria-label="검색" value=${q} onChange=${(e) => setQ(e.target.value)} />
          <div className="club-meta"><span className="badge num">${items.length}종 · ${total}개</span>${need ? h`<span className="badge warn num">점검 ${need}</span>` : null}
            <${PE.Button} size="sm" onClick=${() => setImp(true)}>${I("upload")} 가져오기<//>
            <${PE.Button} size="sm" disabled=${!rows.length} onClick=${down}>${I("download")} 엑셀<//>
            <${PE.Button} size="sm" variant="primary" onClick=${add}>${I("plus")} 물품 추가<//></div></div>
        <div className="gx-bar">${cats.length ? h`<div className="cc-row"><button type="button" className="cc" aria-pressed=${!cat} onClick=${() => setCat("")}>전체</button>${cats.map((c) => h`<button key=${c} type="button" className="cc" aria-pressed=${cat === c} onClick=${() => setCat(cat === c ? "" : c)}>${c}</button>`)}</div>` : null}</div>
        ${!items.length ? h`<p className="card-sub" style=${{ padding: "8px 2px" }}>‘물품 추가’를 눌러 체육 용품을 한 줄씩 적어 보세요. 입력하면 바로 저장돼요.</p>` : !rows.length ? h`<p className="card-sub" style=${{ padding: "8px 2px" }}>조건에 맞는 물품이 없어요.</p>` : h`<div className="paps-scroll"><table className="gx-t gear-t">
          <thead><tr><th>분류</th><th className="gx-nm l">품명</th><th>수량</th><th>상태</th><th>보관 장소</th><th className="l">비고</th><th className="gx-ck-h">점검일자</th><th></th></tr></thead>
          <tbody>${rows.map((x) => h`<tr key=${x.id} className=${cn(x.cond !== "양호" && "chk")}>
            <td><${Cell} label="분류" list="gx-cats" value=${x.cat} onCommit=${(v) => set(x.id, { cat: v.trim() })} /></td>
            <td className="gx-nm l"><${Cell} label="품명" value=${x.name} placeholder="예: 농구공 6호" onCommit=${(v) => set(x.id, { name: v.trim() })} /></td>
            <td><${Cell} label="수량" className="num gx-q" value=${x.qty} onCommit=${(v) => set(x.id, { qty: /^\d+$/.test(v.trim()) ? Number(v.trim()) : v.trim() })} /></td>
            <td><button type="button" className=${cn("gx-cond", "c" + Math.max(0, COND.indexOf(x.cond)))} aria-label=${"상태: " + x.cond + ". 누르면 바뀌어요"} onClick=${() => set(x.id, { cond: COND[(COND.indexOf(x.cond) + 1) % COND.length] })}>${x.cond}</button></td>
            <td><${Cell} label="보관 장소" value=${x.place} onCommit=${(v) => set(x.id, { place: v.trim() })} /></td>
            <td className="l"><${Cell} label="비고" value=${x.memo} onCommit=${(v) => set(x.id, { memo: v.trim() })} /></td>
            <td className="gx-ck-c"><button type="button" className=${cn("gx-ck", x.chk && "on")} aria-label=${x.chk ? "점검일자 " + x.chk + ". 누르면 바꾸거나 지울 수 있어요" : "누르면 오늘 날짜가 입력돼요"} onClick=${() => (x.chk ? setCkId(x.id) : set(x.id, { chk: PE.today() }))}>${x.chk || "탭해서 입력"}</button></td>
            <td><${PE.Button} icon size="sm" variant="ghost" aria-label="이 줄 삭제" onClick=${() => setDel(x.id)}>${I("trash")}<//></td></tr>`)}</tbody></table></div>`}
        <datalist id="gx-cats">${[...new Set([...cats, ...PRESET])].map((c) => h`<option key=${c} value=${c} />`)}</datalist></section>
      ${ckId ? h`<${PE.Dialog} open=${true} onClose=${() => setCkId(null)} narrow><h2>점검일자</h2>
        <p className="card-sub">${(items.find((x) => x.id === ckId) || {}).name || "이 물품"}의 점검일자는 ${(items.find((x) => x.id === ckId) || {}).chk} 예요. 어떻게 할까요?</p>
        <div className="dialog-foot"><div><${PE.Button} variant="danger" onClick=${() => { set(ckId, { chk: "" }); setCkId(null); }}>지우기<//></div><div><${PE.Button} onClick=${() => setCkId(null)}>그대로 두기<//><${PE.Button} variant="primary" onClick=${() => { set(ckId, { chk: PE.today() }); setCkId(null); }}>오늘(${PE.today()})로 바꾸기<//></div></div><//>` : null}
      ${imp ? h`<${ImportDialog} count=${items.length} onClose=${() => setImp(false)} onApply=${(l, replace) => { upd((g) => (replace ? l : [...g, ...l])); setImp(false); }} />` : null}
      <${PE.ConfirmDialog} open=${!!delItem} danger title=${`‘${delItem && delItem.name ? delItem.name : "이 물품"}’을 삭제할까요?`} body="대장에서 이 줄이 지워져요." confirmLabel="삭제" onClose=${() => setDel(null)} onConfirm=${() => { upd((g) => g.filter((x) => x.id !== del)); setDel(null); }} />
    </div>`;
  }
  PE.pages = PE.pages || {};
  PE.pages.gear = Gear;
})();
