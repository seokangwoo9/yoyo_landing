(() => {
  'use strict';

  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
  const icon = name => `<svg class="icon" aria-hidden="true"><use href="#i-${name}"/></svg>`;
  const photo = name => `assets/photos/${name}.webp`;
  const motion = yoyoMotion;
  const { arrive } = motion;
  const languageParam = new URL(location.href).searchParams.get('lang');
  let zh = (languageParam || navigator.language).startsWith('zh');
  const t = (en, cn) => zh ? cn : en;
  const stories = [
    { name: 'Mia', image: 'beach', time: '18:14', line: ['We made it just in time.', '刚好赶上了这场晚霞。'] },
    { name: 'Jules', image: 'dinner', time: '19:02', line: ['One more chair, please!', '再加一把椅子！'] },
    { name: 'Jo', image: 'sunset', time: '18:28', line: ['All of us, finally.', '终于凑齐啦。'] },
    { name: 'Leo', image: 'bonfire', time: '20:36', line: ['Nobody wanted to go home.', '谁都舍不得走。'] },
    { name: 'Nina', image: 'summit', time: '07:23', line: ['Worth the early start.', '这趟早起，值得。'] },
    { name: 'Maya', image: 'trail', time: '10:45', line: ['Taking the long way back.', '绕个远路回家。'] }
  ];

  function translatePage() {
    document.documentElement.lang = t('en', 'zh-CN');
    document.title = t('YOYO — Stay close to your favorite people', 'YOYO — 和在乎的人再靠近一点');
    for (const el of $$('[data-zh]')) {
      el.dataset.en ??= el.textContent;
      el.textContent = t(el.dataset.en, el.dataset.zh);
    }
    for (const el of $$('[data-zh-label]')) {
      el.dataset.enLabel ??= el.getAttribute('aria-label');
      el.setAttribute('aria-label', t(el.dataset.enLabel, el.dataset.zhLabel));
    }
    for (const img of $$('[data-screen]')) {
      img.src = `assets/screens/${img.dataset.screen}-${t('en', 'zh')}.webp`;
    }
    for (const img of $$('[data-zh-alt]')) {
      img.dataset.enAlt ??= img.alt;
      img.alt = t(img.dataset.enAlt, img.dataset.zhAlt);
    }
  }

  $('.people').innerHTML = stories.map(({ name }, i) => `
    <button class="person" data-story="${i}" aria-label="View ${name}’s story" data-zh-label="查看 ${name} 的动态">
      <span class="portrait"><img src="${photo(name.toLowerCase())}" alt="" width="64" height="64"></span>
      ${name}
    </button>`).join('');

  const menu = $('.menu-toggle');
  function setMenu(open) {
    menu.setAttribute('aria-expanded', String(open));
    $('.masthead').classList.toggle('expanded', open);
  }
  menu.addEventListener('click', e => {
    const opening = menu.getAttribute('aria-expanded') !== 'true';
    setMenu(opening);
    if (opening && e.detail === 0) $('.site-links a').focus();
  });
  document.addEventListener('focusin', e => {
    if (!e.target.closest('.masthead')) setMenu(false);
  });
  document.addEventListener('click', e => {
    if (!menu.contains(e.target)) setMenu(false);
  });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && menu.getAttribute('aria-expanded') === 'true') {
      setMenu(false);
      menu.focus();
    }
  });

  // Each preview reads from this tab only. No account, browser storage, or network is involved.
  const dialog = $('.preview');
  const chatView = $('.chat-view');
  const storyView = $('.story-view');
  const thread = $('.chat-view .thread');
  const sampleThread = $('.sample-thread');
  // On phones the keyboard can cover part of a fixed dialog without changing 100dvh.
  const viewport = window.visualViewport;
  function fitPreview() {
    if (!viewport || !dialog.open) return;
    const keyboard = viewport.scale === 1 && viewport.height < innerHeight - 80;
    const atBottom = thread.scrollHeight - thread.clientHeight - thread.scrollTop < 4;
    dialog.classList.toggle('above-keyboard', keyboard);
    if (keyboard) {
      dialog.style.setProperty('--visible-top', viewport.offsetTop + 'px');
      dialog.style.setProperty('--visible-height', viewport.height + 'px');
    }
    if (atBottom) scrollChat(thread);
  }
  viewport?.addEventListener('resize', fitPreview);
  viewport?.addEventListener('scroll', fitPreview);

  const messages = [];
  const liked = new Set();
  let theme = 0;
  let vote = -1;
  let currentPhoto = 2;
  let currentStory = 0;
  const choices = [
    { label: ['Beach at sunset', '去海边看日落'], count: 3 },
    { label: ['Morning hike', '早起去爬山'], count: 1 },
    { label: ['Dinner downtown', '去市中心聚餐'], count: 1 }
  ];
  const dress = (kind, id) => `assets/themes/${kind}${id}.webp`;
  const avatar = name => `<img src="${photo(name.toLowerCase())}" alt="" width="38" height="38">`;

  function pollMarkup() {
    return `
      <div class="poll-by">${avatar('Mia')}<span>Mia Chen · ${t('Weekend Club', '周末俱乐部')}</span></div>
      <h3>${t('What’s the plan for Saturday?', '这周六去哪儿玩？')}</h3>
      <div class="options" role="group" aria-label="${t('Weekend poll', '周末投票')}">
        ${choices.map(({label}, i) => `
          <button class="option" data-vote="${i}" aria-pressed="false">
            <span class="fill"></span><span class="select-dot">${icon('check')}</span>
            <span>${t(...label)}</span><span class="count"></span>
          </button>`).join('')}
      </div>
      <div class="poll-result" role="status"></div>`;
  }

  function syncPoll() {
    const total = choices.reduce((n, option) => n + option.count, 0) + (vote >= 0 ? 1 : 0);
    for (const el of $$('.option')) {
      const i = Number(el.dataset.vote);
      const selected = vote === i;
      const n = choices[i].count + Number(selected);
      el.setAttribute('aria-pressed', String(selected));
      $('.fill', el).style.transform = `scaleX(${n / total})`;
      $('.count', el).textContent = n;
    }
    for (const el of $$('.poll-result')) {
      el.textContent = vote === -1
        ? t(`${total} votes · Pick an option`, `${total} 票 · 请选择一项`)
        : t(`${total} votes · Tap again to undo`, `${total} 票 · 再点一次撤销`);
    }
    $$('.destinations img').forEach((img, i) => img.classList.toggle('selected', i === Math.max(vote, 0)));
  }

  function bubble(sender, message) {
    const mine = !sender;
    const node = document.createElement('div');
    node.className = `message${mine ? ' mine' : ''}`;
    node.innerHTML = `<span class="avatar">${avatar(sender || 'Maya')}</span>
      <div>${mine ? '' : `<small>${sender}</small>`}<div class="bubble" dir="auto"></div></div>`;
    $('.bubble', node).textContent = message;
    return node;
  }

  function renderChat() {
    const plan = t('Anyone free on Saturday?', '周六大家有空吗？');
    const reply = t('I’m in! What’s the plan?', '算我一个！去哪儿玩？');
    sampleThread.replaceChildren(bubble('Mia', plan), bubble('Jo', reply),
      bubble('Leo', t('I can bring my camera.', '我带相机来。')));
    thread.replaceChildren(bubble('Mia', plan), bubble('Jo', reply));
    const poll = document.createElement('div');
    poll.className = 'poll';
    poll.innerHTML = pollMarkup();
    const shared = document.createElement('div');
    shared.className = 'shared-image';
    shared.innerHTML = `<button data-story="2" aria-label="${t('Open Jo’s story', '打开 Jo 的动态')}">
      <img src="${photo(stories[2].image)}" alt="" width="240" height="160"></button>
      <button class="chat-heart" aria-pressed="false">${icon('heart')}</button>`;
    thread.append(bubble('Leo', t('Same spot as last time?', '还是上次那个地方吗？')), shared,
      bubble(null, t('Let’s vote!', '投个票吧！')), poll);
    for (const message of messages) {
      for (const list of [sampleThread, thread]) list.append(bubble(null, message));
    }
    for (const input of $$('.composer input')) {
      input.placeholder = t('Message the group', '发送群消息');
    }
  }

  function scrollChat(list) {
    list.scrollTop = list.scrollHeight;
  }
  for (const form of $$('.composer')) {
    const input = $('input', form);
    const send = $('button', form);
    input.addEventListener('input', () => { send.disabled = !input.value.trim(); });
    form.addEventListener('submit', e => {
      e.preventDefault();
      const text = input.value.trim();
      if (!text) return;
      messages.push(text);
      input.value = '';
      send.disabled = true;
      input.focus({preventScroll: true});
      for (const list of [sampleThread, thread]) {
        const node = bubble(null, text);
        list.append(node);
        if (list.clientHeight) {
          scrollChat(list);
          arrive(node);
        }
      }
    });
  }

  function updateLike(button, index) {
    const pressed = liked.has(index);
    const who = stories[index].name;
    button.setAttribute('aria-pressed', String(pressed));
    button.setAttribute('aria-label', pressed ? t(`Unlike ${who}’s photo`, `取消点赞 ${who} 的照片`) : t(`Like ${who}’s photo`, `赞 ${who} 的照片`));
  }

  function syncLikes() {
    updateLike($('.photo-heart'), currentPhoto);
    updateLike($('.chat-heart'), 2);
    updateLike($('.story-heart'), currentStory);
  }

  function setPhoto(i) {
    const direction = Math.sign(i - currentPhoto);
    currentPhoto = (i + stories.length) % stories.length;
    const {name, image, line} = stories[currentPhoto];
    const img = $('.photo-stage > img');
    motion.changeImage(img, photo(image), direction);
    img.alt = t(...line);
    $('.photo-author').src = photo(name.toLowerCase());
    $('.photo-bar span').textContent = `${name} · ${t(...line)}`;
    syncLikes();
  }
  $('.photo-sample .prev').addEventListener('click', () => setPhoto(currentPhoto - 1));
  $('.photo-sample .next').addEventListener('click', () => setPhoto(currentPhoto + 1));

  function showAudience() {
    const label = $('.audience input:checked').closest('label');
    const badge = $('.audience-badge');
    badge.replaceChildren($('.icon', label).cloneNode(true), $('span', label).textContent);
    arrive(badge);
  }
  $('.audience').addEventListener('change', showAudience);

  const tabs = $$('.feature-tabs button');
  const features = {
    chat: [
      ['Make a plan without leaving the chat.', '群里聊着，计划就有了。'],
      ['Send the group a message here, then open the full conversation.', '在这里发条消息，再打开群聊看完整对话。']
    ],
    poll: [
      ['Settle Saturday’s plans with a quick vote.', '周六去哪儿？投个票吧。'],
      ['Pick a spot and see the group tally change. Changed your mind? Tap again.', '选个地点，看看大家的票数。再点一次就能撤销。']
    ],
    call: [
      ['Sometimes it’s easier to call.', '有些话，打个电话更好说。'],
      ['Try the mic and camera controls in a simulated call with Mia.', '和 Mia 模拟通话，试试静音和切换视频。']
    ],
    photo: [
      ['Keep the good shots in the group.', '好照片，发到群里慢慢看。'],
      ['Flip through the weekend photos and leave a heart on your favorites.', '翻翻大家的周末照片，喜欢就点个赞。']
    ],
    story: [
      ['A moment from each friend’s day.', '看看好友眼里的今天。'],
      ['Open a story to see the weekend from another point of view.', '点开一条好友动态，换个视角看周末。']
    ]
  };
  let feature = 'poll';

  function featureCopy() {
    const [headline, detail] = features[feature];
    $('.feature-line').textContent = t(...headline);
    $('.feature-detail').textContent = t(...detail);
    const lines = {
      chat: [t('Saturday at six?', '周六六点见？'), t('See you by the pier!', '老码头见！')],
      poll: [t('Where should we go?', '咱们去哪儿？'), vote < 0 ? t('Let’s put it to a vote.', '投个票吧。') : t(...choices[vote].label)],
      call: [t('Got a minute?', '现在有空吗？'), t('I’ll call you!', '我打给你！')],
      photo: [t('Anyone get a photo?', '谁拍了照片？'), t('Sending them now!', '这就发过来！')],
      story: [t('Did you see Jo’s story?', '看到 Jo 的动态了吗？'), t('That sunset!', '晚霞也太好看了！')]
    };
    const [question, answer] = lines[feature];
    $('.aside-conversation').replaceChildren(bubble('Mia', question), bubble(null, answer));
  }

  function selectFeature(tab, keyboard = false) {
    const direction = Math.sign(tabs.indexOf(tab) - tabs.findIndex(el => el.getAttribute('aria-selected') === 'true'));
    if (!direction) return;
    const panel = document.getElementById(tab.getAttribute('aria-controls'));
    if (feature === 'call' && tab.id !== 'tab-call') setCall(false);
    feature = tab.id.slice(4);
    for (const item of tabs) {
      const active = item === tab;
      item.tabIndex = active ? 0 : -1;
      item.setAttribute('aria-selected', String(active));
      document.getElementById(item.getAttribute('aria-controls')).hidden = !active;
    }
    featureCopy();
    if (feature === 'chat') sampleThread.scrollTop = messages.length ? sampleThread.scrollHeight : 0;
    if (keyboard) tab.focus();
    motion.swapPanel(tab, panel, keyboard ? 0 : direction);
  }
  tabs.forEach((tab, i) => {
    tab.addEventListener('click', () => selectFeature(tab));
    tab.addEventListener('keydown', e => {
      const index = { ArrowRight: (i + 1) % tabs.length, ArrowLeft: (i + tabs.length - 1) % tabs.length, Home: 0, End: tabs.length - 1 }[e.key];
      if (index === undefined) return;
      e.preventDefault();
      selectFeature(tabs[index], true);
    });
  });

  // The local call only changes the illustration and the elapsed time.
  const call = $('.call-sample');
  const mic = $('.call-mic');
  const camera = $('.call-camera');
  const callStart = $('.call-start');
  let callTimer;
  let startedAt;
  function updateCall() {
    const muted = mic.getAttribute('aria-pressed') === 'true';
    const video = camera.getAttribute('aria-pressed') === 'true';
    mic.setAttribute('aria-label', muted ? t('Unmute', '取消静音') : t('Mute', '静音'));
    camera.setAttribute('aria-label', video ? t('Turn video off', '关闭视频') : t('Turn video on', '开启视频'));
    if (call.classList.contains('camera-on') !== video) {
      motion.moveElements($$('.sim-label, .call-sample h3, .call-status, .call-actions'), () => {
        call.classList.toggle('camera-on', video);
      });
    }
    const seconds = Math.floor((Date.now() - startedAt) / 1000);
    const time = [Math.floor(seconds / 60), seconds % 60].map(n => String(n).padStart(2, '0')).join(':');
    $('.call-status').textContent = callTimer
      ? `${video ? t('Video', '视频') : t('Voice', '语音')} · ${time}${muted ? t(' · Muted', ' · 已静音') : ''}`
      : t('Start a call preview', '开始模拟通话');
  }
  function setCall(active) {
    clearInterval(callTimer);
    startedAt = Date.now();
    callTimer = active ? setInterval(updateCall, 1000) : null;
    callStart.innerHTML = icon('phone');
    callStart.setAttribute('aria-label', active ? t('End call preview', '结束模拟通话') : t('Start call preview', '开始模拟通话'));
    call.classList.toggle('connected', active);
    for (const el of [mic, camera]) {
      el.disabled = !active;
      el.setAttribute('aria-pressed', 'false');
    }
    updateCall();
  }
  callStart.addEventListener('click', () => setCall(!callTimer));
  for (const el of [mic, camera]) {
    el.addEventListener('click', () => {
      el.setAttribute('aria-pressed', String(el.getAttribute('aria-pressed') !== 'true'));
      updateCall();
    });
  }

  const themeNames = [
    ['Cloud Post', '云朵邮局'], ['Peach Soda', '桃桃汽水'], ['Star Express', '星愿列车'],
    ['Bamboo Tea', '青竹茶会'], ['Neon Arcade', '霓虹电玩']
  ];
  const shelf = $('.theme-shelf');
  shelf.innerHTML = themeNames.map(([en, cn], i) => `
    <button class="theme" data-theme="${i+1}" aria-label="Preview ${en} in chat" data-zh-label="在群聊中试用${cn}">
      <img class="art" loading="lazy" src="${dress('wall', i+1)}" alt="" width="760" height="1351">
      <span class="theme-name"><span data-zh="${cn}">${en}</span>${icon('arrow-up-right')}</span>
      <span class="dressed-avatar">${avatar('Maya')}<img src="${dress('frame', i+1)}" alt="" loading="lazy" width="90" height="90"></span>
    </button>`).join('');

  function setTheme(id) {
    theme = id;
    $('.reset-theme').hidden = !id;
    chatView.classList.toggle('dressed', !!id);
    for (const kind of ['wall', 'frame', 'bubble']) {
      chatView.style.setProperty(`--${kind}-image`, id ? `url("${dress(kind, id)}")` : 'none');
    }
  }
  $('.reset-theme').addEventListener('click', () => {
    setTheme(0);
    $('.preview-nav [data-view="chat"]').focus();
  });
  const shelfPrev = $('.shelf-controls .prev');
  const shelfNext = $('.shelf-controls .next');
  function updateShelf() {
    shelfPrev.disabled = shelf.scrollLeft < 2;
    shelfNext.disabled = shelf.scrollLeft + shelf.clientWidth >= shelf.scrollWidth - 2;
  }
  function moveShelf(direction) {
    const [first, second] = shelf.children;
    const step = second.offsetLeft - first.offsetLeft;
    shelf.scrollBy({left: step * direction, behavior: motion.matches ? 'smooth' : 'instant'});
  }
  shelfPrev.addEventListener('click', () => moveShelf(-1));
  shelfNext.addEventListener('click', () => moveShelf(1));
  shelf.addEventListener('scroll', updateShelf, {passive: true});
  new ResizeObserver(updateShelf).observe(shelf);
  let progress, pan;
  const storyDuration = 6500;
  let playing = false;
  let savedScroll = null;
  const togglePlay = $('.play-toggle');
  $('.segments').innerHTML = stories.map(() => '<div><i></i></div>').join('');
  $('.story-fan').innerHTML = [0, 2, 3].map(i => `
    <button data-story="${i}" aria-label="Open ${stories[i].name}’s story" data-zh-label="查看 ${stories[i].name} 的动态">
      <img loading="lazy" src="${photo(stories[i].image)}" alt="">
      <span>${avatar(stories[i].name)}${stories[i].name}</span>
      ${icon('play')}
    </button>`).join('');

  function playStory(shouldPlay) {
    playing = shouldPlay;
    for (const track of [progress, pan]) {
      if (playing) track?.play();
      else track?.pause();
    }
    togglePlay.innerHTML = icon(playing ? 'pause' : 'play');
    togglePlay.setAttribute('aria-label', playing ? t('Pause story', '暂停动态') : t('Play story', '播放动态'));
  }
  function setStory(index, auto = playing) {
    progress?.cancel();
    pan?.cancel();
    const direction = Math.sign(index - currentStory);
    currentStory = (index + stories.length) % stories.length;
    const {name, image, line, time} = stories[currentStory];
    $('.story-avatar').src = photo(name.toLowerCase());
    $('.story-top strong').textContent = name;
    $('.story-top span').textContent = time;
    $('.story-bottom p').textContent = t(...line);
    const img = $('.story-image');
    motion.changeImage(img, photo(image), direction);
    pan = motion.matches ? img.animate([{scale: 1}, {scale: 1.05}], {duration: storyDuration, fill: 'forwards'}) : null;
    $(`.person[data-story="${currentStory}"]`).classList.add('watched');
    syncLikes();
    const bars = $$('.segments i');
    bars.forEach((bar, i) => bar.style.transform = `scaleX(${i < currentStory ? 1 : 0})`);
    progress = bars[currentStory].animate([{transform: 'scaleX(0)'}, {transform: 'scaleX(1)'}],
      {duration: storyDuration, fill: 'forwards'});
    progress.onfinish = () => {
      if (!dialog.open || storyView.hidden) return;
      if (currentStory === stories.length - 1) playStory(false);
      else setStory(currentStory + 1, true);
    };
    playStory(auto);
  }
  togglePlay.addEventListener('click', () => {
    if (progress.currentTime >= storyDuration - 1) setStory(0, true);
    else playStory(!playing);
  });
  $('.story-view .prev').addEventListener('click', () => setStory(currentStory - 1));
  $('.story-view .next').addEventListener('click', () => setStory(currentStory + 1));
  dialog.addEventListener('keydown', e => {
    if (storyView.hidden) return;
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      e.preventDefault();
      setStory(currentStory + (e.key === 'ArrowLeft' ? -1 : 1));
    }
  });
  document.addEventListener('visibilitychange', () => {
    if (!playing) return;
    for (const track of [progress, pan]) {
      if (document.hidden) track?.pause();
      else track?.play();
    }
  });
  for (const el of [storyView, $('.photo-sample')]) {
    let start;
    el.addEventListener('pointerdown', e => {
      start = e.isPrimary && !e.target.closest('button') ? [e.clientX, e.clientY] : null;
      if (start) el.setPointerCapture(e.pointerId);
    });
    // Claim only horizontal swipes. A browser fling can absorb the next tap.
    el.addEventListener('touchmove', e => {
      if (!start || !e.cancelable || e.touches.length !== 1) return;
      const {clientX, clientY} = e.touches[0];
      if (Math.abs(clientX - start[0]) > Math.abs(clientY - start[1])) e.preventDefault();
    }, {passive: false});
    el.addEventListener('pointerup', e => {
      if (!start) return;
      const dx = e.clientX - start[0];
      const dy = e.clientY - start[1];
      start = null;
      if (Math.abs(dx) > Math.max(40, Math.abs(dy))) $(dx > 0 ? '.prev' : '.next', el).click();
    });
    el.addEventListener('pointercancel', () => { start = null; });
  }

  function openPreview(view, index = currentStory) {
    const isChat = view === 'chat';
    if (dialog.open && !chatView.hidden) savedScroll = thread.scrollTop;
    if (callTimer) setCall(false);
    chatView.hidden = !isChat;
    storyView.hidden = isChat;
    for (const el of $$('[data-view]')) el.setAttribute('aria-pressed', String(el.dataset.view === view));
    if (!dialog.open) {
      dialog.showModal();
      fitPreview();
    } else arrive(isChat ? chatView : storyView);
    if (isChat) {
      playStory(false);
      thread.scrollTop = savedScroll ?? thread.scrollHeight;
    } else {
      setStory(index, motion.matches);
    }
  }
  $('.close').addEventListener('click', () => dialog.close());
  dialog.addEventListener('close', () => {
    progress?.cancel();
    pan?.cancel();
    playing = false;
    savedScroll = null;
  });
  dialog.addEventListener('click', e => {
    if (e.target !== dialog) return;
    const rect = dialog.getBoundingClientRect();
    if (e.clientX < rect.left || e.clientY < rect.top || e.clientX > rect.right || e.clientY > rect.bottom) dialog.close();
  });

  document.addEventListener('click', e => {
    const button = e.target.closest('button');
    if (!button) return;
    const data = button.dataset;
    if (data.open) openPreview(data.open);
    if (data.view && button.getAttribute('aria-pressed') !== 'true') openPreview(data.view);
    if (data.story !== undefined) openPreview('stories', Number(data.story));
    if (data.theme) {
      setTheme(Number(data.theme));
      openPreview('chat');
    }
    if (data.vote !== undefined) {
      const i = Number(data.vote);
      vote = i === vote ? -1 : i;
      syncPoll();
      featureCopy();
      motion.castVote(button);
    }
    if (button.matches('.photo-heart, .story-heart, .chat-heart')) {
      const index = button.matches('.chat-heart') ? 2 : button.matches('.story-heart') ? currentStory : currentPhoto;
      if (liked.has(index)) liked.delete(index);
      else {
        liked.add(index);
        motion.heart(button);
      }
      syncLikes();
    }
  });

  function render() {
    translatePage();
    renderChat();
    $('.glass-panel').innerHTML = pollMarkup();
    syncPoll();
    setPhoto(currentPhoto);
    showAudience();
    setCall(false);
    featureCopy();
    if (feature === 'chat' && messages.length) scrollChat(sampleThread);
  }
  $('.language').addEventListener('click', () => {
    zh = !zh;
    const url = new URL(location.href);
    url.searchParams.set('lang', t('en', 'zh'));
    if (url.protocol !== 'file:') history.replaceState(null, '', url);
    render();
  });
  render();

  // Decode the hidden photo and story panels as the visitor reaches the demos.
  const warmPhotos = new IntersectionObserver(([entry]) => {
    if (!entry.isIntersecting) return;
    warmPhotos.disconnect();
    if (navigator.connection?.saveData) return;
    for (const image of $$('.stage img[loading=lazy]')) {
      image.loading = 'eager';
      image.decode().catch(() => {});
    }
  }, {rootMargin: '100px'});
  warmPhotos.observe($('.feature-tabs'));

  document.documentElement.addEventListener('motionchange', () => {
    if (!motion.matches && playing) playStory(false);
  });
})();
