import * as ui from "/js/panel-ui.js";
import {enhancePearlSelects,closePearlSelect} from "/demo/pearl-selects.js";
import {whatsappText} from "/js/share.js";
import {enhancePearlCalendars,closePearlCalendar} from "/demo/pearl-calendar.js";
import {standingAsAnnouncement} from "/js/studio.js";

const app = document.querySelector("#app");
const decode = (doc) => ({ slug: doc.name.split("/").pop(), ...Object.fromEntries(Object.entries(doc.fields || {}).map(([key, value]) =>
  [key, value.stringValue ?? value.booleanValue ?? (value.integerValue !== undefined ? Number(value.integerValue) : value.doubleValue ?? null)])) });
const get = async (path) => {
  const response = await fetch(`/__local/documents/${path}`);
  if (!response.ok) throw new Error("Ten podgląd wymaga uruchomionej lokalnej aplikacji.");
  return response.json();
};
let studio;
let announcements;
let currentScreen = "home";
let selectedStats = null;
let creatorLabelObserver = null;
let previewDraft = null;
let preferredScreen = new URLSearchParams(location.search).get("screen") || "home";
const notice = () => {
  let message = document.querySelector(".design-notice");
  if (!message) {
    message = document.createElement("p");
    message.className = "design-notice";
    message.setAttribute("role", "status");
    document.body.append(message);
  }
  message.textContent = "To podgląd wyglądu — dane nie zostały zapisane.";
  setTimeout(() => message.remove(), 3500);
};
async function show(screen) {
  creatorLabelObserver?.disconnect();
  closePearlSelect();
  closePearlCalendar();
  document.querySelectorAll(".modal-backdrop").forEach(node=>node.remove());

  preferredScreen = screen;
  if (!studio) return;
  currentScreen = screen;
  if(["home","new","ready"].includes(screen))previewDraft=null;
  document.body.dataset.screen = screen;
  const featured = (["share","picture","look"].includes(screen) && previewDraft) || announcements.find(item => item.visibility === "live") || announcements[0] || { title: "", body: "" };
  const header = document.createElement("header");
  header.className = "design-header";
  const brand = document.createElement("button");
  brand.className = "design-brand";
  brand.type = "button";
  const mark = document.createElement("img");
  mark.src = "/demo/tapin-touch-icon-v4.svg";
  mark.alt = "";
  const wordmark = document.createElement("img");
  wordmark.src = "/demo/tapin-touch-wordmark-v5.svg";
  wordmark.alt = "Tapin";
  wordmark.className = "brand-wordmark";
  brand.append(mark, wordmark);
  brand.addEventListener("click", () => show("home"));
  const label = document.createElement("span");
  label.textContent = ["wellness", "mineral", "aloe", "atelier"].includes(document.documentElement.dataset.theme) ? "Podgląd · wellness" : "Podgląd";
  header.append(brand, label);
  let content;
  const navigate = target => () => show(target);

  if (screen === "new" || screen === "edit") {
    let shareIntent=false;
    content=ui.screenNew({existing:screen==='edit'?featured:undefined,draft:screen==='new'?{whenSlots:JSON.stringify([{day:'',time:'',minutes:''}]),whenText:'',scheduleStyle:'agenda'}:undefined,studio,todayIso:new Date().toISOString().slice(0,10),
      onSave:async fields=>{if(shareIntent){previewDraft={...fields,slug:'local-preview'};await show('share');}else notice();},
      onPreview:fields=>{previewDraft={...fields,slug:'local-preview'};return show('look');},onBack:navigate('home')});
    const actions=content.querySelector(':scope > .actions');
    const save=actions.querySelector('.btn.second');
    actions.prepend(ui.el('button',{className:'btn main pearl-whatsapp',type:'button',onClick:()=>{shareIntent=true;save.click();shareIntent=false;}},'Wyślij na WhatsApp'));
  }
  else if (screen === "board") content = ui.screenBoard({studio,host:'tapin.app',onSave:notice,onPreview:navigate('look'),onRestoreHistory:notice,onWhatsApp:()=>{previewDraft=standingAsAnnouncement(studio);show('share');},onPoster:navigate('picture')});
  else if (screen === "stats") content = statsPreview(studio, announcements);
  else if (screen === "login") content = ui.screenSignedOut({ onSignIn: notice, onSwitch: notice });

  else if (screen === "more") content = ui.screenMore({studio,onHistory:navigate("history"),onStudio:navigate("account"),onStats:navigate("stats")});
  else if (screen === "history") content = ui.screenHistory({announcements,onOpen:navigate("ready")});
  else if (screen === "reuse") content = ui.screenReuse({announcements,onPick:navigate("edit")});
  else if (screen === "account") content = ui.screenStudio({studio,host:"tapin.app",email:"",onSaveName:notice,onLogo:notice,onLogoTransform:notice,onSignOut:navigate("login")});
  else if (screen === "detail") content = ui.screenStatsDetail({title:selectedStats?.title || featured.title,subtitle:"Dane przykładowe — podgląd wyglądu",source:selectedStats || {viewsDay:12,viewsWeek:84,viewsMonth:236,viewsYear:810,views:1240},onBack:navigate("stats")});
  else if (screen === "ready") content = ui.screenReady({announcement:featured,studio,url:"https://tapin.app/"+studio.slug,signups:[],onWhatsApp:navigate("share"),onPoster:navigate("picture"),onEdit:navigate("edit"),onDelete:navigate("confirm"),onTakeDown:navigate("confirm"),onRestore:notice,onPublish:navigate("published"),onBack:navigate("home")});
  else if (screen === "look") content = ui.screenLook({studio,announcement:featured,look:featured,onUse:navigate("picture")});
  else if (screen === "picture") {
    const {drawPoster,loadArt,loadImage,canvasToBlob} = await import('/js/poster.js');
    const {formatPrice} = await import('/js/price.js');
    const canvas=document.createElement('canvas');
    const artImage=featured.customArt ? await loadImage(featured.customArt) : await loadArt(featured.layout);
    const logo=studio.logoData ? await loadImage(studio.logoData) : null;
    drawPoster(canvas,featured,studio.name,featured,{artImage,logo,priceText:formatPrice(featured.price)});
    const url=URL.createObjectURL(await canvasToBlob(canvas));
    content=ui.screenPicture({announcement:featured,blobUrl:url,fileName:'plakat.png',onBack:navigate("ready")});
    content.querySelector('button').replaceWith(ui.el('button',{className:'btn main',type:'button',onClick:notice},'Zapisz obrazek'));
  }
  else if (screen === "published") content=ui.screenPublished({boardUrl:'https://tapin.app/'+studio.slug,onHome:navigate("home"),onWhatsApp:navigate("share")});
  else if (screen === "wizard") content=ui.screenWizard({host:'tapin.app',onCreate:notice});
  else if (screen === "welcome") content=ui.screenWelcome({studio,host:'tapin.app',onBoardText:navigate("board"),onFirst:navigate("new"),onSkip:navigate("home")});
  else if (screen === "loading") content=ui.screenLoading();
  else if (["public","signup","declined","cancelled"].includes(screen)) content=publicPreview(studio,featured,screen);

  else if (["confirm","share","people"].includes(screen)) {
    content=ui.el('div',{className:'screen'},ui.el('h1',{},screen==='people'?'Kto idzie':featured.title));
    setTimeout(()=>openPreviewDialog(screen,featured),0);
  }
  else content = ui.screenStart({ studio, announcements, host: "tapin.app", onOpen: () => show("ready"), onNew: () => show("new"), onBoard: () => show("board"), onStats: () => show("stats"),
    onToggleStanding: async (visible) => { studio.standingOnBoard = visible; show("home"); },
    onToggleBoard: async (entry, visible) => { entry.visibility = visible ? "live" : "off"; show("home"); },
  });
  if(screen==='ready') {
    const summary=content.querySelector('.summary');
    if(summary)summary.after(ui.el('button',{className:'btn second',type:'button',onClick:()=>openPreviewDialog('people',featured)},'Zobacz listę osób'));
    const empty=content.querySelector('.empty');
    if(empty)empty.textContent='Lista osób nie jest wczytywana w tym podglądzie.';
  }
  // Interactions are local DOM only; never attach real persistence callbacks.
  if (document.documentElement.dataset.theme === "atelier" && screen === "home") {
    const overview = document.createElement("section");
    overview.className = "atelier-overview";
    overview.setAttribute("aria-label", "Studio, statystyki i nowe ogłoszenie");
    overview.append(content.querySelector(".studio-head"), content.querySelector(".stats-strip"));
    content.querySelector(".actions")?.remove();
    content.prepend(overview);
    content.querySelectorAll(".tile-wrap").forEach((card, index) => {
      card.style.setProperty("--card-order", `'${String(index + 1).padStart(2, "0")}'`);
    });
  }
  if (["blue", "porcelain"].includes(document.documentElement.dataset.theme) && screen === "home") {
    const overview = document.createElement("section");
    overview.className = "blue-overview";
    overview.setAttribute("aria-label", "Studio i statystyki");
    overview.append(content.querySelector(".studio-head"), content.querySelector(".stats-strip"));
    content.prepend(overview);
  }
  if (["iris", "mist", "rose", "blue", "porcelain", "wellness", "mineral", "aloe"].includes(document.documentElement.dataset.theme) && screen === "home") {
    const actions = content.querySelector(".actions");
    const firstCard = content.querySelector(".tile-wrap");
    if (actions && firstCard) content.insertBefore(actions, firstCard);
  }
  if (["new","edit","more","stats","history"].includes(screen)) content.querySelectorAll(":scope > p.sub, :scope > .more-studio").forEach(node => node.remove());
  if (screen === "more") content.querySelectorAll(".more-card-text > span").forEach(node => node.remove());
  if (screen !== "home") composePearlScreen(content);

  const enhance=()=>{
    if (screen !== "home") decorateCreatorLabels(content);
    enhancePearlSelects(content);
    enhancePearlCalendars(content);
    enhanceLogoRange(content);
    decorateActions(content);
  };
  enhance();
  creatorLabelObserver = new MutationObserver(enhance);
  creatorLabelObserver.observe(content,{childList:true,subtree:true});
  content.querySelectorAll("button").forEach(button => { if (/^(Wstecz|Wr\u00f3\u0107)/.test(button.textContent.trim())) button.classList.add("pearl-back"); });
  content.addEventListener("submit", (event) => { event.preventDefault(); event.stopImmediatePropagation(); notice(); }, true);
  const nav = ui.bottomNav({ active: screen === "new" ? "new" : screen === "home" ? "start" : "more", onStart: () => show("home"), onNew: () => show("new"), onMore: () => show("more"), onRefresh: async () => {
    const refreshButton = nav.children[2];
    if(refreshButton.disabled)return;
    refreshButton.disabled=true;
    refreshButton.classList.add("is-pressed");
    await new Promise(resolve=>setTimeout(resolve,220));
    await show(currentScreen);
  } });
  content.querySelectorAll('.board-toggle').forEach(label => {
    const input = label.querySelector('input');
    [...label.childNodes].filter(node => node.nodeType === Node.TEXT_NODE).forEach(node => node.remove());
    const status = document.createElement('span');
    status.className = 'visibility-state';
    status.textContent = input.checked ? 'Widoczne' : 'Ukryte';
    input.addEventListener('change', () => { status.textContent = input.checked ? 'Widoczne' : 'Ukryte'; });
    label.append(status);
    input.setAttribute('aria-label', input.getAttribute('aria-label') + ' — widoczność');
    if (input.disabled && input.checked) label.title = 'Na tablicy musi pozostać przynajmniej jedna widoczna pozycja.';
  });
  if (!["home","login","welcome","wizard","public","signup","declined","cancelled","loading"].includes(screen)) header.append(ui.el("button",{className:"preview-back",onClick:navigate("home")},"Wstecz"));
  app.replaceChildren(header, content, ...(["login","wizard","welcome","public","signup","cancelled","loading"].includes(screen)?[]:[nav]));
  window.scrollTo(0, 0);
}
window.addEventListener("message", (event) => {
  if (event.origin === location.origin && event.source === parent && event.data?.type === "design-screen" &&
      ["home", "new", "board", "stats", "login"].includes(event.data.screen)) show(event.data.screen);
});
try {
  const [studioDoc, collection] = await Promise.all([get("studios/pilates"), get("studios/pilates/announcements")]);
  studio = decode(studioDoc);
  announcements = (collection.documents || []).map(decode);
  await show(preferredScreen);
} catch (error) {
  app.textContent = error.message;
}


