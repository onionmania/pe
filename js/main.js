/* 앱 껍데기: 사이드바 · 상단바 · 모바일 탭바 · 화면 연결 */
(function () {
  const PE = window.PE, React = window.React, h = PE.h, I = PE.I;
  const { useState, useEffect } = React;
  const NAV = [{ to: "dashboard", label: "홈", icon: "home" }, { to: "settings", label: "기본 설정", short: "설정", icon: "settings" }, { to: "timetable", label: "시간표", icon: "clock" }, { to: "roster", label: "명렬표", icon: "users" }, { to: "paps", label: "PAPS", icon: "activity" }, { to: "eval", label: "평가", icon: "clipboard" }, { to: "club", label: "스포츠클럽", short: "클럽", icon: "flag" }, { to: "comp", label: "대회 운영", short: "대회", icon: "trophy" }, { to: "gear", label: "물품 대장", short: "물품", icon: "box" }];
  const VIEW = !!window.PE_VIEW; /* 학교 게시용 보기 전용: 평가 메뉴는 아예 없어요 */
  const NAVV = VIEW ? NAV.filter((n) => n.to !== "eval") : NAV;
  const route = () => { const r = (location.hash || "").replace("#", ""); return (r === "admin" && !VIEW) || NAVV.some((n) => n.to === r) ? r : "dashboard"; };
  function useRoute() { const [r, setR] = useState(route); useEffect(() => { const f = () => setR(route()); window.addEventListener("hashchange", f); return () => window.removeEventListener("hashchange", f); }, []); return r; }

  class Boundary extends React.Component {
    constructor(p) { super(p); this.state = { e: null }; }
    static getDerivedStateFromError(e) { return { e }; }
    componentDidCatch(e, info) { this.setState({ cs: info && info.componentStack ? info.componentStack : "" }); }
    render() { const e = this.state.e; if (!e) return this.props.children;
      return h`<div className="page"><div className="card"><h2>이 화면에서 오류가 났어요</h2><p className="card-sub" style=${{ margin: "8px 0" }}>${String(e.message || e)}</p><pre style=${{ whiteSpace: "pre-wrap", fontSize: 11, color: "var(--text-3)" }}>${String(this.state.cs || "").split("\n").slice(0, 12).join("\n") + "\n" + String(e.stack || "").split("\n").slice(0, 3).join("\n")}</pre></div></div>`; }
  }

  const LOGOS = ["🏃", "⚽", "🏀", "⚾", "🏐", "🏈", "🎾", "🏸", "🏓", "🥎", "🏑", "🥅", "🏅", "🥇", "🏆", "🤸", "🏊", "🚴", "🤾", "⛹️", "🧘", "🎽", "👟", "⏱️"];
  function App() {
    const emo = (s) => (s.includes("\uFE0F") ? s : s + "\uFE0F");
    const S = PE.useStore(); const r = useRoute();     const [themeOpen, setThemeOpen] = useState(false); const [menuAt, setMenuAt] = useState(null); const [logoAt, setLogoAt] = useState(null); const logo = S.state.prefs.logo || "🏃";
    useEffect(() => { const w = S.state.prefs.width || 2; document.documentElement.style.setProperty("--page-max", w === 1 ? "1200px" : w === 3 ? "100vw" : "1440px"); }, [S.state.prefs.width]);
    const Page = PE.pages[r]; const [vmsg, setVmsg] = useState(false);
    useEffect(() => { if (!VIEW) return; let t; const f = () => { setVmsg(true); clearTimeout(t); t = setTimeout(() => setVmsg(false), 2200); }; window.addEventListener("pe-view-block", f); return () => window.removeEventListener("pe-view-block", f); }, []);
    const openGear = (e, top) => { if (VIEW) { setThemeOpen(true); return; } const b = e.currentTarget.getBoundingClientRect(); setMenuAt(menuAt ? null : top ? { x: b.right, y: b.bottom } : { x: b.right, y: b.top }); };
    const link = (n) => h`<a key=${n.to} href=${"#" + n.to} aria-current=${r === n.to ? "page" : undefined}>${I(n.icon)}${n.label}</a>`;
    return h`<div className="app">
      <header className="topbar">
        <div className="brand"><button type="button" className="brand-mark" data-pop-ignore="1" aria-label="로고 이모지 고르기" title="눌러서 이모지 바꾸기" onClick=${(e) => { const r = e.currentTarget.getBoundingClientRect(); setLogoAt(logoAt ? null : { x: r.left, y: r.bottom }); }}>${emo(logo)}</button><a href="#dashboard"><b>체육 워크스페이스</b></a></div>
        <nav className="topnav" aria-label="메뉴">${NAVV.map(link)}</nav>
        <span className="grow"></span>${VIEW ? h`<span className="view-badge">보기 전용</span>` : h`<${PE.SaveBadge} s=${S.saveS} />`}
        <${PE.Button} icon variant="ghost" data-pop-ignore="1" aria-label="설정" onClick=${(e) => openGear(e, true)}>${I("gear")}<//></header>
      ${VIEW ? h`<div className="sample-bar view-bar"><span>학교 게시용 보기 전용 화면이에요. 선생님이 고치면 자동으로 바뀌고, 여기서는 수정되지 않아요.</span></div>` : null}
      ${S.sample ? h`<div className="sample-bar"><span>샘플 데이터를 둘러보는 중이에요. 고쳐도 저장되지 않고, 새로고침하면 처음으로 돌아가요.</span><${PE.Button} size="sm" variant="primary" onClick=${S.exitSample}>구글로 로그인<//></div>` : null}
      <div className="main"><${Boundary} key=${r}><${Page} /><//></div>
      <nav className="tabbar" aria-label="메뉴">${NAVV.map((n) => h`<a key=${n.to} href=${"#" + n.to} aria-current=${r === n.to ? "page" : undefined}>${I(n.icon)}${n.short || n.label}</a>`)}
        <button type="button" className="tab-gear" data-s=${S.saveS} data-pop-ignore="1" aria-label="설정 · 저장 상태" onClick=${(e) => openGear(e, false)}>${I("gear")}<span><i></i>${VIEW ? "화면" : S.saveS === "saving" ? "저장 중" : S.saveS === "error" ? "실패" : S.saveS === "toobig" ? "용량" : "저장됨"}</span></button></nav>
      <${PE.Popover} open=${!!logoAt} at=${logoAt} onClose=${() => setLogoAt(null)}><div className="pop-head"><b>로고 이모지</b></div><div className="emoji-grid">${LOGOS.map((e) => h`<button key=${e} type="button" className="emoji-b" aria-pressed=${e === logo} onClick=${() => { S.setPref("logo", e); setLogoAt(null); }}>${emo(e)}</button>`)}</div><//>
      <${PE.SettingsMenu} open=${!!menuAt} at=${menuAt} onClose=${() => setMenuAt(null)} onTheme=${() => { setMenuAt(null); setThemeOpen(true); }} />
      ${vmsg ? h`<div className="view-toast" role="status">보기 전용이라 수정되지 않아요</div>` : null}
      <${PE.SettingsDialog} open=${themeOpen} onClose=${() => setThemeOpen(false)} />
    </div>`;
  }
  /* 다른 기기·이 기기의 데이터가 서로 달라서 어느 쪽을 쓸지 물어볼 때 */
  function ConflictDialog() {
    const S = PE.useStore(); const c = S.conflict; if (!c) return null;
    const cnt = (st) => Object.values((st && st.years) || {}).reduce((n, y) => n + ((y.students || []).length), 0);
    const when = (t) => { const d = new Date(t); return `${d.getMonth() + 1}월 ${d.getDate()}일 ${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`; };
    return h`<${PE.Dialog} open=${true} onClose=${() => {}} narrow><h2>어느 데이터를 쓸까요?</h2>
      <p className="sub">이 기기와 클라우드(내 계정)에 저장된 데이터가 서로 달라요. 고르지 않은 쪽은 사라지지 않게 이 기기에 백업해 둬요.</p>
      <div className="cf-grid">
        <button type="button" className="cf-card" onClick=${() => S.resolveConflict("local")}><b>이 기기의 데이터</b><span>학생 ${cnt(c.local)}명</span><em>클라우드를 이 데이터로 바꿔요</em></button>
        <button type="button" className="cf-card" onClick=${() => S.resolveConflict("cloud")}><b>클라우드의 데이터</b><span>학생 ${cnt(c.cloud.data)}명 · ${when(c.cloud.savedAt)} 저장</span><em>이 기기를 클라우드 데이터로 바꿔요</em></button></div><//>`;
  }
  /* 학교 게시용: 로그인 없이 게시본을 읽어서 보여줘요 (바뀌면 자동으로 따라가요) */
  function ViewRoot() {
    const [snap, setSnap] = useState(null); const [err, setErr] = useState("");
    useEffect(() => {
      const k = new URLSearchParams(location.search).get("k"); const C = PE.cloud;
      if (!k || !C.on) { setErr("주소가 올바르지 않아요. 선생님께 받은 전체 주소로 열어 주세요."); return; }
      return C.db.collection("shared").doc(k).onSnapshot((d) => {
        if (!d.exists) { setErr("게시된 내용이 없어요. 주소가 바뀌었거나 아직 게시 전일 수 있어요."); return; }
        try { setSnap(JSON.parse(d.data().data)); setErr(""); } catch (e) { setErr("내용을 읽지 못했어요."); }
      }, (e) => setErr("불러오지 못했어요. (" + (e.code || e.message) + ")"));
    }, []);
    if (!snap) return h`<p style=${{ padding: 24, fontFamily: "sans-serif", color: err ? "#b91c1c" : "#888" }}>${err || "불러오는 중…"}</p>`;
    return h`<${PE.StoreProvider} view=${snap}><${App} /><//>`;
  }
  function Root() {
    if (VIEW) return h`<${ViewRoot} />`;
    const A = PE.useAuth(); const [sample, setSample] = useState(false);
    const body = h`<${App} /><${ConflictDialog} />`;
    if (!PE.cloud.on) return h`<${PE.StoreProvider}>${body}<//>`;
    if (A.status === "loading") return h`<p style=${{ padding: 24, fontFamily: "sans-serif", color: "#888" }}>불러오는 중…</p>`;
    if (A.status === "in") return h`<${PE.StoreProvider} key=${A.user.uid} user=${A.user}>${body}<//>`;
    if (sample) return h`<${PE.StoreProvider} key="sample" sample exitSample=${() => setSample(false)}>${body}<//>`;
    return h`<${PE.LoginScreen} onSample=${() => setSample(true)} />`;
  }
  ReactDOM.createRoot(document.getElementById("root")).render(h`<${Root} />`);
  const boot = document.getElementById("boot"); if (boot) boot.remove();
})();
