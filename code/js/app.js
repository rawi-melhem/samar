const $ = id => document.getElementById(id);
let current = null, snowOn = true;

$("who").textContent = BIRTHDAY_NAME;
document.title = "Happy Birthday " + BIRTHDAY_NAME;

/* string lights */
const colors = ["#c8372d","#f2c14e","#4fb286","#6ab0ff"];
document.querySelector(".lights").innerHTML =
  Array.from({length:26},(_, i)=>`<i style="color:${colors[i%4]};background:${colors[i%4]};animation-delay:${(i*.37)%2}s"></i>`).join("");

/* On tablets: go fullscreen + lock landscape (works on Android; iOS can't lock, the rotate screen covers it) */
async function goLandscape(){
  if (!matchMedia("(pointer:coarse)").matches) return;
  try { await document.documentElement.requestFullscreen(); await screen.orientation.lock("landscape"); } catch(e){}
}

/* 1 welcome -> 2 password -> 3 room */
$("enter").onclick = () => { goLandscape(); $("gate").hidden = false; $("pw").value = ""; $("err").textContent = ""; $("pw").focus(); };
$("gateBack").onclick = () => $("gate").hidden = true;
$("gateForm").onsubmit = e => {
  e.preventDefault();
  if ($("pw").value === ROOM_PASSWORD){            // input -> compare -> pass
    $("gate").hidden = true; $("welcome").hidden = true; $("snow").hidden = true; snowOn = false;
    $("room").hidden = false; fit();
  } else {
    $("err").textContent = "Wrong password. Try again.";
    const f = $("gateForm"); f.classList.remove("shake"); void f.offsetWidth; f.classList.add("shake"); $("pw").select();
  }
};

/* scale the whole screen */
function fit(){
  const sx = innerWidth/1280, sy = innerHeight/720;
  $("stage").style.transform = `translate(-50%,-50%) scale(${sx},${sy})`;
}
addEventListener("resize", fit);

/* TVs: groups 1 + 3 are pinned flat on the wall, groups 2 + 4 stand on the floor with a stand */
const pos = [
  {x:40,   y:84,  w:250, h:150, ry:0,   kind:"wall"},
  {x:45,   y:518, w:230, h:138, ry:12,  kind:"floor"},
  {x:990,  y:84,  w:250, h:150, ry:0,   kind:"wall"},
  {x:1030, y:518, w:230, h:138, ry:-12, kind:"floor"}
];
$("tvs").innerHTML = GROUPS.map((g,i)=>`
  <div class="tvwrap ${pos[i].kind}" role="button" tabindex="0" aria-label="Open ${g.caption}" data-i="${i}"
       style="left:${pos[i].x}px;top:${pos[i].y}px;width:${pos[i].w}px;height:${pos[i].h}px;--ry:${pos[i].ry}deg;--zoom-x:${640-(pos[i].x+pos[i].w/2)}px;--zoom-y:${360-(pos[i].y+pos[i].h/2)}px">
    <div class="tv">
      <div class="face front"><div class="scr"><div><b>${g.caption}</b><small>Tap to open</small></div></div><i class="led"></i></div>
      <div class="face side l"></div><div class="face side r"></div>
    </div>
  </div>`).join("");
let openingTimer = null, openingTv = null;
const TV_GLITCH_DURATION = 850, TV_FORWARD_DURATION = 650, TV_ZOOM_DURATION = 1900;
function cancelTvOpening(){
  if (openingTimer === null) return;
  clearTimeout(openingTimer);
  openingTimer = null;
  if (openingTv){
    openingTv.classList.remove("is-active", "is-glitching", "is-forward", "is-zooming");
    openingTv = null;
  }
}
document.querySelectorAll(".tvwrap").forEach(t => {
  const open = () => {
    if (openingTimer !== null) return;
    current = GROUPS[+t.dataset.i];
    openingTv = t;
    t.classList.add("is-active", "is-glitching");
    openingTimer = setTimeout(() => {
      t.classList.add("is-forward");
      openingTimer = setTimeout(() => {
        t.classList.add("is-zooming");
        openingTimer = setTimeout(showGallery, TV_ZOOM_DURATION);
      }, TV_FORWARD_DURATION);
    }, TV_GLITCH_DURATION);
  };
  t.onclick = open;
  t.onkeydown = e => { if (e.key === "Enter" || e.key === " "){ e.preventDefault(); open(); } };
});