function publicPreview(studio,entry,mode) {
 const card=ui.el('section',{className:'tile'},ui.el('span',{className:'kind-label'},'Ogłoszenie'),ui.el('h2',{},entry.title),ui.el('p',{className:'tile-description'},entry.body),ui.el('p',{className:'meta'},entry.whenText));
 const answer=ui.el('form',{className:'public-answer'});
 const name=ui.el('input',{id:'demo-name',className:'fld',placeholder:'np. Kasia',maxLength:40,required:entry.askName!==false,autocomplete:'given-name'});
 const yesText=entry.buttonText||'Idę',noText=entry.declineText||'Nie idę';
 if(mode==='signup') answer.append(ui.el('p',{className:'note'},entry.doneText||'Jesteś zapisana. Do zobaczenia!'),ui.el('p',{className:'sub'},'Jeśli nie możesz przyjść, wybierz „Odwołaj obecność” poniżej.'),ui.el('button',{className:'btn second',type:'button',onClick:()=>customerDialog('Odwołać obecność?', 'Odwołaj obecność',()=>show('cancelled'))},'Odwołaj obecność'));
 else if(mode==='declined') answer.append(ui.el('p',{className:'note'},noText),ui.el('button',{className:'btn second',type:'button',onClick:()=>show('public')},'Jednak '+yesText.toLowerCase()));
 else {
   if(mode==='cancelled')answer.append(ui.el('p',{className:'note'},'Zapis odwołany'));
   if(entry.askName!==false)answer.append(ui.el('label',{className:'lbl',htmlFor:'demo-name'},'Twoje imię'),name);
   answer.append(ui.el('div',{className:'customer-actions'},ui.el('button',{className:'btn main',type:'button',onClick:()=>{if(entry.askName!==false&&!name.reportValidity())return;customerDialog('Potwierdź zapis',yesText,()=>show('signup'));}},yesText),ui.el('button',{className:'btn second',type:'button',onClick:()=>customerDialog(noText+'?',noText,()=>show('declined'))},noText)));
 }
 card.append(answer);
 return ui.el('div',{className:'screen'},ui.el('h1',{},studio.name),card,ui.el('section',{className:'tile'},ui.el('span',{className:'kind-label'},'Wizytówka'),ui.el('h2',{},studio.standingTitle),ui.el('p',{className:'tile-description'},studio.standingText)));
}

