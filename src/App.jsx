import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { BookOpen, Search, Library, Bookmark, ChevronRight, ChevronLeft, Download, GraduationCap, Menu, X, Check, CheckCircle2, List, FileText, ClipboardList, Github, ArrowUp, Trophy, Medal, RotateCcw, ChartNoAxesCombined, Network, Sigma, Minus, Plus, PanelLeftClose, PanelLeftOpen, ExternalLink, SquareTerminal, Package } from 'lucide-react';
import { chapterHref, enrichContent, loadChapter } from './content.js';
import { gradeChoice, updateQuizPanel } from './quiz.js';
import StatisticsHero from './StatisticsHero.jsx';
import { ArenaPage, Play, RankChip, RankPanel, RankUpModal, BadgeToast } from './Arena.jsx';
import { BADGES, DEFAULT_LEARNING, XP, newBadges, normalizeLearning, rankOf, recordAnswer, xpBreakdown } from './game.js';
import { centerOf, confetti, floatText, shake, sound } from './fx.js';
import { AccountButton, AccountDialog } from './Account.jsx';
import { useSync } from './sync.js';
import { LeaderboardPage } from './Leaderboard.jsx';

const REPO = 'https://github.com/fxt-gw-pb/public-health-statistics-notes';
const DEFAULT = DEFAULT_LEARNING;
const asset = path => `${import.meta.env.BASE_URL}${path.replace(/^\.\//, '')}`;
// R practice courses: one per concept course, no exercise sets.
const R_COURSES = new Set(['rcode', 'rmulti', 'rglm']);
// The R practice notes end with a reference appendix rather than an errata list.
const kindName = (k, course) => k === 'exercises' ? '习题与解析' : k === 'appendix' ? (R_COURSES.has(course) ? '速查与对照附录' : '勘误附录') : k === 'sources' ? '补充题来源' : '讲解笔记';
const CourseIcon = ({ id, ...p }) => id === 'linear' ? <ChartNoAxesCombined {...p} /> : id === 'multivariate' ? <Network {...p} /> : R_COURSES.has(id) ? <SquareTerminal {...p} /> : <Sigma {...p} />;
const CN_DIGITS = ['零','一','两','三','四','五','六','七','八','九','十'];
const courseCountText = n => `${CN_DIGITS[n] ?? n}门课程`;
// Courses without exercise sets (the R practice notes) stay out of the challenge mode.
const quizOnly = m => ({ ...m, courses: m.courses.filter(c => c.questionCount > 0) });
const codeCountOf = (m, id) => m.chapters.filter(d => d.course === id).reduce((n, d) => n + (d.codeCount || 0), 0);
// Original files offered on a course page; the three study notes only have their PDF.
const downloadsOf = c => c.downloads || [{ label: '下载原 PDF', href: c.pdf, filename: `${c.title}_总笔记.pdf` }];
// Bidirectional jump links between concept chapters and their R practice chapters.
const CODE_LINKS = {
  'linear-lec1': { heading: '配套 R 实操', items: [{ id: 'rcode-lec0', label: '学习包结构与用法' }, { id: 'rcode-lec1', label: 'R 工作流与数据处理' }] },
  'linear-lec2': { heading: '配套 R 实操', items: [{ id: 'rcode-lec2', label: '多重回归拟合与解读' }, { id: 'rcode-lec3', label: '假设检验与变量筛选' }, { id: 'rcode-lec9', label: '作业一题解与代码' }] },
  'linear-lec3': { heading: '配套 R 实操', items: [{ id: 'rcode-lec4', label: '回归诊断' }, { id: 'rcode-lec5', label: '共线性与岭回归' }, { id: 'rcode-lec9', label: '作业二题解与代码' }] },
  'linear-lec4': { heading: '配套 R 实操', items: [{ id: 'rcode-lec6', label: '一般线性模型与方差分析' }, { id: 'rcode-lec7', label: '协方差分析' }, { id: 'rcode-lec9', label: '作业三·作业四题解' }] },
  'linear-lec5': { heading: '配套 R 实操', items: [{ id: 'rcode-lec8', label: '重复测量方差分析' }, { id: 'rcode-lec9', label: '作业四题解与代码' }] },
  'rcode-lec1': { heading: '对应统计原理', items: [{ id: 'linear-lec1', label: '第 1 章 矩阵知识简介' }] },
  'rcode-lec2': { heading: '对应统计原理', items: [{ id: 'linear-lec2', label: '第 2 章 多重线性回归：模型构建' }] },
  'rcode-lec3': { heading: '对应统计原理', items: [{ id: 'linear-lec2', label: '第 2 章 假设检验与变量筛选' }] },
  'rcode-lec4': { heading: '对应统计原理', items: [{ id: 'linear-lec3', label: '第 3 章 模型诊断与相关分析' }] },
  'rcode-lec5': { heading: '对应统计原理', items: [{ id: 'linear-lec3', label: '第 3 章 共线性与岭回归' }] },
  'rcode-lec6': { heading: '对应统计原理', items: [{ id: 'linear-lec4', label: '第 4 章 一般线性模型' }] },
  'rcode-lec7': { heading: '对应统计原理', items: [{ id: 'linear-lec4', label: '第 4 章 协方差分析' }] },
  'rcode-lec8': { heading: '对应统计原理', items: [{ id: 'linear-lec5', label: '第 5 章 重复测量资料方差分析' }] },
  'multivariate-lec1': { heading: '配套 R 实操', items: [{ id: 'rmulti-lec1', label: '矩阵与马氏距离' }, { id: 'rmulti-lec2', label: '主成分分析' }, { id: 'rmulti-lec3', label: '综合评价与主成分回归' }, { id: 'rmulti-lec10', label: '往年上机题' }] },
  'multivariate-lec2': { heading: '配套 R 实操', items: [{ id: 'rmulti-lec4', label: '因子模型与参数估计' }, { id: 'rmulti-lec5', label: '因子旋转与因子得分' }, { id: 'rmulti-lec10', label: '满意度因子分析' }] },
  'multivariate-lec3': { heading: '配套 R 实操', items: [{ id: 'rmulti-lec6', label: '距离与系统聚类' }, { id: 'rmulti-lec7', label: 'K 均值聚类' }, { id: 'rmulti-lec10', label: '往年上机题' }] },
  'multivariate-lec4': { heading: '配套 R 实操', items: [{ id: 'rmulti-lec8', label: '距离判别与 Fisher 判别' }, { id: 'rmulti-lec9', label: 'Bayes 判别、LDA 与 QDA' }, { id: 'rmulti-lec10', label: '往年上机题' }] },
  'rmulti-lec1': { heading: '对应统计原理', items: [{ id: 'multivariate-lec1', label: '第 1 章 主成分分析' }, { id: 'multivariate-lec4', label: '第 4 章 判别分析' }] },
  'rmulti-lec2': { heading: '对应统计原理', items: [{ id: 'multivariate-lec1', label: '第 1 章 主成分分析' }] },
  'rmulti-lec3': { heading: '对应统计原理', items: [{ id: 'multivariate-lec1', label: '第 1 章 主成分应用' }] },
  'rmulti-lec4': { heading: '对应统计原理', items: [{ id: 'multivariate-lec2', label: '第 2 章 因子分析' }] },
  'rmulti-lec5': { heading: '对应统计原理', items: [{ id: 'multivariate-lec2', label: '第 2 章 因子旋转与得分' }] },
  'rmulti-lec6': { heading: '对应统计原理', items: [{ id: 'multivariate-lec3', label: '第 3 章 聚类分析' }] },
  'rmulti-lec7': { heading: '对应统计原理', items: [{ id: 'multivariate-lec3', label: '第 3 章 大样本快速聚类' }] },
  'rmulti-lec8': { heading: '对应统计原理', items: [{ id: 'multivariate-lec4', label: '第 4 章 判别分析' }] },
  'rmulti-lec9': { heading: '对应统计原理', items: [{ id: 'multivariate-lec4', label: '第 4 章 Bayes 判别' }] },
  'glm-lec1': { heading: '配套 R 实操', items: [{ id: 'rglm-lec0', label: '学习包结构与用法' }, { id: 'rglm-lec1', label: 'glm() 工作流与三种检验' }, { id: 'rglm-lec10', label: '作业一题解' }] },
  'glm-lec2': { heading: '配套 R 实操', items: [{ id: 'rglm-lec2', label: '二分类 Logistic' }, { id: 'rglm-lec3', label: '模型评价与变量筛选' }, { id: 'rglm-lec4', label: '条件 Logistic' }, { id: 'rglm-lec10', label: '作业二题解' }] },
  'glm-lec3': { heading: '配套 R 实操', items: [{ id: 'rglm-lec5', label: '多分类与有序 Logistic' }, { id: 'rglm-lec3', label: '模型评价与变量筛选' }] },
  'glm-lec4': { heading: '配套 R 实操', items: [{ id: 'rglm-lec6', label: '生存率估计与曲线比较' }, { id: 'rglm-lec10', label: '作业三题解' }] },
  'glm-lec5': { heading: '配套 R 实操', items: [{ id: 'rglm-lec7', label: 'Cox 回归' }, { id: 'rglm-lec10', label: '作业三·上机题' }] },
  'glm-lec6': { heading: '配套 R 实操', items: [{ id: 'rglm-lec8', label: '对数线性模型' }, { id: 'rglm-lec10', label: '作业四题解' }] },
  'glm-lec7': { heading: '配套 R 实操', items: [{ id: 'rglm-lec9', label: 'Poisson 与负二项回归' }, { id: 'rglm-lec10', label: '作业四题解' }] },
  'glm-lec8': { heading: '配套 R 实操', items: [{ id: 'rglm-lec10', label: '往年作业与上机题' }] },
  'rglm-lec1': { heading: '对应统计原理', items: [{ id: 'glm-lec1', label: '第 1 章 广义线性模型基本概念' }] },
  'rglm-lec2': { heading: '对应统计原理', items: [{ id: 'glm-lec2', label: '第 2 章 Logistic 回归（一）' }] },
  'rglm-lec3': { heading: '对应统计原理', items: [{ id: 'glm-lec2', label: '第 2 章 拟合优度与模型评价' }, { id: 'glm-lec3', label: '第 3 章 Logistic 的正确应用' }] },
  'rglm-lec4': { heading: '对应统计原理', items: [{ id: 'glm-lec2', label: '第 2 章 条件 Logistic 回归' }] },
  'rglm-lec5': { heading: '对应统计原理', items: [{ id: 'glm-lec3', label: '第 3 章 Logistic 回归（二）' }] },
  'rglm-lec6': { heading: '对应统计原理', items: [{ id: 'glm-lec4', label: '第 4 章 生存分析（一）' }] },
  'rglm-lec7': { heading: '对应统计原理', items: [{ id: 'glm-lec5', label: '第 5 章 生存分析（二）' }] },
  'rglm-lec8': { heading: '对应统计原理', items: [{ id: 'glm-lec6', label: '第 6 章 对数线性模型' }] },
  'rglm-lec9': { heading: '对应统计原理', items: [{ id: 'glm-lec7', label: '第 7 章 泊松回归与负二项回归' }] },
};
function readLearning() {
  try { return normalizeLearning(JSON.parse(localStorage.getItem('ph-statistics-learning-v1'))); }
  catch { return DEFAULT; }
}
function readRoute() {
  const [path, q] = (location.hash.slice(1) || '/').split('?');
  const parts = path.split('/').filter(Boolean);
  return { view: parts[0] || 'home', id: parts[1] || '', sub: parts[2] || '', section: new URLSearchParams(q).get('section') || '' };
}
function ProgressBar({ value = 0 }) {
  return <div className="progress-track" role="progressbar" aria-label="学习进度" aria-valuemin="0" aria-valuemax="100" aria-valuenow={Math.round(value)}><span style={{ width: `${Math.min(100, Math.max(0,value))}%` }} /></div>;
}