/* full-screen photo slideshow */
let slideIndex = 0, slideTimer = null, slidePlaying = true, touchStart = null;
let slideRenderToken = 0;
const SLIDE_INTERVAL = 7000;

function isVideo(media){
  return media.type === "video" || /\.(mp4|m4v|mov|webm)$/i.test(media.file);
}
function stopSlideShow(){
  clearInterval(slideTimer);
  slideTimer = null;
}
function startSlideShow(){
  stopSlideShow();
  if (!slidePlaying || document.hidden || $("gallery").hidden || !current || current.photos.length < 2) return;
  if (isVideo(current.photos[slideIndex])) return;
  slideTimer = setTimeout(() => changeSlide(1), SLIDE_INTERVAL);
}
function playVideo(video, renderToken){
  const attempt = video.play();
  if (!attempt || typeof attempt.catch !== "function") return;
  attempt.catch(error => {
    if (renderToken !== slideRenderToken || video.hidden) return;
    slidePlaying = false;
    updatePlayButton();
    startSlideShow();
    if (error.name === "NotAllowedError"){
      $("slideFallback").hidden = false;
      $("slideFallback").textContent = "Tap the video controls to start playback with sound.";
    } else {
      video.hidden = true;
      $("slideFallback").hidden = false;
      $("slideFallback").textContent = "Unable to play this video. Use an iPad-compatible MP4 or MOV file.";
    }
  });
}
function renderSlide(){
  const photos = current.photos || [], image = $("slideImage"), video = $("slideVideo"), fallback = $("slideFallback");
  const slideshow = document.querySelector(".slideshow"), renderToken = ++slideRenderToken;
  $("slideCount").textContent = photos.length ? `${slideIndex + 1} / ${photos.length}` : "0 / 0";
  $("slidePrev").disabled = $("slideNext").disabled = photos.length < 2;
  $("slidePlay").disabled = photos.length === 0;
  video.pause();
  video.onended = video.onerror = video.onplay = video.onpause = null;
  video.removeAttribute("src");
  video.hidden = true;
  video.load();
  image.hidden = true;

  if (!photos.length){
    slideshow.classList.remove("video-active");
    fallback.hidden = false;
    fallback.textContent = "No photos or videos have been added to this group yet.";
    $("slideCaption").textContent = "";
    return;
  }

  const media = photos[slideIndex];
  fallback.hidden = true;
  $("slideCaption").textContent = current.caption;
  if (isVideo(media)){
    slideshow.classList.add("video-active");
    $("slidePlay").disabled = false;
    video.controls = true;
    video.playsInline = true;
    video.muted = false;
    video.hidden = false;
    video.onended = () => { if (slidePlaying) changeSlide(1); };
    video.onerror = () => {
      video.hidden = true;
      fallback.hidden = false;
      fallback.textContent = `Unable to load video: ${media.file}. Use an iPad-compatible MP4 or MOV file.`;
    };
    video.onplay = () => {
      if (!slidePlaying){
        slidePlaying = true;
        updatePlayButton();
      }
    };
    video.onpause = () => {
      if (!video.ended && slidePlaying){
        slidePlaying = false;
        updatePlayButton();
      }
    };
    video.src = `../photos/${current.id}/${media.file}`;
    video.load();
    if (slidePlaying) playVideo(video, renderToken);
    return;
  }

  slideshow.classList.remove("video-active");
  image.hidden = false;
  image.classList.add("changing");
  image.alt = current.caption;
  image.onload = () => image.classList.remove("changing");
  image.onerror = () => {
    image.hidden = true;
    fallback.hidden = false;
    fallback.textContent = `Unable to load photo: ${media.file}`;
  };
  image.src = `../photos/${current.id}/${media.file}`;
}
function changeSlide(amount){
  if (!current || current.photos.length < 2) return;
  slideIndex = (slideIndex + amount + current.photos.length) % current.photos.length;
  renderSlide();
  startSlideShow();
}
function updatePlayButton(){
  $("slidePlay").classList.toggle("is-playing", slidePlaying);
  $("slidePlay").classList.toggle("is-paused", !slidePlaying);
  $("slidePlay").setAttribute("aria-label", slidePlaying ? "Pause slideshow" : "Resume slideshow");
}
function showGallery(){
  slideIndex = 0;
  slidePlaying = true;
  const gallery = $("gallery");
  gallery.classList.add("is-entering");
  gallery.hidden = false;
  requestAnimationFrame(() => gallery.classList.remove("is-entering"));
  renderSlide();
  updatePlayButton();
  startSlideShow();
  if (openingTv){
    const selectedTv = openingTv;
    openingTimer = setTimeout(() => {
      selectedTv.classList.remove("is-active", "is-glitching", "is-forward", "is-zooming");
      openingTimer = null;
      openingTv = null;
    }, 1300);
  }
}
$("galClose").onclick = () => {
  stopSlideShow();
  $("slideVideo").pause();
  cancelTvOpening();
  $("gallery").hidden = true;
};
$("slidePrev").onclick = () => changeSlide(-1);
$("slideNext").onclick = () => changeSlide(1);
$("slidePlay").onclick = () => {
  slidePlaying = !slidePlaying;
  updatePlayButton();
  const video = $("slideVideo");
  if (!video.hidden){
    if (slidePlaying) playVideo(video, slideRenderToken);
    else video.pause();
  }
  startSlideShow();
};
$("gallery").addEventListener("touchstart", e => {
  touchStart = e.changedTouches[0].clientX;
}, {passive:true});
$("gallery").addEventListener("touchend", e => {
  if (touchStart === null) return;
  const delta = e.changedTouches[0].clientX - touchStart;
  touchStart = null;
  if (Math.abs(delta) > 55) changeSlide(delta < 0 ? 1 : -1);
}, {passive:true});
document.addEventListener("visibilitychange", () => {
  if (document.hidden) stopSlideShow();
  else startSlideShow();
});
document.addEventListener("keydown", e => {
  if (e.key === "Escape"){
    cancelTvOpening();
    stopSlideShow();
    $("slideVideo").pause();
    $("gallery").hidden = true;
    $("gate").hidden = true;
  } else if (!$("gallery").hidden && e.key === "ArrowRight") changeSlide(1);
  else if (!$("gallery").hidden && e.key === "ArrowLeft") changeSlide(-1);
  else if (!$("gallery").hidden && e.code === "Space"){
    e.preventDefault();
    $("slidePlay").click();
  }
});

/* snow (welcome screen only) */
const cv = $("snow"), ctx = cv.getContext("2d"); let flakes = [];
function size(){ cv.width = innerWidth; cv.height = innerHeight;
  flakes = Array.from({length:Math.min(140,innerWidth/8)},()=>({x:Math.random()*cv.width,y:Math.random()*cv.height,r:Math.random()*2.5+.8,s:Math.random()*.8+.3,d:Math.random()*6})); }
size(); addEventListener("resize", size);
(function tick(t=0){
  if (!snowOn) return;
  ctx.clearRect(0,0,cv.width,cv.height); ctx.fillStyle = "#fff";
  flakes.forEach(f => { f.y += f.s; f.x += Math.sin(t/1200 + f.d)*.4; if (f.y > cv.height){ f.y = -5; f.x = Math.random()*cv.width; }
    ctx.globalAlpha = .4 + f.r/4; ctx.beginPath(); ctx.arc(f.x,f.y,f.r,0,7); ctx.fill(); });
  if (!matchMedia("(prefers-reduced-motion:reduce)").matches) requestAnimationFrame(tick);
})();