function customerDialog(title,confirmLabel,onConfirm) {
 const opener=document.activeElement;
 const backdrop=ui.el('div',{className:'modal-backdrop',role:'dialog','aria-modal':'true','aria-label':title});
 const close=()=>{backdrop.remove();if(opener?.isConnected)opener.focus();};
 const confirm=ui.el('button',{className:'btn main',type:'button',onClick:()=>{close();onConfirm();}},confirmLabel);
 const cancel=ui.el('button',{className:'btn second',type:'button',onClick:close},'Wróć');
 backdrop.append(ui.el('section',{className:'modal-card'},ui.el('h2',{},title),ui.el('p',{className:'sub'},'Podgląd wyglądu — odpowiedź nie zostanie wysłana.'),ui.el('div',{className:'actions'},confirm,cancel)));
 backdrop.addEventListener('click',event=>{if(event.target===backdrop)close();});
 backdrop.addEventListener('keydown',event=>{if(event.key==='Escape'){event.preventDefault();close();}else if(event.key==='Tab'){if(event.shiftKey&&document.activeElement===confirm){event.preventDefault();cancel.focus();}else if(!event.shiftKey&&document.activeElement===cancel){event.preventDefault();confirm.focus();}}});
 document.body.append(backdrop);confirm.focus();
}