function SearchDialog({ open, onClose, manifest }) {
  const dialog = useRef(null), input = useRef(null);
  const [query,setQuery] = useState(''), [scope,setScope] = useState('all'), [index,setIndex] = useState(null), [error,setError] = useState(false), [active,setActive] = useState(0);
  useEffect(() => { if (open) { dialog.current.showModal(); input.current.focus(); } else if (dialog.current.open) dialog.current.close(); }, [open]);
  useEffect(() => {
    if (!open || index) return;
    let cancel = false;
    setError(false);
    fetch(asset('data/search.json'),{cache:'no-cache'}).then(r => { if (!r.ok) throw new Error(); return r.json(); }).then(d => { if (!cancel) setIndex(d); }).catch(() => { if (!cancel) setError(true); });
    return () => { cancel = true; };
  }, [open,index]);
  const results = useMemo(() => {
    if (!query.trim() || !index) return [];
    const terms = query.trim().toLowerCase().split(/\s+/);
    return index.filter(d => scope === 'all' || d.course === scope).map(d => {
      const text = `${d.title} ${d.text}`.toLowerCase();
      if (!terms.every(t => text.includes(t))) return null;
      const pos = d.text.toLowerCase().indexOf(terms[0]);
      const section = d.toc.find(h => terms.some(t => h.title.toLowerCase().includes(t)));
      const excerpt = d.text.slice(Math.max(0,pos-35),Math.max(0,pos-35)+145).replace(/\\[()\[\]]/g,'').replace(/\\(?:text|mathrm|operatorname|mathsf|mathbf)\{([^}]+)\}/g,'$1').replace(/\\(beta|alpha|mu|sigma|Sigma|lambda|rho|pi|theta)/g,(_,g)=>({beta:'β',alpha:'α',mu:'μ',sigma:'σ',Sigma:'Σ',lambda:'λ',rho:'ρ',pi:'π',theta:'θ'}[g]));
      return { ...d, section, excerpt: excerpt.replace(/\\[A-Za-z]+\*?/g,'').replace(/[{}]/g,'').replace(/\\+/g,''), score: (terms.some(t => d.title.toLowerCase().includes(t)) ? 100 : 0) + (section ? 20 : 0) };
    }).filter(Boolean).sort((a,b) => b.score-a.score).slice(0,30);
  }, [query,scope,index]);
  useEffect(() => setActive(0),[query,scope]);
  function choose(r) { location.hash = chapterHref(r.id,r.section?.id); onClose(); }
  function highlighted(text) {
    const term = query.trim().split(/\s+/)[0], pos = text.toLowerCase().indexOf(term.toLowerCase());
    return pos < 0 || !term ? text : <>{text.slice(0,pos)}<mark>{text.slice(pos,pos+term.length)}</mark>{text.slice(pos+term.length)}</>;
  }
  return <dialog ref={dialog} className="search-dialog" onCancel={onClose} onClick={e => { if(e.target === e.currentTarget) onClose(); }} aria-label="搜索全部笔记">
    <div className="search-dialog-head"><Search size={22}/><input ref={input} aria-label="搜索关键词" placeholder="搜索知识点、公式、代码或题目…" value={query} onChange={e=>setQuery(e.target.value)} autoComplete="off" onKeyDown={e => { if(e.key==='ArrowDown'){e.preventDefault();setActive(i=>Math.min(i+1,results.length-1));} if(e.key==='ArrowUp'){e.preventDefault();setActive(i=>Math.max(0,i-1));} if(e.key==='Enter'&&results[active])choose(results[active]); }}/><button className="icon-button" aria-label="关闭搜索" onClick={onClose}><X size={20}/></button></div>
    <div className="search-scopes">{[{id:'all',title:'全部课程'},...manifest.courses].map(c=><button key={c.id} aria-pressed={scope===c.id} className={scope===c.id?'selected':''} onClick={()=>setScope(c.id)}>{c.title}</button>)}</div>
    <div className="search-results" aria-live="polite">{!query.trim()?<div className="search-empty"><Search size={32}/><strong>在全部课程中寻找知识点</strong><p>试试「共线性」「Cox」「主成分」或「emmeans」。</p></div>:error?<div className="search-empty">索引未能加载，请检查网络后重新打开。</div>:!index?<div className="search-empty">正在加载完整笔记…</div>:!results.length?<div className="search-empty"><strong>没有找到相关内容</strong><p>可以缩短关键词，或选择「全部课程」。</p></div>:<><div className="result-count">找到 {results.length===30?'至少 30':results.length} 个相关章节</div>{results.map((r,i)=><button key={r.id} className={`search-result ${active===i?'keyboard-active':''}`} onMouseEnter={()=>setActive(i)} onClick={()=>choose(r)}><div className="result-meta"><span className="course-dot" data-course={r.course}/>{manifest.courses.find(c=>c.id===r.course).title}<span>·</span>{kindName(r.kind,r.course)}</div><strong>{highlighted(r.title)}</strong><p>…{highlighted(r.excerpt)}…</p></button>)}</>}</div><div className="search-dialog-footer"><span><kbd>↑</kbd><kbd>↓</kbd> 选择 <kbd>Enter</kbd> 阅读</span><span><kbd>Esc</kbd> 关闭</span></div>
  </dialog>;
}

