/* 시간표: 기초 시간표 → 시수 계산 → 학기 시간표 */
(function () {
  const PE = window.PE, React = window.React, h = PE.h, cn = PE.cn, I = PE.I;
  const { useState, useMemo, useEffect, useRef } = React;
  const DOW = ["일", "월", "화", "수", "목", "금", "토"];
  const periods = Array.from({ length: PE.PERIODS }, (_, i) => i + 1);

  /* 학급 고르는 칩 줄 (학년별로 묶음) */
  function ClassChips({ classes, value, onPick, size }) {
    const grades = [...new Set(classes.map((c) => c.grade))];
    return h`<div className=${cn("cc-wrap", size)}>${grades.map((g) => h`<div className="cc-row" key=${g}>${classes.filter((c) => c.grade === g).map((c) =>
      h`<button key=${c.key} type="button" className="cc" aria-pressed=${value === c.key} style=${{ "--tag": PE.GRADE_COLORS[c.grade] }} onClick=${() => onPick(value === c.key ? null : c.key)}>${c.key}</button>`)}</div>`)}</div>`;
  }

  function Timetable() {
    const S = PE.useStore(); const { yd } = S; const today = PE.today();
    const classes = PE.myClasses(yd);
    const curSem = PE.currentSem(yd, today);
    const sem = S.state.prefs.sem || (curSem === 2 ? 2 : 1); const setSem = (v) => S.setPref("sem", v);
    const [paint, setPaint] = useState(null);            // null | 학급키 | "erase"
    const [cell, setCell] = useState(null);              // {day, period} 기초 시간표 칸 선택
    const [dayEdit, setDayEdit] = useState(null);        // 날짜 문자열
    const [jSel, setJSel] = useState([]); const [jPs, setJPs] = useState([]); const [pickP, setPickP] = useState(null); useEffect(() => { setPickP(null); }, [dayEdit]); const [jGs, setJGs] = useState([]); /* jGs: 이미 정해 둔 합반들(최대 3) */ /* 합반 만들기: 고른 반 · 고른 교시 */
    useEffect(() => { const gs = dayEdit ? PE.jointGroups(yd, dayEdit).filter((g) => g.ks.length >= 2 && g.ps.length).map((g) => ({ ks: g.ks, ps: g.ps })).slice(0, 3) : []; setJGs(gs); setJSel([]); setJPs([]); }, [dayEdit]);
    const [applyOpen, setApplyOpen] = useState(false);
    const [clearOpen, setClearOpen] = useState(false);
    const [month, setMonth] = useState(null);
    useEffect(() => { setMonth(null); }, [sem]);
    const [copyOpen, setCopyOpen] = useState(false);
    const [flash, setFlash] = useState(0);
    const layout = S.state.prefs.scLayout, mode = S.state.prefs.scMode; const [raw, setRaw] = useState(false); /* 원본 보기: 지난 날 어둡게 + 합반 묶음을 끄고 기본 모양으로 */
    const inSem = (x) => x.start && x.end && today >= x.start && today <= x.end;
    const todaySem = inSem(yd.sem1) ? 1 : inSem(yd.sem2) ? 2 : null;
    const goToday = () => { setSem(todaySem); setMonth(today.slice(0, 7)); setFlash((n) => n + 1); };
    useEffect(() => {
      if (!flash) return;
      const timer = setTimeout(() => {
        let d = today; while (PE.isWeekend(d)) d = PE.addDays(d, 1);
        const el = document.querySelector(`.sc-cell[data-date="${d}"]`); if (!el) return;
        el.scrollIntoView({ block: "center", behavior: "smooth" });
        el.classList.remove("flash"); void el.offsetWidth; el.classList.add("flash");
      }, 80);
      return () => clearTimeout(timer);
    }, [flash]);

    const r = sem === 2 ? yd.sem2 : yd.sem1; const hasRange = r.start && r.end && r.end >= r.start;
    const weekly = yd.weekly[sem] || {};
    const off = PE.offSet(yd); const holMap = new Map(yd.holidays.map((x) => [x.start, x]));
    const stats = PE.hoursStats(yd, sem, today);
    const setCellKey = (day, period, key) => S.setWeeklyCell(sem, day, period, key);

    const clickBase = (day, period, e) => {
      const cur = (weekly[day] || {})[period];
      if (paint === "erase") setCellKey(day, period, null);
      else if (paint) setCellKey(day, period, cur === paint ? null : paint);
      else setCell({ day, period, x: e.clientX, y: e.clientY });
    };

    /* 학기 달력용 월 목록 */
    const months = useMemo(() => { if (!hasRange) return []; const out = []; let d = r.start.slice(0, 7);
      while (d <= r.end.slice(0, 7)) { out.push(d); const [y, m] = d.split("-").map(Number); d = PE.ymd(new Date(y, m, 1)).slice(0, 7); } return out; }, [r.start, r.end]);
    const view = month && months.includes(month) ? month : (months.includes(today.slice(0, 7)) ? today.slice(0, 7) : months[0]);

    /* 합반 이름: 3-1·3-2 → 3-1&2 / 3-1·4-2 → 3-1&4-2 */
    const jLabel = (keys) => { const by = {}; [...keys].sort().forEach((k) => { const [g, c] = String(k).split("-"); (by[g] = by[g] || []).push(c); }); return Object.entries(by).map(([g, cs]) => `${g}-${cs.join("&")}`).join("&"); };

    /* 월~금 주 단위 줄. keep(날짜)가 거짓이면 빈 칸 */
    const weeks = useMemo(() => {
      if (!hasRange || !view) return [];
      const cont = mode === "cont"; const [y, m] = view.split("-").map(Number);
      const from = cont ? PE.parse(r.start) : new Date(y, m - 1, 1), to = cont ? PE.parse(r.end) : new Date(y, m, 0);
      const keep = (s) => (cont ? s >= r.start && s <= r.end : s.slice(0, 7) === view);
      const mon = new Date(from); mon.setDate(from.getDate() - ((from.getDay() + 6) % 7));
      const out = []; const base0 = PE.parse(r.start); base0.setDate(base0.getDate() - ((base0.getDay() + 6) % 7));
      while (mon <= to) { const row = []; for (let i = 0; i < 5; i++) { const d = new Date(mon); d.setDate(mon.getDate() + i); const s = PE.ymd(d); row.push(keep(s) ? s : null); } if (row.some(Boolean)) { row.wk = Math.round((mon - base0) / (7 * 864e5)) + 1; out.push(row); } mon.setDate(mon.getDate() + 7); }
      return out;
    }, [view, mode, r.start, r.end]);
    const pickMonth = (m) => { if (mode === "cont") { const el = document.getElementById("sc-m-" + m) || document.querySelector(`.sc-cell[data-date^="${m}-"]:not(.blank)`); if (el) el.scrollIntoView({ block: "start", behavior: "smooth" }); } else setMonth(m); };
    const scCells = [];
    const dividers = false; const seen = new Set();
    weeks.forEach((row, wi) => {
      if (dividers) for (const date of row) { if (date && !seen.has(date.slice(0, 7))) { seen.add(date.slice(0, 7)); scCells.push(h`<div key=${"m" + date} id=${"sc-m-" + date.slice(0, 7)} className="sc-month">${Number(date.slice(5, 7))}월</div>`); break; } }
      scCells.push(h`<span key=${"wk" + wi} className="sc-wk num">${row.wk}<small>주</small></span>`);
      row.forEach((date, di) => {
        if (!date) { scCells.push(h`<div key=${wi + "-" + di} className="sc-cell blank"></div>`); return; }
        const inRange = date >= r.start && date <= r.end; const hol = holMap.get(date); const map = yd.schedule[date] || {}; const gs = raw ? [] : PE.jointGroups(yd, date).filter((g) => g.ks.length >= 2 && g.ps.length); const jOn = {}; const inG = {}; gs.forEach((g, gi) => g.ks.forEach((k) => { (inG[k] = inG[k] || new Set()); g.ps.forEach((q) => { jOn[q] = gi; inG[k].add(q); }); })); const jg = gs.map((g) => g.ks); const hasJ = gs.length > 0;
        scCells.push(h`<button key=${date} data-date=${date} type="button" disabled=${!inRange || !!hol} className=${cn("sc-cell", hol && hol.kind, !inRange && "out", date === today && "today", date < today && inRange && !raw && "past")} onClick=${() => setDayEdit(date)} aria-label=${PE.fmt(date, { dow: true })}>
          <span className="sc-date"><b className="d num">${mode === "cont" ? `${Number(date.slice(5, 7))}.${Number(date.slice(8))}` : Number(date.slice(8))}</b>${hol ? h`<em>${hol.name}</em>` : null}</span>
          ${inRange && !hol ? h`<span className=${cn("sc-slots", layout)}>${(() => { const out = []; let i = 0;
            while (i < periods.length) { const p = periods[i], g = jOn[p];
              if (g != null) { let j = i; while (j + 1 < periods.length && jOn[periods[j + 1]] === g) j++; const n = j - i + 1; const lbl = jLabel(jg[g]); const gl = "ABC"[g];
                out.push(h`<span key=${"g" + p} className=${"jbox g" + gl} style=${{ "--n": n }} title=${lbl + " 합반 " + periods[i] + "~" + periods[j] + "교시"}><b>${lbl}</b>${Array.from({ length: n - 1 }, (_, q) => h`<i key=${q} className="jd" style=${{ "--at": ((q + 1) * 100) / n + "%" }}></i>`)}</span>`); i = j + 1; continue; }
              out.push(map[p] ? h`<span key=${p} className=${cn("slot-w", inG[map[p]] && !inG[map[p]].has(p) && "jx")}><${PE.ClassTag} k=${map[p]} className="mini" /></span>` : h`<span key=${p} className="slot-empty num">${p}교시</span>`); i++; }
            return out; })()}</span>` : null}</button>`);
      });
    });

    /* 시수 */
    const rows = classes.map((c) => ({ ...c, target: (yd.hours[sem] || {})[c.key], planned: (stats[c.key] || {}).planned || 0, extra: (stats[c.key] || {}).extra || 0 }));
    const totalTarget = rows.reduce((n, x) => n + (x.target || 0), 0), totalPlanned = rows.reduce((n, x) => n + x.planned, 0), totalActual = rows.reduce((n, x) => n + x.planned + x.extra, 0), totalExtra = rows.reduce((n, x) => n + x.extra, 0);
    const diffCell = (x) => { if (x.target == null) return h`<span className="card-sub">–</span>`; const d = x.target - x.planned;
      return d === 0 ? h`<span className="diff ok">${I("check", "")}</span>` : d > 0 ? h`<span className="diff short num">${d} 부족</span>` : h`<span className="diff over num">${-d} 초과</span>`; };

    const dayMap = dayEdit ? yd.schedule[dayEdit] || {} : {};
    const setDay = (period, key) => { const next = { ...dayMap }; if (key) next[period] = key; else delete next[period]; S.setScheduleDay(dayEdit, next); };
    const dayCls = [...new Set(periods.map((p) => dayMap[p]).filter(Boolean))];
    /* 완료·닫기: 고른 반(2개 이상)과 교시가 있으면 합반으로 저장해요 */
    /* 합반 교시: 눌러서 켜고 끄고, 누른 채 끌면 이어서 여러 교시를 한 번에 켜거나 꺼요 */
    const drag = useRef(null);
    const occ = {}; jGs.forEach((g, gi) => g.ps.forEach((q) => { occ[q] = gi; }));
    const startDrag = (e, p, on) => { if (e.button != null && e.button > 0) return; if (occ[p] != null) return; e.preventDefault(); drag.current = { on, from: p, base: jPs, moved: false }; setJPs(on ? (jPs.includes(p) ? jPs : [...jPs, p]) : jPs.filter((x) => x !== p));
      const mv = (ev) => { const el = document.elementFromPoint(ev.clientX, ev.clientY); const b = el && el.closest && el.closest("[data-p]"); if (!b || !drag.current) return; const q = Number(b.dataset.p); const d = drag.current; d.moved = true;
        const lo = Math.min(d.from, q), hi = Math.max(d.from, q); const range = periods.filter((x) => x >= lo && x <= hi && occ[x] == null);
        setJPs(d.on ? [...new Set([...d.base, ...range])] : d.base.filter((x) => !range.includes(x))); };
      const up = () => { drag.current = null; window.removeEventListener("pointermove", mv); window.removeEventListener("pointerup", up); window.removeEventListener("pointercancel", up); };
      window.addEventListener("pointermove", mv); window.addEventListener("pointerup", up); window.addEventListener("pointercancel", up); };
    const togJ = (k) => { const nx = jSel.includes(k) ? jSel.filter((x) => x !== k) : [...jSel, k];
      /* 함께할 반을 풀면 지금까지 고른 교시는 그 합반으로 확정되고, 새 합반을 이어서 만들 수 있어요 */
      if (jSel.length >= 2 && nx.length < 2 && jPs.length && jGs.length < 3) { setJGs([...jGs, { ks: dayCls.filter((x) => jSel.includes(x)), ps: [...jPs].sort((a, b) => a - b) }]); setJSel([]); setJPs([]); return; }
      setJSel(nx); };
    const dropJ = (gi, q) => setJGs(jGs.map((g, i) => (i === gi ? { ...g, ps: g.ps.filter((x) => x !== q) } : g)).filter((g) => g.ps.length));
    const closeDay = () => { if (dayEdit) { const gs = PE.jointGroups(yd, dayEdit).map((g) => ({ ks: g.ks, ps: g.ps })); const ks = dayCls.filter((k) => jSel.includes(k)); const cur = ks.length >= 2 && jPs.length ? [{ ks, ps: [...jPs].sort((a, b) => a - b) }] : [];
        const next = [...jGs.map((g) => ({ ks: g.ks.filter((k) => dayCls.includes(k)), ps: g.ps })).filter((g) => g.ks.length >= 2 && g.ps.length), ...cur].slice(0, 3);
        if (JSON.stringify(next) !== JSON.stringify(gs)) S.setJoint(dayEdit, next.length ? next : null); } setDayEdit(null); };
    const weeklyOf = (date) => (yd.weekly[sem] || {})[PE.dow(date)] || {};

    const applyCount = hasRange ? PE.schoolDays(r, off).length : 0;
    const hasWeekly = Object.values(weekly).some((d) => Object.keys(d).length);
    const has1 = Object.values(yd.weekly[1] || {}).some((d) => Object.keys(d).length);

    return h`<div className="page">

      ${classes.length === 0 ? h`<section className="card"><p className="empty-note" style=${{ marginTop: 0 }}><a href="#settings" style=${{ color: "var(--primary)", fontWeight: 700 }}>기본 설정</a>에서 담당 학급을 먼저 골라 주세요.</p></section>` : h`
      <div className="tt-top">
        <section className="card">
          <div className="card-head tight"><div className="card-title"><span className="ico sm">${I("clock")}</span>기초 시간표</div>
            ${sem === 2 ? h`<${PE.Button} size="sm" disabled=${!has1} onClick=${() => (hasWeekly ? setCopyOpen(true) : S.copyWeekly(1, 2))}>${I("copy")} 1학기 가져오기<//>` : null}</div>
          <div className="paint">
            <span className="paint-label">칠하기</span>
            <${ClassChips} classes=${classes} value=${paint} onPick=${(k) => setPaint(k)} />
</div>
          <div className="tt">
            <span></span>${PE.DAYS.map((d, i) => h`<span className=${cn("tt-h", (new Date(today + "T00:00:00").getDay() || 7) === i + 1 && "now")} key=${d}>${d}</span>`)}
            ${periods.map((p) => h`<${React.Fragment} key=${p}><span className="tt-p num">${p}교시</span>${PE.DAYS.map((_, i) => { const day = i + 1; const key = (weekly[day] || {})[p];
              return h`<button key=${day} type="button" className=${cn("tt-cell", key && "filled")} aria-label=${`${PE.DAYS[i]}요일 ${p}교시 ${key || "비어 있음"}`} onClick=${(e) => clickBase(day, p, e)}>${key ? h`<${PE.ClassTag} k=${key} />` : h`<span className="plus">${I("plus", "")}</span>`}</button>`; })}<//>`)}
          </div>
        </section>

        <section className="card">
          <div className="card-head tight"><div className="card-title"><span className="ico sm">${I("clipboard")}</span>수업 시수 계산</div></div>
          <div className="hours">
            <div className="hours-h"><span>학급</span><span>목표</span><span>배정</span><span>차이</span><span title="합반 수업을 반영한 실제 수업 시간">실제 운영</span></div>
            ${rows.map((x) => h`<div className="hours-r" key=${x.key}><span><${PE.ClassTag} k=${x.key} /></span>
              <input className="input hours-in num" type="number" min="0" inputMode="numeric" placeholder="시수" aria-label=${x.key + " 목표 시수"} value=${x.target == null ? "" : x.target} onChange=${(e) => S.setHours(sem, x.key, e.target.value === "" ? null : Math.max(0, Math.floor(Number(e.target.value))))} />
              <b className="num">${x.planned}</b>${diffCell(x)}<span className=${cn("actual num", x.extra > 0 && "up", x.extra < 0 && "down")}>${x.extra ? h`<em>(${x.extra > 0 ? "+" : ""}${x.extra})</em>` : null}${x.planned + x.extra}</span></div>`)}
            <div className="hours-r total"><span>합계</span><b className="num">${totalTarget || "–"}</b><b className="num">${totalPlanned}</b>${(() => { const me = stats._me; if (!me || !me.planned || !me.cut) return h`<span></span>`; const mine = me.planned - me.cut; return h`<span className="actual num down me-cell"><em>(-${me.cut})</em><button type="button" className="me-tip" data-tip=${`합반 때문에 내가 실제로 가르치는 시간이에요 (시간표 ${me.planned}시간 중)`} aria-label=${`내 실제 수업 ${mine}시간`}>${mine}</button></span>`; })()}<span className=${cn("actual num", totalExtra > 0 && "up", totalExtra < 0 && "down")}>${totalExtra ? h`<em>(${totalExtra > 0 ? "+" : ""}${totalExtra})</em>` : null}${totalActual}</span></div></div>
        </section>
      </div>

      <section className="card">
        <div className="card-head tight"><div className="card-title"><span className="ico sm">${I("calendar")}</span>학기 시간표</div>
</div>
        ${!hasRange ? h`<p className="card-sub">기본 설정에서 ${sem}학기 기간을 정하면 달력이 나타나요.</p>` : h`<div>
          <div className="month-tabs"><div className="mt-top">${months.map((m) => h`<button key=${m} type="button" aria-pressed=${mode !== "cont" && m === view} onClick=${() => pickMonth(m)}>${Number(m.slice(5))}월</button>`)}
            <button type="button" className="today-btn" disabled=${!todaySem} title=${todaySem ? "오늘 날짜로 이동" : "오늘은 학기 기간이 아니에요"} onClick=${goToday}>오늘</button></div>
            <span className="grow"></span><div className="mt-tools">
            <${PE.Cycle} label="달력 보기" value=${mode} onChange=${(v) => S.setPref("scMode", v)} options=${[{ value: "month", label: "월별", icon: "calendar" }, { value: "cont", label: "연속", icon: "calrange" }]} />
            <${PE.Cycle} label="수업 배열" value=${layout} onChange=${(v) => S.setPref("scLayout", v)} options=${[{ value: "col", label: "세로", icon: "rows" }, { value: "row", label: "가로", icon: "columns" }]} />
            <${PE.Button} size="sm" className="raw-btn" variant=${raw ? "primary" : undefined} aria-pressed=${raw} disabled=${!hasRange} onClick=${() => setRaw(!raw)}>${I("eye")} 원본<//>
            <${PE.Button} size="sm" variant="danger" disabled=${!hasRange} title="이 학기 시간표를 모두 삭제해요" onClick=${() => setClearOpen(true)}>${I("trash")} 삭제<//>
            <${PE.Button} size="sm" variant="primary" disabled=${!hasRange || !hasWeekly} title="기초 시간표를 학기 전체 날짜에 채워 넣어요" onClick=${() => setApplyOpen(true)}>${I("wand")} 적용<//></div></div>
          <div className="sc-head"><span></span>${PE.DAYS.map((d) => h`<span key=${d}>${d}</span>`)}</div>
          <div className=${cn("sc", layout, mode, dividers && "div")}>${scCells}</div></div>`}
      </section>`}

      <${PE.Popover} open=${!!cell} at=${cell} onClose=${() => setCell(null)}>${cell ? h`<div className="pop-head"><b>${PE.DAYS[cell.day - 1]}요일 ${cell.period}교시</b></div>
        <${ClassChips} classes=${classes} size="md" value=${(weekly[cell.day] || {})[cell.period]} onPick=${(k) => { setCellKey(cell.day, cell.period, k); setCell(null); }} />
        <${PE.Button} size="sm" variant="danger" className="pop-del" onClick=${() => { setCellKey(cell.day, cell.period, null); setCell(null); }}>${I("trash")} 삭제<//>` : null}<//>

      <${PE.Dialog} open=${!!dayEdit} onClose=${closeDay} fit>${dayEdit ? h`<h2>${PE.fmt(dayEdit, { dow: true })} 수업</h2>
        <div className="day-rows"><div className="day-row day-head"><span>교시</span><span>학급 (눌러서 선택)</span></div>${periods.map((p) => h`<div className="day-item" key=${p}><div className="day-row"><span className="num">${p}교시</span><button type="button" aria-expanded=${pickP === p} className=${cn("day-now", !dayMap[p] && "empty", pickP === p && "open")} style=${{ "--tag": dayMap[p] ? PE.GRADE_COLORS[PE.keyGrade(dayMap[p])] : undefined }} onClick=${() => setPickP(pickP === p ? null : p)}>${dayMap[p] ? h`<b className="num">${dayMap[p]}</b>` : h`<em>–</em>`}</button></div>${pickP === p ? h`<div className="day-pick"><${ClassChips} classes=${classes} size="sm" value=${dayMap[p]} onPick=${(k) => { setDay(p, k); setPickP(null); }} /></div>` : null}</div>`)}</div>
        ${dayCls.length < 2 ? null : h`<div className="joint"><div className="joint-h"><b>합반 수업</b></div>
          <div className="joint-cols">
            <div className="joint-step"><small>함께 할 반</small><div className="joint-row">${dayCls.map((k) => h`<button key=${k} type="button" className="cc" aria-pressed=${jSel.includes(k)} style=${{ "--tag": PE.GRADE_COLORS[PE.keyGrade(k)] }} onClick=${() => togJ(k)}>${k}</button>`)}</div></div>
            <div className="joint-step"><small>합반 교시</small><div className="joint-row jp" style=${{ "--np": periods.length }}>${(() => { const out = []; let i = 0; const lbl = jSel.length ? jLabel(jSel) : "합반";
              while (i < periods.length) { const p = periods[i];
                if (occ[p] != null) { const gi = occ[p]; let j = i; while (j + 1 < periods.length && occ[periods[j + 1]] === gi) j++; const n = j - i + 1; const seg = periods.slice(i, j + 1);
                  out.push(h`<div key=${"d" + p} className=${"joint-merge done g" + "ABC"[gi]} style=${{ "--n": n }}><span className="jm-t"><small>${n > 1 ? p + "~" + periods[j] : p}교시</small><b className="num">${jLabel(jGs[gi].ks)}</b></span>${seg.map((q) => h`<button key=${q} type="button" aria-label=${q + "교시 빼기"} onClick=${() => dropJ(gi, q)}></button>`)}</div>`); i = j + 1; continue; }
                if (!jPs.includes(p)) { out.push(h`<button key=${p} type="button" className="joint-b" data-p=${p} aria-pressed=${false} onPointerDown=${(e) => startDrag(e, p, true)}><small>${p}교시</small><b className="num">${"\u00a0"}</b></button>`); i++; continue; }
                let j = i; while (j + 1 < periods.length && jPs.includes(periods[j + 1]) && occ[periods[j + 1]] == null) j++; const n = j - i + 1; const seg = periods.slice(i, j + 1);
                out.push(h`<div key=${"m" + p} className="joint-merge" style=${{ "--n": n }}><span className="jm-t"><small>${n > 1 ? p + "~" + periods[j] : p}교시</small><b className="num">${lbl}</b></span>${seg.map((q) => h`<button key=${q} type="button" data-p=${q} aria-label=${q + "교시 빼기"} onPointerDown=${(e) => startDrag(e, q, false)}></button>`)}</div>`); i = j + 1; }
              return out; })()}</div></div>
          </div></div>`}
        <div className="dialog-foot"><div><${PE.Button} onClick=${() => S.setScheduleDay(dayEdit, { ...weeklyOf(dayEdit) })}>기초 시간표로 채우기<//></div><div><${PE.Button} variant="danger" onClick=${() => { S.setScheduleDay(dayEdit, {}); S.setJoint(dayEdit, null); setJSel([]); setJPs([]); setJGs([]); }}>삭제<//><${PE.Button} variant="primary" onClick=${closeDay}>완료<//></div></div>` : null}<//>

      <${PE.Dialog} open=${applyOpen} onClose=${() => setApplyOpen(false)}><h2>기초 시간표를 ${sem}학기에 적용</h2>
        <p className="sub">수업일 ${applyCount}일에 요일별로 기초 시간표를 넣어요. 공휴일과 재량휴업일은 건너뛰어요.</p>
        <div className="apply-opts">
          <button type="button" className="apply-opt" onClick=${() => { S.applyWeekly(sem, false); setApplyOpen(false); }}><b>빈 칸만 채우기</b><span>이미 입력한 날의 수업은 그대로 둬요.</span></button>
          <button type="button" className="apply-opt" onClick=${() => { S.applyWeekly(sem, true); setApplyOpen(false); }}><b>모두 덮어쓰기</b><span>학기 시간표를 기초 시간표 그대로 새로 채워요.</span></button></div>
        <div className="dialog-foot"><div></div><div><${PE.Button} onClick=${() => setApplyOpen(false)}>취소<//></div></div><//>
      <${PE.ConfirmDialog} open=${copyOpen} title="1학기 기초 시간표를 가져올까요?" body="지금 입력된 2학기 기초 시간표는 1학기 것으로 바뀌어요. 학기 시간표는 그대로예요." confirmLabel="가져오기" onClose=${() => setCopyOpen(false)} onConfirm=${() => { S.copyWeekly(1, 2); setCopyOpen(false); }} />
      <${PE.ConfirmDialog} open=${clearOpen} danger title=${sem + "학기 시간표를 삭제할까요?"} body="이 학기에 입력된 모든 날의 수업이 삭제돼요. 기초 시간표는 그대로 남아요." confirmLabel="삭제" onClose=${() => setClearOpen(false)} onConfirm=${() => { S.clearSchedule(sem); setClearOpen(false); }} />
    </div>`;
  }
  PE.pages = PE.pages || {};
  PE.pages.timetable = Timetable;
})();