const enhancedRanges=new WeakSet();
function enhanceLogoRange(content) {
 for(const input of content.querySelectorAll('input[type=range]')) {
   if(enhancedRanges.has(input))continue;
   enhancedRanges.add(input);input.setAttribute('aria-label','Skala logo');
   const update=()=>{const min=Number(input.min||0),max=Number(input.max||100),value=Number(input.value);input.style.setProperty('--range-fill',Math.round((value-min)/(max-min)*100)+'%');input.setAttribute('aria-valuetext',Math.round(value*100)+'%');};
   input.addEventListener('input',update);update();
 }
}

// Reuse the home hierarchy while retaining original form nodes and listeners.
function composePearlScreen(content) {
 const nodes=[...content.children];
 const hero=ui.el('section',{className:'pearl-page-heading'});
 let section=null;
 const startSection=()=>{section=ui.el('section',{className:'pearl-section'});content.append(section);return section;};
 const headingNodes=new Set();
 for(const node of nodes) {
   if(node.matches('h1,.board-edit-top,.brand-mark') || (hero.children.length && node.matches('p.sub,.more-studio'))) {
     hero.append(node);headingNodes.add(node);
   } else if(hero.children.length) break;
 }
 if(hero.children.length)content.prepend(hero);
 for(const node of nodes) {
   if(headingNodes.has(node))continue;
   if(node.matches('.pearl-section,.tile,.more-grid,.toast-card,.look-dock,.settings,.views-chart,.preview')) {
     section=null;
     if(node.matches('.pearl-section,.tile,.more-grid'))content.append(node);
     else {const card=startSection();card.append(node);section=null;}
     continue;
   }
   if(node.matches('.actions')) {node.classList.add('pearl-page-actions');content.append(node);section=null;continue;}
   const startsGroup=node.matches('.section-label') || (node.matches('label.lbl') && (['f-title','f-standing-title','f-price','f-standing-price'].includes(node.htmlFor) || node.textContent.trim()==='Kiedy'));
   if(startsGroup || !section)startSection();
   section.append(node);
 }
 // Empty status nodes must not produce visible empty cards.
 for(const card of content.querySelectorAll(':scope > .pearl-section')) {
   if([...card.children].every(node=>node.hidden))card.classList.add('pearl-status-only');
 }
}