function CourseCard({ course:c, manifest, learning:s, index=0 }) {
  const read=manifest.chapters.filter(d=>d.course===c.id&&d.kind==='lecture'&&s.completed.includes(d.id)).length;
  return <a className={`course-card ${c.id}`} style={{'--i':index}} href={`#/course/${c.id}`}><div className="course-card-top"><span className="course-number">{c.no}</span><CourseIcon id={c.id} size={25} strokeWidth={1.5}/></div><p className="course-english">{c.english}</p><h3>{c.title}</h3><p className="course-description">{c.description}</p><div className="course-topics">{c.topics.map(t=><span key={t}>{t}</span>)}</div><div className="course-progress"><ProgressBar value={read/c.chapters*100}/><span>{read}/{c.chapters} 章已读</span></div><div className="card-divider"/><div className="course-card-bottom"><span>{c.questionCount?`${c.questionCount} 道习题`:`${codeCountOf(manifest,c.id)} 段代码与输出`}<i/>{c.pages} 页笔记</span><span className="start-reading">查看课程</span></div></a>;
}
function Home({manifest:m,learning:s,signedIn}) {
  const quiz=useMemo(()=>quizOnly(m),[m]);
  const last=m.chapters.find(c=>c.id===s.last), read=m.chapters.filter(c=>c.kind==='lecture'&&s.completed.includes(c.id)).length;
  return <div className="overview"><StatisticsHero last={last} questions={m.stats.questions} lectures={m.stats.lectures}/><RankPanel learning={s} manifest={quiz} signedIn={signedIn}/><div className="summary-strip"><span><strong>{m.courses.length}</strong>门课程</span><span><strong>{m.stats.lectures}</strong>讲解章节</span><span><strong>{m.stats.questions}</strong>道习题</span><div className="summary-caption"><BookOpen size={17}/>讲解 · 推导 · 代码 · 练习</div></div>
    <section className="intuition-start" aria-labelledby="intuition-heading">
      <div className="section-heading"><h2 id="intuition-heading">先建立直觉</h2><span>互动实验</span></div>
      <p className="intuition-intro">如果统计基础还不熟悉，可以先用这两个互动实验理解基本概念，再进入课程笔记。</p>
      <div className="intuition-grid">
        <a className="intuition-card" href="https://fxt-gw-pb.github.io/HypothesisLab/" target="_blank" rel="noopener noreferrer" aria-label="假设检验互动实验（在新标签页打开）">
          <h3>假设检验</h3><p>通过互动实验理解原假设、p 值与统计显著性。</p><span className="intuition-action">打开互动实验<ExternalLink size={15} aria-hidden="true"/></span>
        </a>
        <a className="intuition-card" href="https://fxt-gw-pb.github.io/RegressionPlayground/" target="_blank" rel="noopener noreferrer" aria-label="线性回归基础互动实验（在新标签页打开）">
          <h3>线性回归基础</h3><p>观察散点、拟合直线与残差，理解模型如何描述变量关系。</p><span className="intuition-action">打开互动实验<ExternalLink size={15} aria-hidden="true"/></span>
        </a>
      </div>
    </section>
    {last&&<a href={chapterHref(last.id)} className="continue-card"><span className="continue-icon"><BookOpen size={22}/></span><div><span className="continue-label">继续上次阅读</span><strong>{last.title}</strong><small>{m.courses.find(c=>c.id===last.course).title} · {kindName(last.kind,last.course)}</small></div><span className="continue-right">继续阅读<ChevronRight size={18}/></span></a>}
    <div className="section-heading"><h2>我的课程</h2><span>{read?`${read} / ${m.stats.lectures} 章讲解已读`:'按章节学习，随时回看'}</span></div><div className="course-grid stagger">{m.courses.map((c,i)=><CourseCard key={c.id} index={i} course={c} manifest={m} learning={s}/>)}</div><div className="study-path"><div className="path-heading"><span className="eyebrow">LEARNING PATH</span><h2>知识之间的联系</h2></div>{[['矩阵与线性模型','理解参数估计和模型假设'],['多变量的结构','从相关性走向降维与分类'],['不同结局的建模','根据资料类型选择模型']].map((p,i)=><div className="path-step" key={p[0]}><span>0{i+1}</span><div><strong>{p[0]}</strong><small>{p[1]}</small></div></div>)}</div><footer className="overview-footer"><span>医学统计学 · 学习总笔记</span><a href={REPO} target="_blank" rel="noreferrer"><Github size={14}/>GitHub</a><span>进度与收藏保存在当前浏览器</span></footer></div>;
}
function ChapterRow({chapter:c,learning:s,manifest:m,index=0}) {
  return <a className="chapter-row" style={{'--i':index}} href={chapterHref(c.id)}><span className={`chapter-row-number ${c.kind==='exercises'?'exercise-number':''}`}>{c.kind==='appendix'||c.kind==='sources'?<FileText size={20}/>:c.kind==='exercises'?<ClipboardList size={20}/>:String(c.number).padStart(2,'0')}</span><div><strong>{c.title}</strong><p>{kindName(c.kind,c.course)}{c.questionCount?` · ${c.questionCount} 道习题`:''}<span className="row-course"> · {m.courses.find(x=>x.id===c.course).title}</span></p></div><span className="chapter-row-status">{s.completed.includes(c.id)?<CheckCircle2 size={19}/>:<ChevronRight size={19}/>}</span></a>;
}
function CoursePage({course:c,manifest:m,learning:s}) {
  const docs=m.chapters.filter(d=>d.course===c.id), read=docs.filter(d=>d.kind==='lecture'&&s.completed.includes(d.id)).length;
  return <div className="course-page page-pad"><div className="course-page-heading"><div><div className="eyebrow">COURSE {c.no} · {c.english.toUpperCase()}</div><h1>{c.title}<span className="heading-period">.</span></h1><p>{c.description}</p></div><div className="course-downloads">{downloadsOf(c).map(f=><a key={f.href} className="secondary-button" href={asset(f.href)} download={f.filename} title={f.detail||f.filename}>{f.href.endsWith('.zip')?<Package size={17}/>:<Download size={17}/>}{f.label}</a>)}</div></div><div className="course-meta"><span>{c.chapters} 章讲解</span><span>{c.questionCount?`${c.questionCount} 道习题`:`${codeCountOf(m,c.id)} 段代码与输出`}</span><span>{c.pages} 页原笔记</span><span className="course-completion">已读 {read}/{c.chapters} 章</span></div><ProgressBar value={read/c.chapters*100}/>{c.downloads&&<div className="download-panel"><div className="section-heading"><h2>原文件下载</h2><span>与网页内容相同的原始文件</span></div><div className="download-grid">{c.downloads.map(f=><a key={f.href} className="download-card" href={asset(f.href)} download={f.filename}><span className="download-icon">{f.href.endsWith('.zip')?<Package size={22}/>:<FileText size={22}/>}</span><span><strong>{f.filename}</strong><small>{f.detail||`${c.pages} 页 PDF，含全部代码与输出`}</small></span><Download size={18} className="download-arrow"/></a>)}</div></div>}<div className="section-heading"><h2>章节目录</h2><span>{c.questionCount?'讲解与习题按原书顺序排列':'按讲次排列，每章对应一份可运行的脚本'}</span></div><div className="chapter-list stagger">{docs.map((d,i)=><ChapterRow key={d.id} index={i} chapter={d} manifest={m} learning={s}/>)}</div></div>;
}
function CollectionPage({view,manifest:m,learning:s}) {
  const [scope,setScope]=useState('all');
  const all=m.chapters.filter(c=>view==='saved'?s.bookmarks.includes(c.id):c.kind==='exercises'), docs=all.filter(c=>scope==='all'||c.course===scope);
  return <div className="page-pad collection-page"><div className="overview-heading"><div><div className="eyebrow">{view==='saved'?'BOOKMARKS':'PRACTICE'}</div><h1>{view==='saved'?'我的收藏':'习题练习'}<span className="heading-period">.</span></h1><p>{view==='saved'?'把需要回看的章节放在一起。':'先独立作答，再展开解析核对思路。'}</p></div><span className="edition">{view==='saved'?`${all.length} 个收藏`:`${m.stats.questions} 道习题`}</span></div>{view==='practice'&&<a className="practice-arena" href="#/arena"><span className="mode-icon"><Trophy size={22}/></span><span><strong>想要更有挑战？进入闯关模式</strong><small>{m.levels.length} 个关卡 · 心心、连击与星级评价，答题赚 XP 升段位</small></span><ChevronRight size={18}/></a>}<div className="filter-tabs">{[{id:'all',title:'全部课程'},...(view==='practice'?m.courses.filter(c=>c.questionCount):m.courses)].map(c=><button key={c.id} aria-pressed={scope===c.id} className={scope===c.id?'active':''} onClick={()=>setScope(c.id)}>{c.title}</button>)}</div>{docs.length?<div className="chapter-list stagger">{docs.map((c,i)=><ChapterRow key={c.id} index={i} chapter={c} manifest={m} learning={s}/>)}</div>:<div className="empty-state"><Bookmark size={38} strokeWidth={1.3}/><h2>{all.length?'这门课程还没有收藏':'还没有收藏章节'}</h2><p>阅读时点击「收藏本章」，之后可以在这里快速回看。</p><a href="#/" className="primary-button">浏览课程</a></div>}</div>;
}

