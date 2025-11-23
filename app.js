const LS_USERS = 'ms_all_users_v1';
const LS_POSTS = 'ms_all_posts_v1';
const LS_LOGGED = 'ms_all_logged_v1';
const LS_THEME = 'ms_theme_v1';

function readLS(k, fallback){ try{ return JSON.parse(localStorage.getItem(k)) ?? fallback }catch(e){ return fallback } }
function writeLS(k,v){ localStorage.setItem(k, JSON.stringify(v)) }
function uid(){ return Date.now().toString(36) + Math.random().toString(36).slice(2,8) }
function nowISO(){ return new Date().toISOString() }
function formatFull(iso){ const d=new Date(iso); const day=d.toLocaleDateString(undefined,{weekday:'long'}); const date=d.toLocaleDateString(undefined,{month:'short',day:'numeric',year:'numeric'}); const time=d.toLocaleTimeString(undefined,{hour:'numeric',minute:'2-digit'}); return `${date} — ${time} (${day})` }
function timeAgo(iso){ const diff=Date.now()-new Date(iso).getTime(); const s=Math.floor(diff/1000); if(s<60) return `${s}s ago`; const m=Math.floor(s/60); if(m<60) return `${m}m ago`; const h=Math.floor(m/60); if(h<24) return `${h}h ago`; const days=Math.floor(h/24); return `${days}d ago` }
function esc(str){ if(!str) return ''; return String(str).replace(/[&<>"']/g, m=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#039;'}[m])) }


let users = readLS(LS_USERS, []);
if(!users || users.length===0){
  users = [
    {id:uid(), name:'Ali', email:'ali@demo', password:'1234', photo:'https://i.pravatar.cc/150?img=12', following:[]},
    {id:uid(), name:'Aisha', email:'aisha@demo', password:'1234', photo:'https://i.pravatar.cc/150?img=32', following:[]},
    {id:uid(), name:'Zeeshan', email:'zeeshan@demo', password:'1234', photo:'https://i.pravatar.cc/150?img=52', following:[]}
  ];
  writeLS(LS_USERS, users);
}


let posts = readLS(LS_POSTS, []);
let logged = readLS(LS_LOGGED, null);
let theme = localStorage.getItem(LS_THEME) || 'light';
document.documentElement.setAttribute('data-theme', theme);


const signupView = document.getElementById('signupView');
const loginView = document.getElementById('loginView');
const authViews = document.getElementById('authViews');
const feedView = document.getElementById('feedView');

const headerControls = document.getElementById('headerControls');

const doSignupBtn = document.getElementById('doSignup');
const doLoginBtn = document.getElementById('doLogin');
const toLoginBtn = document.getElementById('toLogin');
const toSignupBtn = document.getElementById('toSignup');

const creatorAvatar = document.getElementById('creatorAvatar');
const creatorLabel = document.getElementById('creatorLabel');
const postText = document.getElementById('postText');
const postImage = document.getElementById('postImage');
const postBtn = document.getElementById('postBtn');

const emojiPickerBtn = document.getElementById('emojiPickerBtn');
const emojiPicker = document.getElementById('emojiPicker');

const feedEl = document.getElementById('feed');
const suggestionsEl = document.getElementById('suggestions');
const leftAvatar = document.getElementById('leftAvatar');
const leftName = document.getElementById('leftName');
const leftEmail = document.getElementById('leftEmail');

const sortSelect = document.getElementById('sortSelect');
const searchInput = document.getElementById('searchInput');

const editModal = document.getElementById('editModal');
const editText = document.getElementById('editText');
const editImage = document.getElementById('editImage');
const cancelEdit = document.getElementById('cancelEdit');
const saveEdit = document.getElementById('saveEdit');

let editingPostId = null;

const emojiList = ['👍','❤️','😂','🔥','😮','😢','👏','🎉','💯'];


function showSignupView(){ signupView.classList.remove('hidden'); loginView.classList.add('hidden'); authViews.classList.remove('hidden'); feedView.classList.add('hidden') }
function showLoginView(){ loginView.classList.remove('hidden'); signupView.classList.add('hidden'); authViews.classList.remove('hidden'); feedView.classList.add('hidden') }
function showFeedView(){ authViews.classList.add('hidden'); feedView.classList.remove('hidden'); renderHeaderControls(); renderSidebar(); renderFeed(); }

function init(){
  if(logged){ showFeedView(); } else { showSignupView(); }
  populateEmojiPicker();
  attachEvents();
}
init();


function attachEvents(){
  toLoginBtn.addEventListener('click', ()=> showLoginView());
  toSignupBtn.addEventListener('click', ()=> showSignupView());

  doSignupBtn.addEventListener('click', async ()=>{
    const name = document.getElementById('su_name').value.trim();
    const email = document.getElementById('su_email').value.trim().toLowerCase();
    const pass = document.getElementById('su_pass').value;
    const photoInput = document.getElementById('su_photo');

    if(!name || !email || !pass){ alert('Fill name, email and password'); return; }

    let photoBase = '';
    if(photoInput.files && photoInput.files[0]){
      photoBase = await readFileAsBase64(photoInput.files[0]);
    } else {
      photoBase = `https://i.pravatar.cc/150?u=${encodeURIComponent(email)}`;
    }

    const res = signupUser({name,email,pass,photo:photoBase});
    if(!res.success){ alert(res.message); return; }
    logged = res.user;
    writeLS(LS_LOGGED, logged);
    showFeedView();
  });

  doLoginBtn.addEventListener('click', ()=>{
    const email = document.getElementById('li_email').value.trim().toLowerCase();
    const pass = document.getElementById('li_pass').value;
    const ok = loginUser(email, pass);
    if(!ok){ alert('Invalid credentials'); return; }
    logged = readLS(LS_LOGGED, null);
    showFeedView();
  });

  postBtn.addEventListener('click', ()=>{
    const content = postText.value.trim();
    const image = postImage.value.trim() || null;
    if(!content && !image){ alert('Write something or add an image'); return; }
    createPost({content,image});
    postText.value = ''; postImage.value = '';
    renderFeed();
  });

  emojiPickerBtn.addEventListener('click', (e)=>{
    emojiPicker.classList.toggle('hidden');
  });

  cancelEdit.addEventListener('click', ()=> { closeEditModal(); });

  saveEdit.addEventListener('click', ()=>{
    const text = editText.value.trim();
    const img = editImage.value.trim() || null;
    if(!editingPostId) return;
    updatePost(editingPostId, {content:text,image:img});
    closeEditModal();
    renderFeed();
  });

  document.getElementById('themeToggle').addEventListener('click', ()=>{
    theme = document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem(LS_THEME, theme);
  });

  document.querySelectorAll('.filter-chip').forEach(ch => ch.addEventListener('click', (ev)=>{
    document.querySelectorAll('.filter-chip').forEach(c=>c.classList.remove('active'));
    ch.classList.add('active');
    renderFeed();
  }));
  sortSelect.addEventListener('change', ()=> renderFeed());
  searchInput.addEventListener('input', ()=> renderFeed());
}


function signupUser({name,email,pass,photo}){
  users = readLS(LS_USERS, []);
  if(users.some(u=>u.email === email)) return {success:false, message:'Email already registered'};
  const newUser = {id:uid(), name, email, password:pass, photo, following:[]};
  users.push(newUser);
  writeLS(LS_USERS, users);
  writeLS(LS_LOGGED, newUser); 
  return {success:true, user:newUser};
}

function loginUser(email, pass){
  users = readLS(LS_USERS, []);
  const u = users.find(x=>x.email === email && x.password === pass);
  if(!u) return false;
  writeLS(LS_LOGGED, u);
  return true;
}


function createPost({content,image}){
  posts = readLS(LS_POSTS, []) || [];
  logged = readLS(LS_LOGGED, null);
  if(!logged){ alert('Login to post'); return; }
  const p = {
    id: uid(),
    authorId: logged.id,
    authorName: logged.name,
    authorPhoto: logged.photo || '',
    content: content || '',
    image: image || null,
    createdAt: nowISO(),
    likes: 0,
    likedBy: [],
    reactions: {}, 
    reactionsByUser: {}
  };
  posts.unshift(p);
  writeLS(LS_POSTS, posts);
}

function updatePost(postId, {content,image}){
  posts = readLS(LS_POSTS, []) || [];
  const p = posts.find(x=>x.id === postId);
  if(!p) return false;
  p.content = content || '';
  p.image = image || null;
  writeLS(LS_POSTS, posts);
  return true;
}

function deletePost(postId){
  posts = readLS(LS_POSTS, []) || [];
  posts = posts.filter(x=>x.id !== postId);
  writeLS(LS_POSTS, posts);
}

function toggleLike(postId){
  posts = readLS(LS_POSTS, []) || [];
  logged = readLS(LS_LOGGED, null);
  if(!logged){ alert('Login to like'); return; }
  const p = posts.find(x=>x.id === postId);
  if(!p) return;
  p.likedBy = p.likedBy || [];
  if(p.likedBy.includes(logged.email)){
    p.likedBy = p.likedBy.filter(e=>e!==logged.email);
  } else {
    p.likedBy.push(logged.email);
  }
  p.likes = p.likedBy.length;
  writeLS(LS_POSTS, posts);
}

function toggleReaction(postId, emoji){
  posts = readLS(LS_POSTS, []) || [];
  logged = readLS(LS_LOGGED, null);
  if(!logged){ alert('Login to react'); return; }
  const p = posts.find(x=>x.id === postId);
  if(!p) return;
  p.reactions = p.reactions || {};
  p.reactionsByUser = p.reactionsByUser || {};
  const prev = p.reactionsByUser[logged.email];
  if(prev === emoji){
    p.reactions[emoji] = Math.max(0, (p.reactions[emoji]||0)-1);
    delete p.reactionsByUser[logged.email];
  } else {
    if(prev){
      p.reactions[prev] = Math.max(0, (p.reactions[prev]||0)-1);
    }
    p.reactions[emoji] = (p.reactions[emoji]||0) + 1;
    p.reactionsByUser[logged.email] = emoji;
  }
  writeLS(LS_POSTS, posts);
}

function getSuggestions(limit=4){
  users = readLS(LS_USERS, []);
  logged = readLS(LS_LOGGED, null);
  if(!logged) return users.slice(0,limit);
  const candidates = users.filter(u => u.email !== logged.email && !(logged.following || []).includes(u.id));
  for(let i=candidates.length-1;i>0;i--){
    const j=Math.floor(Math.random()*(i+1)); [candidates[i], candidates[j]]=[candidates[j], candidates[i]];
  }
  return candidates.slice(0, limit);
}
function followUser(id){
  users = readLS(LS_USERS, []);
  logged = readLS(LS_LOGGED, null);
  if(!logged){ alert('Login to follow'); return; }
  const me = users.find(u=>u.email === logged.email);
  if(!me) return;
  me.following = me.following || [];
  if(me.following.includes(id)) me.following = me.following.filter(x=>x!==id);
  else me.following.push(id);
  writeLS(LS_USERS, users);
  writeLS(LS_LOGGED, me);
  renderSidebar();
}

function renderHeaderControls(){
  headerControls.innerHTML = '';
  logged = readLS(LS_LOGGED, null);
  if(!logged){
    const l = document.createElement('button'); l.className='btn ghost'; l.textContent='Login'; l.onclick = ()=> showLoginView();
    const s = document.createElement('button'); s.className='btn'; s.textContent='Sign up'; s.onclick = ()=> showSignupView();
    headerControls.appendChild(l); headerControls.appendChild(s);
  } else {
    const info = document.createElement('div'); info.style.display='flex'; info.style.gap='12px'; info.style.alignItems='center';
    const imgWrap = document.createElement('div'); imgWrap.style.width='36px'; imgWrap.style.height='36px'; imgWrap.style.borderRadius='8px'; imgWrap.style.overflow='hidden'; imgWrap.style.background='linear-gradient(135deg,#6c5ce7,#3b82f6)'; imgWrap.style.color='#fff'; imgWrap.style.display='flex'; imgWrap.style.alignItems='center'; imgWrap.style.justifyContent='center';
    if(logged.photo) { const im=document.createElement('img'); im.src=logged.photo; im.style.width='100%'; im.style.height='100%'; im.style.objectFit='cover'; imgWrap.appendChild(im); }
    else imgWrap.textContent = (logged.name || 'U')[0].toUpperCase();
    const nameDiv = document.createElement('div'); nameDiv.style.fontWeight='600'; nameDiv.textContent = logged.name || '';
    const out = document.createElement('button'); out.className='btn ghost'; out.textContent='Logout'; out.addEventListener('click', ()=>{
      if(confirm('Logout?')){ localStorage.removeItem(LS_LOGGED); logged = null; showSignupView(); renderHeaderControls(); }
    });
    info.appendChild(imgWrap); info.appendChild(nameDiv); info.appendChild(out);
    headerControls.appendChild(info);
  }
}

function renderSidebar(){
  logged = readLS(LS_LOGGED, null);
  if(logged){
    leftAvatar.innerHTML = ''; leftAvatar.style.background='transparent'; leftAvatar.style.overflow='hidden';
    if(logged.photo){ const im=document.createElement('img'); im.src=logged.photo; im.style.width='100%'; im.style.height='100%'; im.style.objectFit='cover'; leftAvatar.appendChild(im); } else leftAvatar.textContent = (logged.name||'U')[0].toUpperCase();
    leftName.textContent = logged.name || '';
    leftEmail.textContent = logged.email || '';
    creatorAvatar.innerHTML = ''; creatorAvatar.style.background='transparent';
    if(logged.photo){ const im2=document.createElement('img'); im2.src=logged.photo; im2.style.width='100%'; im2.style.height='100%'; im2.style.objectFit='cover'; creatorAvatar.appendChild(im2); } else creatorAvatar.textContent = (logged.name||'U')[0].toUpperCase();
    creatorLabel.textContent = `Posting as ${logged.name}`;
    postText.disabled = false; postImage.disabled = false; postBtn.disabled = false;
  } else {
    leftAvatar.textContent='G'; leftName.textContent='Guest'; leftEmail.textContent='Please login';
    creatorAvatar.textContent='G'; creatorLabel.textContent='Please login or sign up to post';
    postText.disabled = true; postImage.disabled = true; postBtn.disabled = true;
  }

  suggestionsEl.innerHTML = '';
  const sugs = getSuggestions(4);
  if(sugs.length === 0) suggestionsEl.innerHTML = '<div class="small muted">No suggestions</div>';
  sugs.forEach(s=>{
    const box = document.createElement('div'); box.style.display='flex'; box.style.justifyContent='space-between'; box.style.alignItems='center'; box.style.marginTop='10px';
    const left = document.createElement('div'); left.style.display='flex'; left.style.gap='8px'; left.style.alignItems='center';
    const av = document.createElement('div'); av.style.width='44px'; av.style.height='44px'; av.style.borderRadius='8px'; av.style.overflow='hidden'; av.style.display='flex'; av.style.alignItems='center'; av.style.justifyContent='center'; av.style.background='linear-gradient(135deg,#6c5ce7,#3b82f6)'; av.style.color='#fff';
    if(s.photo){ const im=document.createElement('img'); im.src=s.photo; im.style.width='100%'; im.style.height='100%'; im.style.objectFit='cover'; av.appendChild(im); } else av.textContent = (s.name||'U')[0].toUpperCase();
    const meta = document.createElement('div'); meta.innerHTML = `<div style="font-weight:600">${esc(s.name)}</div><div class="small muted">${esc(s.email)}</div>`;
    left.appendChild(av); left.appendChild(meta);
    const followBtn = document.createElement('button'); followBtn.className='btn'; followBtn.textContent='Follow';
    followBtn.addEventListener('click', ()=> { followUser(s.id); });
    box.appendChild(left); box.appendChild(followBtn);
    suggestionsEl.appendChild(box);
  });
}


function renderFeed(){
  posts = readLS(LS_POSTS, []) || [];
  logged = readLS(LS_LOGGED, null);

  const q = (searchInput.value || '').trim().toLowerCase();
  let visible = posts.slice();

  const activeChip = document.querySelector('.filter-chip.active');
  if(activeChip){
    const f = activeChip.dataset.filter;
    if(f === 'mine' && logged){ visible = visible.filter(p=>p.authorId === logged.id) }
    if(f === 'withImage'){ visible = visible.filter(p=>p.image) }
  }

  if(q){
    visible = visible.filter(p => (p.content||'').toLowerCase().includes(q) || (p.authorName||'').toLowerCase().includes(q));
  }

  const s = sortSelect.value || 'latest';
  if(s === 'latest') visible.sort((a,b)=> new Date(b.createdAt) - new Date(a.createdAt));
  if(s === 'oldest') visible.sort((a,b)=> new Date(a.createdAt) - new Date(b.createdAt));
  if(s === 'mostLiked') visible.sort((a,b)=> (b.likes||0) - (a.likes||0));

  feedEl.innerHTML = '';
  if(visible.length === 0){ feedEl.innerHTML = '<div class="small muted card">No posts yet.</div>'; return; }

  visible.forEach(post=>{
    const p = document.createElement('div'); p.className = 'post';
    const av = document.createElement('div'); av.className='avatar';
    if(post.authorPhoto){ const im=document.createElement('img'); im.src=post.authorPhoto; im.style.width='100%'; im.style.height='100%'; im.style.objectFit='cover'; av.appendChild(im); } else av.textContent = (post.authorName||'U')[0].toUpperCase();

    const meta = document.createElement('div'); meta.className='meta';
    const head = document.createElement('div'); head.className='post-head';
    const left = document.createElement('div'); left.className='post-author';
    left.innerHTML = `<div style="display:flex;flex-direction:column">
      <div style="font-weight:700">${esc(post.authorName || 'Unknown')}</div>
      <div class="post-time small">${formatFull(post.createdAt)} • ${timeAgo(post.createdAt)}</div>
    </div>`;
    head.appendChild(left);
    const right = document.createElement('div');
    if(logged && logged.id === post.authorId){
      const editBtn = document.createElement('button'); editBtn.className='small-btn'; editBtn.style.marginRight='8px'; editBtn.textContent='Edit';
      editBtn.addEventListener('click', ()=> { openEditModal(post.id) });
      const delBtn = document.createElement('button'); delBtn.className='small-btn'; delBtn.textContent='Delete';
      delBtn.addEventListener('click', ()=> { if(confirm('Delete post?')){ deletePost(post.id); renderFeed(); }});
      right.appendChild(editBtn); right.appendChild(delBtn);
    }
    head.appendChild(right);
    meta.appendChild(head);

    const contentDiv = document.createElement('div'); contentDiv.style.marginTop='8px';
    contentDiv.innerHTML = `<div>${esc(post.content || '')}</div>`;
    if(post.image) contentDiv.innerHTML += `<div><img src="${post.image}" alt="post image" onerror="this.style.display='none'"/></div>`;
    meta.appendChild(contentDiv);

    const foot = document.createElement('div'); foot.className='post-foot';
    const likeBtn = document.createElement('button'); likeBtn.className='reaction-btn'; likeBtn.innerHTML = `❤️ ${post.likes || 0}`;
    likeBtn.addEventListener('click', ()=> { toggleLike(post.id); renderFeed(); });
    foot.appendChild(likeBtn);

    const reactionsWrap = document.createElement('div'); reactionsWrap.className='reactions';
    const keys = Object.keys(post.reactions || {}).filter(k=>post.reactions[k] > 0);
    keys.sort((a,b)=> (post.reactions[b]||0) - (post.reactions[a]||0));
    if(keys.length > 0){
      keys.forEach(k=>{
        const b = document.createElement('button'); b.className='reaction-btn'; b.textContent = `${k} ${post.reactions[k]||0}`;
        b.addEventListener('click', ()=> { toggleReaction(post.id, k); renderFeed(); });
        reactionsWrap.appendChild(b);
      });
    }
    foot.appendChild(reactionsWrap);

    
    const reactionInput = document.createElement('div'); reactionInput.className='reaction-input';
    emojiList.forEach(e=>{
      const eb = document.createElement('button'); eb.className='reaction-btn'; eb.textContent = e;
      eb.title = `React ${e}`;
      eb.addEventListener('click', ()=> { toggleReaction(post.id, e); renderFeed(); });
      reactionInput.appendChild(eb);
    });
    foot.appendChild(reactionInput);

    meta.appendChild(foot);

    p.appendChild(av); p.appendChild(meta);
    feedEl.appendChild(p);
  });
}

function populateEmojiPicker(){
  const container = emojiPicker.querySelector('div');
  container.innerHTML = '';
  emojiList.forEach(e=>{
    const btn = document.createElement('button'); btn.className='reaction-btn'; btn.style.fontSize='18px'; btn.textContent = e;
    btn.addEventListener('click', ()=> {
      postText.value += e;
      emojiPicker.classList.add('hidden');
      postText.focus();
    });
    container.appendChild(btn);
  });
}

function openEditModal(postId){
  editingPostId = postId;
  posts = readLS(LS_POSTS, []) || [];
  const p = posts.find(x=>x.id === postId);
  if(!p) return;
  logged = readLS(LS_LOGGED, null);
  if(!logged || logged.id !== p.authorId){ alert('Only author can edit'); return; }
  editText.value = p.content || '';
  editImage.value = p.image || '';
  editModal.classList.add('open');
}
function closeEditModal(){ editingPostId = null; editModal.classList.remove('open'); }


function readFileAsBase64(file){
  return new Promise((res, rej)=>{ const r=new FileReader(); r.onload=()=>res(r.result); r.onerror=()=>rej(); r.readAsDataURL(file); });
}


function followUser(targetId){
  users = readLS(LS_USERS, []);
  logged = readLS(LS_LOGGED, null);
  if(!logged){ alert('Login to follow'); return; }
  const me = users.find(u=>u.email === logged.email);
  if(!me) return;
  me.following = me.following || [];
  if(me.following.includes(targetId)) me.following = me.following.filter(x=>x!==targetId);
  else me.following.push(targetId);
  writeLS(LS_USERS, users);
  writeLS(LS_LOGGED, me);
  renderSidebar();
}


function readUsers(){ users = readLS(LS_USERS, []); return users; }
function renderSidebar(){ renderHeaderControls(); renderSidebarElements(); renderSuggestions(); }
function renderSidebarElements(){ renderHeaderControls(); renderSidebar(); }

function renderSuggestions(){
  suggestionsEl.innerHTML = '';
  const sugs = getSuggestions(6);
  if(sugs.length === 0){ suggestionsEl.innerHTML = '<div class="small muted">No suggestions</div>'; return; }
  sugs.forEach(s=>{
    const root = document.createElement('div'); root.style.marginTop='10px';
    const inner = document.createElement('div'); inner.style.display='flex'; inner.style.justifyContent='space-between'; inner.style.alignItems='center';
    const left = document.createElement('div'); left.style.display='flex'; left.style.gap='8px'; left.style.alignItems='center';
    const av = document.createElement('div'); av.style.width='44px'; av.style.height='44px'; av.style.borderRadius='8px'; av.style.overflow='hidden'; av.style.display='flex'; av.style.alignItems='center'; av.style.justifyContent='center'; av.style.background='linear-gradient(135deg,#6c5ce7,#3b82f6)'; av.style.color='#fff';
    if(s.photo){ const im=document.createElement('img'); im.src=s.photo; im.style.width='100%'; im.style.height='100%'; im.style.objectFit='cover'; av.appendChild(im); } else av.textContent=(s.name||'U')[0].toUpperCase();
    const meta = document.createElement('div'); meta.innerHTML = `<div style="font-weight:600">${esc(s.name)}</div><div class="small muted">${esc(s.email)}</div>`;
    left.appendChild(av); left.appendChild(meta);
    const btn = document.createElement('button'); btn.className='btn'; btn.textContent='Follow'; btn.addEventListener('click', ()=> followUser(s.id));
    inner.appendChild(left); inner.appendChild(btn); root.appendChild(inner); suggestionsEl.appendChild(root);
  });
}

function getSuggestions(limit=4){
  users = readLS(LS_USERS, []);
  logged = readLS(LS_LOGGED, null);
  if(!logged) return users.filter(u=>u.email!=='').slice(0,limit);
  const candidates = users.filter(u => u.email !== logged.email && !(logged.following || []).includes(u.id));

  for(let i=candidates.length-1;i>0;i--){ const j=Math.floor(Math.random()*(i+1)); [candidates[i], candidates[j]]=[candidates[j], candidates[i]]; }
  return candidates.slice(0, limit);
}


function renderHeaderControls(){
  headerControls.innerHTML = '';
  logged = readLS(LS_LOGGED, null);
  if(!logged){
    const loginBtn = document.createElement('button'); loginBtn.className='btn ghost'; loginBtn.textContent='Login'; loginBtn.addEventListener('click', ()=> showLoginView());
    const signupBtn = document.createElement('button'); signupBtn.className='btn'; signupBtn.textContent='Sign up'; signupBtn.addEventListener('click', ()=> showSignupView());
    headerControls.appendChild(loginBtn); headerControls.appendChild(signupBtn);
  } else {
    const wrap = document.createElement('div'); wrap.style.display='flex'; wrap.style.alignItems='center'; wrap.style.gap='10px';
    const av = document.createElement('div'); av.style.width='36px'; av.style.height='36px'; av.style.borderRadius='8px'; av.style.overflow='hidden'; av.style.display='flex'; av.style.alignItems='center'; av.style.justifyContent='center'; av.style.background='linear-gradient(135deg,#6c5ce7,#3b82f6)'; av.style.color='#fff';
    if(logged.photo){ const im=document.createElement('img'); im.src=logged.photo; im.style.width='100%'; im.style.height='100%'; im.style.objectFit='cover'; av.appendChild(im); } else av.textContent=(logged.name||'U')[0].toUpperCase();
    const nm = document.createElement('div'); nm.style.fontWeight='600'; nm.textContent = logged.name || '';
    const out = document.createElement('button'); out.className='btn ghost'; out.textContent='Logout'; out.addEventListener('click', ()=> { if(confirm('Logout?')){ localStorage.removeItem(LS_LOGGED); logged=null; showSignupView(); renderHeaderControls(); }});
    wrap.appendChild(av); wrap.appendChild(nm); wrap.appendChild(out);
    headerControls.appendChild(wrap);
  }
}


function renderSidebar(){
  logged = readLS(LS_LOGGED, null);
  if(logged){
    leftAvatar.innerHTML = '';
    if(logged.photo){ const im=document.createElement('img'); im.src=logged.photo; im.style.width='100%'; im.style.height='100%'; im.style.objectFit='cover'; leftAvatar.appendChild(im); } else leftAvatar.textContent=(logged.name||'U')[0].toUpperCase();
    leftName.textContent = logged.name || '';
    leftEmail.textContent = logged.email || '';
    creatorAvatar.innerHTML = ''; if(logged.photo){ const im2=document.createElement('img'); im2.src=logged.photo; im2.style.width='100%'; im2.style.height='100%'; im2.style.objectFit='cover'; creatorAvatar.appendChild(im2); } else creatorAvatar.textContent=(logged.name||'U')[0].toUpperCase();
    creatorLabel.textContent = `Posting as ${logged.name}`;
    postText.disabled=false; postImage.disabled=false; postBtn.disabled=false;
  } else {
    leftAvatar.textContent='G'; leftName.textContent='Guest'; leftEmail.textContent='Please login to post'; creatorAvatar.textContent='G'; creatorLabel.textContent='Please login or sign up to post'; postText.disabled=true; postImage.disabled=true; postBtn.disabled=true;
  }
  renderSuggestions();
  renderFeed();
}

async function readFileToBase64(fileInput){
  if(fileInput.files && fileInput.files[0]) return await readFileAsBase64(fileInput.files[0]);
  return null;
}

window.openEditModal = openEditModal;
window.toggleLike = (id)=> { toggleLike(id); renderFeed(); }
window.toggleReaction = (id, e) => { toggleReaction(id, e); renderFeed(); }


logged = readLS(LS_LOGGED, null);
if(logged){ showFeedView(); } else { showSignupView(); }
renderHeaderControls();

if(!readLS(LS_POSTS, [])){ writeLS(LS_POSTS, []) }

window.createPost = createPost;
window.deletePost = deletePost;
window.updatePost = updatePost;
window.toggleLike = toggleLike;
window.toggleReaction = toggleReaction;
window.getSuggestions = getSuggestions;
window.signupUser = signupUser;
window.loginUser = loginUser;

function readFileAsBase64(file){
  return new Promise((res, rej)=>{
    const r = new FileReader();
    r.onload = ()=> res(r.result);
    r.onerror = ()=> rej();
    r.readAsDataURL(file);
  });
}

function followUser(targetId){
  users = readLS(LS_USERS, []);
  logged = readLS(LS_LOGGED, null);
  if(!logged){ alert('Login to follow'); return; }
  const me = users.find(u=>u.email === logged.email);
  if(!me) return;
  me.following = me.following || [];
  if(me.following.includes(targetId)) me.following = me.following.filter(x=>x!==targetId);
  else me.following.push(targetId);
  writeLS(LS_USERS, users);
  writeLS(LS_LOGGED, me);
  renderSidebar();
}

renderSidebar();
populateEmojiPicker();