function statsPreview(studio, announcements) {
 const sampleEntries=announcements.map((entry,index)=>({...entry,views:[236,142,98,61][index%4],viewsDay:12,viewsWeek:84,viewsMonth:236,viewsYear:810}));
 const sampleStudio={...studio,views:1240,viewsDay:18,viewsWeek:126,viewsMonth:392,viewsYear:1080};
 const open=source=>{selectedStats=source;show('detail');};
 const screen=ui.screenStats({studio:sampleStudio,announcements:sampleEntries,onOpenStanding:()=>open({...sampleStudio,title:'Wizytówka'}),onOpenAnnouncement:open});
 const chart=ui.el('section',{className:'pearl-section sample-chart','aria-label':'Przykładowe wejścia w ciągu tygodnia'});
 chart.append(ui.el('span',{className:'sample-caption'},'Dane przykładowe'),ui.el('h2',{},'Wejścia w tym tygodniu'),ui.el('p',{className:'sample-total'},'126',ui.el('span',{},' wejść')));
 const bars=ui.el('div',{className:'sample-bars'});
 const values=[12,24,16,31,22,14,7];
 ['Pon.','Wt.','Śr.','Czw.','Pt.','Sob.','Ndz.'].forEach((day,index)=>bars.append(ui.el('div',{className:'sample-day'},ui.el('span',{className:'sample-value'},String(values[index])),ui.el('div',{className:'sample-track'},ui.el('div',{className:'sample-fill',style:'height:'+Math.round(values[index]/31*100)+'%'})),ui.el('span',{className:'sample-day-label'},day))));
 chart.append(bars);
 screen.insertBefore(chart,screen.querySelector('.section-label'));
 return screen;
}