function FontControls({s,setLearning}) {
  return <span className="font-controls"><span>字号</span><button aria-label="缩小正文字号" disabled={s.fontSize<=16} onClick={()=>setLearning(x=>({...x,fontSize:Math.max(16,x.fontSize-2)}))}><Minus size={15}/></button><span>{s.fontSize}</span><button aria-label="放大正文字号" disabled={s.fontSize>=22} onClick={()=>setLearning(x=>({...x,fontSize:Math.min(22,x.fontSize+2)}))}><Plus size={15}/></button></span>;
}
function answerEffects(status,first,option){
  const [x,y]=centerOf(option),right=status!=='incorrect';
  if(right){confetti(x,y,{count:22,spread:.6});floatText(x,y-18,first?`+${XP[status]} XP`:'✓');}
  else{shake(option.closest('.quiz-panel'));floatText(x,y-18,first?`+${XP.incorrect} XP`:'×','bad');}
}
function Reader({meta,manifest:m,route,learning:s,setLearning,toggle,toast}) {
  const learning=useRef(s);learning.current=s;
  const [chapter,setChapter]=useState(null),[error,setError]=useState(''),[attempt,setAttempt]=useState(0),[active,setActive]=useState(''),[tocOpen,setTocOpen]=useState(false),[allAnswers,setAllAnswers]=useState(false),[progress,setProgress]=useState(0);
  const root=useRef(null), positions=useRef(s.positions);
  const course=m.courses.find(c=>c.id===meta.course), saved=s.bookmarks.includes(meta.id), complete=s.completed.includes(meta.id);
  const related=m.chapters.find(c=>c.course===meta.course&&c.number===meta.number&&c.kind===(meta.kind==='exercises'?'lecture':'exercises'));
  const lectures=m.chapters.filter(c=>c.course===meta.course&&c.kind==='lecture'), pos=lectures.findIndex(c=>c.id===meta.id), previous=meta.kind==='lecture'?lectures[pos-1]:null, next=meta.kind==='lecture'?lectures[pos+1]:null;
  useEffect(()=>{positions.current=s.positions;},[s.positions]);
  useEffect(()=>{let cancel=false;setChapter(null);setError('');loadChapter(meta.id).then(d=>{if(!cancel){setChapter(d);setLearning(x=>({...x,last:meta.id}));}}).catch(e=>{if(!cancel)setError(e.message);});return()=>{cancel=true;};},[meta.id,attempt,setLearning]);
  useEffect(()=>{
    if(!chapter||!root.current)return;
    const el=root.current;enrichContent(el);
    el.querySelectorAll('.answer').forEach(d=>{if(d.querySelector('.master-question'))return;const b=document.createElement('button');b.type='button';b.className='master-question secondary-button';b.dataset.question=`${meta.id}:${d.dataset.question}`;b.textContent='标记已掌握';d.querySelector('.answer-body').appendChild(b);});
    function onQuizInput(e){const input=e.target;if(!input.matches('input[data-quiz]'))return;const key=`${meta.id}:${input.dataset.quiz}`,quiz=chapter.questions.find(q=>q.id===input.dataset.quiz)?.quiz,status=quiz&&gradeChoice(quiz,input.value).status;const graded=status==='correct'||status==='incorrect'||status==='conditional',first=!(key in learning.current.firstTry);setLearning(x=>{const y={...x,quizAnswers:{...x.quizAnswers,[key]:input.value}};return graded?recordAnswer(y,key,status):y;});if(graded){answerEffects(status,first,input.closest('.quiz-option'));if(learning.current.soundOn)sound(status==='incorrect'?'wrong':'correct');}}
    el.addEventListener('change',onQuizInput);
    let raf,timer;
    function scroll(){cancelAnimationFrame(raf);raf=requestAnimationFrame(()=>{const r=el.getBoundingClientRect();setProgress(Math.round(Math.max(0,Math.min(100,(window.innerHeight*.45-r.top)/r.height*100))));const hs=[...el.querySelectorAll('h2[id],h3[id]')],current=hs.filter(h=>h.getBoundingClientRect().top<=180).at(-1);setActive(current?.id||hs[0]?.id||'');clearTimeout(timer);timer=setTimeout(()=>setLearning(x=>({...x,positions:{...x.positions,[meta.id]:Math.max(0,window.scrollY)}})),350);});}
    window.addEventListener('scroll',scroll,{passive:true});if(!route.section)requestAnimationFrame(()=>window.scrollTo(0,Number(positions.current[meta.id])||0));scroll();
    return()=>{window.removeEventListener('scroll',scroll);el.removeEventListener('change',onQuizInput);clearTimeout(timer);cancelAnimationFrame(raf);};
  },[chapter,meta.id,setLearning]);
  useEffect(()=>{if(chapter&&route.section){const target=root.current?.querySelector(`[id="${CSS.escape(route.section)}"]`);if(target)requestAnimationFrame(()=>target.scrollIntoView({block:'start'}));}},[chapter,route.section]);
  useEffect(()=>{if(!chapter)return;root.current?.querySelectorAll('.master-question').forEach(b=>{const checked=s.mastered.includes(b.dataset.question);b.classList.toggle('mastered',checked);b.textContent=checked?'✓ 已掌握':'标记已掌握';b.setAttribute('aria-pressed',String(checked));});},[chapter,s.mastered]);
  useEffect(()=>{
    if(!chapter||!root.current)return;
    chapter.questions.filter(q=>q.quiz).forEach(q=>{
      const panel=root.current.querySelector(`.quiz-panel[data-question="${CSS.escape(q.id)}"]`);
      if(panel)updateQuizPanel(panel,q.quiz,s.quizAnswers[`${meta.id}:${q.id}`]);
    });
  },[chapter,s.quizAnswers,meta.id]);
  async function click(e){
    const reset=e.target.closest('[data-quiz-reset]');if(reset){setLearning(x=>{const answers={...x.quizAnswers};delete answers[`${meta.id}:${reset.dataset.quizReset}`];return {...x,quizAnswers:answers};});return;}
    const copy=e.target.closest('.copy-code');if(copy){try{await navigator.clipboard.writeText(copy.closest('.code-block').querySelector('code').textContent);toast('代码已复制');}catch{toast('可以选中代码手动复制');}return;}
    const master=e.target.closest('.master-question');if(master){if(!s.mastered.includes(master.dataset.question)){const [x,y]=centerOf(master);floatText(x,y-16,`+${XP.mastered} XP`);}toggle('mastered',master.dataset.question);return;}
    const a=e.target.closest('a[href^="#"]');if(a&&!a.hash.startsWith('#/')){e.preventDefault();const id=decodeURIComponent(a.hash.slice(1)),target=root.current.querySelector(`[id="${CSS.escape(id)}"]`);if(target)target.scrollIntoView({behavior:'smooth',block:'start'});else{const c=m.chapters.find(c=>c.course===meta.course&&(c.anchors||[]).includes(id));if(c)location.hash=chapterHref(c.id,id);else toast('该引用可在原 PDF 中查看');}}
  }
  function markRead(e){if(!complete){const [x,y]=centerOf(e.currentTarget);confetti(x,y,{count:40,spread:.8});floatText(x,y-20,`+${XP.completed} XP`);}toggle('completed',meta.id);toast(complete?'已取消已读标记':'读完一章，学习进度已更新');}
  const mastered=chapter?.questions.filter(q=>s.mastered.includes(`${meta.id}:${q.id}`)).length||0;
  const attempted=chapter?.questions.filter(q=>q.quiz&&q.quiz.options.some(o=>o.value===s.quizAnswers[`${meta.id}:${q.id}`])).length||0;
  return <div className="reader-page"><div className="reading-progress" style={{'--progress':progress}}/><div className="reader-layout"><div className="reader-main"><div className="reader-heading"><div className="chapter-eyebrow"><span className="course-dot" data-course={course.id}/>{course.title}<span>·</span>{meta.kind==='appendix'||meta.kind==='sources'?'附录':`第 ${meta.number} 章`}</div><h1>{meta.title}</h1><div className="reader-meta"><span><BookOpen size={15}/>{kindName(meta.kind,meta.course)}</span>{meta.questionCount>0&&<span><ClipboardList size={15}/>{meta.questionCount} 道习题</span>}<span className="reader-source-date">笔记更新于 {(course?.updated||m.sourceUpdated).replaceAll('-','.')}</span></div></div>
    <div className="reader-toolbar"><div className="reader-tabs"><a className={meta.kind!=='exercises'?'active':''} href={meta.kind==='exercises'&&related?chapterHref(related.id):chapterHref(meta.id)}><BookOpen size={16}/>{meta.kind==='appendix'||meta.kind==='sources'?kindName(meta.kind,meta.course):'讲解笔记'}</a>{(meta.kind==='exercises'||related)&&<a className={meta.kind==='exercises'?'active':''} href={meta.kind==='exercises'?chapterHref(meta.id):chapterHref(related.id)}><ClipboardList size={16}/>习题与解析{meta.kind!=='exercises'&&<span>{related.questionCount}</span>}</a>}</div><button className={`bookmark-button ${saved?'saved':''}`} aria-pressed={saved} onClick={()=>{toggle('bookmarks',meta.id);toast(saved?'已取消收藏':'已收藏本章');}}><Bookmark size={16} fill={saved?'currentColor':'none'}/>{saved?'已收藏':'收藏本章'}</button></div>
    {CODE_LINKS[meta.id]&&<div className="code-bridge" role="region" aria-label={CODE_LINKS[meta.id].heading}><span className="code-bridge-label">{!R_COURSES.has(meta.course)?<SquareTerminal size={15}/>:<BookOpen size={15}/>}{CODE_LINKS[meta.id].heading}</span><div className="code-bridge-links">{CODE_LINKS[meta.id].items.map(item=><a key={item.id+item.label} className="code-bridge-pill" href={chapterHref(item.id)}>{item.label}<ChevronRight size={14}/></a>)}</div></div>}
    {meta.kind==='exercises'&&<div className="exercise-toolbar"><div className="exercise-progress"><span>已掌握 <strong>{mastered}</strong> / {meta.questionCount} 道</span>{meta.choiceCount>0&&<span>选择题已答 <strong>{attempted}</strong> / {meta.choiceCount} 道</span>}</div><button onClick={()=>{root.current?.querySelectorAll('details.answer').forEach(d=>{d.open=!allAnswers;});setAllAnswers(x=>!x);}}>{allAnswers?'收起全部解析':'展开全部解析'}</button></div>}
    <div className="mobile-reader-tools"><button onClick={()=>setTocOpen(x=>!x)}><List size={17}/>本章目录</button><FontControls s={s} setLearning={setLearning}/></div>
    {error?<div className="empty-state"><FileText size={32}/><h2>章节未能加载</h2><p>{error}</p><button className="secondary-button" onClick={()=>setAttempt(x=>x+1)}><RotateCcw size={16}/>重试</button></div>:!chapter?<div className="reader-loading" aria-live="polite">正在加载章节…</div>:<><article className={`note-content ${meta.kind}`} ref={root} style={{'--reading-font':`${s.fontSize}px`}} onClick={click} dangerouslySetInnerHTML={{__html:chapter.html}}/><div className="chapter-complete"><div><CheckCircle2 size={24}/><strong>{complete?'这一章已读完':'读完这一章了'}</strong><p>{complete?'可以继续下一章，或回看需要巩固的内容。':'标记已读，记录你的学习进度。'}</p></div><button className={complete?'secondary-button':'primary-button'} aria-pressed={complete} onClick={markRead}><Check size={17}/>{complete?'已标记读完':'标记已读'}</button></div><div className="chapter-pagination"><a href={previous?chapterHref(previous.id):`#/course/${course.id}`}><span>{previous?<><ChevronLeft size={15}/>上一章</>:'课程目录'}</span><strong>{previous?.title||course.title}</strong></a><a href={next?chapterHref(next.id):related?chapterHref(related.id):`#/course/${course.id}`}><span>{next?<>下一章<ChevronRight size={15}/></>:related?meta.kind==='exercises'?'返回讲解':'配套练习':'回到课程'}</span><strong>{next?.title||related?.title||course.title}</strong></a></div></>}
    </div><aside className={`chapter-toc ${tocOpen?'toc-open':''}`} aria-label="本章目录"><div className="toc-sticky"><div className="toc-title"><List size={16}/>本章目录<button className="icon-button toc-close" aria-label="关闭本章目录" onClick={()=>setTocOpen(false)}><X size={17}/></button></div><div className="toc-items">{meta.toc.map((h,i)=><a key={`${h.id}-${i}`} className={`${h.level===3?'toc-subsection':''} ${active===h.id?'active':''}`} href={chapterHref(meta.id,h.id)} onClick={()=>setTocOpen(false)}>{h.title}</a>)}</div><div className="toc-footer"><span>阅读进度 {progress}%</span><ProgressBar value={progress}/><div className="toc-actions"><button className="secondary-button" onClick={markRead}><Check size={15}/>{complete?'已读完本章':'标记已读'}</button><a className="pdf-link" href={asset(course.pdf)} download={`${course.title}_总笔记.pdf`}><Download size={15}/>原 PDF</a></div><FontControls s={s} setLearning={setLearning}/></div></div></aside></div><button className="back-top" aria-label="返回顶部" onClick={()=>window.scrollTo({top:0,behavior:'smooth'})}><ArrowUp size={19}/></button></div>;
}