function decorateCreatorLabels(content) {
 for(const label of content.querySelectorAll('label.lbl,legend,.section-label,.slot-title,.custom-colour')) {
  for(const node of [...label.childNodes]) {
   if(node.nodeType!==Node.TEXT_NODE || !node.textContent.trim())continue;
   const caption=ui.el('span',{className:'creator-caption'},node.textContent.trim());
   node.replaceWith(caption);
  }
 }
}


function decorateActions(root) {
 root.querySelectorAll('button,a.btn').forEach(button=>{
  if(/WhatsApp/i.test(button.textContent))button.classList.add('pearl-whatsapp');
 });
}

async function openPreviewDialog(kind,entry) {
 const opener=document.activeElement;
 const backdrop=ui.el('div',{className:'modal-backdrop',role:'dialog','aria-modal':'true','aria-label':kind==='people'?'Kto idzie':kind==='share'?'Wyślij na WhatsApp':'Zdejmij z tablicy'});
 const card=ui.el('section',{className:'modal-card'});
 const close=()=>{backdrop.remove();if(opener?.isConnected)opener.focus();};
 const heading=ui.el('h2',{},kind==='people'?'Kto idzie':kind==='share'?'Wyślij na WhatsApp':'Zdejmij z tablicy?');card.append(heading);
 if(kind==='people') {
   card.append(ui.el('p',{className:'sub'},entry.title),ui.el('div',{className:'summary'},ui.el('div',{className:'stat'},ui.el('p',{className:'big'},String(entry.goingCount||0)),ui.el('p',{className:'what'},'idzie')),ui.el('div',{className:'stat'},ui.el('p',{className:'big'},String(entry.declinedCount||0)),ui.el('p',{className:'what'},'nie tym razem'))),ui.el('p',{className:'empty'},'Lista osób nie jest wczytywana w tym podglądzie.'));
 } else if(kind==='share') {
   card.append(ui.el('p',{className:'sub'},'Podgląd wiadomości z plakatu i wpisanej treści.'));
   const canvas=ui.el('canvas',{className:'share-poster'});
   card.append(canvas,ui.el('p',{className:'share-caption'},whatsappText(entry,'https://tapin.app/'+studio.slug)));
   drawSharePoster(canvas,entry).catch(()=>{canvas.replaceWith(ui.el('p',{className:'note'},'Nie udało się wczytać podglądu plakatu.'));});
 } else card.append(ui.el('p',{className:'sub'},'Ogłoszenie pozostanie w historii.'));
 const actions=ui.el('div',{className:'actions'});
 if(kind!=='people')actions.append(ui.el('button',{className:kind==='share'?'btn main pearl-whatsapp':'btn second',type:'button',onClick:()=>{close();notice();}},kind==='share'?'Wyślij na WhatsApp':'Zdejmij'));
 actions.append(ui.el('button',{className:'btn third pearl-back',type:'button',onClick:close},'Zamknij'));
 card.append(actions);backdrop.append(card);document.body.append(backdrop);
 backdrop.addEventListener('click',event=>{if(event.target===backdrop)close();});
 backdrop.addEventListener('keydown',event=>{
   if(event.key==='Escape'){event.preventDefault();close();}
   if(event.key==='Tab'){const buttons=[...card.querySelectorAll('button:not([disabled])')];const first=buttons[0],last=buttons.at(-1);if(event.shiftKey&&document.activeElement===first){event.preventDefault();last.focus();}else if(!event.shiftKey&&document.activeElement===last){event.preventDefault();first.focus();}}
 });
 actions.querySelector('button').focus();
}

async function drawSharePoster(canvas,entry) {
 await document.fonts.ready;
 const {drawPoster,loadArt,loadImage}=await import('/js/poster.js');
 const {formatPrice}=await import('/js/price.js');
 const [artImage,logo]=await Promise.all([entry.customArt?loadImage(entry.customArt):loadArt(entry.layout),studio.logoData?loadImage(studio.logoData):null]);
 drawPoster(canvas,entry,studio.name,entry,{artImage,logo,priceText:formatPrice(entry.price)});
}