export default function App(){
  const [manifest,setManifest]=useState(null),[error,setError]=useState(false),[route,setRoute]=useState(readRoute),[s,setLearning]=useState(readLearning),[searchOpen,setSearchOpen]=useState(false),[menuOpen,setMenuOpen]=useState(false),[message,setMessage]=useState(''),[accountOpen,setAccountOpen]=useState(false),[rankUp,setRankUp]=useState(null),[notices,setNotices]=useState([]),[playing,setPlaying]=useState(false);
  const quizManifest=useMemo(()=>manifest&&quizOnly(manifest),[manifest]);
  const timer=useRef(null);
  const toast=useCallback(t=>{setMessage(t);clearTimeout(timer.current);timer.current=setTimeout(()=>setMessage(''),2600);},[]);
  const toggle=useCallback((key,value)=>setLearning(x=>({...x,[key]:x[key].includes(value)?x[key].filter(v=>v!==value):[...x[key],value]})),[]);
  useEffect(()=>{fetch(asset('data/index.json'),{cache:'no-cache'}).then(r=>{if(!r.ok)throw new Error();return r.json();}).then(setManifest).catch(()=>setError(true));function hash(){const n=readRoute();setRoute(n);setMenuOpen(false);if(n.view!=='read')window.scrollTo(0,0);}function key(e){if((e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==='k'){e.preventDefault();setSearchOpen(x=>!x);}if(e.key==='Escape')setMenuOpen(false);}window.addEventListener('hashchange',hash);window.addEventListener('keydown',key);return()=>{window.removeEventListener('hashchange',hash);window.removeEventListener('keydown',key);clearTimeout(timer.current);};},[]);
  useEffect(()=>{try{localStorage.setItem('ph-statistics-learning-v1',JSON.stringify(s));}catch{}},[s]);
  const sync=useSync(s,setLearning);
  useEffect(()=>{const open=()=>setAccountOpen(true);window.addEventListener('ph-open-account',open);return()=>window.removeEventListener('ph-open-account',open);},[]);
  // Achievements and rank changes are derived from the learning record.
  useEffect(()=>{const earned=newBadges(s);if(earned.length){setLearning(x=>({...x,badges:[...new Set([...x.badges,...earned])]}));setNotices(q=>[...q,...earned.map(id=>({id,badge:BADGES.find(b=>b.id===id)}))]);if(s.soundOn)sound('clear');return;}const rank=rankOf(xpBreakdown(s).total);if(s.rankSeen<0||rank.ordinal<s.rankSeen)setLearning(x=>({...x,rankSeen:rank.ordinal}));else if(rank.ordinal>s.rankSeen){setLearning(x=>({...x,rankSeen:rank.ordinal}));if(rank.index>Math.floor(s.rankSeen/3))setRankUp(rank);else setNotices(q=>[...q,{id:`rank-${rank.ordinal}`,rank}]);if(s.soundOn)sound('rank');}},[s]);
  useEffect(()=>{if(!notices.length)return;const id=setTimeout(()=>setNotices(q=>q.slice(1)),3200);return()=>clearTimeout(id);},[notices]);
  const chapter=manifest?.chapters.find(c=>c.id===route.id),course=manifest?.courses.find(c=>c.id===(chapter?.course||route.id)),title=route.view==='home'?'学习总览':route.view==='saved'?'我的收藏':route.view==='practice'?'习题练习':route.view==='arena'||route.view==='play'?'闯关挑战':route.view==='leaderboard'?'排行榜':course?.title||'学习空间';
  useEffect(()=>{document.title=`${chapter?.title||title} · 医学统计学学习笔记`;},[chapter,title]);
  useEffect(()=>{document.body.style.overflow=menuOpen?'hidden':'';return()=>{document.body.style.overflow='';};},[menuOpen]);
  if(!manifest)return <div className="app-loading"><BookOpen size={40}/><h1>医学统计学 · 学习笔记</h1><p>{error?'笔记未能加载，请检查网络后刷新。':'正在打开学习空间…'}</p>{error&&<button className="secondary-button" onClick={()=>location.reload()}>重新加载</button>}</div>;
  return <div className={`app-shell ${s.sidebarCollapsed?'sidebar-collapsed':''}`}><a href="#main-content" className="skip-link" onClick={e=>{e.preventDefault();document.getElementById('main-content').focus();}}>跳转到正文</a>{menuOpen&&<button className="menu-overlay" aria-label="关闭课程菜单" onClick={()=>setMenuOpen(false)}/>}<aside id="course-sidebar" className={`sidebar ${menuOpen?'sidebar-open':''}`} aria-label="课程导航"><a href="#/" className="brand"><span className="brand-mark"><BookOpen size={23}/></span><span>医学统计学<small>STUDY NOTES</small></span></a><button className="mobile-menu-close icon-button" aria-label="关闭菜单" onClick={()=>setMenuOpen(false)}><X size={19}/></button><div className="sidebar-scroll"><div className="sidebar-label">学习空间</div>{[['home','学习总览',Library],['arena','闯关挑战',Trophy],['leaderboard','排行榜',Medal],['practice','习题练习',ClipboardList],['saved','我的收藏',Bookmark]].map(([view,label,Icon])=><a key={view} href={view==='home'?'#/':`#/${view}`} className={`nav-item ${route.view===view||(view==='arena'&&route.view==='play')?'active':''}`}><Icon size={18}/>{label}{view==='arena'&&!s.dailyDone.includes(new Date().toLocaleDateString('sv'))&&<span className="nav-count nav-new">今日</span>}{view==='saved'&&s.bookmarks.length>0&&<span className="nav-count">{s.bookmarks.length}</span>}</a>)}<div className="sidebar-label course-label">课程目录<span>{String(manifest.courses.length).padStart(2,'0')}</span></div>{manifest.courses.map(c=><div key={c.id} className="sidebar-course"><a className={`nav-item ${course?.id===c.id?'course-selected':''}`} href={`#/course/${c.id}`}><span className="course-dot" data-course={c.id}/>{c.title}<ChevronRight size={15} className={`nav-chevron ${course?.id===c.id?'rotated':''}`}/></a>{course?.id===c.id&&<div className="sidebar-chapters">{manifest.chapters.filter(d=>d.course===c.id&&d.kind!=='exercises').map(d=><a key={d.id} href={chapterHref(d.id)} title={d.title} className={d.id===route.id?'active':''}><span>{d.kind==='appendix'?'附':d.kind==='sources'?'源':String(d.number).padStart(2,'0')}</span><span>{d.title}</span>{s.completed.includes(d.id)&&<Check size={12}/>}</a>)}</div>}</div>)}</div><div className="sidebar-footer"><GraduationCap size={20}/><div>2026 秋季 · 医学统计学<small>{courseCountText(manifest.courses.length)} · {manifest.stats.pages} 页学习笔记</small></div></div></aside>
  <main id="main-content" tabIndex="-1" className="main-shell"><header className="topbar"><div className="topbar-left"><button className="icon-button sidebar-toggle" aria-label={s.sidebarCollapsed?"展开侧栏":"收起侧栏"} title={s.sidebarCollapsed?"展开侧栏":"收起侧栏"} aria-expanded={!s.sidebarCollapsed} aria-controls="course-sidebar" onClick={()=>setLearning(x=>({...x,sidebarCollapsed:!x.sidebarCollapsed}))}>{s.sidebarCollapsed?<PanelLeftOpen size={20}/>:<PanelLeftClose size={20}/>}</button><button className="icon-button mobile-menu" aria-label="打开课程菜单" aria-expanded={menuOpen} onClick={()=>setMenuOpen(true)}><Menu size={21}/></button><a className="topbar-home" href="#/">学习空间</a><span className="breadcrumb-separator">/</span>{route.view==='arena'||route.view==='play'?<a href="#/arena">{title}</a>:course?<a href={`#/course/${course.id}`}>{title}</a>:<span>{title}</span>}</div><div className="topbar-right"><AccountButton sync={sync} onOpen={()=>setAccountOpen(true)}/><RankChip learning={s}/><button className="search-trigger" aria-label="搜索全部笔记" onClick={()=>setSearchOpen(true)}><Search size={17}/><span>搜索知识点、公式与习题</span><kbd>⌘ K</kbd></button></div></header><div className="route-view" key={`${route.view}/${route.id}/${route.sub}`}>{route.view==='home'?<Home manifest={manifest} learning={s} signedIn={!!sync.account}/>:route.view==='leaderboard'?<LeaderboardPage sync={sync} toast={toast}/>:route.view==='arena'?<ArenaPage manifest={quizManifest} learning={s} setLearning={setLearning} route={route} toast={toast}/>:route.view==='play'?<Play key={`${route.id}/${route.sub}`} mode={route.id} target={route.sub} manifest={quizManifest} learning={s} setLearning={setLearning} toast={toast} onPlaying={setPlaying}/>:['saved','practice'].includes(route.view)?<CollectionPage key={route.view} view={route.view} manifest={manifest} learning={s}/>:route.view==='course'&&course?<CoursePage course={course} manifest={manifest} learning={s}/>:route.view==='read'&&chapter?<Reader key={chapter.id} meta={chapter} manifest={manifest} route={route} learning={s} setLearning={setLearning} toggle={toggle} toast={toast}/>:<div className="empty-state"><FileText size={36}/><h1>没有找到这一页</h1><a className="primary-button" href="#/">回到学习总览</a></div>}</div></main><SearchDialog open={searchOpen} onClose={()=>setSearchOpen(false)} manifest={manifest}/>{message&&<div className="toast" role="status"><CheckCircle2 size={17}/>{message}</div>}{notices[0]&&<BadgeToast key={notices[0].id} {...notices[0]}/>}<AccountDialog open={accountOpen} onClose={()=>setAccountOpen(false)} sync={sync} learning={s} setLearning={setLearning} toast={toast}/>{rankUp&&!playing&&<RankUpModal rank={rankUp} onClose={()=>setRankUp(null)}/>}</div>;
}
